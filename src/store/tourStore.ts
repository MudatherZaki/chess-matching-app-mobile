import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TOUR_STEPS } from '@/tour/tourSteps';

// Bump the version when the tour changes enough that everyone should see it again
export const TOUR_SEEN_KEY = 'tour.seen.v1';

interface TourState {
  visible: boolean;
  step: number;
  /** Shows the tour once per install; does nothing if it was finished or skipped before */
  startIfNew: () => Promise<void>;
  /** Shows the tour from the first step, e.g. from Settings */
  start: () => void;
  next: () => void;
  back: () => void;
  /** Closes the tour (finished or skipped) and remembers it was seen */
  finish: () => Promise<void>;
}

export const useTourStore = create<TourState>((set, get) => ({
  visible: false,
  step: 0,

  startIfNew: async () => {
    try {
      if (await AsyncStorage.getItem(TOUR_SEEN_KEY)) return;
    } catch {
      // If storage can't be read, showing the tour is the safer default
    }
    if (!get().visible) set({ visible: true, step: 0 });
  },

  start: () => set({ visible: true, step: 0 }),

  next: () => {
    const { step, finish } = get();
    if (step >= TOUR_STEPS.length - 1) {
      finish();
    } else {
      set({ step: step + 1 });
    }
  },

  back: () => set(state => ({ step: Math.max(0, state.step - 1) })),

  finish: async () => {
    set({ visible: false, step: 0 });
    try {
      await AsyncStorage.setItem(TOUR_SEEN_KEY, new Date().toISOString());
    } catch {
      // Worst case the tour shows again next launch
    }
  },
}));
