import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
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
  beforeEach(() => useTourStore.setState({ visible: true, step: 0 }));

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
    expect(onShowTab).toHaveBeenLastCalledWith('HomeStack');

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
});
