import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTourStore, TOUR_SEEN_KEY } from '../tourStore';
import { TOUR_STEPS, tourText } from '@/tour/tourSteps';

const reset = () => useTourStore.setState({ visible: false, step: 0 });

describe('tourStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    reset();
  });

  it('shows the tour the first time', async () => {
    await useTourStore.getState().startIfNew();
    expect(useTourStore.getState()).toMatchObject({ visible: true, step: 0 });
  });

  it('does not show it again once finished', async () => {
    await useTourStore.getState().startIfNew();
    await useTourStore.getState().finish();
    expect(useTourStore.getState().visible).toBe(false);
    expect(await AsyncStorage.getItem(TOUR_SEEN_KEY)).toBeTruthy();

    await useTourStore.getState().startIfNew();
    expect(useTourStore.getState().visible).toBe(false);
  });

  it('can be replayed from Settings after it was seen', async () => {
    await AsyncStorage.setItem(TOUR_SEEN_KEY, 'x');
    useTourStore.getState().start();
    expect(useTourStore.getState()).toMatchObject({ visible: true, step: 0 });
  });

  it('steps forward and back, and finishes after the last step', async () => {
    const { start, next, back } = useTourStore.getState();
    start();
    back();
    expect(useTourStore.getState().step).toBe(0);
    next();
    next();
    back();
    expect(useTourStore.getState().step).toBe(1);

    for (let i = 1; i < TOUR_STEPS.length - 1; i++) next();
    expect(useTourStore.getState().step).toBe(TOUR_STEPS.length - 1);
    next();
    expect(useTourStore.getState().visible).toBe(false);
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(await AsyncStorage.getItem(TOUR_SEEN_KEY)).toBeTruthy();
  });
});

describe('tourText', () => {
  it('fills placeholders', () => {
    expect(tourText('step.counter', { current: 2, total: 8 })).toBe('2 of 8');
  });

  it('has text for every step', () => {
    for (const s of TOUR_STEPS) {
      expect(tourText(s.title).length).toBeGreaterThan(0);
      expect(tourText(s.body).length).toBeGreaterThan(0);
    }
  });
});
