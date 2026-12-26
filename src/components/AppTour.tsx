import React, { useEffect, useRef } from 'react';
import {
  Animated,
  I18nManager,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppTabParamList } from '@/types';
import { useTourStore } from '@/store/tourStore';
import { TAB_ORDER, TOUR_STEPS, tourBodyKey, tourTitleKey } from '@/tour/tourSteps';
import { useT } from '@/i18n';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import Button from './Button';
import { APP_NAME } from '@/brand';

const DIM = 'rgba(3, 6, 10, 0.78)';

interface Props {
  /** Height of the tab bar above the home-indicator inset */
  tabBarHeight: number;
  /** Opens a tab so the user sees the screen being described */
  onShowTab: (tab: keyof AppTabParamList) => void;
}

/**
 * Step-by-step walkthrough drawn over the tab screens. It opens each tab it
 * talks about and rings that tab's button, dimming everything else.
 */
export default function AppTour({ tabBarHeight, onShowTab }: Props) {
  const { visible, step, next, back, finish } = useTourStore();
  const { width, height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(0)).current;
  const t = useT();

  const current = TOUR_STEPS[Math.min(step, TOUR_STEPS.length - 1)];
  const isLast = step === TOUR_STEPS.length - 1;

  useEffect(() => {
    if (visible && current.tab) onShowTab(current.tab);
  }, [visible, current.tab, onShowTab]);

  useEffect(() => {
    if (!visible) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [visible, step, fade]);

  if (!visible) return null;

  // The tab bar mirrors in right-to-left languages, so the highlight does too
  const tabWidth = width / TAB_ORDER.length;
  const barTop = height - tabBarHeight - bottom;
  const tabIndex = current.tab ? TAB_ORDER.indexOf(current.tab) : -1;
  const slot = I18nManager.isRTL ? TAB_ORDER.length - 1 - tabIndex : tabIndex;
  const hole = tabIndex >= 0 ? { x: slot * tabWidth, w: tabWidth } : null;

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      {hole ? (
        <>
          <View style={[styles.dim, { top: 0, left: 0, right: 0, height: barTop }]} />
          <View style={[styles.dim, { top: barTop, bottom: 0, left: 0, width: hole.x }]} />
          <View
            style={[styles.dim, { top: barTop, bottom: 0, left: hole.x + hole.w, right: 0 }]}
          />
          <View style={[styles.dim, { top: barTop + tabBarHeight, bottom: 0, left: hole.x, width: hole.w }]} />
          <View
            pointerEvents="none"
            style={[
              styles.ring,
              { top: barTop + 2, left: hole.x + 4, width: hole.w - 8, height: tabBarHeight - 4 },
            ]}
          />
        </>
      ) : (
        <View style={[styles.dim, StyleSheet.absoluteFill]} />
      )}

      <Animated.View
        style={[
          styles.card,
          hole
            ? { bottom: tabBarHeight + bottom + spacing.lg }
            : { top: height * 0.22 },
          {
            opacity: fade,
            transform: [
              { translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
            ],
          },
        ]}
        accessibilityLiveRegion="polite">
        <View style={styles.headerRow}>
          <View style={styles.iconTile}>
            <Icon name={current.icon} size={24} color={colors.primary} />
          </View>
          <Text style={styles.counter}>
            {t('tour.counter', { current: step + 1, total: TOUR_STEPS.length })}
          </Text>
          {!isLast && (
            <TouchableOpacity onPress={finish} hitSlop={12} accessibilityRole="button">
              <Text style={styles.skip}>{t('tour.skip')}</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.title} accessibilityRole="header">
          {t(tourTitleKey(current), { appName: APP_NAME })}
        </Text>
        <Text style={styles.body}>{t(tourBodyKey(current), { appName: APP_NAME })}</Text>

        <View style={styles.dots}>
          {TOUR_STEPS.map((s, i) => (
            <View key={s.id} style={[styles.dot, i === step && styles.dotActive]} />
          ))}
        </View>

        <View style={styles.buttons}>
          {step > 0 && (
            <Button
              title={t('tour.back')}
              variant="dark"
              onPress={back}
              style={styles.button}
            />
          )}
          <Button
            title={t(isLast ? 'tour.done' : 'tour.next')}
            icon={isLast ? 'chess-pawn' : undefined}
            onPress={next}
            style={styles.button}
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { position: 'absolute', backgroundColor: DIM },
  ring: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: radius.md,
  },
  card: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.sm,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  counter: {
    ...typography.label,
    flex: 1,
    color: colors.textSecondary,
    marginStart: spacing.sm + 4,
    textAlign: 'left',
  },
  skip: { ...typography.bodyBold, color: colors.textSecondary },
  title: { ...typography.h3, color: colors.textPrimary, textAlign: 'left' },
  body: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    lineHeight: 22,
    textAlign: 'left',
  },
  dots: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.lg },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 3,
    backgroundColor: colors.border,
  },
  dotActive: { width: 18, backgroundColor: colors.primary },
  buttons: { flexDirection: 'row', marginTop: spacing.lg, gap: spacing.sm },
  button: { flex: 1 },
});
