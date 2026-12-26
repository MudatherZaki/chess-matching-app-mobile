import React, { useCallback, useEffect, useRef, useState } from 'react';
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
// Space between a highlighted button and its ring
const RING_PAD = 6;
// Gap between the ring and the card
const CARD_GAP = spacing.md;

type Box = { x: number; y: number; width: number; height: number };

// Positions below are physical (from the left edge, as measureInWindow gives
// them). React Native swaps left and right in right-to-left layouts, so turn
// a physical x back into the `left` it will draw at.
const swapsInRTL = (): boolean => {
  try {
    return I18nManager.getConstants().doLeftAndRightSwapInRTL !== false;
  } catch {
    return true;
  }
};
const toLeft = (x: number, w: number, screenWidth: number) =>
  I18nManager.isRTL && swapsInRTL() ? screenWidth - x - w : x;

/**
 * Step-by-step walkthrough drawn over the tab screens. It opens each tab it
 * talks about and rings the button that step describes (or, when that button
 * isn't on screen, the tab's own button), dimming everything else.
 */
export default function AppTour({ tabBarHeight, onShowTab }: Props) {
  const { visible, step, target, next, back, finish } = useTourStore();
  const window = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(0)).current;
  const rootRef = useRef<View>(null);
  const [frame, setFrame] = useState<Box | null>(null);
  const [cardHeight, setCardHeight] = useState(0);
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

  // Where the overlay itself sits in the window, so measured buttons line up
  const measureRoot = useCallback(() => {
    rootRef.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) setFrame({ x, y, width, height });
    });
  }, []);

  if (!visible) return null;

  const width = frame?.width ?? window.width;
  const height = frame?.height ?? window.height;
  const barTop = height - tabBarHeight - bottom;

  // The button this step describes, if it has measured itself and is fully
  // on screen above the tab bar
  let hole: Box | null = null;
  if (target && current.target === target.id) {
    const box = {
      x: target.rect.x - (frame?.x ?? 0) - RING_PAD,
      y: target.rect.y - (frame?.y ?? 0) - RING_PAD,
      width: target.rect.width + RING_PAD * 2,
      height: target.rect.height + RING_PAD * 2,
    };
    if (box.y >= 0 && box.y + box.height <= barTop && box.x >= -RING_PAD && box.x + box.width <= width + RING_PAD) {
      hole = box;
    }
  }
  // Otherwise the tab's button. The tab bar runs right to left in Arabic.
  if (!hole && current.tab) {
    const tabWidth = width / TAB_ORDER.length;
    const index = TAB_ORDER.indexOf(current.tab);
    const slot = I18nManager.isRTL ? TAB_ORDER.length - 1 - index : index;
    hole = { x: slot * tabWidth + 4, y: barTop + 2, width: tabWidth - 8, height: tabBarHeight - 4 };
  }

  const dim = (x: number, y: number, w: number, h: number) =>
    w > 0 && h > 0 ? { top: y, height: h, left: toLeft(x, w, width), width: w } : null;
  const dims = hole
    ? [
        dim(0, 0, width, hole.y),
        dim(0, hole.y + hole.height, width, height - hole.y - hole.height),
        dim(0, hole.y, hole.x, hole.height),
        dim(hole.x + hole.width, hole.y, width - hole.x - hole.width, hole.height),
      ]
    : [dim(0, 0, width, height)];

  // Put the card on whichever side of the highlight has more room
  const cardPosition = !hole
    ? { top: height * 0.22 }
    : hole.y + hole.height / 2 < height / 2
      ? // ...but never past the bottom of the screen on a small phone
        { top: Math.max(0, Math.min(hole.y + hole.height + CARD_GAP, height - bottom - cardHeight - CARD_GAP)) }
      : { bottom: Math.min(height - hole.y + CARD_GAP, height - cardHeight - CARD_GAP) };

  return (
    <View
      ref={rootRef}
      collapsable={false}
      onLayout={measureRoot}
      style={StyleSheet.absoluteFill}
      accessibilityViewIsModal>
      {dims.map((d, i) => (d ? <View key={i} style={[styles.dim, d]} /> : null))}
      {hole && (
        <View
          pointerEvents="none"
          testID="tour-ring"
          style={[
            styles.ring,
            {
              top: hole.y,
              left: toLeft(hole.x, hole.width, width),
              width: hole.width,
              height: hole.height,
            },
          ]}
        />
      )}

      <Animated.View
        style={[
          styles.card,
          cardPosition,
          {
            opacity: fade,
            transform: [
              { translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
            ],
          },
        ]}
        onLayout={e => setCardHeight(e.nativeEvent.layout.height)}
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
