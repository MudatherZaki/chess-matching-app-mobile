import React from 'react';
import { View, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TournamentsStackParamList } from '@/types';
import { AppHeader } from '@/components';
import { colors } from '@/theme';
import { t } from '@/i18n';
import TournamentsPane from './TournamentsPane';

type Props = NativeStackScreenProps<TournamentsStackParamList, 'Tournaments'>;

/** The Tournaments tab: FIDE and friendly tournaments near you. */
export default function TournamentsScreen({ navigation }: Props) {
  return (
    <View style={styles.flex}>
      <AppHeader subtitle={t('tabs.tournaments')} />
      <TournamentsPane header={null} navigation={navigation} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
});
