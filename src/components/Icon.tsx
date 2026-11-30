import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type IconName = keyof typeof Ionicons.glyphMap;

/** Иконки хранятся в базе строкой — проверяем, что такая иконка существует */
export function safeIcon(name: string, fallback: IconName = 'pricetag-outline'): IconName {
  return name in Ionicons.glyphMap ? (name as IconName) : fallback;
}

export const CATEGORY_ICONS: IconName[] = [
  'restaurant-outline',
  'basket-outline',
  'cart-outline',
  'bus-outline',
  'car-outline',
  'home-outline',
  'medkit-outline',
  'game-controller-outline',
  'gift-outline',
  'shirt-outline',
  'school-outline',
  'airplane-outline',
  'fitness-outline',
  'paw-outline',
  'phone-portrait-outline',
  'flash-outline',
  'briefcase-outline',
  'laptop-outline',
  'cash-outline',
  'trending-up-outline',
  'heart-outline',
  'flag-outline',
  'car-sport-outline',
  'cafe-outline',
  'film-outline',
  'ellipsis-horizontal-circle-outline',
];

interface Props {
  name: string;
  color: string;
  size?: number;
  rounded?: number;
  style?: StyleProp<ViewStyle>;
}

/** Цветной квадрат с иконкой — для операций, категорий и целей */
export function CategoryIcon({ name, color, size = 44, rounded = 16, style }: Props) {
  return (
    <View
      style={[
        styles.box,
        { width: size, height: size, borderRadius: rounded, backgroundColor: color },
        style,
      ]}
    >
      <Ionicons name={safeIcon(name)} size={Math.round(size * 0.5)} color="#FFFFFF" />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});
