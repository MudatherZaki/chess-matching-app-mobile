import { AppState } from 'react-native';
import { create } from 'zustand';
import { apiClient } from '@services/api';
import { useAuthStore } from './authStore';
import { getCurrentLocation, requestLocationPermission } from '@/utils/geolocation';
import {
  Location,
  LocationState,
  NearbyUsersResponse,
  SetAvailabilityResponse,
  User,
} from '@/types';
import { t } from '@/i18n';

// Quick picks for the search radius, shared by the Radar and Profile screens'
// radius picker. Players can also drag a slider or type any distance up to
// MAX_RADIUS_KM (the server's limit).
export const RADIUS_OPTIONS_KM = [5, 10, 25, 100, 500, 1000] as const;
export { MAX_RADIUS_KM } from '@/utils/radius';

export const useLocationStore = create<
  LocationState & {
    setAvailability: (location: Location, expiresInMinutes?: number) => Promise<void>;
    setUnavailable: () => Promise<void>;
    setCurrentLocation: (location: Location) => void;
    getNearbyUsers: (radiusKm: number, position?: Location | null) => Promise<NearbyUsersResponse>;
    searchRadiusKm: number;
    setSearchRadius: (radiusKm: number) => void;
    clearError: () => void;
    // The latest beacon change from the live connection; the Radar reacts to it
    lastBeaconChange: { userId: string; isAvailable: boolean; at: number } | null;
    beaconChanged: (userId: string, isAvailable: boolean) => void;
  }
>(set => ({
  lastBeaconChange: null,
  beaconChanged: (userId, isAvailable) =>
    set({ lastBeaconChange: { userId, isAvailable, at: Date.now() } }),

  currentLocation: null,
  isAvailable: false,
  isLoading: false,
  error: null,
  searchRadiusKm: 10,

  setSearchRadius: radiusKm => {
    set({ searchRadiusKm: radiusKm });
  },

  setCurrentLocation: location => set({ currentLocation: location }),

  setAvailability: async (location, expiresInMinutes = 240) => {
    set({ isLoading: true, error: null });
    try {
      const response: SetAvailabilityResponse | undefined = await apiClient.setAvailability({
        isAvailable: true,
        latitude: location.latitude,
        longitude: location.longitude,
        expiresInMinutes,
        // Older servers only read hours
        expiresInHours: Math.min(24, Math.max(1, Math.round(expiresInMinutes / 60))),
      });

      set({
        currentLocation: location,
        isAvailable: true,
        isLoading: false,
      });

      // The beacon also updates the expiry on the profile. The
      // expiry must be the new one: the profile subscription below re-derives
      // isAvailable from it, and a stale one from a past beacon turns this one off
      const availabilityExpiresAt =
        response?.expiresAt ?? new Date(Date.now() + expiresInMinutes * 60_000).toISOString();
      const { user, updateUser } = useAuthStore.getState();
      if (user) updateUser({ ...user, isAvailable: true, availabilityExpiresAt });
    } catch (error: any) {
      const message = error.response?.data?.message || t('errors.setAvailability');
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  setUnavailable: async () => {
    set({ isLoading: true, error: null });
    try {
      await apiClient.setAvailability({
        isAvailable: false,
        latitude: 0,
        longitude: 0,
      });

      set({
        isAvailable: false,
        isLoading: false,
      });

      const { user, updateUser } = useAuthStore.getState();
      if (user) updateUser({ ...user, isAvailable: false });
    } catch (error: any) {
      const message = error.response?.data?.message || t('errors.setUnavailable');
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  getNearbyUsers: async (radiusKm, position) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.getNearbyUsers(radiusKm, position);
      set({ isLoading: false });
      return { ...response, users: response.users || [] };
    } catch (error: any) {
      const message = error.response?.data?.message || t('errors.loadNearby');
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  clearError: () => {
    set({ error: null });
  },
}));

const beaconLive = (user: User | null) =>
  !!user?.isAvailable &&
  (!user.availabilityExpiresAt || new Date(user.availabilityExpiresAt).getTime() > Date.now());

// Turns the beacon off on this phone the moment its time is up, so the app
// doesn't keep showing "Ready to play" until the profile next reloads
let expiryTimer: ReturnType<typeof setTimeout> | null = null;
const scheduleBeaconExpiry = (user: User | null) => {
  if (expiryTimer) clearTimeout(expiryTimer);
  expiryTimer = null;
  if (!beaconLive(user) || !user?.availabilityExpiresAt) return;
  const msLeft = new Date(user.availabilityExpiresAt).getTime() - Date.now();
  // setTimeout can't wait longer than ~24.8 days; beacons last at most 24 h
  expiryTimer = setTimeout(() => {
    expiryTimer = null;
    const { user: current, updateUser } = useAuthStore.getState();
    if (current && current.availabilityExpiresAt === user.availabilityExpiresAt) {
      updateUser({ ...current, isAvailable: false });
    } else {
      useLocationStore.setState({ isAvailable: beaconLive(current) });
    }
  }, Math.max(0, msLeft) + 500);
};

// The profile is the server's record of your beacon, so whenever it loads (sign-in,
// app restart) or changes, the beacon status follows it
useAuthStore.subscribe((state, prev) => {
  if (state.user !== prev.user) {
    useLocationStore.setState({ isAvailable: beaconLive(state.user) });
    scheduleBeaconExpiry(state.user);
  }
});

// Timers can be held up while the app is in the background, so check again
// when it comes back to the front
AppState.addEventListener('change', status => {
  if (status === 'active') {
    const { user, updateUser } = useAuthStore.getState();
    if (user?.isAvailable && !beaconLive(user)) updateUser({ ...user, isAvailable: false });
  }
});

/**
 * Where you are right now. The stored spot can be an old beacon, so this asks
 * GPS first and only falls back to it. Null when location is off.
 */
export const locateMe = async (): Promise<Location | null> => {
  if (await requestLocationPermission()) {
    try {
      const here = await getCurrentLocation();
      useLocationStore.getState().setCurrentLocation(here);
      return here;
    } catch {
      // fall through to the last known spot
    }
  }
  return useLocationStore.getState().currentLocation;
};
