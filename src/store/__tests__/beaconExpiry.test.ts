export {};

jest.mock('@services/lichessAuth', () => ({ LichessAuthCancelled: class extends Error {}, signInWithLichess: jest.fn() }));
jest.mock('@services/api', () => ({
  apiClient: { setAuthToken: jest.fn(), setOnSessionOver: jest.fn(), setAvailability: jest.fn() },
  errorMessage: (_e: any, fallback: string) => fallback,
  isSessionOver: () => false,
}));

jest.mock('@/utils/geolocation', () => ({ getCurrentLocation: jest.fn(), requestLocationPermission: jest.fn() }));

const { useAuthStore } = require('../authStore');
const { useLocationStore } = require('../locationStore');

describe('beacon expiry', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('turns the beacon off on the phone when its time is up', () => {
    const user = {
      id: 'u1',
      username: 'me',
      isAvailable: true,
      availabilityExpiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    };
    useAuthStore.setState({ user });
    expect(useLocationStore.getState().isAvailable).toBe(true);

    jest.advanceTimersByTime(14 * 60_000);
    expect(useLocationStore.getState().isAvailable).toBe(true);

    jest.advanceTimersByTime(2 * 60_000);
    expect(useLocationStore.getState().isAvailable).toBe(false);
    expect(useAuthStore.getState().user.isAvailable).toBe(false);
  });
});
