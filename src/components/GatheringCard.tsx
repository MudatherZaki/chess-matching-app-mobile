import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Card from './Card';
import { Avatar, RatingBadge } from './Avatar';
import { Tag } from './UI';
import { colors, spacing, typography } from '@/theme';
import { Gathering, GatheringStatus } from '@/types';
import { formatDistance } from '@/utils/geolocation';
import { ratingUtils, timeUtils } from '@/utils';
import { boardsLabel, playersLabel } from './BoardStepper';
import { t } from '@/i18n';

export const STATUS_LABELS: Record<GatheringStatus, { label: string; color: string }> = {
  open: { get label() { return t('gathering.status.open'); }, color: colors.primary },
  gathered: { get label() { return t('gathering.status.gathered'); }, color: colors.secondary },
  ended: { get label() { return t('gathering.status.ended'); }, color: colors.textTertiary },
  cancelled: { get label() { return t('gathering.status.cancelled'); }, color: colors.danger },
};

// "Today 18:00 – 20:00" style window. Once a gathering is kept open past its
// planned end, it has no set end: "Today 18:00 – still going".
export function formatWindow(startsAt: string, endsAt: string, keptOpen?: boolean) {
  const start = new Date(startsAt);
  const today = new Date().toDateString() === start.toDateString();
  const day = today ? t('common.today') : timeUtils.formatDate(start);
  const end = keptOpen ? t('gathering.stillGoing') : timeUtils.formatTime(endsAt);
  return `${day} ${timeUtils.formatTime(start)} – ${end}`;
}

const MAX_FACES = 5;

export default function GatheringCard({
  gathering,
  onPress,
}: {
  gathering: Gathering;
  onPress?: () => void;
}) {
  const status = STATUS_LABELS[gathering.status];
  const hostRating = ratingUtils.best(gathering.host);
  const extra = gathering.memberCount - MAX_FACES;

  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress}>
      <Card style={styles.card} accent={gathering.isMember ? status.color : undefined}>
        <View style={styles.top}>
          <Avatar
            photoUrl={gathering.host.photoUrl}
            username={gathering.host.username}
            size={44}
            shape="circle"
          />
          <View style={styles.info}>
            <Text style={styles.title} numberOfLines={1}>
              {gathering.venueName ?? t('gathering.hostedBy', { name: gathering.host.fullName || gathering.host.username })}
            </Text>
            <Text style={styles.sub}>
              {formatWindow(gathering.startsAt, gathering.endsAt, gathering.keptOpen)}
            </Text>
            {gathering.askedIfStillPlaying && (
              <Tag
                label={t('gathering.stillPlaying')}
                icon="help-circle-outline"
                color={colors.warning}
                style={styles.askTag}
              />
            )}
          </View>
          <Tag label={status.label} color={status.color} dot />
        </View>

        {gathering.note ? (
          <Text style={styles.note} numberOfLines={2}>
            {gathering.note}
          </Text>
        ) : null}

        <View style={styles.bottom}>
          <View style={styles.faces}>
            {gathering.members.slice(0, MAX_FACES).map((m, i) => (
              <View key={m.id} style={[styles.face, i > 0 && styles.faceOverlap]}>
                <Avatar photoUrl={m.photoUrl} username={m.username} size={26} shape="circle" />
              </View>
            ))}
            {extra > 0 && <Text style={styles.more}>+{extra}</Text>}
            <Text style={styles.count}>
              {playersLabel(gathering.memberCount)} · {boardsLabel(gathering.boardCount)}
            </Text>
          </View>
          {hostRating && <RatingBadge label={hostRating.label} rating={hostRating.rating} />}
        </View>

        <View style={styles.metaRow}>
          <Icon
            name={gathering.isMember ? 'map-marker' : 'navigation-variant'}
            size={14}
            color={colors.textSecondary}
          />
          <Text style={styles.meta}>
            {gathering.isMember
              ? gathering.isHost
                ? t('gathering.youreHosting')
                : t('gathering.youreIn')
              : gathering.distanceKm !== undefined
                ? t('gathering.aboutAway', { distance: formatDistance(gathering.distanceKm) })
                : t('gathering.venueAfterJoin')}
          </Text>
          {gathering.shortOnBoards && (gathering.status === 'open' || gathering.status === 'gathered') ? (
            <Tag label={t('gathering.couldUseBoard')} icon="checkerboard" color={colors.warning} style={styles.requested} />
          ) : null}
          {gathering.myPendingRequestId ? (
            <Tag label={t('gathering.requested')} color={colors.warning} style={styles.requested} />
          ) : null}
        </View>
      </Card>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center' },
  info: { flex: 1, marginHorizontal: spacing.md },
  title: { ...typography.h3, color: colors.textPrimary },
  sub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  askTag: { alignSelf: 'flex-start', marginTop: spacing.xs },
  note: { ...typography.body, color: colors.textPrimary, marginTop: spacing.sm },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  faces: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  face: { borderRadius: 14, borderWidth: 2, borderColor: colors.surface },
  faceOverlap: { marginLeft: -8 },
  more: { ...typography.small, color: colors.textSecondary, marginLeft: 4 },
  count: { ...typography.caption, color: colors.textSecondary, marginLeft: spacing.sm },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  meta: { ...typography.caption, color: colors.textSecondary, marginLeft: 4, flex: 1 },
  requested: { marginLeft: spacing.sm },
});
