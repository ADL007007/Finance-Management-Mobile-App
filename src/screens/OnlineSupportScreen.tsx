import React, { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { useTheme } from '../context/AppContext';
import { FAQ_ITEMS, findAnswer } from '../data/faq';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';

interface Message {
  id: number;
  from: 'bot' | 'user';
  text: string;
  time: string;
}

const now = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/**
 * Чат поддержки. Сервера нет, поэтому отвечает бот: ищет подходящий ответ
 * в базе вопросов (src/data/faq.ts) по ключевым словам.
 */
export function OnlineSupportScreen() {
  const s = useStyles(makeStyles);
  const c = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const nextId = useRef(2);
  const [text, setText] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      from: 'bot',
      text: 'Hi! I am the FinWise assistant. Ask me about budget, password, security, currency or how to use the app.',
      time: now(),
    },
  ]);

  const send = (value = text) => {
    const q = value.trim();
    if (!q) return;
    const found = findAnswer(q);
    const answer = found
      ? found.answer
      : 'Sorry, I did not understand. Try one of the questions below or open Help → Contact Us.';
    setMessages((m) => [
      ...m,
      { id: nextId.current++, from: 'user', text: q, time: now() },
      { id: nextId.current++, from: 'bot', text: answer, time: now() },
    ]);
    setText('');
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <Screen title="Support Chat" bell={false} scroll={false} contentStyle={s.content}>
      <ScrollView ref={scroll} contentContainerStyle={s.messages} showsVerticalScrollIndicator={false}>
        {messages.map((m) => (
          <View key={m.id} style={[s.bubble, m.from === 'user' ? s.user : s.bot]}>
            <Text style={[s.msg, m.from === 'user' && s.userText]}>{m.text}</Text>
            <Text style={[s.time, m.from === 'user' && s.userText]}>{m.time}</Text>
          </View>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.suggestions}>
        {FAQ_ITEMS.slice(0, 6).map((f) => (
          <Pressable key={f.id} style={s.suggestion} onPress={() => send(f.question)}>
            <Text style={s.suggestionText}>{f.question}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={s.inputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Write a message..."
          placeholderTextColor={c.muted}
          style={s.input}
          onSubmitEditing={() => send()}
          returnKeyType="send"
        />
        <Pressable style={s.send} onPress={() => send()} accessibilityLabel="Send">
          <Ionicons name="send" size={18} color="#093030" />
        </Pressable>
      </View>
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    content: { paddingBottom: 16, gap: 10 },
    messages: { gap: 10, paddingBottom: 8 },
    bubble: { maxWidth: '82%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
    bot: { alignSelf: 'flex-start', backgroundColor: c.pill, borderTopLeftRadius: 4 },
    user: { alignSelf: 'flex-end', backgroundColor: c.primary, borderTopRightRadius: 4 },
    msg: { fontSize: 14, color: c.text, lineHeight: 19 },
    userText: { color: '#093030' },
    time: { fontSize: 10, color: c.muted, marginTop: 4, alignSelf: 'flex-end' },
    suggestions: { gap: 8 },
    suggestion: { backgroundColor: c.pill, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
    suggestionText: { fontSize: 12, color: c.text },
    inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    input: {
      flex: 1,
      height: 46,
      borderRadius: 23,
      backgroundColor: c.pill,
      paddingHorizontal: 18,
      color: c.text,
      fontSize: 14,
    },
    send: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
