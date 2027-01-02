import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import AppTour from '../AppTour';
import { useTourStore } from '@/store/tourStore';
import { TOUR_STEPS } from '@/tour/tourSteps';
import { translate } from '@/i18n';
import { APP_NAME } from '@/brand';

const en = (key: string) => translate('en', key, { appName: APP_NAME });

jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));

describe('AppTour', () => {
  // The card fades in; keep its animation off the real clock
  beforeAll(() => jest.useFakeTimers());
  afterAll(() => jest.useRealTimers());
  beforeEach(() => useTourStore.setState({ visible: true, step: 0, target: null }));

  it('renders nothing when hidden', () => {
    useTourStore.setState({ visible: false });
    const { toJSON } = render(<AppTour tabBarHeight={68} onShowTab={jest.fn()} />);
    expect(toJSON()).toBeNull();
  });

  it('walks through the steps and opens each tab it describes', () => {
    const onShowTab = jest.fn();
    const screen = render(<AppTour tabBarHeight={68} onShowTab={onShowTab} />);
    expect(screen.getByText(en('tour.welcomeTitle'))).toBeTruthy();
    expect(onShowTab).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText(en('tour.next')));
    expect(screen.getByText(en('tour.radarTitle'))).toBeTruthy();
    expect(onShowTab).toHaveBeenLastCalledWith('PlayStack');

    fireEvent.press(screen.getByText(en('tour.back')));
    expect(screen.getByText(en('tour.welcomeTitle'))).toBeTruthy();

    act(() => useTourStore.setState({ step: TOUR_STEPS.length - 1 }));
    expect(screen.getByText(en('tour.done'))).toBeTruthy();
    expect(screen.queryByText(en('tour.skip'))).toBeNull();
  });

  it('closes on Skip', () => {
    const screen = render(<AppTour tabBarHeight={68} onShowTab={jest.fn()} />);
    fireEvent.press(screen.getByText(en('tour.skip')));
    expect(useTourStore.getState().visible).toBe(false);
  });

  const ringStyle = (screen: ReturnType<typeof render>) =>
    StyleSheet.flatten(screen.getByTestId('tour-ring').props.style);
  const stepIndex = (id: string) => TOUR_STEPS.findIndex(s => s.id === id);

  it('rings the button the step describes once it has been measured', () => {
    const beacon = stepIndex('beacon');
    act(() => useTourStore.setState({ step: beacon }));
    const screen = render(<AppTour tabBarHeight={68} onShowTab={jest.fn()} />);

    act(() =>
      useTourStore.getState().setTargetRect('radar.beacon', { x: 16, y: 200, width: 300, height: 120 }),
    );
    expect(ringStyle(screen)).toMatchObject({ top: 194, left: 10, width: 312, height: 132 });

    // The next step on the same tab moves the ring to its own button
    fireEvent.press(screen.getByText(en('tour.next')));
    act(() =>
      useTourStore.getState().setTargetRect('radar.play', { x: 280, y: 420, width: 80, height: 36 }),
    );
    expect(ringStyle(screen)).toMatchObject({ top: 414, left: 274, width: 92, height: 48 });
  });

  it('ignores a button that belongs to another step', () => {
    act(() => useTourStore.setState({ step: stepIndex('radar') }));
    useTourStore.getState().setTargetRect('radar.play', { x: 1, y: 1, width: 10, height: 10 });
    expect(useTourStore.getState().target).toBeNull();
  });

  it('falls back to the tab button when the step’s button is not on screen', () => {
    act(() => useTourStore.setState({ step: stepIndex('settings') }));
    const screen = render(<AppTour tabBarHeight={68} onShowTab={jest.fn()} />);
    const tabStyle = ringStyle(screen);
    expect(tabStyle.top).toBeGreaterThan(600);

    // Scrolled below the tab bar: still the tab
    act(() =>
      useTourStore.getState().setTargetRect('header.profile', { x: 16, y: 5000, width: 300, height: 60 }),
    );
    expect(ringStyle(screen)).toMatchObject(tabStyle);
  });
});
