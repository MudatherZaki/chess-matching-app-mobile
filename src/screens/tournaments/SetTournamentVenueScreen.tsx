import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TournamentsStackParamList } from '@/types';
import { apiClient, errorMessage } from '@services/api';
import { Button, Input, LoadingSpinner, SectionHeader } from '@/components';
import { colors, radius, spacing, typography } from '@/theme';
import { t } from '@/i18n';
import { showAlert, showError } from '@/components/AppDialog';

type Props = NativeStackScreenProps<TournamentsStackParamList, 'SetTournamentVenue'>;

/** For organizers: pin the real venue of a FIDE tournament, which FIDE lists only by city. */
export default function SetTournamentVenueScreen({ route, navigation }: Props) {
  const { tournamentId } = route.params;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [venueName, setVenueName] = useState('');
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState({ latitude: 30.0444, longitude: 31.2357 });

  useEffect(() => {
    apiClient
      .getTournament(tournamentId)
      .then(x => {
        setName(x.name);
        setVenueName(x.venueName ?? '');
        setAddress(x.address ?? '');
        if (x.latitude != null && x.longitude != null) setPin({ latitude: x.latitude, longitude: x.longitude });
      })
      .catch(e => showError(t('tournaments.loadFailed'), errorMessage(e, t('common.tryAgain'))))
      .finally(() => setLoading(false));
  }, [tournamentId]);

  const save = async () => {
    setSaving(true);
    try {
      await apiClient.setTournamentVenue(tournamentId, {
        venueName: venueName.trim() || undefined,
        address: address.trim() || undefined,
        latitude: pin.latitude,
        longitude: pin.longitude,
      });
      showAlert(t('tournaments.venueSaved'), name, undefined, { tone: 'success' });
      navigation.goBack();
    } catch (e) {
      showError(t('tournaments.saveFailed'), errorMessage(e, t('common.tryAgain')));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner message={t('common.loading')} />;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{name}</Text>
      <Text style={styles.hint}>{t('tournaments.venueHint')}</Text>
      <Input
        label={t('tournaments.venue')}
        icon="place"
        placeholder={t('tournaments.venuePlaceholder')}
        value={venueName}
        onChangeText={setVenueName}
        maxLength={200}
      />
      <Input label={t('tournaments.address')} value={address} onChangeText={setAddress} maxLength={500} />
      <SectionHeader title={t('tournaments.spotOnMap')} icon="map-marker-outline" />
      <Text style={styles.hint}>{t('create.pinHint')}</Text>
      <View style={styles.mapWrap}>
        <MapView
          provider={PROVIDER_DEFAULT}
          style={styles.map}
          region={{ ...pin, latitudeDelta: 0.05, longitudeDelta: 0.05 }}
          onPress={e => setPin(e.nativeEvent.coordinate)}>
          <Marker coordinate={pin} draggable onDragEnd={e => setPin(e.nativeEvent.coordinate)} pinColor={colors.primary} />
        </MapView>
      </View>
      <Button title={t('tournaments.saveChanges')} icon="check" loading={saving} onPress={save} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { ...typography.h3, color: colors.textPrimary, marginBottom: spacing.sm },
  hint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.md },
  mapWrap: {
    height: 260,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  map: { flex: 1 },
});
