import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Button from './Button';
import { DialogHost, dismissTopDialog } from './AppDialog';
import Input from './Input';
import Slider from './Slider';
import { Chip } from './UI';
import { colors, radius, spacing, typography } from '@/theme';
import { RADIUS_OPTIONS_KM } from '@/store/locationStore';
import {
  MAX_RADIUS_KM,
  MIN_RADIUS_KM,
  formatKm,
  positionToRadius,
  radiusToPosition,
} from '@/utils/radius';
import { t } from '@/i18n';

/**
 * How far to look for players and gatherings: drag the slider (1 to
 * 1,000 km), tap a common distance, or type an exact number.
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
  const [draft, setDraft] = useState(value);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setDraft(value);
      setTyped('');
      setError(null);
    }
  }, [visible, value]);

  const pick = (km: number) => {
    setDraft(km);
    setTyped('');
    setError(null);
  };

  const onType = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    setTyped(digits);
    const km = Number(digits);
    if (!digits) {
      setError(null);
    } else if (km < MIN_RADIUS_KM || km > MAX_RADIUS_KM) {
      setError(t('radius.rangeError', { min: MIN_RADIUS_KM, max: formatKm(MAX_RADIUS_KM) }));
    } else {
      setError(null);
      setDraft(km);
    }
  };

  const apply = () => {
    if (error) return;
    onChange(draft);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => dismissTopDialog() || onClose()}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <Text style={styles.title}>{t('radius.title')}</Text>
          <Text style={styles.sub}>{t('radius.explain')}</Text>

          <Text style={styles.value}>{formatKm(draft)}</Text>
          <Slider
            position={radiusToPosition(draft)}
            onChange={p => pick(positionToRadius(p))}
          />
          <View style={styles.ends}>
            <Text style={styles.end}>{formatKm(MIN_RADIUS_KM)}</Text>
            <Text style={styles.end}>{formatKm(MAX_RADIUS_KM)}</Text>
          </View>

          <View style={styles.chips}>
            {RADIUS_OPTIONS_KM.map(km => (
              <View key={km} style={styles.chip}>
                <Chip label={formatKm(km)} active={draft === km} onPress={() => pick(km)} />
              </View>
            ))}
          </View>

          <Input
            label={t('radius.custom')}
            placeholder={t('radius.placeholder', { min: MIN_RADIUS_KM, max: MAX_RADIUS_KM })}
            keyboardType="number-pad"
            value={typed}
            onChangeText={onType}
            onSubmitEditing={apply}
            returnKeyType="done"
            maxLength={4}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button
            title={t('radius.use', { distance: formatKm(draft) })}
            onPress={apply}
            disabled={!!error}
            style={styles.apply}
          />
        </View>
        <DialogHost />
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
  sub: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  value: {
    ...typography.display,
    color: colors.primary,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.md },
  end: { ...typography.small, color: colors.textTertiary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
  chip: { marginRight: spacing.sm, marginBottom: spacing.sm },
  error: { ...typography.caption, color: colors.danger, marginTop: -spacing.xs, marginBottom: spacing.sm },
  apply: { marginTop: spacing.xs },
});
