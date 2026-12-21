import { create } from 'zustand';
import { apiClient } from '@services/api';
import { useAuthStore } from './authStore';
import { getCurrentLocation, requestLocationPermission } from '@/utils/geolocation';
import {
  Location,
  LocationState,
  NearbyUsersResponse,
  PublicPlace,
  SetAvailabilityResponse,
  User,
} from '@/types';

// Single source of truth for the selectable search radii, shared by the
// Radar screen's cycle button and the Profile screen's segmented control so
// the two can't silently drift out of sync with each other.
export const RADIUS_OPTIONS_KM = [1, 2, 5, 10] as const;

export const useLocationStore = create<
  LocationState & {
    // The public place your beacon is at, while it's live
    beaconPlace: string | null;
    // Your GPS position, and the public place you're at
    setAvailability: (location: Location, place: PublicPlace, expiresInHours?: number) => Promise<void>;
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
  beaconPlace: null,
  isAvailable: false,
  isLoading: false,
  error: null,
  searchRadiusKm: 10,

  setSearchRadius: radiusKm => {
    set({ searchRadiusKm: radiusKm });
  },

  setCurrentLocation: location => set({ currentLocation: location }),

  setAvailability: async (location, place, expiresInHours = 4) => {
    set({ isLoading: true, error: null });
    try {
      const response: SetAvailabilityResponse | undefined = await apiClient.setAvailability({
        isAvailable: true,
        latitude: location.latitude,
        longitude: location.longitude,
        expiresInHours,
        placeRef: place.ref,
      });

      set({
        currentLocation: location,
        beaconPlace: response?.place?.name ?? place.name,
        isAvailable: true,
        isLoading: false,
      });

      // The beacon also updates the expiry on the profile. The
      // expiry must be the new one: the profile subscription below re-derives
      // isAvailable from it, and a stale one from a past beacon turns this one off
      const availabilityExpiresAt =
        response?.expiresAt ?? new Date(Date.now() + expiresInHours * 3_600_000).toISOString();
      const { user, updateUser } = useAuthStore.getState();
      if (user) {
        updateUser({
          ...user,
          isAvailable: true,
          availabilityExpiresAt,
          beaconPlaceName: response?.place?.name ?? place.name,
        });
      }
    } catch (error: any) {
      const message = error.response?.data?.message || 'Failed to set availability';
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
        beaconPlace: null,
        isLoading: false,
      });

      const { user, updateUser } = useAuthStore.getState();
      if (user) updateUser({ ...user, isAvailable: false, beaconPlaceName: undefined });
    } catch (error: any) {
      const message = error.response?.data?.message || 'Failed to set unavailable';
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
      const message = error.response?.data?.message || 'Failed to fetch nearby users';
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

// The profile is the server's record of your beacon, so whenever it loads (sign-in,
// app restart) or changes, the beacon status follows it
useAuthStore.subscribe((state, prev) => {
  if (state.user !== prev.user) {
    const live = beaconLive(state.user);
    useLocationStore.setState({
      isAvailable: live,
      beaconPlace: live ? state.user?.beaconPlaceName ?? null : null,
    });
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
