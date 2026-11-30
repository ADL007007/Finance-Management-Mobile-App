import React, { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Screen } from '../components/Screen';
import { EmptyState, Field, Segmented } from '../components/ui';
import { useTheme } from '../context/AppContext';
import { FAQ_ITEMS, type HelpTopic } from '../data/faq';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

const REPO_URL = 'https://github.com/ADL007007/Finance-Management-Mobile-App';

export function HelpScreen() {
  const s = useStyles(makeStyles);
  const c = useTheme();
  const [tab, setTab] = useState<'FAQ' | 'Contact Us'>('FAQ');
  const [topic, setTopic] = useState<HelpTopic>('General');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const faqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((f) =>
      q ? t(f.question).toLowerCase().includes(q) || t(f.answer).toLowerCase().includes(q) : f.topic === topic
    );
  }, [query, topic]);

  return (
    <Screen title="Help & FAQ">
      <Text style={s.hero}>{t('How Can We Help You?')}</Text>
      <Segmented options={['FAQ', 'Contact Us'] as const} value={tab} onChange={setTab} />

      {tab === 'FAQ' ? (
        <>
          <Segmented options={['General', 'Account', 'Services'] as const} value={topic} onChange={setTopic} />
          <Field
            label="Search"
            value={query}
            onChangeText={setQuery}
            placeholder="Search in all questions"
            right={<Ionicons name="search" size={18} color={c.text} />}
          />
          {faqs.length === 0 && <EmptyState icon="help-circle-outline" title="Nothing found" />}
          {faqs.map((f) => {
            const expanded = open === f.id;
            return (
              <View key={f.id} style={s.faq}>
                <Pressable style={s.faqRow} onPress={() => setOpen(expanded ? null : f.id)} accessibilityState={{ expanded }}>
                  <Text style={s.question}>{t(f.question)}</Text>
                  <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={c.text} />
                </Pressable>
                {expanded && <Text style={s.answer}>{t(f.answer)}</Text>}
              </View>
            );
          })}
        </>
      ) : (
        <View style={s.contacts}>
          <Contact icon="chatbubbles-outline" label="Support Chat" onPress={() => router.push('/online-support')} />
          <Contact icon="logo-github" label="Project on GitHub" onPress={() => Linking.openURL(REPO_URL)} />
          <Contact
            icon="bug-outline"
            label="Report a problem"
            onPress={() => Linking.openURL(`${REPO_URL}/issues`)}
          />
        </View>
      )}
    </Screen>
  );
}

function Contact({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const s = useStyles(makeStyles);
  const c = useTheme();
  return (
    <Pressable style={({ pressed }) => [s.contact, pressed && { opacity: 0.6 }]} onPress={onPress}>
      <View style={s.contactIcon}>
        <Ionicons name={icon} size={20} color="#FFFFFF" />
      </View>
      <Text style={s.contactLabel}>{t(label)}</Text>
      <Ionicons name="chevron-forward" size={18} color={c.text} />
    </Pressable>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    hero: { fontSize: 18, fontWeight: '700', color: c.text, textAlign: 'center' },
    faq: { borderBottomWidth: 1, borderBottomColor: c.divider, paddingBottom: 12 },
    faqRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    question: { flex: 1, fontSize: 15, fontWeight: '600', color: c.text },
    answer: { fontSize: 13, color: c.muted, marginTop: 8, lineHeight: 19 },
    contacts: { gap: 16 },
    contact: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    contactIcon: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    contactLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: c.text },
  });
