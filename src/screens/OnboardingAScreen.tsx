import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { t } from '../i18n';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { useApp } from '../context/AppContext';

export const OnboardingAScreen: React.FC = () => {
  const router = useRouter();
  useApp();

  const handleNextPress = () => {
    router.push('/onboarding-2');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <View style={styles.topSection}>
        <View style={styles.langRow}>
          <LanguageSwitch />
        </View>
        <Text style={styles.headerTitle}>
          {t('Welcome To\nExpense Manager')}
        </Text>
      </View>

      <View style={styles.bottomCard}>
        <View style={styles.illustrationWrapper}>
          <View style={styles.circleBackdrop}>
            <MaterialCommunityIcons name="hand-coin" size={96} color="#00D09E" />
          </View>
        </View>

        <View style={styles.footerAction}>
          <TouchableOpacity
            style={styles.nextButton}
            activeOpacity={0.7}
            onPress={handleNextPress}
          >
            <Text style={styles.nextText}>{t('Next')}</Text>
          </TouchableOpacity>

          <View style={styles.paginationDots}>
            <View style={[styles.dot, styles.activeDot]} />
            <View style={[styles.dot, styles.inactiveDot]} />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  langRow: { position: 'absolute', top: 8, right: 20 },
  container: {
    flex: 1,
    backgroundColor: '#00D09E',
  },
  topSection: {
    flex: 0.38,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0E3E3E',
    textAlign: 'center',
    lineHeight: 38,
    letterSpacing: -0.3,
  },
  bottomCard: {
    flex: 0.62,
    backgroundColor: '#F1FFF3',
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 44,
    paddingBottom: 48,
    paddingHorizontal: 24,
  },
  illustrationWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  circleBackdrop: {
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: '#DFF7E2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerAction: {
    width: '100%',
    alignItems: 'center',
    gap: 16,
  },
  nextButton: {
    paddingVertical: 10,
    paddingHorizontal: 32,
  },
  nextText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0E3E3E',
  },
  paginationDots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  activeDot: {
    backgroundColor: '#00D09E',
  },
  inactiveDot: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: '#00D09E',
  },
});