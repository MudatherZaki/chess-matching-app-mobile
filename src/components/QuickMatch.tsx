import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Button from './Button';
import BoardStepper, { boardsLabel } from './BoardStepper';
import { Avatar, RatingBadge } from './Avatar';
import SafetyNote from './SafetyNote';
import { GatheringPerson, Location, NearbyUser, QuickMatch } from '@/types';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { ratingUtils } from '@/utils';
import { formatDistance } from '@/utils/geolocation';
import { errorMessage } from '@services/api';
import { t } from '@/i18n';
import { DialogHost, dismissTopDialog, showError } from './AppDialog';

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
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => dismissTopDialog() || onClose?.()}>
      <View style={styles.backdrop}>
        {onClose ? <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} /> : null}
        <View style={styles.sheet}>{children}</View>
        {/* Popups raised while the sheet is open have to be drawn inside it */}
        <DialogHost />
      </View>
    </Modal>
  );
}

/**
 * "Play now?" sheet for a player on the Radar. Sends them a quick match
 * request; if they accept, you meet where their beacon is.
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
      showError(t('quickMatch.couldntSend'), errorMessage(error, t('common.tryAgain')));
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet visible={!!player} onClose={sending ? undefined : onClose}>
      {player && (
        <>
          <Text style={styles.label}>{t('quickMatch.title')}</Text>
          <PersonRow person={player} sub={t('common.away', { distance: formatDistance(player.distanceKm) })} />
          <View style={styles.note}>
            <Icon name="map-marker-outline" size={16} color={colors.secondary} />
            <Text style={styles.noteText}>
              {t('quickMatch.youGoToThem')}
            </Text>
          </View>
          <SafetyNote />
          <BoardStepper value={boards} onChange={setBoards} />
          <Button title={t('quickMatch.askToPlay')} icon="lightning-bolt" size="lg" onPress={send} loading={sending} style={styles.cta} />
          <Text style={styles.fine}>{t('quickMatch.twoMinutes')}</Text>
        </>
      )}
    </Sheet>
  );
}

/**
 * Pops up when someone nearby asks you to play now. Accepting starts a
 * gathering where your beacon is, with the two of you.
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
      showError(
        kind === 'accept' ? t('quickMatch.couldntStart') : t('quickMatch.couldntDecline'),
        errorMessage(error, t('common.tryAgain')),
      );
    } finally {
      setBusy(null);
    }
  };

  const { sender } = request;
  const theirBoards =
    sender.boardCount > 0
      ? t('quickMatch.brings', { boards: boardsLabel(sender.boardCount) })
      : t('quickMatch.noBoard');

  return (
    <Sheet visible={seconds > 0}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>{t('quickMatch.wantsToPlay')}</Text>
        <Text style={styles.timer}>{clock(seconds)}</Text>
      </View>
      <PersonRow person={sender} sub={`${t('common.away', { distance: formatDistance(request.distanceKm) })} · ${theirBoards}`} />
      <View style={styles.note}>
        <Icon name="map-marker-outline" size={16} color={colors.secondary} />
        <Text style={styles.noteText}>{t('quickMatch.theyComeToYou')}</Text>
      </View>
      <SafetyNote />
      <BoardStepper value={boards} onChange={setBoards} title={t('boards.withYouTitle')} />
      <View style={styles.actions}>
        <Button
          title={t('common.decline')}
          variant="dark"
          onPress={() => act('decline')}
          loading={busy === 'decline'}
          disabled={!!busy}
          style={styles.half}
        />
        <Button
          title={t('common.play')}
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
          {t('quickMatch.waitingFor', { name: displayName(request.recipient) })}
        </Text>
        <Text style={styles.sub}>{t('quickMatch.askedLeft', { time: clock(seconds) })}</Text>
      </View>
      <TouchableOpacity onPress={onCancel} hitSlop={10}>
        <Text style={styles.cancel}>{t('common.cancel')}</Text>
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
