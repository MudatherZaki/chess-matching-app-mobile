import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { PlaySection, PlayStackParamList } from '@/types';
import { useGatheringStore } from '@/store/gatheringStore';
import { AppHeader, SegmentedControl, TourTarget } from '@/components';
import { colors, spacing } from '@/theme';
import { t } from '@/i18n';
import RadarSection from './RadarSection';
import GatheringsSection, { NearbyGatherings, isCurrent, useLoadGatherings } from './GatheringsSection';

type Props = NativeStackScreenProps<PlayStackParamList, 'Play'>;

/**
 * The Play tab. Nearby puts the Radar (ready players, quick match) and the
 * gatherings near you on one page; My Gatherings and Requests follow.
 */
export default function PlayScreen({ navigation, route }: Props) {
  const mine = useGatheringStore(s => s.mine);
  const requestCount = useGatheringStore(s => s.requestsToApprove.length);
  const load = useLoadGatherings();
  const [section, setSection] = useState<PlaySection>('nearby');

  // Once you pick a section yourself, the screen stops choosing for you
  const picked = useRef(false);
  const choose = useCallback((next: PlaySection) => {
    picked.current = true;
    setSection(next);
  }, []);

  // You're in a gathering right now: open on My Gatherings so it's the first thing you see
  const inCurrentGathering = mine.some(g => isCurrent(g));
  useEffect(() => {
    if (inCurrentGathering && !picked.current) setSection('mine');
  }, [inCurrentGathering]);

  // Asked to open a section (e.g. Nearby right after turning the beacon on)
  const asked = route.params?.section;
  useEffect(() => {
    if (!asked) return;
    choose(asked);
    navigation.setParams({ section: undefined });
  }, [asked, choose, navigation]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <View style={styles.flex}>
      <AppHeader subtitle={t('tabs.play')} />
      <TourTarget id="play.sections" style={styles.sections}>
        <SegmentedControl
          options={[
            { value: 'nearby' as PlaySection, label: t('gatherings.tabNearby'), icon: 'radar' },
            { value: 'mine' as PlaySection, label: t('gatherings.tabMine'), icon: 'account-group-outline' },
            {
              value: 'requests' as PlaySection,
              label: t('gatherings.tabRequests'),
              icon: 'hand-wave-outline',
              count: requestCount || undefined,
            },
          ]}
          value={section}
          onChange={choose}
        />
      </TourTarget>
      {section === 'nearby' ? (
        <RadarSection
          navigation={navigation}
          footer={<NearbyGatherings navigation={navigation} />}
          onRefresh={load}
        />
      ) : (
        <GatheringsSection section={section} navigation={navigation} onRefresh={load} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  sections: { marginHorizontal: spacing.md, marginBottom: spacing.md },
});
