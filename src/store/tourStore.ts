import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TOUR_STEPS } from '@/tour/tourSteps';

// Bump the version when the tour changes enough that everyone should see it again
export const TOUR_SEEN_KEY = 'tour.seen.v1';

/** A spot on screen, in window coordinates */
export interface TourRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface TourState {
  visible: boolean;
  step: number;
  /** Where the current step's button is, once its TourTarget has measured it */
  target: { id: string; rect: TourRect } | null;
  /** Shows the tour once per install; does nothing if it was finished or skipped before */
  startIfNew: () => Promise<void>;
  /** Shows the tour from the first step, e.g. from Settings */
  start: () => void;
  next: () => void;
  back: () => void;
  /** Closes the tour (finished or skipped) and remembers it was seen */
  finish: () => Promise<void>;
  /** Called by a TourTarget with its position; ignored unless it's the current step's */
  setTargetRect: (id: string, rect: TourRect) => void;
  /** Called by a TourTarget that goes away, so the highlight doesn't point at nothing */
  clearTarget: (id: string) => void;
}

export const currentTargetId = (step: number): string | undefined => TOUR_STEPS[step]?.target;

export const useTourStore = create<TourState>((set, get) => ({
  visible: false,
  step: 0,
  target: null,

  startIfNew: async () => {
    try {
      if (await AsyncStorage.getItem(TOUR_SEEN_KEY)) return;
    } catch {
      // If storage can't be read, showing the tour is the safer default
    }
    if (!get().visible) set({ visible: true, step: 0, target: null });
  },

  start: () => set({ visible: true, step: 0, target: null }),

  next: () => {
    const { step, finish } = get();
    if (step >= TOUR_STEPS.length - 1) {
      finish();
    } else {
      set({ step: step + 1, target: null });
    }
  },

  back: () => set(state => ({ step: Math.max(0, state.step - 1), target: null })),

  finish: async () => {
    set({ visible: false, step: 0, target: null });
    try {
      await AsyncStorage.setItem(TOUR_SEEN_KEY, new Date().toISOString());
    } catch {
      // Worst case the tour shows again next launch
    }
  },

  setTargetRect: (id, rect) => {
    const { visible, step, target } = get();
    if (!visible || currentTargetId(step) !== id) return;
    const same =
      target?.id === id &&
      target.rect.x === rect.x &&
      target.rect.y === rect.y &&
      target.rect.width === rect.width &&
      target.rect.height === rect.height;
    if (!same) set({ target: { id, rect } });
  },

  clearTarget: id => {
    if (get().target?.id === id) set({ target: null });
  },
}));
