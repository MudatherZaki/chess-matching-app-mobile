import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HomeStackParamList, ReviewListResponse, UserPublicProfile } from '@/types';
import { apiClient } from '@/services/api';
import {
  Avatar,
  RatingBadge,
  Card,
  LinkedAccountCard,
  LoadingSpinner,
  Tag,
  Button,
  SendQuickMatchSheet,
} from '@/components';
import { useQuickMatchStore } from '@/store/quickMatchStore';
import { locateMe } from '@/store/locationStore';
import { colors, spacing, typography } from '@/theme';
import { REVIEW_TAG_LABELS } from '@/utils';
import { t } from '@/i18n';
import { showError } from '@/components/AppDialog';

type Props = NativeStackScreenProps<HomeStackParamList, 'UserProfile'>;

export default function UserProfileScreen({ route }: Props) {
  const { userId, player } = route.params;
  const { outgoing, send } = useQuickMatchStore();
  const [askToPlay, setAskToPlay] = useState(false);

  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [reviews, setReviews] = useState<ReviewListResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await apiClient.getUserProfile(userId);
        setProfile(data);
      } catch {
        showError(t('common.error'), t('player.couldntLoad'));
      } finally {
        setLoading(false);
      }
    })();
    // Reviews are a nice-to-have; the profile still shows without them
    apiClient
      .getReviewsForUser(userId)
      .then(setReviews)
      .catch(() => {});
  }, [userId]);

  if (loading) return <LoadingSpinner message={t('player.loading')} />;
  if (!profile) return null;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Avatar photoUrl={profile.photoUrl} username={profile.username} size={80} />
        <Text style={styles.name}>{profile.fullName || profile.username}</Text>
        <Text style={styles.username}>@{profile.username}</Text>
        {player ? (
          <Button
            title={outgoing?.recipient.id === userId ? t('player.askedToPlay') : t('player.playNow')}
            icon="lightning-bolt"
            onPress={() => setAskToPlay(true)}
            disabled={!!outgoing}
            style={styles.play}
          />
        ) : null}
      </View>

      {profile.bio ? (
        <Card style={styles.section}>
          <Text style={styles.bio}>{profile.bio}</Text>
        </Card>
      ) : null}

      {(profile.fideRating || profile.chessComRating || profile.lichessRating) && (
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>{t('player.ratings')}</Text>
          <View style={styles.badgeRow}>
            <RatingBadge label="FIDE" rating={profile.fideRating} />
            <RatingBadge label="Chess.com" rating={profile.chessComRating} />
            <RatingBadge label="Lichess" rating={profile.lichessRating} />
          </View>
        </Card>
      )}

      {profile.linkedAccounts?.map(account => (
        <View key={account.platform} style={styles.section}>
          <LinkedAccountCard account={account} />
        </View>
      ))}

      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>{t('player.whatPeopleSay')}</Text>
        {reviews && reviews.count > 0 ? (
          <>
            <View style={styles.badgeRow}>
              {reviews.tagCounts.map(tc => (
                <Tag
                  key={tc.tag}
                  label={`${REVIEW_TAG_LABELS[tc.tag]} · ${tc.count}`}
                  color={colors.primary}
                  style={styles.reviewTag}
                />
              ))}
              {reviews.noShowCount > 0 && (
                <Tag
                  label={t('player.missedMeetups', { count: reviews.noShowCount })}
                  color={colors.danger}
                  style={styles.reviewTag}
                />
              )}
            </View>
            {reviews.reviews
              .filter(r => r.comment)
              .slice(0, 3)
              .map(r => (
                <View key={r.id} style={styles.comment}>
                  <Text style={styles.commentText}>"{r.comment}"</Text>
                  <Text style={styles.commentBy}>@{r.reviewerUsername}</Text>
                </View>
              ))}
          </>
        ) : (
          <Text style={styles.helperText}>
            {t('player.noReviews')}
          </Text>
        )}
      </Card>

      <SendQuickMatchSheet
        player={askToPlay ? player ?? null : null}
        getPosition={async () => {
          const here = await locateMe();
          if (!here) throw new Error(t('quickMatch.needLocation'));
          return here;
        }}
        onSend={(p, boards, at) => send(p.id, boards, at)}
        onClose={() => setAskToPlay(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xl },
  header: { alignItems: 'center', marginBottom: spacing.lg },
  name: { ...typography.h2, color: colors.textPrimary, marginTop: spacing.md },
  username: { ...typography.body, color: colors.textSecondary, marginTop: 2 },
  play: { marginTop: spacing.md, alignSelf: 'stretch' },
  section: { marginBottom: spacing.md },
  sectionTitle: { ...typography.h3, color: colors.textPrimary, marginBottom: spacing.sm },
  bio: { ...typography.body, color: colors.textPrimary },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap' },
  reviewTag: { marginRight: spacing.sm, marginBottom: spacing.xs },
  comment: { marginTop: spacing.sm },
  commentText: { ...typography.body, color: colors.textPrimary, fontStyle: 'italic' },
  commentBy: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  helperText: { ...typography.caption, color: colors.textSecondary },
});
