import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { HomeStackParamList, Location, PublicPlace } from '@/types';
import { apiClient, errorMessage } from '@services/api';
import { useLocationStore } from '@/store/locationStore';
import { AppHeader, Button, Card, Tag, SectionHeader } from '@/components';
import { colors, spacing, typography, radius } from '@/theme';
import { getCurrentLocation, requestLocationPermission } from '@/utils/geolocation';

type Props = NativeStackScreenProps<HomeStackParamList, 'SetAvailability'>;

const DURATION_OPTIONS: { hours: number; label: string; hint: string; icon: string }[] = [
  { hours: 1, label: 'Quick', hint: '1 hour', icon: 'lightning-bolt' },
  { hours: 2, label: 'Session', hint: '2 hours', icon: 'timer-outline' },
  { hours: 4, label: 'Afternoon', hint: '4 hours', icon: 'weather-sunny' },
  { hours: 8, label: 'All Day', hint: '8 hours', icon: 'coffee-outline' },
];

export default function SetAvailabilityScreen({ navigation }: Props) {
  const { isAvailable, currentLocation, beaconPlace, setAvailability, setUnavailable, isLoading } =
    useLocationStore();
  const setCurrentLocation = useLocationStore(s => s.setCurrentLocation);
  const [duration, setDuration] = useState(4);
  const [locating, setLocating] = useState(false);

  // Beacons sit at a public place near you, so anyone who quick matches with
  // you meets you somewhere public
  const [here, setHere] = useState<Location | null>(null);
  const [places, setPlaces] = useState<PublicPlace[] | null>(null);
  const [radiusMeters, setRadiusMeters] = useState(150);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [picked, setPicked] = useState<PublicPlace | null>(null);

  const findPlaces = useCallback(async () => {
    setLocating(true);
    setPlacesError(null);
    try {
      if (!(await requestLocationPermission())) {
        setPlacesError('Turn on location access so we can find public places around you.');
        return;
      }
      const location = await getCurrentLocation();
      setHere(location);
      setCurrentLocation(location);
      const response = await apiClient.getPublicPlaces(location.latitude, location.longitude);
      setPlaces(response.places);
      setRadiusMeters(response.radiusMeters);
      setPicked(current =>
        response.places.find(p => p.ref === current?.ref) ?? response.places[0] ?? null,
      );
    } catch (e: any) {
      setPlacesError(errorMessage(e, e?.message || 'Could not get your location'));
    } finally {
      setLocating(false);
    }
  }, [setCurrentLocation]);

  useEffect(() => {
    findPlaces();
  }, [findPlaces]);

  const goOffline = async () => {
    try {
      await setUnavailable();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to update availability');
    }
  };

  const dropBeacon = async () => {
    if (!here || !picked) {
      Alert.alert('Pick a public place', "Choose the cafe, park or other public place you're at.");
      return;
    }
    try {
      await setAvailability(here, picked, duration);
      Alert.alert('Beacon live!', `Nearby players can see you're up for a game at ${picked.name}.`);
    } catch (e: any) {
      Alert.alert("Couldn't go live", errorMessage(e, 'Please try again.'));
    }
  };

  const busy = isLoading || locating;
  const statusColor = isAvailable ? colors.primary : colors.textTertiary;

  return (
    <View style={styles.flex}>
      <AppHeader subtitle="Radar" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.container}>
        <Tag label="Park radar broadcast" icon="access-point" color={colors.primary} />
        <Text style={styles.title}>Drop Your Chess Beacon</Text>
        <Text style={styles.subtitle}>
          Signal nearby players that you'd like to meet up for a game.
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
                Status: {isAvailable ? 'Live Beacon Active' : 'Beacon Offline'}
              </Text>
              <Text style={[styles.statusSub, { color: statusColor }]}>
                {isAvailable ? 'Visible to nearby players' : 'Nobody can see you yet'}
              </Text>
            </View>
            <Tag label={isAvailable ? 'Online' : 'Offline'} dot color={statusColor} />
          </View>

          <View style={styles.locationRow}>
            <Icon name="map-marker-outline" size={20} color={colors.primary} />
            <View style={styles.flexFill}>
              <Text style={styles.locationLabel}>Broadcasting at</Text>
              <Text style={styles.locationValue} numberOfLines={1}>
                {isAvailable && beaconPlace ? beaconPlace : 'Not live yet'}
              </Text>
            </View>
          </View>

          <View style={styles.gps}>
            <Icon
              name={currentLocation ? 'crosshairs-gps' : 'crosshairs-question'}
              size={16}
              color={currentLocation ? colors.primary : colors.textTertiary}
            />
            <Text style={styles.gpsText}>
              {currentLocation
                ? `GPS Locked · ${currentLocation.latitude.toFixed(4)}°, ${currentLocation.longitude.toFixed(4)}°`
                : 'GPS will lock when you go live'}
            </Text>
          </View>
        </Card>

        <SectionHeader
          title="Where are you?"
          mono
          right={
            <TouchableOpacity onPress={findPlaces} disabled={locating} hitSlop={10}>
              <Text style={styles.changeText}>Refresh</Text>
            </TouchableOpacity>
          }
        />
        <Text style={styles.placesHint}>
          Beacons go up at public places, like a cafe, park or library within {radiusMeters} m of
          you. Whoever plays with you meets you there.
        </Text>
        {locating && !places ? (
          <ActivityIndicator color={colors.primary} style={styles.placesLoading} />
        ) : placesError ? (
          <Text style={styles.placesError}>{placesError}</Text>
        ) : places && places.length === 0 ? (
          <Text style={styles.placesError}>
            No public places within {radiusMeters} m. Head to a cafe, park or library, then tap
            Refresh.
          </Text>
        ) : (
          <View style={styles.places}>
            {(places ?? []).map(place => {
              const selected = picked?.ref === place.ref;
              return (
                <TouchableOpacity
                  key={place.ref}
                  activeOpacity={0.85}
                  onPress={() => setPicked(place)}
                  style={[styles.place, selected && styles.tileSelected]}>
                  <Icon
                    name={selected ? 'radiobox-marked' : 'radiobox-blank'}
                    size={20}
                    color={selected ? colors.primary : colors.textSecondary}
                  />
                  <View style={styles.flexFill}>
                    <Text style={[styles.placeName, selected && { color: colors.primary }]} numberOfLines={1}>
                      {place.name}
                    </Text>
                    <Text style={styles.tileHint}>
                      {place.kind} · {place.distanceMeters} m
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <SectionHeader
          title="Stay visible for"
          mono
          right={<Text style={styles.hint}>Auto-expires</Text>}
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
                  {opt.label}
                </Text>
                <Text style={styles.tileHint}>{opt.hint}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Button
          title={isAvailable ? 'Update Beacon' : 'Drop Beacon'}
          icon="broadcast"
          size="lg"
          onPress={dropBeacon}
          loading={busy}
          disabled={!picked}
          style={styles.cta}
        />
        {isAvailable && (
          <Button
            title="Go Offline"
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
  placesHint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.sm },
  placesLoading: { marginVertical: spacing.md },
  placesError: { ...typography.caption, color: colors.warning, marginBottom: spacing.lg },
  places: { marginBottom: spacing.lg },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: spacing.sm,
  },
  placeName: { ...typography.bodyBold, fontWeight: '800', color: colors.textPrimary },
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
