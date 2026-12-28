import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Card from './Card';
import { IconTile, Tag } from './UI';
import { colors, spacing, typography } from '@/theme';
import { Tournament } from '@/types';
import { formatDistance } from '@/utils/geolocation';
import { formatTournamentDates } from '@/store/tournamentStore';
import { t } from '@/i18n';

export const sourceTag = (tournament: Tournament) =>
  tournament.source === 'fide'
    ? { label: t('tournaments.fideRated'), color: colors.secondary, icon: 'trophy-outline' }
    : { label: t('tournaments.friendly'), color: colors.primary, icon: 'handshake-outline' };

export default function TournamentCard({
  tournament,
  onPress,
}: {
  tournament: Tournament;
  onPress?: () => void;
}) {
  const tag = sourceTag(tournament);
  const place = [tournament.venueName, tournament.city].filter(Boolean).join(' · ');
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress}>
      <Card style={styles.card}>
        <View style={styles.top}>
          <IconTile icon={tag.icon} color={tag.color} size={44} />
          <View style={styles.info}>
            <Text style={styles.title} numberOfLines={2}>
              {tournament.name}
            </Text>
            <Text style={styles.sub}>{formatTournamentDates(tournament.startsAt, tournament.endsAt)}</Text>
            {place ? (
              <Text style={styles.sub} numberOfLines={1}>
                {place}
              </Text>
            ) : null}
          </View>
        </View>
        <View style={styles.bottom}>
          <Tag label={tag.label} color={tag.color} />
          {tournament.timeControl ? (
            <Text style={styles.time} numberOfLines={1}>
              {tournament.timeControl}
            </Text>
          ) : (
            <View style={styles.grow} />
          )}
          {tournament.distanceKm != null ? (
            <Text style={styles.distance}>
              {tournament.locationIsApproximate
                ? t('tournaments.aboutAway', { distance: formatDistance(tournament.distanceKm) })
                : t('common.away', { distance: formatDistance(tournament.distanceKm) })}
            </Text>
          ) : null}
        </View>
      </Card>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  top: { flexDirection: 'row', alignItems: 'flex-start' },
  info: { flex: 1, marginStart: spacing.md },
  title: { ...typography.bodyBold, color: colors.textPrimary },
  sub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  bottom: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, gap: spacing.sm },
  time: { ...typography.caption, color: colors.textSecondary, flex: 1 },
  grow: { flex: 1 },
  distance: { ...typography.caption, color: colors.textTertiary },
});
