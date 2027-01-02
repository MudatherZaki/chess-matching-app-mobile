import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SaveTournamentRequest, TournamentsStackParamList } from '@/types';
import { apiClient, errorMessage } from '@services/api';
import { useLocationStore } from '@/store/locationStore';
import { formatTournamentDates } from '@/store/tournamentStore';
import { Button, Chip, Input, LoadingSpinner, SectionHeader } from '@/components';
import { colors, radius, spacing, typography } from '@/theme';
import { getCurrentLocation, requestLocationPermission } from '@/utils/geolocation';
import { timeUtils } from '@/utils';
import { cityCentre, fetchFideEvent, fideEventCode, fideEventUrl, fullCityName } from '@/utils/fideLink';
import { flipIcon, t } from '@/i18n';
import { showAlert, showError } from '@/components/AppDialog';

type Props = NativeStackScreenProps<TournamentsStackParamList, 'EditTournament'>;

const DAY_MS = 24 * 3_600_000;
const LENGTH_OPTIONS = [1, 2, 3, 7];
const TIME_CONTROLS = ['Standard', 'Rapid', 'Blitz'];

// Next Friday at 17:00, a sensible first guess for a friendly tournament
function defaultStart() {
  const d = new Date();
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
  d.setHours(17, 0, 0, 0);
  return d;
}

export default function EditTournamentScreen({ route, navigation }: Props) {
  const tournamentId = route.params?.tournamentId;
  const currentLocation = useLocationStore(s => s.currentLocation);

  const [loading, setLoading] = useState(!!tournamentId);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [venueName, setVenueName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [pin, setPin] = useState(currentLocation ?? { latitude: 30.0444, longitude: 31.2357 });
  const [startsAt, setStartsAt] = useState(defaultStart);
  const [days, setDays] = useState(1);
  const [timeControl, setTimeControl] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [contact, setContact] = useState('');
  const [fideLink, setFideLink] = useState('');
  const [fideCode, setFideCode] = useState<string | null>(null);
  const [readingFide, setReadingFide] = useState(false);

  useEffect(() => {
    if (tournamentId) {
      navigation.setOptions({ headerTitle: t('tournaments.editTitle') });
      apiClient
        .getTournament(tournamentId)
        .then(x => {
          setName(x.name);
          setVenueName(x.venueName ?? '');
          setAddress(x.address ?? '');
          setCity(x.city ?? '');
          if (x.latitude != null && x.longitude != null) setPin({ latitude: x.latitude, longitude: x.longitude });
          const start = new Date(x.startsAt);
          setStartsAt(start);
          if (x.endsAt) {
            const span = Math.round((new Date(x.endsAt).getTime() - start.getTime()) / DAY_MS);
            setDays(Math.max(1, span + 1));
          }
          setTimeControl(x.timeControl ?? '');
          setDescription(x.description ?? '');
          setUrl(x.url ?? '');
          setContact(x.contact ?? '');
        })
        .catch(e => showError(t('tournaments.loadFailed'), errorMessage(e, t('common.tryAgain'))))
        .finally(() => setLoading(false));
      return;
    }
    // A new one: start the pin where you are now
    (async () => {
      if (await requestLocationPermission()) {
        try {
          setPin(await getCurrentLocation());
        } catch {
          // keep the last known or default pin
        }
      }
    })();
  }, [tournamentId, navigation]);

  // Our server can't reach FIDE's site, so the phone reads the page itself
  const fillFromFide = async () => {
    const code = fideEventCode(fideLink);
    if (!code) {
      showAlert(t('tournaments.fideLinkFailedTitle'), t('tournaments.fideLinkBad'), undefined, { icon: 'link-off' });
      return;
    }
    setReadingFide(true);
    try {
      const event = await fetchFideEvent(code);
      if (!event) throw new Error('No tournament on that page');
      setFideCode(code);
      if (event.name) setName(event.name);
      if (event.city) {
        setCity(fullCityName(event.city));
        const centre = cityCentre(event.city);
        if (centre) setPin(centre);
      }
      if (event.startDate) {
        const [y, m, d] = event.startDate.split('-').map(Number);
        const start = new Date(y, m - 1, d, 10, 0, 0, 0);
        setStartsAt(start);
        if (event.endDate) {
          const [ey, em, ed] = event.endDate.split('-').map(Number);
          const span = Math.round((new Date(ey, em - 1, ed, 10).getTime() - start.getTime()) / DAY_MS);
          setDays(Math.max(1, span + 1));
        } else {
          setDays(1);
        }
      }
      if (event.timeControl) setTimeControl(event.timeControl);
      setUrl(fideEventUrl(code));
    } catch {
      showError(t('tournaments.fideLinkFailedTitle'), t('tournaments.fideLinkFailedBody'));
    } finally {
      setReadingFide(false);
    }
  };

  const lengthOptions = LENGTH_OPTIONS.includes(days) ? LENGTH_OPTIONS : [...LENGTH_OPTIONS, days].sort((a, b) => a - b);

  const shift = (ms: number) => setStartsAt(d => new Date(d.getTime() + ms));
  const endsAt = days > 1 ? new Date(startsAt.getTime() + (days - 1) * DAY_MS) : null;

  const save = async () => {
    if (!name.trim()) {
      showAlert(t('tournaments.nameMissingTitle'), t('tournaments.nameMissingBody'), undefined, {
        icon: 'trophy-outline',
      });
      return;
    }
    const body: SaveTournamentRequest = {
      name: name.trim(),
      venueName: venueName.trim() || undefined,
      address: address.trim() || undefined,
      city: city.trim() || undefined,
      latitude: pin.latitude,
      longitude: pin.longitude,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt?.toISOString(),
      timeControl: timeControl.trim() || undefined,
      description: description.trim() || undefined,
      url: url.trim() ? (/^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`) : undefined,
      contact: contact.trim() || undefined,
      fideEventId: !tournamentId && fideCode ? fideCode : undefined,
    };
    setSaving(true);
    try {
      const saved = tournamentId
        ? await apiClient.updateTournament(tournamentId, body)
        : await apiClient.createTournament(body);
      if (tournamentId) navigation.goBack();
      else navigation.replace('TournamentDetail', { tournamentId: saved.id });
    } catch (e) {
      showError(t('tournaments.saveFailed'), errorMessage(e, t('common.tryAgain')));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner message={t('common.loading')} />;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {!tournamentId && (
        <View style={styles.fideBox}>
          <SectionHeader title={t('tournaments.fideLinkTitle')} icon="link-variant" />
          {fideCode ? (
            <>
              <Text style={styles.hint}>{t('tournaments.fideLinkFilled', { code: fideCode })}</Text>
              <Button
                title={t('tournaments.fideLinkClear')}
                variant="outline"
                size="sm"
                onPress={() => {
                  setFideCode(null);
                  setFideLink('');
                }}
              />
            </>
          ) : (
            <>
              <Text style={styles.hint}>{t('tournaments.fideLinkHint')}</Text>
              <Input
                placeholder="https://ratings.fide.com/tournament_information.phtml?event=…"
                value={fideLink}
                onChangeText={setFideLink}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                maxLength={500}
              />
              <Button
                title={t('tournaments.fideLinkRead')}
                icon="download"
                variant="outline"
                size="sm"
                loading={readingFide}
                disabled={!fideLink.trim()}
                onPress={fillFromFide}
              />
            </>
          )}
        </View>
      )}
      <Input
        label={t('tournaments.name')}
        icon="emoji-events"
        placeholder={t('tournaments.namePlaceholder')}
        value={name}
        onChangeText={setName}
        maxLength={300}
      />
      <Input
        label={t('tournaments.venue')}
        icon="place"
        placeholder={t('tournaments.venuePlaceholder')}
        value={venueName}
        onChangeText={setVenueName}
        maxLength={200}
      />
      <Input label={t('tournaments.address')} value={address} onChangeText={setAddress} maxLength={500} />
      <Input label={t('tournaments.city')} value={city} onChangeText={setCity} maxLength={200} />

      <SectionHeader title={t('tournaments.spotOnMap')} icon="map-marker-outline" />
      <Text style={styles.hint}>{t('create.pinHint')}</Text>
      <View style={styles.mapWrap}>
        <MapView
          provider={PROVIDER_DEFAULT}
          style={styles.map}
          region={{ ...pin, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
          showsUserLocation
          onPress={e => setPin(e.nativeEvent.coordinate)}>
          <Marker coordinate={pin} draggable onDragEnd={e => setPin(e.nativeEvent.coordinate)} pinColor={colors.primary} />
        </MapView>
      </View>

      <SectionHeader title={t('tournaments.starts')} icon="calendar-clock" />
      <Stepper
        label={timeUtils.formatDate(startsAt)}
        onLess={() => shift(-DAY_MS)}
        onMore={() => shift(DAY_MS)}
      />
      <Stepper
        label={timeUtils.formatTime(startsAt)}
        onLess={() => shift(-30 * 60_000)}
        onMore={() => shift(30 * 60_000)}
      />

      <SectionHeader title={t('tournaments.length')} icon="timer-sand" />
      <View style={styles.chips}>
        {lengthOptions.map(d => (
          <Chip key={d} label={t('tournaments.days', { count: d })} active={days === d} onPress={() => setDays(d)} />
        ))}
      </View>
      <Text style={styles.hint}>{formatTournamentDates(startsAt.toISOString(), endsAt?.toISOString(), true)}</Text>

      <SectionHeader title={t('tournaments.timeControl')} icon="timer-outline" />
      <View style={styles.chips}>
        {TIME_CONTROLS.map(tc => (
          <Chip
            key={tc}
            label={t(`tournaments.tc${tc}`)}
            active={timeControl === tc}
            onPress={() => setTimeControl(timeControl === tc ? '' : tc)}
          />
        ))}
      </View>
      <Input
        placeholder={t('tournaments.timeControlPlaceholder')}
        value={TIME_CONTROLS.includes(timeControl) ? '' : timeControl}
        onChangeText={setTimeControl}
        maxLength={300}
      />

      <Input
        label={t('tournaments.description')}
        placeholder={t('tournaments.descriptionPlaceholder')}
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={4000}
        style={styles.multiline}
      />
      <Input
        label={t('tournaments.link')}
        icon="link"
        placeholder="https://instagram.com/..."
        value={url}
        onChangeText={setUrl}
        autoCapitalize="none"
        keyboardType="url"
        maxLength={500}
      />
      <Input
        label={t('tournaments.contact')}
        icon="phone"
        placeholder={t('tournaments.contactPlaceholder')}
        value={contact}
        onChangeText={setContact}
        maxLength={200}
      />

      <Button
        title={tournamentId ? t('tournaments.saveChanges') : t('tournaments.publish')}
        icon="check"
        loading={saving}
        onPress={save}
      />
    </ScrollView>
  );
}

function Stepper({ label, onLess, onMore }: { label: string; onLess: () => void; onMore: () => void }) {
  return (
    <View style={styles.stepper}>
      <TouchableOpacity onPress={onLess} style={styles.stepButton} accessibilityLabel="-">
        <Icon name={flipIcon('chevron-left')} size={22} color={colors.textPrimary} />
      </TouchableOpacity>
      <Text style={styles.stepLabel}>{label}</Text>
      <TouchableOpacity onPress={onMore} style={styles.stepButton} accessibilityLabel="+">
        <Icon name={flipIcon('chevron-right')} size={22} color={colors.textPrimary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  hint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.sm },
  mapWrap: {
    height: 220,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  map: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  stepButton: { padding: spacing.md },
  stepLabel: { ...typography.bodyBold, color: colors.textPrimary },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  fideBox: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
});
