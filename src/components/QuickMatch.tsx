import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Button from './Button';
import BoardStepper, { boardsLabel } from './BoardStepper';
import { Avatar, RatingBadge } from './Avatar';
import { GatheringPerson, Location, NearbyUser, QuickMatch } from '@/types';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { ratingUtils } from '@/utils';
import { formatDistance } from '@/utils/geolocation';
import { errorMessage } from '@services/api';

/** Seconds left until an ISO time, ticking every second. */
export function useSecondsLeft(until?: string | null) {
  const left = () => (until ? Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 1000)) : 0);
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    setSeconds(left());
    if (!until) return;
    const timer = setInterval(() => setSeconds(left()), 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until]);
  return seconds;
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const displayName = (p: { fullName?: string; username: string }) => p.fullName || `@${p.username}`;

function PersonRow({ person, sub }: { person: GatheringPerson | NearbyUser; sub: string }) {
  const rating = ratingUtils.best(person);
  return (
    <View style={styles.person}>
      <Avatar photoUrl={person.photoUrl} username={person.username} size={52} shape="circle" />
      <View style={styles.personText}>
        <Text style={styles.name} numberOfLines={1}>
          {displayName(person)}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      {rating ? <RatingBadge rating={rating.rating} /> : null}
    </View>
  );
}

function Sheet({ visible, onClose, children }: { visible: boolean; onClose?: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {onClose ? <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} /> : null}
        <View style={styles.sheet}>{children}</View>
      </View>
    </Modal>
  );
}

/**
 * "Play now?" sheet for a player on the Radar. Sends them a quick match
 * request; if they accept, you meet at the public place their beacon is at.
 */
export function SendQuickMatchSheet({
  player,
  getPosition,
  onSend,
  onClose,
}: {
  player: NearbyUser | null;
  getPosition: () => Promise<Location>;
  onSend: (player: NearbyUser, boards: number, position: Location) => Promise<unknown>;
  onClose: () => void;
}) {
  const [boards, setBoards] = useState(1);
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!player) return;
    setSending(true);
    try {
      await onSend(player, boards, await getPosition());
      onClose();
    } catch (error: any) {
      Alert.alert("Couldn't send", errorMessage(error, 'Please try again.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet visible={!!player} onClose={sending ? undefined : onClose}>
      {player && (
        <>
          <Text style={styles.label}>Quick match</Text>
          <PersonRow person={player} sub={`${formatDistance(player.distanceKm)} away`} />
          <View style={styles.note}>
            <Icon name="map-marker-check-outline" size={16} color={colors.secondary} />
            <Text style={styles.noteText}>
              They're at a {player.placeKind?.toLowerCase() || 'public place'}. If they accept, you'll
              meet there and see where it is.
            </Text>
          </View>
          <BoardStepper value={boards} onChange={setBoards} />
          <Button title="Ask to play now" icon="lightning-bolt" size="lg" onPress={send} loading={sending} style={styles.cta} />
          <Text style={styles.fine}>They have 2 minutes to answer.</Text>
        </>
      )}
    </Sheet>
  );
}

/**
 * Pops up when someone nearby asks you to play now. Accepting starts a
 * gathering at your beacon's place with the two of you.
 */
export function IncomingQuickMatchPrompt({
  request,
  onAccept,
  onDecline,
}: {
  request: QuickMatch | null;
  onAccept: (request: QuickMatch, boards: number) => Promise<unknown>;
  onDecline: (request: QuickMatch) => Promise<unknown>;
}) {
  const [boards, setBoards] = useState(0);
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const seconds = useSecondsLeft(request?.expiresAt);

  useEffect(() => {
    setBoards(0);
  }, [request?.id]);

  if (!request) return null;

  const act = async (kind: 'accept' | 'decline') => {
    setBusy(kind);
    try {
      if (kind === 'accept') await onAccept(request, boards);
      else await onDecline(request);
    } catch (error: any) {
      Alert.alert(
        kind === 'accept' ? "Couldn't start the match" : "Couldn't decline",
        errorMessage(error, 'Please try again.'),
      );
    } finally {
      setBusy(null);
    }
  };

  const { sender } = request;
  const theirBoards = sender.boardCount > 0 ? `brings ${boardsLabel(sender.boardCount)}` : 'no board';

  return (
    <Sheet visible={seconds > 0}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>Wants to play now</Text>
        <Text style={styles.timer}>{clock(seconds)}</Text>
      </View>
      <PersonRow person={sender} sub={`${formatDistance(request.distanceKm)} away · ${theirBoards}`} />
      <View style={styles.note}>
        <Icon name="map-marker-check-outline" size={16} color={colors.secondary} />
        <Text style={styles.noteText}>They'll come to you at your beacon's place.</Text>
      </View>
      <BoardStepper value={boards} onChange={setBoards} title="Boards you have with you" />
      <View style={styles.actions}>
        <Button
          title="Decline"
          variant="dark"
          onPress={() => act('decline')}
          loading={busy === 'decline'}
          disabled={!!busy}
          style={styles.half}
        />
        <Button
          title="Play"
          icon="chess-knight"
          onPress={() => act('accept')}
          loading={busy === 'accept'}
          disabled={!!busy}
          style={styles.half}
        />
      </View>
    </Sheet>
  );
}

/** Shown on the Radar while you wait for an answer to your quick match. */
export function OutgoingQuickMatchCard({ request, onCancel }: { request: QuickMatch; onCancel: () => void }) {
  const seconds = useSecondsLeft(request.expiresAt);
  return (
    <View style={styles.outgoing}>
      <Avatar photoUrl={request.recipient.photoUrl} username={request.recipient.username} size={40} shape="circle" />
      <View style={styles.personText}>
        <Text style={styles.outgoingTitle} numberOfLines={1}>
          Waiting for {displayName(request.recipient)}
        </Text>
        <Text style={styles.sub}>Asked to play now · {clock(seconds)} left</Text>
      </View>
      <TouchableOpacity onPress={onCancel} hitSlop={10}>
        <Text style={styles.cancel}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    paddingBottom: spacing.xl,
    ...shadow.md,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { ...typography.label, fontSize: 11, color: colors.primary, marginBottom: spacing.sm },
  timer: { ...typography.bodyBold, color: colors.warning, marginBottom: spacing.sm },
  person: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  personText: { flex: 1, marginHorizontal: spacing.sm + 4 },
  name: { ...typography.h3, fontWeight: '800', color: colors.textPrimary },
  sub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.secondaryLight,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: spacing.md,
  },
  noteText: { ...typography.caption, color: colors.textPrimary, marginLeft: spacing.sm, flex: 1 },
  cta: { marginTop: spacing.md },
  fine: { ...typography.small, color: colors.textTertiary, textAlign: 'center', marginTop: spacing.sm },
  actions: { flexDirection: 'row', marginTop: spacing.md },
  half: { flex: 1, marginHorizontal: spacing.xs },
  outgoing: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.warning + '66',
    padding: 12,
    marginBottom: spacing.md,
  },
  outgoingTitle: { ...typography.bodyBold, fontWeight: '800', color: colors.textPrimary },
  cancel: { ...typography.bodyBold, color: colors.danger },
});
