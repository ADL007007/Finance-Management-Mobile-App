import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { BottomNavigation, type BottomNavTab } from './BottomNavigation';
import { useApp } from '../context/AppContext';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';

interface ScreenProps {
  /** Заголовок по центру шапки */
  title?: string;
  /** Показывать кнопку "назад" (по умолчанию да) */
  back?: boolean;
  /** Свой обработчик "назад" */
  onBack?: () => void;
  /** Колокольчик уведомлений справа */
  bell?: boolean;
  /** Своя кнопка справа вместо колокольчика */
  right?: React.ReactNode;
  /** Дополнительный контент в зелёной шапке (баланс и т.п.) */
  header?: React.ReactNode;
  /** Вкладка нижней навигации; null — без навигации */
  tab?: BottomNavTab | null;
  /** Прокручивать содержимое листа (по умолчанию да) */
  scroll?: boolean;
  /** Закреплённый низ листа (например, кнопка "Сохранить") */
  footer?: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Общий каркас экрана в стиле FinWise: зелёная шапка, светлый лист со скруглением
 * и нижняя навигация. Раньше эта разметка копировалась в каждый экран.
 */
export function Screen({
  title,
  back = true,
  onBack,
  bell = true,
  right,
  header,
  tab = null,
  scroll = true,
  footer,
  contentStyle,
  children,
}: ScreenProps) {
  const s = useStyles(makeStyles);
  const { colors, user } = useApp();

  const handleBack = () => {
    if (onBack) return onBack();
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  };

  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[s.content, contentStyle]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[s.content, s.flex, contentStyle]}>{children}</View>
  );

  return (
    <View style={s.root}>
      <StatusBar style={user?.darkTheme ? 'light' : 'dark'} />
      <SafeAreaView edges={['top']} style={s.headerArea}>
        {(title !== undefined || back || bell || right) && (
          <View style={s.headerRow}>
            <View style={s.side}>
              {back && (
                <Pressable
                  onPress={handleBack}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                >
                  <Ionicons name="arrow-back" size={24} color={colors.textOnHeader} />
                </Pressable>
              )}
            </View>
            <Text style={s.title} numberOfLines={1}>
              {title}
            </Text>
            <View style={[s.side, s.sideRight]}>
              {right ??
                (bell && (
                  <Pressable
                    onPress={() => router.push('/notifications')}
                    style={s.bell}
                    accessibilityRole="button"
                    accessibilityLabel="Notifications"
                  >
                    <Ionicons name="notifications-outline" size={18} color="#093030" />
                  </Pressable>
                ))}
            </View>
          </View>
        )}
        {header}
      </SafeAreaView>

      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={s.sheet}>
          {body}
          {footer && <View style={s.footer}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>

      {tab !== null && <BottomNavigation activeTab={tab} />}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.header },
    flex: { flex: 1 },
    headerArea: { paddingHorizontal: 24, paddingBottom: 20 },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 8,
      marginBottom: 16,
      minHeight: 40,
    },
    side: { width: 40 },
    sideRight: { alignItems: 'flex-end' },
    title: {
      flex: 1,
      textAlign: 'center',
      fontSize: 20,
      fontWeight: '700',
      color: c.textOnHeader,
    },
    bell: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: '#DFF7E2',
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheet: {
      flex: 1,
      backgroundColor: c.sheet,
      borderTopLeftRadius: 48,
      borderTopRightRadius: 48,
      overflow: 'hidden',
    },
    content: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 32, gap: 18 },
    footer: { paddingHorizontal: 24, paddingBottom: 18, paddingTop: 8 },
  });
