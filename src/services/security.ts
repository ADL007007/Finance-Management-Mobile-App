import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import Storage from 'expo-sqlite/kv-store';

/*
 * Безопасность приложения:
 *  - пароль и PIN никогда не хранятся в открытом виде, только хеш SHA-256 с солью
 *    и многократным повторением (key stretching), чтобы перебор был медленнее;
 *  - сессия и хеш PIN лежат в SecureStore (Keychain на iOS, Keystore на Android);
 *  - после нескольких неверных попыток вход временно блокируется.
 *
 * Важно: в реальном банковском приложении пароль проверяется на сервере
 * алгоритмом bcrypt/argon2. Здесь всё локально, поэтому используем то, что есть в Expo.
 */

const HASH_ITERATIONS = 1000;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateSalt(): string {
  return toHex(Crypto.getRandomBytes(16));
}

export async function hashSecret(secret: string, salt: string): Promise<string> {
  let hash = `${salt}:${secret}`;
  for (let i = 0; i < HASH_ITERATIONS; i++) {
    hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}${hash}`);
  }
  return hash;
}

/** Сравнение без раннего выхода, чтобы время проверки не подсказывало совпадающие символы */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifySecret(secret: string, salt: string, expectedHash: string) {
  return safeEqual(await hashSecret(secret, salt), expectedHash);
}

/* ------------------- Защищённое хранилище ------------------- */
// SecureStore не работает в веб-версии, там используем обычное key-value хранилище.

const secure = {
  get: (key: string) =>
    Platform.OS === 'web' ? Storage.getItem(key) : SecureStore.getItemAsync(key),
  set: (key: string, value: string) =>
    Platform.OS === 'web' ? Storage.setItem(key, value) : SecureStore.setItemAsync(key, value),
  remove: (key: string) =>
    Platform.OS === 'web' ? Storage.removeItem(key) : SecureStore.deleteItemAsync(key),
};

const SESSION_KEY = 'finwise_session_user';
const pinKey = (userId: number) => `finwise_pin_${userId}`;
const attemptsKey = (scope: string) => `finwise_attempts_${scope}`;

export async function getSessionUserId(): Promise<number | null> {
  const value = await secure.get(SESSION_KEY);
  const id = value ? Number(value) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
}

export const saveSession = (userId: number) => secure.set(SESSION_KEY, String(userId));
export const clearSession = () => secure.remove(SESSION_KEY);

/* ------------------- PIN-код ------------------- */

export const PIN_LENGTH = 4;

export async function hasPin(userId: number) {
  return (await secure.get(pinKey(userId))) !== null;
}

export async function setPin(userId: number, pin: string) {
  if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) throw new Error(`PIN must be ${PIN_LENGTH} digits`);
  const salt = generateSalt();
  const hash = await hashSecret(pin, salt);
  await secure.set(pinKey(userId), `${salt}:${hash}`);
}

export async function checkPin(userId: number, pin: string) {
  const stored = await secure.get(pinKey(userId));
  if (!stored) return false;
  const [salt, hash] = stored.split(':');
  return verifySecret(pin, salt, hash);
}

export const removePin = (userId: number) => secure.remove(pinKey(userId));

/* ------------------- Ограничение попыток ------------------- */

export const MAX_ATTEMPTS = 5;
const LOCK_MS = 30_000;

interface AttemptState {
  count: number;
  lockedUntil: number;
}

async function readAttempts(scope: string): Promise<AttemptState> {
  try {
    const raw = await secure.get(attemptsKey(scope));
    return raw ? (JSON.parse(raw) as AttemptState) : { count: 0, lockedUntil: 0 };
  } catch {
    return { count: 0, lockedUntil: 0 };
  }
}

/** Сколько секунд осталось до разблокировки (0 — можно пробовать) */
export async function lockSecondsLeft(scope: string): Promise<number> {
  const s = await readAttempts(scope);
  return Math.max(0, Math.ceil((s.lockedUntil - Date.now()) / 1000));
}

/** Записать неудачную попытку. Возвращает, сколько попыток осталось. */
export async function registerFailedAttempt(scope: string): Promise<number> {
  const s = await readAttempts(scope);
  const count = s.count + 1;
  if (count >= MAX_ATTEMPTS) {
    await secure.set(attemptsKey(scope), JSON.stringify({ count: 0, lockedUntil: Date.now() + LOCK_MS }));
    return 0;
  }
  await secure.set(attemptsKey(scope), JSON.stringify({ count, lockedUntil: 0 }));
  return MAX_ATTEMPTS - count;
}

export const resetAttempts = (scope: string) => secure.remove(attemptsKey(scope));

/* ------------------- Биометрия ------------------- */

export async function biometricAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const [hardware, enrolled] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
  ]);
  return hardware && enrolled;
}

export async function authenticateWithBiometrics(message = 'Unlock FinWise'): Promise<boolean> {
  if (!(await biometricAvailable())) return false;
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: message,
    cancelLabel: 'Use PIN',
    disableDeviceFallback: true,
  });
  return result.success;
}

/* ------------------- Проверки ввода ------------------- */

export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
    return 'Password must contain letters and numbers';
  return null;
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validatePhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return phone.trim() === '' || (digits.length >= 10 && digits.length <= 15);
}
