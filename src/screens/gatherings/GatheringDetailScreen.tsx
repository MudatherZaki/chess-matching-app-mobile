import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Linking, Platform, TouchableOpacity } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { Gathering, GatheringPerson, GatheringsStackParamList } from '@/types';
import { apiClient } from '@/services/api';
import { useGatheringStore } from '@/store/gatheringStore';
import { useAuthStore } from '@/store/authStore';
import { hasUnread, useChatStore } from '@/store/chatStore';
import {
  Avatar,
  BoardStepper,
  SafetyNote,
  Button,
  Card,
  IconTile,
  Input,
  LoadingSpinner,
  RatingBadge,
  SectionHeader,
  Tag,
  STATUS_LABELS,
  boardsLabel,
  formatWindow,
  playersLabel,
} from '@/components';
import { colors, spacing, typography } from '@/theme';
import { formatDistance } from '@/utils/geolocation';
import { ratingUtils, timeUtils } from '@/utils';
import { t } from '@/i18n';
import { showAlert, showError } from '@/components/AppDialog';

type Props = NativeStackScreenProps<GatheringsStackParamList, 'GatheringDetail'>;

export default function GatheringDetailScreen({ route, navigation }: Props) {
  const { gatheringId } = route.params;
  const store = useGatheringStore();
  const myId = useAuthStore(s => s.user?.id);
  const requests = store.requestsToApprove.filter(r => r.gatheringId === gatheringId);
  const unreadChat = useChatStore(s => hasUnread(s, gatheringId));
  const noteChat = useChatStore(s => s.noteGathering);

  const [gathering, setGathering] = useState<Gathering | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [joinBoards, setJoinBoards] = useState(0);
  // Live updates for this gathering (someone joined, left or changed their boards)
  const liveVersion = useGatheringStore(s => s.updateVersions[gatheringId] ?? 0);

  const load = useCallback(async () => {
    try {
      const loaded = await apiClient.getGathering(gatheringId);
      setGathering(loaded);
      noteChat(gatheringId, loaded.lastMessageAt, loaded.myChatReadUpTo);
    } catch (e: any) {
      showError(t('detail.unavailable'), e?.response?.data?.message || t('detail.maybeCancelled'));
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  }, [gatheringId, navigation, noteChat]);

  useFocusEffect(
    useCallback(() => {
      load();
      store.fetchRequests().catch(() => {});
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load]),
  );

  // Reload when the server says the totals changed, so they stay current on screen
  const seenVersion = useRef(liveVersion);
  useEffect(() => {
    if (liveVersion === seenVersion.current) return;
    seenVersion.current = liveVersion;
    load();
  }, [liveVersion, load]);

  const run = async (key: string, action: () => Promise<unknown>, after?: () => void) => {
    setBusy(key);
    try {
      await action();
      after ? after() : await load();
    } catch (e: any) {
      showError(t('common.somethingWrong'), e?.response?.data?.message || t('common.tryAgain'));
    } finally {
      setBusy(null);
    }
  };

  const confirm = (title: string, body: string, action: () => void) =>
    showAlert(title, body, [
      { text: t('common.notNow'), style: 'cancel' },
      { text: t('common.yes'), style: 'destructive', onPress: action },
    ]);

  const openProfile = (person: GatheringPerson) =>
    navigation.getParent()?.navigate('HomeStack', {
      screen: 'UserProfile',
      params: { userId: person.id },
      initial: false,
    });

  if (loading) return <LoadingSpinner message={t('detail.loading')} />;
  if (!gathering) return null;

  const status = STATUS_LABELS[gathering.status];
  const active = gathering.status === 'open' || gathering.status === 'gathered';
  const point = gathering.location;
  const reviewed = gathering.reviewedByMe ?? [];
  const leftToReview = gathering.members.filter(m => m.id !== myId && !reviewed.includes(m.id));
  const me = gathering.members.find(m => m.id === myId);

  const changeMyBoards = (boardCount: number) =>
    run('boards', async () => setGathering(await store.updateMyBoards(gathering.id, boardCount)), () => {});

  const openMaps = () => {
    if (!point) return;
    const destination = `${point.latitude},${point.longitude}`;
    Linking.openURL(
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${destination}`
        : `https://www.google.com/maps/dir/?api=1&destination=${destination}`,
    ).catch(() => {});
  };

  // "I'm done": you leave, or it ends if you were among the last two playing
  const answerDone = () =>
    confirm(t('detail.doneTitle'), t('detail.doneBody'), () =>
      run(
        'done',
        () => store.answerStillPlaying(gathering.id, false),
        async () => {
          const after = await apiClient.getGathering(gathering.id).catch(() => null);
          if (!after || !after.isMember) navigation.goBack();
          else setGathering(after);
        },
      ),
    );

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      {gathering.isMember && active && gathering.askedIfStillPlaying && (
        <Card style={[styles.section, styles.stillPlaying]}>
          <View style={styles.stillPlayingHead}>
            <Icon name="chess-pawn" size={20} color={colors.warning} />
            <Text style={[styles.cardTitle, styles.stillPlayingTitle]}>{t('detail.stillPlayingTitle')}</Text>
          </View>
          <Text style={styles.hint}>{t('detail.stillPlayingBody')}</Text>
          <View style={styles.actions}>
            <Button
              title={t('detail.stillPlayingNo')}
              variant="dark"
              disabled={busy === 'still'}
              loading={busy === 'done'}
              onPress={answerDone}
              style={styles.grow}
            />
            <Button
              title={t('detail.stillPlayingYes')}
              icon="check"
              disabled={busy === 'done'}
              loading={busy === 'still'}
              onPress={() => run('still', () => store.answerStillPlaying(gathering.id, true))}
              style={[styles.grow, styles.gap]}
            />
          </View>
        </Card>
      )}

      <Card style={styles.section}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{gathering.venueName ?? t('detail.nearbyFallback')}</Text>
          <Tag label={status.label} color={status.color} dot />
        </View>
        <View style={styles.metaRow}>
          <Icon name="clock-outline" size={16} color={colors.textSecondary} />
          <Text style={styles.meta}>
            {formatWindow(gathering.startsAt, gathering.endsAt, gathering.keptOpen)}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Icon name="map-marker-outline" size={16} color={colors.textSecondary} />
          <Text style={styles.meta}>
            {point
              ? t('detail.spotShared')
              : gathering.distanceKm !== undefined
                ? t('detail.aboutAwaySpot', { distance: formatDistance(gathering.distanceKm) })
                : t('detail.spotOnceIn')}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Icon name="checkerboard" size={16} color={colors.textSecondary} />
          <Text style={styles.meta}>
            {playersLabel(gathering.memberCount)} · {boardsLabel(gathering.boardCount)}
          </Text>
        </View>
        {active && gathering.shortOnBoards && (
          <View style={styles.short}>
            <Icon name="checkerboard-plus" size={16} color={colors.warning} />
            <Text style={styles.shortText}>
              {gathering.boardCount === 0
                ? t('detail.noBoardsYet')
                : t('detail.anotherBoard')}
            </Text>
          </View>
        )}
        {gathering.note ? <Text style={styles.note}>{gathering.note}</Text> : null}
        {point && active && (
          <Button title={t('detail.directions')} icon="navigation-variant" variant="outline" onPress={openMaps} style={styles.top} />
        )}
      </Card>

      {gathering.isMember && (
        <TouchableOpacity
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={unreadChat ? t('chat.rowNew') : t('chat.row')}
          onPress={() =>
            navigation.navigate('GatheringChat', {
              gatheringId: gathering.id,
              title: gathering.venueName,
            })
          }>
          <Card style={[styles.section, styles.chatRow]}>
            <IconTile icon="chat-outline" color={unreadChat ? colors.primary : colors.textSecondary} />
            <View style={styles.chatInfo}>
              <Text style={styles.cardTitle}>{t('chat.row')}</Text>
              <Text style={[styles.hint, unreadChat && styles.unreadHint]}>
                {unreadChat
                  ? t('chat.newMessages')
                  : active
                    ? t('chat.rowHint')
                    : t('chat.rowClosed')}
              </Text>
            </View>
            {unreadChat && <View style={styles.unreadDot} />}
            <Icon name="chevron-right" size={22} color={colors.textTertiary} />
          </Card>
        </TouchableOpacity>
      )}

      <View style={styles.section}>
        <SectionHeader
          title={`${active ? t('detail.whosComing') : t('detail.whoCame')} (${gathering.memberCount})`}
          icon="account-group-outline"
        />
        {gathering.members.map(m => (
          <PersonRow
            key={m.id}
            person={m}
            isHost={m.id === gathering.host.id}
            onPress={() => openProfile(m)}
          />
        ))}
      </View>

      {gathering.isMember && active && me && (
        <Card style={styles.section}>
          <BoardStepper
            value={me.boardCount}
            onChange={changeMyBoards}
            subtitle={t('detail.changeBoards')}
            disabled={busy === 'boards'}
          />
        </Card>
      )}

      {gathering.isMember && active && requests.length > 0 && (
        <View style={styles.section}>
          <SectionHeader title={t('detail.askingToJoin')} icon="hand-wave-outline" />
          <Text style={styles.hint}>{t('detail.oneYes')}</Text>
          {requests.map(r => (
            <Card key={r.id} style={styles.request}>
              <PersonRow person={r.requester} onPress={() => openProfile(r.requester)} bare />
              {r.message ? <Text style={styles.quote}>"{r.message}"</Text> : null}
              <Text style={styles.hint}>
                {t('gatherings.lapsesIn', { time: timeUtils.getTimeUntilExpiry(r.expiresAt) })}
              </Text>
              <SafetyNote style={styles.safety} />
              <View style={styles.actions}>
                <Button
                  title={t('gatherings.notThisTime')}
                  variant="dark"
                  disabled={busy === r.id}
                  onPress={() => run(r.id, () => store.rejectRequest(r.id))}
                  style={styles.grow}
                />
                <Button
                  title={t('gatherings.letIn')}
                  icon="check"
                  loading={busy === r.id}
                  onPress={() => run(r.id, () => store.approveRequest(r.id))}
                  style={[styles.grow, styles.gap]}
                />
              </View>
            </Card>
          ))}
        </View>
      )}

      <View style={styles.section}>
        {!gathering.isMember && active && !gathering.myPendingRequestId && (
          <Card>
            <Text style={styles.cardTitle}>{t('detail.askToJoin')}</Text>
            <Text style={styles.hint}>
              {t('detail.askHint')}
            </Text>
            <Input
              placeholder={t('detail.sayHi')}
              value={message}
              onChangeText={setMessage}
              maxLength={300}
            />
            <View style={styles.joinBoards}>
              <BoardStepper value={joinBoards} onChange={setJoinBoards} />
            </View>
            <SafetyNote />
            <Button
              title={t('detail.askToJoin')}
              icon="hand-wave-outline"
              loading={busy === 'join'}
              onPress={() =>
                run('join', () =>
                  store.requestToJoin(gathering.id, message.trim() || undefined, joinBoards),
                )
              }
            />
          </Card>
        )}

        {!gathering.isMember && gathering.myPendingRequestId && (
          <Card>
            <Text style={styles.cardTitle}>{t('detail.requestSent')}</Text>
            <Text style={styles.hint}>{t('detail.hearBack')}</Text>
            <Button
              title={t('detail.withdrawRequest')}
              variant="outline"
              loading={busy === 'withdraw'}
              onPress={() => run('withdraw', () => store.withdrawRequest(gathering.myPendingRequestId!))}
            />
          </Card>
        )}

        {gathering.isMember && !gathering.isHost && active && (
          <Button
            title={t('detail.leave')}
            variant="outline"
            loading={busy === 'leave'}
            onPress={() =>
              confirm(t('detail.leaveTitle'), t('detail.leaveBody'), () =>
                run('leave', () => store.leaveGathering(gathering.id), () => navigation.goBack()),
              )
            }
          />
        )}

        {gathering.isHost && active && (
          <>
            <Button
              title={t('detail.end')}
              icon="flag-checkered"
              variant="dark"
              loading={busy === 'end'}
              onPress={() =>
                confirm(t('detail.endTitle'), t('detail.endBody'), () =>
                  run('end', () => store.endGathering(gathering.id)),
                )
              }
            />
            <Button
              title={t('detail.cancel')}
              variant="danger"
              loading={busy === 'cancel'}
              onPress={() =>
                confirm(t('detail.cancelTitle'), t('detail.cancelBody'), () =>
                  run('cancel', () => store.cancelGathering(gathering.id), () => navigation.goBack()),
                )
              }
              style={styles.top}
            />
          </>
        )}

        {gathering.isMember && gathering.status === 'ended' && leftToReview.length > 0 && (
          <Button
            title={t('detail.review')}
            icon="message-star-outline"
            onPress={() => navigation.navigate('ReviewGathering', { gatheringId: gathering.id })}
          />
        )}
      </View>
    </ScrollView>
  );
}

function PersonRow({
  person,
  isHost,
  onPress,
  bare,
}: {
  person: GatheringPerson;
  isHost?: boolean;
  onPress: () => void;
  bare?: boolean;
}) {
  const rating = ratingUtils.best(person);
  const row = (
    <TouchableOpacity style={styles.person} onPress={onPress} activeOpacity={0.8}>
      <Avatar photoUrl={person.photoUrl} username={person.username} size={40} shape="circle" />
      <View style={styles.personInfo}>
        <Text style={styles.personName}>{person.fullName || person.username}</Text>
        <View style={styles.personTags}>
          {isHost && <Tag label={t('detail.host')} color={colors.primary} style={styles.personTag} />}
          {person.boardCount > 0 && (
            <Tag label={boardsLabel(person.boardCount)} icon="checkerboard" style={styles.personTag} />
          )}
        </View>
      </View>
      {rating ? <RatingBadge label={rating.label} rating={rating.rating} /> : <Tag label={t('player.unrated')} />}
    </TouchableOpacity>
  );
  return bare ? row : <Card style={styles.personCard}>{row}</Card>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  grow: { flex: 1 },
  gap: { marginLeft: spacing.sm },
  top: { marginTop: spacing.sm },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  section: { marginBottom: spacing.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...typography.h2, color: colors.textPrimary, flex: 1, marginRight: spacing.sm },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.sm },
  meta: { ...typography.caption, color: colors.textSecondary, marginLeft: 6, flex: 1 },
  note: { ...typography.body, color: colors.textPrimary, marginTop: spacing.md },
  short: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: 8,
    backgroundColor: colors.warning + '1A',
  },
  shortText: { ...typography.caption, color: colors.warning, marginLeft: 6, flex: 1 },
  joinBoards: { marginBottom: spacing.md },
  safety: { marginTop: spacing.sm, marginBottom: 0 },
  hint: { ...typography.caption, color: colors.textSecondary, marginVertical: spacing.xs },
  cardTitle: { ...typography.h3, color: colors.textPrimary },
  chatRow: { flexDirection: 'row', alignItems: 'center' },
  chatInfo: { flex: 1, marginHorizontal: spacing.sm + 4 },
  unreadHint: { color: colors.primary, fontWeight: '600' },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
    marginRight: spacing.sm,
  },
  quote: { ...typography.body, color: colors.textPrimary, fontStyle: 'italic', marginTop: spacing.sm },
  request: { marginBottom: spacing.md },
  actions: { flexDirection: 'row', marginTop: spacing.sm },
  stillPlaying: { borderColor: colors.warning, borderWidth: 1 },
  stillPlayingHead: { flexDirection: 'row', alignItems: 'center' },
  stillPlayingTitle: { marginLeft: spacing.sm },
  personCard: { marginBottom: spacing.sm },
  person: { flexDirection: 'row', alignItems: 'center' },
  personInfo: { flex: 1, marginHorizontal: spacing.md },
  personName: { ...typography.bodyBold, color: colors.textPrimary },
  personTags: { flexDirection: 'row', flexWrap: 'wrap' },
  personTag: { marginRight: spacing.xs, marginTop: 4 },
});
