import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { IconTile } from './UI';
import { colors, radius, spacing, typography } from '@/theme';
import { t } from '@/i18n';

// Matches the server's per-person limit
export const MAX_BOARDS = 20;

export const boardsLabel = (n: number) => t('common.boards', { count: n });
export const playersLabel = (n: number) => t('common.players', { count: n });

/**
 * "How many boards are you bringing?" with minus and plus buttons. Boards
 * belong to a gathering, not a profile: you might have one on you today and
 * not tomorrow.
 */
export default function BoardStepper({
  value,
  onChange,
  title,
  subtitle,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  title?: string;
  subtitle?: string;
  disabled?: boolean;
}) {
  const color = value > 0 ? colors.primary : colors.textTertiary;
  return (
    <View style={styles.row}>
      <IconTile icon="checkerboard" color={color} />
      <View style={styles.info}>
        <Text style={styles.title}>{title ?? t('boards.bringingTitle')}</Text>
        <Text style={styles.sub}>{subtitle ?? t('boards.bringingSub')}</Text>
      </View>
      <StepButton
        icon="minus"
        label={t('boards.fewer')}
        onPress={() => onChange(value - 1)}
        disabled={disabled || value <= 0}
      />
      <Text style={[styles.value, { color }]} accessibilityLabel={boardsLabel(value)}>
        {value}
      </Text>
      <StepButton
        icon="plus"
        label={t('boards.more')}
        onPress={() => onChange(value + 1)}
        disabled={disabled || value >= MAX_BOARDS}
      />
    </View>
  );
}

function StepButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      activeOpacity={0.75}
      style={[styles.step, disabled && styles.disabled]}>
      <Icon name={icon} size={18} color={colors.textPrimary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  info: { flex: 1, marginHorizontal: spacing.md },
  title: { ...typography.bodyBold, color: colors.textPrimary },
  sub: { ...typography.small, color: colors.textSecondary, marginTop: 2 },
  step: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  value: {
    ...typography.h3,
    minWidth: 32,
    textAlign: 'center',
  },
});
