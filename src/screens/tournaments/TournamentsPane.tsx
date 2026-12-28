import React, { ReactNode, useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { GatheringsStackParamList } from '@/types';
import { useLocationStore } from '@/store/locationStore';
import { TournamentFilter, useTournamentStore } from '@/store/tournamentStore';
import {
  Button,
  EmptyState,
  RadiusPicker,
  SegmentedControl,
  TournamentCard,
} from '@/components';
import { colors, spacing, typography } from '@/theme';
import { getCurrentLocation, requestLocationPermission } from '@/utils/geolocation';
import { formatKm } from '@/utils/radius';
import { t } from '@/i18n';

/**
 * The Tournaments section of the Play tab: upcoming FIDE and friendly
 * tournaments near you. `header` is the tab's own section switcher, shown
 * above the list.
 */
export default function TournamentsPane({
  header: tabHeader,
  navigation,
}: {
  header: ReactNode;
  navigation: NativeStackNavigationProp<GatheringsStackParamList, 'GatheringsList'>;
}) {
  const {
    nearby,
    filter,
    setFilter,
    radiusKm,
    setRadius,
    permissions,
    fetchNearby,
    fetchPermissions,
    isLoading,
    error,
  } = useTournamentStore();
  const currentLocation = useLocationStore(s => s.currentLocation);
  const setCurrentLocation = useLocationStore(s => s.setCurrentLocation);
  const [pickingRadius, setPickingRadius] = useState(false);
  const [noLocation, setNoLocation] = useState(false);

  // The store records failures in `error`; catch here only to avoid unhandled rejections
  const load = useCallback(async () => {
    fetchPermissions().catch(() => {});
    let here = currentLocation;
    try {
      if (!here && (await requestLocationPermission())) {
        here = await getCurrentLocation();
        setCurrentLocation(here);
      }
    } catch {
      here = null;
    }
    setNoLocation(!here);
    if (here) await fetchNearby(here.latitude, here.longitude).catch(() => {});
    // filter and radiusKm: fetchNearby reads them, and changing them should refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLocation, fetchNearby, fetchPermissions, setCurrentLocation, filter, radiusKm]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const header = (
    <>
      {tabHeader}
      <SegmentedControl
        options={[
          { value: 'all' as TournamentFilter, label: t('tournaments.filterAll') },
          { value: 'fide' as TournamentFilter, label: t('tournaments.filterFide'), icon: 'trophy-outline' },
          { value: 'friendly' as TournamentFilter, label: t('tournaments.filterFriendly'), icon: 'handshake-outline' },
        ]}
        value={filter}
        onChange={setFilter}
        style={styles.filters}
      />
      <TouchableOpacity style={styles.radius} onPress={() => setPickingRadius(true)} activeOpacity={0.8}>
        <Icon name="map-marker-radius-outline" size={18} color={colors.primary} />
        <Text style={styles.radiusText}>{t('tournaments.within', { distance: formatKm(radiusKm) })}</Text>
        <Icon name="chevron-down" size={18} color={colors.textTertiary} />
      </TouchableOpacity>
      {permissions.canAddTournaments && (
        <Button
          title={t('tournaments.add')}
          icon="plus"
          onPress={() => navigation.navigate('EditTournament')}
          style={styles.action}
        />
      )}
      {permissions.isAdmin && (
        <Button
          title={t('tournaments.manageOrganizers')}
          icon="account-key-outline"
          variant="outline"
          onPress={() => navigation.navigate('Organizers')}
          style={styles.action}
        />
      )}
      <Text style={styles.hint}>{t('tournaments.listHint')}</Text>
    </>
  );

  return (
    <View style={styles.flex}>
      <FlatList
        contentContainerStyle={styles.container}
        data={nearby}
        keyExtractor={x => x.id}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={load} tintColor={colors.primary} />}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <TournamentCard
            tournament={item}
            onPress={() => navigation.navigate('TournamentDetail', { tournamentId: item.id })}
          />
        )}
        ListEmptyComponent={
          isLoading ? null : noLocation ? (
            <EmptyState icon="location-off" title={t('tournaments.noLocationTitle')} subtitle={t('tournaments.noLocationSub')} />
          ) : error ? (
            <EmptyState icon="wifi-off" title={t('tournaments.loadFailed')} subtitle={error} />
          ) : (
            <EmptyState icon="emoji-events" title={t('tournaments.emptyTitle')} subtitle={t('tournaments.emptySub')} />
          )
        }
      />
      <RadiusPicker
        visible={pickingRadius}
        value={radiusKm}
        onChange={setRadius}
        onClose={() => setPickingRadius(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  filters: { marginBottom: spacing.md },
  radius: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    marginBottom: spacing.md,
  },
  radiusText: { ...typography.bodyBold, color: colors.textPrimary },
  action: { marginBottom: spacing.md },
  hint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.md },
});
