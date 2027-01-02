import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Gathering, GatheringsStackParamList, JoinRequest } from '@/types';
import { useGatheringStore } from '@/store/gatheringStore';
import { useLocationStore } from '@/store/locationStore';
import {
  AppHeader,
  Avatar,
  Button,
  TourTarget,
  Card,
  Chip,
  EmptyState,
  GatheringCard,
  RatingBadge,
  SectionHeader,
  SegmentedControl,
  SafetyNote,
} from '@/components';
import { colors, spacing, typography } from '@/theme';
import { getCurrentLocation, requestLocationPermission } from '@/utils/geolocation';
import { ratingUtils, timeUtils } from '@/utils';
import { t } from '@/i18n';
import { showAlert, showError } from '@/components/AppDialog';
import TournamentsPane from '@/screens/tournaments/TournamentsPane';

type Props = NativeStackScreenProps<GatheringsStackParamList, 'GatheringsList'>;

type Tab = 'nearby' | 'mine' | 'requests' | 'tournaments';

// A gathering you're in that hasn't ended or been called off
const isCurrent = (g: Gathering, now = Date.now()) =>
  (g.status === 'open' || g.status === 'gathered') && new Date(g.endsAt).getTime() > now;

export default function GatheringsListScreen({ navigation }: Props) {
  const {
    nearby,
    mine,
    requestsToApprove,
    myRequests,
    fetchNearby,
    fetchMine,
    fetchRequests,
    approveRequest,
    rejectRequest,
    withdrawRequest,
    isLoading,
    error,
    onlyWithBoards,
    setOnlyWithBoards,
  } = useGatheringStore();
  const { currentLocation, searchRadiusKm } = useLocationStore();
  const [tab, setTab] = useState<Tab>('nearby');
  // Once you pick a tab yourself, the screen stops choosing for you
  const pickedTab = useRef(false);
  const chooseTab = useCallback((next: Tab) => {
    pickedTab.current = true;
    setTab(next);
  }, []);

  // You're in a gathering right now: open on Mine so it's the first thing you see
  const inCurrentGathering = mine.some(g => isCurrent(g));
  useEffect(() => {
    if (inCurrentGathering && !pickedTab.current) setTab('mine');
  }, [inCurrentGathering]);
  const [busyId, setBusyId] = useState<string | null>(null);

  // The store records failures in `error`; catch here only to avoid unhandled rejections
  const load = useCallback(async () => {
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

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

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

  const header = (
    <>
      <SegmentedControl
        options={[
          { value: 'nearby' as Tab, label: t('gatherings.tabNearby'), icon: 'radar' },
          { value: 'mine' as Tab, label: t('gatherings.tabMine'), icon: 'account-group-outline' },
          {
            value: 'requests' as Tab,
            label: t('gatherings.tabRequests'),
            icon: 'hand-wave-outline',
            count: requestsToApprove.length || undefined,
          },
          { value: 'tournaments' as Tab, label: t('gatherings.tabTournaments'), icon: 'trophy-outline' },
        ]}
        value={tab}
        onChange={chooseTab}
        style={styles.tabs}
      />
      {(tab === 'nearby' || tab === 'mine') && (
        <TourTarget id="gatherings.host" style={styles.host}>
          <Button
            title={t('gatherings.host')}
            icon="plus"
            onPress={() => navigation.navigate('CreateGathering')}
          />
        </TourTarget>
      )}
      {tab === 'nearby' && (
        <View style={styles.filters}>
          <Chip label={t('gatherings.filterAll')} active={!onlyWithBoards} onPress={() => setOnlyWithBoards(false)} />
          <Chip label={t('gatherings.filterHasBoards')} active={onlyWithBoards} onPress={() => setOnlyWithBoards(true)} />
        </View>
      )}
    </>
  );

  if (tab === 'tournaments') {
    return (
      <View style={styles.flex}>
        <AppHeader subtitle={t('gatherings.title')} />
        <TournamentsPane header={header} navigation={navigation} />
      </View>
    );
  }

  if (tab === 'requests') {
    return (
      <View style={styles.flex}>
        <AppHeader subtitle={t('gatherings.title')} />
        <FlatList
          contentContainerStyle={styles.container}
          data={requestsToApprove}
          keyExtractor={r => r.id}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={colors.primary} />}
          ListHeaderComponent={
            <>
              {header}
              <SectionHeader title={t('gatherings.askingToJoin')} icon="hand-wave-outline" />
              <Text style={styles.hint}>
                {t('gatherings.requestsHint')}
              </Text>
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
                      <Text style={styles.requestTitle}>
                        {t('gatherings.waitingToJoin')}
                      </Text>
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
      </View>
    );
  }

  const data = tab === 'nearby' ? nearby : mine;

  return (
    <View style={styles.flex}>
      <AppHeader subtitle={t('gatherings.title')} />
      <FlatList
        contentContainerStyle={styles.container}
        data={data}
        keyExtractor={g => g.id}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={load} tintColor={colors.primary} />}
        ListHeaderComponent={header}
        renderItem={({ item }) => <GatheringCard gathering={item} onPress={() => open(item.id)} />}
        ListEmptyComponent={
          error ? (
            <EmptyState icon="wifi-off" title={t('errors.loadGatherings')} subtitle={error} />
          ) : tab === 'nearby' && onlyWithBoards ? (
            <EmptyState
              icon="grid-off"
              title={t('gatherings.emptyBoardsTitle')}
              subtitle={t('gatherings.emptyBoardsSub')}
            />
          ) : tab === 'nearby' ? (
            <EmptyState
              icon="groups"
              title={t('gatherings.emptyNearbyTitle')}
              subtitle={t('gatherings.emptyNearbySub')}
            />
          ) : (
            <EmptyState
              icon="event-busy"
              title={t('gatherings.emptyMineTitle')}
              subtitle={t('gatherings.emptyMineSub')}
            />
          )
        }
      />
    </View>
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
  flex: { flex: 1, backgroundColor: colors.background },
  grow: { flex: 1 },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  tabs: { marginBottom: spacing.md },
  host: { marginBottom: spacing.lg },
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
