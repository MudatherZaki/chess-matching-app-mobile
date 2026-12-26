import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { GatheringsStackParamList } from '@/types';
import { useGatheringStore } from '@/store/gatheringStore';
import { useLocationStore } from '@/store/locationStore';
import { BoardStepper, Button, Card, Chip, Input, SafetyNote, SectionHeader } from '@/components';
import { colors, radius, spacing, typography } from '@/theme';
import { getCurrentLocation, requestLocationPermission } from '@/utils/geolocation';
import { timeUtils } from '@/utils';
import { t } from '@/i18n';
import { showAlert, showError } from '@/components/AppDialog';

type Props = NativeStackScreenProps<GatheringsStackParamList, 'CreateGathering'>;

const START_OPTIONS = [
  { labelKey: 'create.startNow', minutes: 0 },
  { labelKey: 'create.startIn30', minutes: 30 },
  { labelKey: 'create.startIn1h', minutes: 60 },
  { labelKey: 'create.startIn2h', minutes: 120 },
];

const DURATION_OPTIONS = [1, 2, 3, 4];

export default function CreateGatheringScreen({ navigation }: Props) {
  const createGathering = useGatheringStore(s => s.createGathering);
  const currentLocation = useLocationStore(s => s.currentLocation);
  const setCurrentLocation = useLocationStore(s => s.setCurrentLocation);

  const [venueName, setVenueName] = useState('');
  const [note, setNote] = useState('');
  const [pin, setPin] = useState(
    currentLocation ?? { latitude: 30.0444, longitude: 31.2357 },
  );
  const [startIn, setStartIn] = useState(0);
  const [hours, setHours] = useState(2);
  const [boards, setBoards] = useState(0);
  const [saving, setSaving] = useState(false);

  // Start the pin where you are now (the last known spot may be old); you can
  // then drag or tap to move it
  useEffect(() => {
    (async () => {
      if (await requestLocationPermission()) {
        try {
          const here = await getCurrentLocation();
          setPin(here);
          setCurrentLocation(here);
        } catch {
          // keep the last known or default pin
        }
      }
    })();
  }, [setCurrentLocation]);

  const startsAt = new Date(Date.now() + startIn * 60_000);
  const endsAt = new Date(startsAt.getTime() + hours * 3_600_000);

  const handleCreate = async () => {
    if (!venueName.trim()) {
      showAlert(t('create.whereTitle'), t('create.whereBody'), undefined, { icon: 'map-marker-question-outline' });
      return;
    }
    setSaving(true);
    try {
      const gathering = await createGathering({
        venueName: venueName.trim(),
        latitude: pin.latitude,
        longitude: pin.longitude,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        note: note.trim() || undefined,
        boardCount: boards,
      });
      navigation.replace('GatheringDetail', { gatheringId: gathering.id });
    } catch (e: any) {
      showError(t('create.couldntCreate'), e?.response?.data?.message || t('common.tryAgain'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Input
        label={t('create.venue')}
        icon="place"
        placeholder={t('create.venuePlaceholder')}
        value={venueName}
        onChangeText={setVenueName}
        maxLength={120}
      />

      <SafetyNote />
      <SectionHeader title={t('create.spotOnMap')} icon="map-marker-outline" />
      <Text style={styles.hint}>
        {t('create.pinHint')}
      </Text>
      <View style={styles.mapWrap}>
        <MapView
          provider={PROVIDER_DEFAULT}
          style={styles.map}
          region={{ ...pin, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
          showsUserLocation
          onPress={e => setPin(e.nativeEvent.coordinate)}>
          <Marker
            coordinate={pin}
            draggable
            onDragEnd={e => setPin(e.nativeEvent.coordinate)}
            pinColor={colors.primary}
          />
        </MapView>
      </View>

      <SectionHeader title={t('create.starts')} icon="clock-outline" />
      <View style={styles.chips}>
        {START_OPTIONS.map(o => (
          <Chip key={o.labelKey} label={t(o.labelKey)} active={startIn === o.minutes} onPress={() => setStartIn(o.minutes)} />
        ))}
      </View>

      <SectionHeader title={t('create.howLong')} icon="timer-sand" />
      <View style={styles.chips}>
        {DURATION_OPTIONS.map(h => (
          <Chip key={h} label={t('common.hoursShort', { h })} active={hours === h} onPress={() => setHours(h)} />
        ))}
      </View>
      <Text style={styles.hint}>
        {t('create.windowHint', {
          start: timeUtils.formatTime(startsAt),
          end: timeUtils.formatTime(endsAt),
        })}
      </Text>

      <Card style={styles.boards}>
        <BoardStepper value={boards} onChange={setBoards} />
      </Card>

      <Input
        label={t('create.noteLabel')}
        placeholder={t('create.notePlaceholder')}
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={500}
        style={styles.noteInput}
      />

      <Card style={styles.summary}>
        <Text style={styles.summaryText}>
          {t('create.summary')}
        </Text>
      </Card>

      <Button title={t('create.submit')} icon="account-group" loading={saving} onPress={handleCreate} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  hint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.sm },
  mapWrap: {
    height: 220,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  map: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  boards: { marginBottom: spacing.lg },
  noteInput: { minHeight: 70, textAlignVertical: 'top' },
  summary: { marginVertical: spacing.md },
  summaryText: { ...typography.caption, color: colors.textSecondary },
});
