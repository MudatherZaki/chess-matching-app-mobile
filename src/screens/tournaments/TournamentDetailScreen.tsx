import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Linking, Platform } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import MapView, { Circle, Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { Tournament, TournamentsStackParamList } from '@/types';
import { apiClient, errorMessage } from '@services/api';
import { formatTournamentDates, useTournamentStore } from '@/store/tournamentStore';
import { Button, Card, EmptyState, LoadingSpinner, SafetyNote, Tag, sourceTag } from '@/components';
import { colors, radius, spacing, typography } from '@/theme';
import { t } from '@/i18n';
import { showAlert, showError } from '@/components/AppDialog';

type Props = NativeStackScreenProps<TournamentsStackParamList, 'TournamentDetail'>;

export default function TournamentDetailScreen({ route, navigation }: Props) {
  const { tournamentId } = route.params;
  const removeLocal = useTournamentStore(s => s.removeLocal);
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Reload on focus so edits show when you come back from the form
  useFocusEffect(
    useCallback(() => {
      apiClient
        .getTournament(tournamentId)
        .then(x => {
          setTournament(x);
          setError(null);
        })
        .catch(e => setError(errorMessage(e, t('tournaments.loadFailed'))));
    }, [tournamentId]),
  );

  if (error && !tournament) {
    return <EmptyState icon="error-outline" title={t('tournaments.loadFailed')} subtitle={error} />;
  }
  if (!tournament) return <LoadingSpinner message={t('common.loading')} />;

  const tag = sourceTag(tournament);
  const point =
    tournament.latitude != null && tournament.longitude != null
      ? { latitude: tournament.latitude, longitude: tournament.longitude }
      : null;
  const place = [tournament.venueName, tournament.address, tournament.city, tournament.countryName]
    .filter(Boolean)
    .join(', ');

  const openMaps = () => {
    if (!point) return;
    // FIDE gives only a city, so search for the city instead of a pin in its centre
    const query = tournament.locationIsApproximate
      ? encodeURIComponent([tournament.city, tournament.countryName].filter(Boolean).join(', '))
      : `${point.latitude},${point.longitude}`;
    Linking.openURL(
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?${tournament.locationIsApproximate ? 'q' : 'daddr'}=${query}`
        : tournament.locationIsApproximate
          ? `https://www.google.com/maps/search/?api=1&query=${query}`
          : `https://www.google.com/maps/dir/?api=1&destination=${query}`,
    ).catch(() => {});
  };

  const confirmDelete = () =>
    showAlert(t('tournaments.deleteTitle'), t('tournaments.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('tournaments.delete'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await apiClient.deleteTournament(tournament.id);
            removeLocal(tournament.id);
            navigation.goBack();
          } catch (e) {
            showError(t('common.somethingWrong'), errorMessage(e, t('common.tryAgain')));
          } finally {
            setDeleting(false);
          }
        },
      },
    ], { icon: 'trash-can-outline' });

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Tag label={tag.label} color={tag.color} icon={tag.icon} style={styles.tag} />
      <Text style={styles.title}>{tournament.name}</Text>

      <Card style={styles.card}>
        <Row icon="calendar-range" text={formatTournamentDates(tournament.startsAt, tournament.endsAt, tournament.source === 'friendly')} />
        {place ? <Row icon="map-marker-outline" text={place} /> : null}
        {tournament.timeControl ? <Row icon="timer-outline" text={tournament.timeControl} /> : null}
        {tournament.contact ? <Row icon="phone-outline" text={tournament.contact} /> : null}
        {tournament.createdByUsername ? (
          <Row icon="account-outline" text={t('tournaments.addedBy', { name: tournament.createdByUsername })} />
        ) : null}
      </Card>

      {tournament.description ? <Text style={styles.description}>{tournament.description}</Text> : null}

      {point && (
        <View style={styles.mapWrap}>
          <MapView
            provider={PROVIDER_DEFAULT}
            style={styles.map}
            region={{
              ...point,
              latitudeDelta: tournament.locationIsApproximate ? 0.25 : 0.01,
              longitudeDelta: tournament.locationIsApproximate ? 0.25 : 0.01,
            }}
            scrollEnabled={false}>
            {tournament.locationIsApproximate ? (
              <Circle center={point} radius={5000} strokeColor={colors.secondary} fillColor={colors.secondary + '30'} />
            ) : (
              <Marker coordinate={point} pinColor={colors.primary} />
            )}
          </MapView>
        </View>
      )}
      {tournament.locationIsApproximate && <Text style={styles.hint}>{t('tournaments.approximateHint')}</Text>}

      {point && (
        <Button title={t('tournaments.openMaps')} icon="directions" variant="outline" onPress={openMaps} style={styles.button} />
      )}
      {tournament.canSetVenue && !tournament.canEdit && (
        <Button
          title={tournament.locationIsApproximate ? t('tournaments.setVenue') : t('tournaments.changeVenue')}
          icon="map-marker-check-outline"
          variant="outline"
          onPress={() => navigation.navigate('SetTournamentVenue', { tournamentId: tournament.id })}
          style={styles.button}
        />
      )}
      {tournament.website ? (
        <Button
          title={t('tournaments.openWebsite')}
          icon="web"
          variant="outline"
          onPress={() => Linking.openURL(tournament.website!).catch(() => {})}
          style={styles.button}
        />
      ) : null}
      {tournament.url ? (
        <Button
          title={
            /chess-results\.com/i.test(tournament.url)
              ? t('tournaments.openChessResults')
              : /fide\.com/i.test(tournament.url)
                ? t('tournaments.openFide')
                : t('tournaments.openLink')
          }
          icon="open-in-new"
          onPress={() => Linking.openURL(tournament.url!).catch(() => {})}
          style={styles.button}
        />
      ) : null}

      <SafetyNote />

      {tournament.canEdit && (
        <View style={styles.editRow}>
          <Button
            title={t('tournaments.edit')}
            icon="pencil-outline"
            variant="dark"
            onPress={() => navigation.navigate('EditTournament', { tournamentId: tournament.id })}
            style={styles.grow}
          />
          <Button
            title={t('tournaments.delete')}
            icon="trash-can-outline"
            variant="danger"
            loading={deleting}
            onPress={confirmDelete}
            style={[styles.grow, styles.deleteButton]}
          />
        </View>
      )}
    </ScrollView>
  );
}

function Row({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.row}>
      <Icon name={icon} size={18} color={colors.textSecondary} />
      <Text style={styles.rowText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  tag: { alignSelf: 'flex-start', marginBottom: spacing.sm },
  title: { ...typography.h2, color: colors.textPrimary, marginBottom: spacing.md },
  card: { marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginVertical: spacing.xs },
  rowText: { ...typography.body, color: colors.textPrimary, flex: 1 },
  description: { ...typography.body, color: colors.textPrimary, marginBottom: spacing.md },
  mapWrap: {
    height: 180,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  map: { flex: 1 },
  hint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.md },
  button: { marginBottom: spacing.md },
  editRow: { flexDirection: 'row', marginTop: spacing.md },
  grow: { flex: 1 },
  deleteButton: { marginStart: spacing.sm },
});
