import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { colors, radius, spacing, typography } from '@/theme';

export const SAFETY_TEXT =
  'For your safety, meet in a public place, like a cafe, park or library.';

/**
 * Reminder shown wherever you agree to meet someone: accepting or sending a
 * quick match, asking to join a gathering, letting someone in, or hosting.
 */
export default function SafetyNote({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.note, style]}>
      <Icon name="shield-check-outline" size={16} color={colors.warning} />
      <Text style={styles.text}>{SAFETY_TEXT}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.warningLight,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: spacing.md,
  },
  text: { ...typography.caption, color: colors.textPrimary, marginLeft: spacing.sm, flex: 1 },
});
