import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Button from './Button';
import Input from './Input';
import { Chip } from './UI';
import { colors, radius, spacing, typography } from '@/theme';
import { MAX_RADIUS_KM, RADIUS_OPTIONS_KM } from '@/store/locationStore';
import { t } from '@/i18n';

/**
 * How far to look for players and gatherings: a few common distances, or
 * type your own (whole km, up to MAX_RADIUS_KM).
 */
export default function RadiusPicker({
  visible,
  value,
  onChange,
  onClose,
}: {
  visible: boolean;
  value: number;
  onChange: (km: number) => void;
  onClose: () => void;
}) {
  const [custom, setCustom] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setCustom(RADIUS_OPTIONS_KM.includes(value as any) ? '' : String(value));
      setError(null);
    }
  }, [visible, value]);

  const pick = (km: number) => {
    onChange(km);
    onClose();
  };

  const applyCustom = () => {
    const km = Math.round(Number(custom.replace(',', '.')));
    if (!Number.isFinite(km) || km < 1 || km > MAX_RADIUS_KM) {
      setError(t('radius.rangeError', { max: MAX_RADIUS_KM }));
      return;
    }
    pick(km);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <Text style={styles.title}>{t('radius.title')}</Text>
          <Text style={styles.sub}>
            {t('radius.explain', { km: value, across: value * 2 })}
          </Text>
          <View style={styles.chips}>
            {RADIUS_OPTIONS_KM.map(km => (
              <View key={km} style={styles.chip}>
                <Chip label={t('common.km', { km })} active={value === km} onPress={() => pick(km)} />
              </View>
            ))}
          </View>
          <Input
            label={t('radius.custom')}
            placeholder={t('radius.placeholder', { max: MAX_RADIUS_KM })}
            keyboardType="number-pad"
            value={custom}
            onChangeText={text => {
              setCustom(text.replace(/[^0-9]/g, ''));
              setError(null);
            }}
            onSubmitEditing={applyCustom}
            returnKeyType="done"
            maxLength={3}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button title={t('radius.use')} onPress={applyCustom} disabled={!custom} style={styles.apply} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: spacing.lg, backgroundColor: colors.overlay },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  title: { ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  sub: { ...typography.caption, color: colors.textSecondary, marginTop: 4, marginBottom: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  chip: { marginRight: spacing.sm, marginBottom: spacing.sm },
  error: { ...typography.caption, color: colors.danger, marginTop: -spacing.xs, marginBottom: spacing.sm },
  apply: { marginTop: spacing.xs },
});
