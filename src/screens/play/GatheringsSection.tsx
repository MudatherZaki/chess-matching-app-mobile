import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Gathering, JoinRequest, PlayStackParamList } from '@/types';
import { useGatheringStore } from '@/store/gatheringStore';
import { useLocationStore } from '@/store/locationStore';
import {
  Avatar,
  Button,
  Card,
  Chip,
  EmptyState,
  GatheringCard,
  RatingBadge,
  SectionHeader,
  SafetyNote,
  TourTarget,
} from '@/components';
import { colors, spacing, typography } from '@/theme';
import { getCurrentLocation, requestLocationPermission } from '@/utils/geolocation';
import { ratingUtils, timeUtils } from '@/utils';
import { t } from '@/i18n';
import { showAlert, showError } from '@/components/AppDialog';

type Nav = NativeStackNavigationProp<PlayStackParamList, 'Play'>;

// A gathering you're in that hasn't ended or been called off
export const isCurrent = (g: Gathering, now = Date.now()) =>
  (g.status === 'open' || g.status === 'gathered') && new Date(g.endsAt).getTime() > now;

/** Reloads everything the Play tab's gathering lists show. */
export function useLoadGatherings() {
  const { fetchNearby, fetchMine, fetchRequests, onlyWithBoards } = useGatheringStore();
  const { currentLocation, searchRadiusKm } = useLocationStore();
  // The store records failures in `error`; catch here only to avoid unhandled rejections
  return useCallback(async () => {
    fetchMine().catch(() => {});
    fetchRequests().catch(() => {});
    try {
      let here = currentLocation;
      if (!here && (await requestLocationPermission())) {
        here = await getCurrentLocation();
      }
      if (here) {
        await fetchNearby(here.latitude, here.longitude, searchRadiusKm);
      }
    } catch {
      // shown via `error`
    }
    // onlyWithBoards: fetchNearby reads it, and changing it should refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLocation, searchRadiusKm, fetchMine, fetchRequests, fetchNearby, onlyWithBoards]);
}

/**
 * Gatherings near you, shown under the ready players in Play > Nearby.
 * Rendered inside the Radar's list, so it maps the cards instead of scrolling.
 */
export function NearbyGatherings({ navigation }: { navigation: Nav }) {
  const { nearby, error, onlyWithBoards, setOnlyWithBoards } = useGatheringStore();
  return (
    <View style={styles.nearby}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{t('gatherings.nearbyTitle')}</Text>
        {nearby.length > 0 ? (
          <Text style={styles.count}>{t('gatherings.nearbyCount', { count: nearby.length })}</Text>
        ) : null}
      </View>
      <TourTarget id="gatherings.host" style={styles.host}>
        <Button
          title={t('gatherings.host')}
          icon="plus"
          variant="outline"
          onPress={() => navigation.navigate('CreateGathering')}
        />
      </TourTarget>
      <View style={styles.filters}>
        <Chip label={t('gatherings.filterAll')} active={!onlyWithBoards} onPress={() => setOnlyWithBoards(false)} />
        <Chip label={t('gatherings.filterHasBoards')} active={onlyWithBoards} onPress={() => setOnlyWithBoards(true)} />
      </View>
      {nearby.length > 0 ? (
        nearby.map(g => (
          <GatheringCard
            key={g.id}
            gathering={g}
            onPress={() => navigation.navigate('GatheringDetail', { gatheringId: g.id })}
          />
        ))
      ) : error ? (
        <EmptyState icon="wifi-off" title={t('errors.loadGatherings')} subtitle={error} />
      ) : onlyWithBoards ? (
        <EmptyState icon="grid-off" title={t('gatherings.emptyBoardsTitle')} subtitle={t('gatherings.emptyBoardsSub')} />
      ) : (
        <EmptyState icon="groups" title={t('gatherings.emptyNearbyTitle')} subtitle={t('gatherings.emptyNearbySub')} />
      )}
    </View>
  );
}

/** Play > My Gatherings and Play > Requests. */
export default function GatheringsSection({
  section,
  navigation,
  onRefresh,
}: {
  section: 'mine' | 'requests';
  navigation: Nav;
  onRefresh: () => void;
}) {
  const {
    mine,
    requestsToApprove,
    myRequests,
    fetchMine,
    approveRequest,
    rejectRequest,
    withdrawRequest,
    isLoading,
    error,
  } = useGatheringStore();
  const [busyId, setBusyId] = useState<string | null>(null);

  const open = (gatheringId: string) => navigation.navigate('GatheringDetail', { gatheringId });

  const act = async (id: string, action: () => Promise<unknown>, done?: [string, string]) => {
    setBusyId(id);
    try {
      await action();
      if (done) showAlert(done[0], done[1], undefined, { tone: 'success' });
      fetchMine().catch(() => {});
    } catch (e: any) {
      showError(t('common.somethingWrong'), e?.response?.data?.message || t('common.tryAgain'));
    } finally {
      setBusyId(null);
    }
  };

  const pendingMine = myRequests.filter(r => r.status === 'pending');

  if (section === 'requests') {
    return (
      <FlatList
        contentContainerStyle={styles.container}
        data={requestsToApprove}
        keyExtractor={r => r.id}
        refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListHeaderComponent={
          <>
            <SectionHeader title={t('gatherings.askingToJoin')} icon="hand-wave-outline" />
            <Text style={styles.hint}>{t('gatherings.requestsHint')}</Text>
          </>
        }
        renderItem={({ item }) => (
          <RequestCard
            request={item}
            busy={busyId === item.id}
            onOpen={() => open(item.gatheringId)}
            onApprove={() => act(item.id, () => approveRequest(item.id), [
                t('gatherings.isIn', { name: item.requester.fullName || item.requester.username }),
                t('gatherings.isInBody'),
              ])}
            onReject={() => act(item.id, () => rejectRequest(item.id))}
          />
        )}
        ListEmptyComponent={<Text style={styles.empty}>{t('gatherings.nobodyWaiting')}</Text>}
        ListFooterComponent={
          pendingMine.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t('gatherings.yourRequests')} icon="send-outline" />
              {pendingMine.map(r => (
                <Card key={r.id} style={styles.requestCard}>
                  <TouchableOpacity onPress={() => open(r.gatheringId)}>
                    <Text style={styles.requestTitle}>{t('gatherings.waitingToJoin')}</Text>
                    <Text style={styles.hint}>
                      {t('gatherings.lapsesIn', { time: timeUtils.getTimeUntilExpiry(r.expiresAt) })}
                    </Text>
                  </TouchableOpacity>
                  <Button
                    title={t('gatherings.withdraw')}
                    variant="outline"
                    loading={busyId === r.id}
                    onPress={() => act(r.id, () => withdrawRequest(r.id))}
                    style={styles.withdraw}
                  />
                </Card>
              ))}
            </View>
          ) : null
        }
      />
    );
  }

  return (
    <FlatList
      contentContainerStyle={styles.container}
      data={mine}
      keyExtractor={g => g.id}
      refreshControl={<RefreshControl refreshing={isLoading} onRefresh={onRefresh} tintColor={colors.primary} />}
      ListHeaderComponent={
        <Button
          title={t('gatherings.host')}
          icon="plus"
          onPress={() => navigation.navigate('CreateGathering')}
          style={styles.hostMine}
        />
      }
      renderItem={({ item }) => <GatheringCard gathering={item} onPress={() => open(item.id)} />}
      ListEmptyComponent={
        error ? (
          <EmptyState icon="wifi-off" title={t('errors.loadGatherings')} subtitle={error} />
        ) : (
          <EmptyState icon="event-busy" title={t('gatherings.emptyMineTitle')} subtitle={t('gatherings.emptyMineSub')} />
        )
      }
    />
  );
}

function RequestCard({
  request,
  busy,
  onOpen,
  onApprove,
  onReject,
}: {
  request: JoinRequest;
  busy: boolean;
  onOpen: () => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  const rating = ratingUtils.best(request.requester);
  return (
    <Card style={styles.requestCard}>
      <TouchableOpacity style={styles.requestTop} onPress={onOpen} activeOpacity={0.8}>
        <Avatar
          photoUrl={request.requester.photoUrl}
          username={request.requester.username}
          size={44}
          shape="circle"
        />
        <View style={styles.requestInfo}>
          <Text style={styles.requestTitle}>
            {request.requester.fullName || request.requester.username}
          </Text>
          <Text style={styles.hint}>
            @{request.requester.username} ·{' '}
            {t('gatherings.lapsesInLower', { time: timeUtils.getTimeUntilExpiry(request.expiresAt) })}
          </Text>
        </View>
        {rating ? <RatingBadge label={rating.label} rating={rating.rating} /> : null}
      </TouchableOpacity>
      {request.message ? <Text style={styles.message}>"{request.message}"</Text> : null}
      <SafetyNote style={styles.safety} />
      <View style={styles.actions}>
        <Button title={t('gatherings.notThisTime')} variant="dark" onPress={onReject} disabled={busy} style={styles.grow} />
        <Button title={t('gatherings.letIn')} icon="check" onPress={onApprove} loading={busy} style={[styles.grow, styles.approve]} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  safety: { marginTop: spacing.sm, marginBottom: 0 },
  grow: { flex: 1 },
  container: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  hostMine: { marginBottom: spacing.lg },
  nearby: { marginTop: spacing.lg },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 4,
  },
  title: { ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  count: { ...typography.small, color: colors.textSecondary },
  host: { marginBottom: spacing.md },
  filters: { flexDirection: 'row', marginBottom: spacing.md },
  section: { marginTop: spacing.lg },
  hint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.sm },
  empty: { ...typography.body, color: colors.textSecondary, marginVertical: spacing.md },
  requestCard: { marginBottom: spacing.md },
  requestTop: { flexDirection: 'row', alignItems: 'center' },
  requestInfo: { flex: 1, marginHorizontal: spacing.md },
  requestTitle: { ...typography.bodyBold, color: colors.textPrimary },
  message: { ...typography.body, color: colors.textPrimary, marginTop: spacing.sm, fontStyle: 'italic' },
  actions: { flexDirection: 'row', marginTop: spacing.md },
  approve: { marginLeft: spacing.sm },
  withdraw: { marginTop: spacing.sm },
});
