import React, { useCallback, useEffect, useRef } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { currentTargetId, useTourStore } from '@/store/tourStore';

interface Props {
  /** Matches a step's `target` in src/tour/tourSteps.ts */
  id: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Marks a button the tour talks about. While that step is showing, it tells
 * the tour where it is on screen so the highlight can ring it.
 */
export default function TourTarget({ id, style, children }: Props) {
  const ref = useRef<View>(null);
  const active = useTourStore(s => s.visible && currentTargetId(s.step) === id);
  const setTargetRect = useTourStore(s => s.setTargetRect);
  const clearTarget = useTourStore(s => s.clearTarget);

  const measure = useCallback(() => {
    ref.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) setTargetRect(id, { x, y, width, height });
    });
  }, [id, setTargetRect]);

  useEffect(() => {
    if (!active) return;
    // The tour may have just switched tabs; measure again once things settle
    const timers = [0, 150, 400].map(ms => setTimeout(measure, ms));
    return () => timers.forEach(clearTimeout);
  }, [active, measure]);

  useEffect(() => () => clearTarget(id), [id, clearTarget]);

  return (
    <View ref={ref} collapsable={false} style={style} onLayout={active ? measure : undefined}>
      {children}
    </View>
  );
}
