import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { SettingsStackParamList } from '@/types';
import { useAuthStore } from '@/store/authStore';
import { useTourStore } from '@/store/tourStore';
import { AppHeader, Button, Card, IconTile, SectionHeader, TourTarget } from '@/components';
import { colors, spacing, typography } from '@/theme';
import { flipIcon, LanguageSetting, setLanguage, t, useI18nStore } from '@/i18n';
import { showAlert } from '@/components/AppDialog';

type Props = NativeStackScreenProps<SettingsStackParamList, 'Settings'>;

// Each language is named in itself so anyone can find their own
const LANGUAGE_OPTIONS: { value: LanguageSetting; label: () => string; sub?: () => string }[] = [
  { value: 'system', label: () => t('settings.languageSystem'), sub: () => t('settings.languageSystemSub') },
  { value: 'en', label: () => 'English' },
  { value: 'ar', label: () => 'العربية' },
];

interface Row {
  icon: string;
  color: string;
  label: string;
  sub: string;
  onPress: () => void;
  // Lets the app tour point at this row
  tourTarget?: string;
}

export default function SettingsScreen({ navigation }: Props) {
  const { logout, user } = useAuthStore();
  const startTour = useTourStore(s => s.start);

  const handleLogout = () => {
    showAlert(t('settings.logout'), t('settings.logoutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.logout'), style: 'destructive', onPress: () => logout() },
    ], { icon: 'logout' });
  };

  const languageSetting = useI18nStore(s => s.setting);
  const chooseLanguage = (value: LanguageSetting) => {
    if (value !== languageSetting) setLanguage(value);
  };


  const sections: { title: string; icon: string; color: string; rows: Row[] }[] = [
    {
      title: t('settings.account'),
      icon: 'account-cog-outline',
      color: colors.primary,
      rows: [
        {
          icon: 'account-edit-outline',
          color: colors.primary,
          label: t('settings.editProfile'),
          sub: t('settings.editProfileSub'),
          onPress: () => navigation.navigate('EditProfile'),
        },
        {
          icon: 'account-group-outline',
          color: colors.warning,
          label: t('settings.myGatherings'),
          sub: t('settings.myGatheringsSub'),
          onPress: () =>
            navigation.getParent()?.navigate('PlayStack', { screen: 'Play', params: { section: 'mine' } }),
        },
      ],
    },
    {
      title: t('settings.safety'),
      icon: 'shield-lock-outline',
      color: colors.secondary,
      rows: [
        {
          icon: 'account-cancel-outline',
          color: colors.danger,
          label: t('settings.blocked'),
          sub: t('settings.blockedSub'),
          onPress: () => navigation.navigate('BlockList'),
        },
      ],
    },
    {
      title: t('settings.app'),
      icon: 'chess-knight',
      color: colors.warning,
      rows: [
        {
          icon: 'map-marker-path',
          color: colors.primary,
          label: t('settings.tour'),
          sub: t('settings.tourSub'),
          onPress: () => {
            // The tour walks the tabs from their first screens
            navigation.popToTop();
            startTour();
          },
          tourTarget: 'settings.tour',
        },
        {
          icon: 'information-outline',
          color: colors.secondary,
          label: t('settings.about'),
          sub: t('settings.aboutSub'),
          onPress: () => navigation.navigate('About'),
        },
      ],
    },
  ];

  return (
    <View style={styles.flex}>
      <AppHeader subtitle={t('settings.title')} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.container}>
        {sections.map(section => (
          <View key={section.title} style={styles.section}>
            <SectionHeader title={section.title} icon={section.icon} color={section.color} />
            <Card padded={false}>
              {section.rows.map((row, index) => (
                <TourTarget key={row.label} id={row.tourTarget ?? ''}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    style={[styles.row, index < section.rows.length - 1 && styles.rowBorder]}
                    onPress={row.onPress}>
                    <IconTile icon={row.icon} color={row.color} size={40} />
                    <View style={styles.rowText}>
                      <Text style={styles.rowLabel}>{row.label}</Text>
                      <Text style={styles.rowSub}>{row.sub}</Text>
                    </View>
                    <Icon name={flipIcon('chevron-right')} size={20} color={colors.textTertiary} />
                  </TouchableOpacity>
                </TourTarget>
              ))}
            </Card>
          </View>
        ))}

        <View style={styles.section}>
          <SectionHeader title={t('settings.language')} icon="translate" color={colors.secondary} />
          <Card padded={false}>
            {LANGUAGE_OPTIONS.map((option, index) => {
              const selected = languageSetting === option.value;
              return (
                <TouchableOpacity
                  key={option.value}
                  activeOpacity={0.8}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.row, index < LANGUAGE_OPTIONS.length - 1 && styles.rowBorder]}
                  onPress={() => chooseLanguage(option.value)}>
                  <View style={styles.rowTextFlush}>
                    <Text style={styles.rowLabel}>{option.label()}</Text>
                    {option.sub ? <Text style={styles.rowSub}>{option.sub()}</Text> : null}
                  </View>
                  <Icon
                    name={selected ? 'radiobox-marked' : 'radiobox-blank'}
                    size={22}
                    color={selected ? colors.primary : colors.textTertiary}
                  />
                </TouchableOpacity>
              );
            })}
          </Card>
        </View>

        <Button
          title={t('settings.logout')}
          icon="logout"
          variant="dark"
          onPress={handleLogout}
          style={styles.logout}
        />
        {user && <Text style={styles.signedIn}>{t('settings.signedInAs', { email: user.email })}</Text>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  section: { marginBottom: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  rowText: { flex: 1, marginLeft: spacing.sm + 4 },
  rowTextFlush: { flex: 1 },
  rowLabel: { ...typography.bodyBold, fontWeight: '800', color: colors.textPrimary },
  rowSub: { ...typography.small, color: colors.textSecondary, marginTop: 2 },
  logout: { marginTop: spacing.sm },
  signedIn: {
    ...typography.small,
    color: colors.textTertiary,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
