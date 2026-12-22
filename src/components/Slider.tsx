import React, { useRef, useState } from 'react';
import { View, StyleSheet, PanResponder, LayoutChangeEvent, ViewStyle, I18nManager } from 'react-native';
import { colors, radius } from '@/theme';

const THUMB = 28;

/**
 * A plain-JS slider (no native module). It works on a 0..1 position; the
 * caller maps that to its own values, e.g. a log scale for distances.
 */
export default function Slider({
  position,
  onChange,
  onRelease,
  style,
}: {
  position: number; // 0..1
  onChange: (position: number) => void;
  onRelease?: () => void;
  style?: ViewStyle;
}) {
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const startRef = useRef(0);
  const positionRef = useRef(position);
  positionRef.current = position;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onReleaseRef = useRef(onRelease);
  onReleaseRef.current = onRelease;

  const usable = () => Math.max(1, widthRef.current - THUMB);
  const clamp = (p: number) => Math.min(1, Math.max(0, p));

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: evt => {
        // Jump to where the finger landed, then follow it
        const fromLeft = (evt.nativeEvent.locationX - THUMB / 2) / usable();
        // In right-to-left layouts the slider fills from the right
        const p = clamp(I18nManager.isRTL ? 1 - fromLeft : fromLeft);
        startRef.current = p;
        onChangeRef.current(p);
      },
      onPanResponderMove: (_evt, gesture) => {
        const dx = I18nManager.isRTL ? -gesture.dx : gesture.dx;
        onChangeRef.current(clamp(startRef.current + dx / usable()));
      },
      onPanResponderRelease: () => onReleaseRef.current?.(),
      onPanResponderTerminate: () => onReleaseRef.current?.(),
    }),
  ).current;

  const onLayout = (e: LayoutChangeEvent) => {
    widthRef.current = e.nativeEvent.layout.width;
    setWidth(e.nativeEvent.layout.width);
  };

  const left = clamp(position) * Math.max(0, width - THUMB);

  return (
    <View style={[styles.hit, style]} onLayout={onLayout} {...responder.panHandlers}>
      <View pointerEvents="none" style={styles.track} />
      <View pointerEvents="none" style={[styles.fill, { width: left + THUMB / 2 }]} />
      <View pointerEvents="none" style={[styles.thumb, { left }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { height: 44, justifyContent: 'center' },
  track: {
    position: 'absolute',
    left: THUMB / 2,
    right: THUMB / 2,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.border,
  },
  fill: {
    position: 'absolute',
    left: 0,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  thumb: {
    position: 'absolute',
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.surface,
  },
});
