import React, { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Animated,
  Easing,
} from 'react-native';
import MapView, { Marker, Circle, PROVIDER_DEFAULT } from 'react-native-maps';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { PlayStackParamList, Location, NearbyUser } from '@/types';
import { useLocationStore, locateMe } from '@/store/locationStore';
import { useQuickMatchStore } from '@/store/quickMatchStore';
import {
  UserCard,
  EmptyState,
  LoadingSpinner,
  SegmentedControl,
  SendQuickMatchSheet,
  OutgoingQuickMatchCard,
  RadiusPicker,
  TourTarget,
} from '@/components';
import { formatKm } from '@/utils/radius';
import { colors, spacing, typography, radius } from '@/theme';
import { formatDistance } from '@/utils/geolocation';
import { flipIcon, t } from '@/i18n';
import { showAlert, showError } from '@/components/AppDialog';

type Props = {
  navigation: NativeStackNavigationProp<PlayStackParamList, 'Play'>;
  /** Shown under the players in the list view (the nearby gatherings) */
  footer?: ReactNode;
  /** Called on pull-to-refresh, so the rest of the page reloads too */
  onRefresh?: () => void;
};

// No filters on purpose: ratings are shown, never used to hide anyone. Boards
// belong to gatherings now, so the board filter sits with the gatherings below.
type View_ = 'list' | 'radar';

// Alternate card accents like the design (green, cyan, green, ...)
const ACCENTS = [colors.primary, colors.secondary];

/**
 * The Radar part of Play > Nearby: ready players around you as a list or a
 * map, with quick match. The nearby gatherings come below the list.
 */
export default function RadarSection({ navigation, footer, onRefresh }: Props) {
  const {
    isAvailable,
    currentLocation,
    getNearbyUsers,
    isLoading,
    error,
    searchRadiusKm,
    setSearchRadius,
    lastBeaconChange,
  } = useLocationStore();
  const { outgoing, send, cancel, lastResolved, clearLastResolved } = useQuickMatchStore();
  const [players, setPlayers] = useState<NearbyUser[]>([]);
  const [view, setView] = useState<View_>('list');
  const [center, setCenter] = useState(currentLocation ?? { latitude: 30.0444, longitude: 31.2357 });
  const [playWith, setPlayWith] = useState<NearbyUser | null>(null);

  const loadNearby = useCallback(async () => {
    try {
      const here = await locateMe();
      // The map opens on you
      if (here) setCenter({ latitude: here.latitude, longitude: here.longitude });
      const { users, center: searchedFrom } = await getNearbyUsers(searchRadiusKm, here);
      if (!here && searchedFrom) setCenter(searchedFrom);
      setPlayers(users);
    } catch {
      // handled via store error state
    }
  }, [getNearbyUsers, searchRadiusKm]);

  useEffect(() => {
    loadNearby();
  }, [loadNearby]);

  // Live beacon list: drop people the moment their beacon goes off, and look
  // again when someone goes live (a short wait groups bursts of changes)
  useEffect(() => {
    if (!lastBeaconChange) return;
    if (!lastBeaconChange.isAvailable) {
      setPlayers(current => current.filter(p => p.id !== lastBeaconChange.userId));
      return;
    }
    const timer = setTimeout(loadNearby, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastBeaconChange]);

  // Tell the sender how their quick match ended (accepting opens the gathering)
  useEffect(() => {
    if (!lastResolved || lastResolved.status === 'accepted') return;
    const who = lastResolved.username ? `@${lastResolved.username}` : t('quickMatch.they');
    const message =
      lastResolved.status === 'declined'
        ? t('quickMatch.declined', { who })
        : lastResolved.status === 'expired'
        ? t('quickMatch.expired', { who })
        : t('quickMatch.unavailable', { who });
    clearLastResolved();
    showAlert(t('quickMatch.noMatch'), message, undefined, { icon: 'timer-sand-complete' });
  }, [lastResolved, clearLastResolved]);

  const position = useCallback(async () => {
    const here = await locateMe();
    if (!here) throw new Error(t('quickMatch.needLocation'));
    return here;
  }, []);

  const sendQuickMatch = useCallback(
    (player: NearbyUser, boards: number, at: Location) => send(player.id, boards, at),
    [send],
  );

  const cancelQuickMatch = () => {
    cancel().catch(() => showError(t('common.error'), t('quickMatch.couldntCancel')));
  };

  const sorted = useMemo(
    () => [...players].sort((a, b) => a.distanceKm - b.distanceKm),
    [players],
  );


  const [pickingRadius, setPickingRadius] = useState(false);

  const controls = (
    <View>
      <View style={styles.locationRow}>
        <TourTarget id="radar.radius" style={styles.pillSpot}>
        <TouchableOpacity style={styles.locationPill} onPress={() => setPickingRadius(true)} activeOpacity={0.8}>
          <Icon name="map-marker-outline" size={18} color={colors.primary} />
          <Text style={styles.locationText} numberOfLines={1}>
            {currentLocation?.address || t('radar.yourArea')}
          </Text>
          <Text style={styles.locationRadius}>• {formatKm(searchRadiusKm)}</Text>
          <Icon name="chevron-down" size={18} color={colors.textSecondary} />
        </TouchableOpacity>
        </TourTarget>
        <View style={styles.activePill}>
          <View style={styles.activeDot} />
          <Text style={styles.activeText}>{t('radar.active', { count: players.length })}</Text>
        </View>
      </View>

      <View style={styles.filterRow}>
        <SegmentedControl
          options={[
            { value: 'list', label: t('radar.list'), icon: 'format-list-bulleted' },
            { value: 'radar', label: t('radar.radar'), icon: 'radar' },
          ]}
          value={view}
          onChange={setView}
          style={styles.viewToggle}
        />
      </View>
    </View>
  );

  const hero = (
    <>
      <TourTarget id="radar.beacon">
        <ScanCard
          players={sorted}
          isAvailable={isAvailable}
          onPress={() => navigation.navigate('SetAvailability')}
        />
      </TourTarget>
      {outgoing ? <OutgoingQuickMatchCard request={outgoing} onCancel={cancelQuickMatch} /> : null}
    </>
  );

  return (
    <View style={styles.flex}>
      {view === 'radar' ? (
        <View style={styles.flex}>
          <View style={styles.padded}>{controls}</View>
          <View style={styles.mapWrap}>
            <MapView
              provider={PROVIDER_DEFAULT}
              style={styles.map}
              customMapStyle={DARK_MAP_STYLE}
              userInterfaceStyle="dark"
              showsUserLocation
              region={{
                ...center,
                latitudeDelta: (searchRadiusKm * 2.6) / 111,
                longitudeDelta: (searchRadiusKm * 2.6) / 111,
              }}>
              <Circle
                center={center}
                radius={searchRadiusKm * 1000}
                strokeColor={colors.primary}
                fillColor="rgba(31, 242, 138, 0.08)"
                strokeWidth={1.5}
              />
              {currentLocation ? null : (
                <Marker coordinate={center} title={t('radar.you')} pinColor={colors.primary} />
              )}
            </MapView>
            <View style={styles.mapNote}>
              <Icon name="shield-lock-outline" size={14} color={colors.secondary} />
              <Text style={styles.mapNoteText}>
                {t('radar.mapPrivacy')}
              </Text>
            </View>
          </View>
        </View>
      ) : isLoading && players.length === 0 ? (
        <>
          <View style={styles.padded}>{controls}</View>
          <LoadingSpinner message={t('radar.scanning')} />
        </>
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              onRefresh={() => {
                loadNearby();
                onRefresh?.();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
              progressBackgroundColor={colors.surface}
            />
          }
          ListHeaderComponent={
            <>
              {controls}
              {hero}
              <View style={styles.listTitleRow}>
                <Text style={styles.listTitle}>{t('radar.playersNearby')}</Text>
                <Text style={styles.listSort}>{t('radar.sortedByDistance')}</Text>
              </View>
            </>
          }
          renderItem={({ item, index }) => (
            <UserCard
              user={item}
              accent={ACCENTS[index % ACCENTS.length]}
              onPress={() => navigation.navigate('UserProfile', { userId: item.id, player: item })}
              onPlay={outgoing ? undefined : () => setPlayWith(item)}
              playTourTarget={index === 0 ? 'radar.play' : undefined}
            />
          )}
          ListFooterComponent={footer ? <>{footer}</> : null}
          ListEmptyComponent={
            error && players.length === 0 ? (
              <EmptyState icon="location-off" title={t('radar.couldntLook')} subtitle={error} />
            ) : (
              <EmptyState
                icon="explore-off"
                title={t('radar.nobodyTitle')}
                subtitle={t('radar.nobodySub')}
              />
            )
          }
        />
      )}

      <RadiusPicker
        visible={pickingRadius}
        value={searchRadiusKm}
        onChange={setSearchRadius}
        onClose={() => setPickingRadius(false)}
      />
      <SendQuickMatchSheet
        player={playWith}
        getPosition={position}
        onSend={sendQuickMatch}
        onClose={() => setPlayWith(null)}
      />
    </View>
  );
}

function ScanCard({
  players,
  isAvailable,
  onPress,
}: {
  players: NearbyUser[];
  isAvailable: boolean;
  onPress: () => void;
}) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 2200,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const avgKm = players.length
    ? players.reduce((sum, p) => sum + p.distanceKm, 0) / players.length
    : 0;

  const title =
    players.length === 0
      ? t('radar.quiet')
      : players.length >= 5
      ? t('radar.plenty')
      : t('radar.nearbyCount', { count: players.length });

  return (
    <TouchableOpacity style={styles.scan} activeOpacity={0.85} onPress={onPress}>
      {/* Radar rings */}
      <View style={styles.rings} pointerEvents="none">
        {[150, 110, 70].map(size => (
          <View
            key={size}
            style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }]}
          />
        ))}
        <Animated.View
          style={[
            styles.pulse,
            {
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 2.2] }) }],
            },
          ]}
        />
      </View>

      <View style={styles.scanLabelRow}>
        <Icon name="access-point" size={14} color={colors.primary} />
        <Text style={styles.scanLabel}>{t('radar.liveScan')}</Text>
      </View>

      <View style={styles.scanBody}>
        <View style={styles.flexFill}>
          <Text style={styles.scanTitle}>{title}</Text>
          <Text style={styles.scanSub} numberOfLines={2}>
            {players.length === 0
              ? t('radar.noOneBroadcasting')
              : t('radar.closest', { distance: formatDistance(players[0].distanceKm) })}
          </Text>
        </View>
        {players.length > 0 && (
          <View style={styles.scanStat}>
            <Text style={styles.scanStatValue}>{formatDistance(avgKm)}</Text>
            <Text style={styles.scanStatLabel}>{t('radar.avgDistance')}</Text>
          </View>
        )}
      </View>

      {!isAvailable && (
        <View style={styles.beaconCta}>
          <Icon name="broadcast" size={16} color={colors.textInverse} />
          <Text style={styles.beaconCtaText}>{t('radar.dropBeacon')}</Text>
          <Icon name={flipIcon('arrow-right')} size={16} color={colors.textInverse} />
        </View>
      )}
    </TouchableOpacity>
  );
}

const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#12181f' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#6b7785' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0a0e13' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#161d25' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#10261b' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1f2830' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#27323d' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0b1a24' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  flexFill: { flex: 1 },
  padded: { paddingHorizontal: spacing.md },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm + 4,
  },
  pillSpot: { flex: 1 },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginRight: spacing.sm,
  },
  locationText: {
    ...typography.bodyBold,
    fontWeight: '800',
    color: colors.textPrimary,
    marginLeft: 6,
    flexShrink: 1,
  },
  locationRadius: {
    ...typography.caption,
    color: colors.textSecondary,
    marginHorizontal: 6,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.primary + '55',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginRight: 6,
  },
  activeText: { ...typography.label, fontSize: 10, color: colors.primary },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  viewToggle: { width: 170, marginRight: spacing.sm },
  scan: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primary + '33',
    padding: spacing.md,
    marginBottom: spacing.lg,
    overflow: 'hidden',
  },
  rings: {
    position: 'absolute',
    right: -20,
    top: -10,
    width: 170,
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: colors.primary + '22',
  },
  pulse: {
    position: 'absolute',
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: colors.primary,
  },
  scanLabelRow: { flexDirection: 'row', alignItems: 'center' },
  scanLabel: { ...typography.label, fontSize: 10, color: colors.primary, marginLeft: 6 },
  scanBody: { flexDirection: 'row', alignItems: 'flex-end', marginTop: spacing.xs },
  scanTitle: { ...typography.h2, fontWeight: '800', color: colors.textPrimary },
  scanSub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  scanStat: { alignItems: 'center', marginLeft: spacing.md },
  scanStatValue: {
    ...typography.label,
    fontSize: 22,
    letterSpacing: 0,
    textTransform: 'none',
    color: colors.primary,
  },
  scanStatLabel: { ...typography.small, color: colors.textSecondary },
  beaconCta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: spacing.md,
  },
  beaconCtaText: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.textInverse,
    marginHorizontal: 6,
  },
  listTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  listTitle: { ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  listSort: { ...typography.small, color: colors.textSecondary },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
    flexGrow: 1,
  },
  mapWrap: {
    flex: 1,
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  map: { flex: 1 },
  mapNote: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(10, 14, 19, 0.88)',
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  mapNoteText: {
    ...typography.small,
    color: colors.textSecondary,
    marginLeft: spacing.xs,
    flex: 1,
  },
});
