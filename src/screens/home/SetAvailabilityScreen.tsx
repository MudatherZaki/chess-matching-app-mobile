import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, TouchableOpacity } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { HomeStackParamList } from '@/types';
import { useLocationStore } from '@/store/locationStore';
import { AppHeader, Button, Card, Tag, SectionHeader, SafetyNote } from '@/components';
import { colors, spacing, typography, radius } from '@/theme';
import { getCurrentLocation, requestLocationPermission } from '@/utils/geolocation';
import { t } from '@/i18n';

type Props = NativeStackScreenProps<HomeStackParamList, 'SetAvailability'>;

const DURATION_OPTIONS: { hours: number; labelKey: string; icon: string }[] = [
  { hours: 1, labelKey: 'beacon.duration.quick', icon: 'lightning-bolt' },
  { hours: 2, labelKey: 'beacon.duration.session', icon: 'timer-outline' },
  { hours: 4, labelKey: 'beacon.duration.afternoon', icon: 'weather-sunny' },
  { hours: 8, labelKey: 'beacon.duration.allDay', icon: 'coffee-outline' },
];

export default function SetAvailabilityScreen({ navigation }: Props) {
  const { isAvailable, currentLocation, setAvailability, setUnavailable, isLoading } =
    useLocationStore();
  const [duration, setDuration] = useState(4);
  const [locating, setLocating] = useState(false);

  const goOffline = async () => {
    try {
      await setUnavailable();
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('errors.updateAvailability'));
    }
  };

  const dropBeacon = async () => {
    setLocating(true);
    try {
      const granted = await requestLocationPermission();
      if (!granted) {
        Alert.alert(t('beacon.locationNeeded'), t('beacon.enableLocation'));
        return;
      }
      const location = await getCurrentLocation();
      await setAvailability(location, duration);
      Alert.alert(t('beacon.liveTitle'), t('beacon.liveBody'));
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('errors.noLocation'));
    } finally {
      setLocating(false);
    }
  };

  const busy = isLoading || locating;
  const statusColor = isAvailable ? colors.primary : colors.textTertiary;

  return (
    <View style={styles.flex}>
      <AppHeader subtitle={t('radar.radar')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.container}>
        <Tag label={t('beacon.tag')} icon="access-point" color={colors.primary} />
        <Text style={styles.title}>{t('beacon.title')}</Text>
        <Text style={styles.subtitle}>
          {t('beacon.subtitle')}
        </Text>

        <Card style={styles.statusCard} accent={isAvailable ? colors.primary : undefined}>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusIcon,
                { borderColor: statusColor + '66', backgroundColor: statusColor + '1A' },
              ]}>
              <Icon
                name={isAvailable ? 'broadcast' : 'broadcast-off'}
                size={24}
                color={statusColor}
              />
            </View>
            <View style={styles.flexFill}>
              <Text style={styles.statusTitle}>
                {isAvailable ? t('beacon.statusLive') : t('beacon.statusOffline')}
              </Text>
              <Text style={[styles.statusSub, { color: statusColor }]}>
                {isAvailable ? t('beacon.visible') : t('beacon.invisible')}
              </Text>
            </View>
            <Tag label={isAvailable ? t('beacon.online') : t('header.offline')} dot color={statusColor} />
          </View>

          <View style={styles.locationRow}>
            <Icon name="map-marker-outline" size={20} color={colors.primary} />
            <View style={styles.flexFill}>
              <Text style={styles.locationLabel}>{t('beacon.broadcastingAt')}</Text>
              <Text style={styles.locationValue} numberOfLines={1}>
                {currentLocation?.address ||
                  (currentLocation ? t('beacon.currentSpot') : t('beacon.locationNotSet'))}
              </Text>
            </View>
            <TouchableOpacity
              onPress={dropBeacon}
              disabled={busy || !isAvailable}
              style={[styles.changeButton, !isAvailable && styles.hidden]}>
              <Text style={styles.changeText}>{t('common.refresh')}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.gps}>
            <Icon
              name={currentLocation ? 'crosshairs-gps' : 'crosshairs-question'}
              size={16}
              color={currentLocation ? colors.primary : colors.textTertiary}
            />
            <Text style={styles.gpsText}>
              {currentLocation
                ? t('beacon.gpsLocked', {
                    coords: `${currentLocation.latitude.toFixed(4)}°, ${currentLocation.longitude.toFixed(4)}°`,
                  })
                : t('beacon.gpsPending')}
            </Text>
          </View>
        </Card>

        <SectionHeader
          title={t('beacon.stayVisible')}
          mono
          right={<Text style={styles.hint}>{t('beacon.autoExpires')}</Text>}
        />
        <View style={styles.grid}>
          {DURATION_OPTIONS.map(opt => {
            const selected = duration === opt.hours;
            return (
              <TouchableOpacity
                key={opt.hours}
                activeOpacity={0.85}
                onPress={() => setDuration(opt.hours)}
                style={[styles.tile, selected && styles.tileSelected]}>
                {selected && <View style={styles.tileDot} />}
                <Icon
                  name={opt.icon}
                  size={20}
                  color={selected ? colors.primary : colors.textSecondary}
                />
                <Text style={[styles.tileTitle, selected && { color: colors.primary }]}>
                  {t(opt.labelKey)}
                </Text>
                <Text style={styles.tileHint}>{t('common.hours', { count: opt.hours })}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <SafetyNote style={styles.safety} />
        <Button
          title={isAvailable ? t('beacon.update') : t('beacon.drop')}
          icon="broadcast"
          size="lg"
          onPress={dropBeacon}
          loading={busy}
          style={styles.cta}
        />
        {isAvailable && (
          <Button
            title={t('beacon.goOffline')}
            icon="power"
            variant="dark"
            onPress={goOffline}
            disabled={busy}
            style={styles.offline}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  flexFill: { flex: 1, marginLeft: spacing.sm + 4 },
  hidden: { opacity: 0 },
  safety: { marginTop: spacing.lg, marginBottom: 0 },
  container: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  title: { ...typography.display, color: colors.textPrimary, marginTop: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  statusCard: { marginTop: spacing.lg, marginBottom: spacing.lg },
  statusRow: { flexDirection: 'row', alignItems: 'center' },
  statusIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusTitle: { ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  statusSub: { ...typography.caption, fontWeight: '600', marginTop: 2 },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: 12,
    marginTop: spacing.md,
  },
  locationLabel: { ...typography.small, color: colors.textSecondary },
  locationValue: { ...typography.bodyBold, fontWeight: '800', color: colors.textPrimary },
  changeButton: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  changeText: { ...typography.label, fontSize: 10, color: colors.textPrimary },
  gps: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingVertical: 10,
    marginTop: spacing.sm + 4,
  },
  gpsText: { ...typography.label, fontSize: 11, textTransform: 'none', color: colors.textPrimary, marginLeft: 8 },
  hint: { ...typography.caption, color: colors.secondary },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  tile: {
    width: '48.5%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.borderLight,
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
  },
  tileSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  tileDot: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  tileTitle: { ...typography.h3, fontWeight: '800', color: colors.textPrimary, marginTop: spacing.sm },
  tileHint: { ...typography.label, fontSize: 11, textTransform: 'none', color: colors.textSecondary, marginTop: 2 },
  cta: { marginTop: spacing.md },
  offline: { marginTop: spacing.sm + 2 },
});
