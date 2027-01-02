import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { ProfileStackParamList } from '@/types';
import { useAuthStore } from '@/store/authStore';
import { useLocationStore } from '@/store/locationStore';
import {
  AppHeader,
  Avatar,
  RatingBadge,
  Card,
  SectionHeader,
  RadiusPicker,
  IconTile,
  Tag,
  LinkedAccountCard,
  TourTarget,
} from '@/components';
import { formatKm } from '@/utils/radius';
import { colors, spacing, typography } from '@/theme';
import { flipIcon, t } from '@/i18n';

type Props = NativeStackScreenProps<ProfileStackParamList, 'Profile'>;


export default function ProfileScreen({ navigation }: Props) {
  const { user } = useAuthStore();
  const { isAvailable, searchRadiusKm, setSearchRadius } = useLocationStore();
  const [pickingRadius, setPickingRadius] = useState(false);

  if (!user) return null;

  const ratings = [
    { label: 'FIDE', rating: user.fideRating, color: colors.primary },
    { label: 'Chess.com', rating: user.chessCom?.rating, color: colors.secondary },
    { label: 'Lichess', rating: user.lichess?.rating, color: colors.warning },
  ].filter(r => r.rating);

  return (
    <View style={styles.flex}>
      <AppHeader
        subtitle={t('profile.title')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        action={{ icon: 'cog-outline', label: t('settings.title'), onPress: () => navigation.navigate('Settings') }}
      />
      <ScrollView contentContainerStyle={styles.container}>
        <TourTarget id="profile.card">
        <TouchableOpacity activeOpacity={0.85} onPress={() => navigation.navigate('EditProfile')}>
          <Card style={styles.profileCard}>
            <Avatar
              photoUrl={user.photoUrl}
              username={user.username}
              size={68}
              status={isAvailable ? colors.primary : colors.textTertiary}
            />
            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {user.fullName || user.username}
                </Text>
                {user.fideId ? (
                  <Icon name="check-decagram" size={18} color={colors.primary} style={styles.verified} />
                ) : null}
              </View>
              <Text style={styles.handle}>@{user.username}</Text>
              <View style={styles.badgeRow}>
                {ratings.length > 0 ? (
                  ratings.slice(0, 2).map(r => (
                    <RatingBadge key={r.label} label={r.label} rating={r.rating} color={r.color} />
                  ))
                ) : (
                  <Tag label={t('player.unrated')} />
                )}
              </View>
            </View>
            <View style={styles.chevron}>
              <Icon name={flipIcon('chevron-right')} size={20} color={colors.textPrimary} />
            </View>
          </Card>
        </TouchableOpacity>
        </TourTarget>

        {user.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}

        <View style={styles.section}>
          <SectionHeader title={t('profile.radarSection')} icon="radar" />
          <Card>
            <TouchableOpacity
              style={styles.radiusHeader}
              activeOpacity={0.8}
              onPress={() => setPickingRadius(true)}>
              <Text style={[styles.rowTitle, styles.flexFill]}>{t('profile.radius')}</Text>
              <Text style={styles.radiusValue}>{formatKm(searchRadiusKm)}</Text>
              <Icon name="pencil-outline" size={18} color={colors.textSecondary} style={styles.radiusEdit} />
            </TouchableOpacity>
            <RadiusPicker
              visible={pickingRadius}
              value={searchRadiusKm}
              onChange={setSearchRadius}
              onClose={() => setPickingRadius(false)}
            />

            <View style={styles.divider} />

            <TouchableOpacity
              style={styles.row}
              activeOpacity={0.8}
              onPress={() =>
                navigation.getParent()?.navigate('PlayStack', {
                  screen: 'SetAvailability',
                  initial: false,
                })
              }>
              <View style={styles.flexFill}>
                <Text style={styles.rowTitle}>{t('profile.liveBeacon')}</Text>
                <Text style={styles.rowSub}>
                  {isAvailable
                    ? t('profile.beaconOn')
                    : t('profile.beaconOff')}
                </Text>
              </View>
              <Tag
                label={isAvailable ? t('beacon.online') : t('header.offline')}
                dot
                color={isAvailable ? colors.primary : colors.textTertiary}
              />
              <Icon name={flipIcon('chevron-right')} size={20} color={colors.textTertiary} />
            </TouchableOpacity>
          </Card>
        </View>

        {ratings.length > 0 && (
          <View style={styles.section}>
            <SectionHeader title={t('profile.linkedRatings')} icon="view-grid-outline" color={colors.secondary} />
            <Card>
              <View style={styles.badgeRow}>
                {ratings.map(r => (
                  <RatingBadge key={r.label} label={r.label} rating={r.rating} color={r.color} />
                ))}
              </View>
            </Card>
          </View>
        )}

        <View style={styles.section}>
          <SectionHeader title={t('profile.onlineAccounts')} icon="link-variant" color={colors.warning} />
          {user.linkedAccounts?.length ? (
            user.linkedAccounts.map(account => (
              <View key={account.platform} style={styles.linkedAccount}>
                <LinkedAccountCard account={account} />
              </View>
            ))
          ) : (
            <TouchableOpacity activeOpacity={0.85} onPress={() => navigation.navigate('EditProfile')}>
              <Card style={styles.row}>
                <IconTile icon="chess-knight" color={colors.warning} />
                <View style={styles.gearInfo}>
                  <Text style={styles.rowTitle}>{t('profile.linkTitle')}</Text>
                  <Text style={styles.rowSub}>{t('profile.linkSub')}</Text>
                </View>
                <Icon name={flipIcon('chevron-right')} size={20} color={colors.textTertiary} />
              </Card>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.gatheringsLink}
          onPress={() => navigation.getParent()?.navigate('PlayStack', {
              screen: 'Play',
              params: { section: 'mine' },
            })}>
          <Card style={styles.row}>
            <IconTile icon="account-group-outline" color={colors.warning} />
            <View style={styles.gearInfo}>
              <Text style={styles.rowTitle}>{t('settings.myGatherings')}</Text>
              <Text style={styles.rowSub}>{t('settings.myGatheringsSub')}</Text>
            </View>
            <Icon name={flipIcon('chevron-right')} size={20} color={colors.textTertiary} />
          </Card>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}


const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  flexFill: { flex: 1 },
  container: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  profileInfo: { flex: 1, marginLeft: spacing.md },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  name: { ...typography.h2, fontWeight: '800', color: colors.textPrimary, flexShrink: 1 },
  verified: { marginLeft: 6 },
  handle: { ...typography.caption, color: colors.textSecondary, marginTop: 1 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm },
  chevron: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },
  bio: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  section: { marginTop: spacing.lg },
  radiusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  radiusValue: {
    ...typography.label,
    fontSize: 16,
    letterSpacing: 0,
    textTransform: 'none',
    color: colors.primary,
  },
  radiusEdit: { marginLeft: spacing.sm },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowTitle: { ...typography.bodyBold, fontWeight: '800', color: colors.textPrimary },
  rowSub: { ...typography.small, color: colors.textSecondary, marginTop: 2, marginRight: spacing.sm },
  gearInfo: { flex: 1, marginLeft: spacing.sm + 4 },
  linkedAccount: { marginBottom: spacing.sm },
  gatheringsLink: { marginTop: spacing.md },
});
