import Geolocation from '@react-native-community/geolocation';
import { Location } from '@/types';
import { t } from '@/i18n';

// Android defaults to the raw LocationManager, where high accuracy means GPS
// only — indoors that rarely gets a fix before the timeout. The fused provider
// blends GPS, Wi-Fi and cell and falls back to the stock manager when Play
// Services is missing.
Geolocation.setRNConfiguration({
  skipPermissionRequests: false,
  locationProvider: 'playServices',
});

// Once granted, location stays granted for the app's lifetime (iOS restarts
// the app if it's revoked in Settings), so don't ask again
let permissionGranted = false;
// One request at a time: screens that ask together share the answer
let pendingRequest: Promise<boolean> | null = null;

// How long to wait for iOS to answer. The library only calls back when iOS
// reports a status change, so a second request after permission was already
// given can wait forever.
const PERMISSION_TIMEOUT_MS = 4000;

// Request permissions (iOS specific)
export const requestLocationPermission = async (): Promise<boolean> => {
  if (permissionGranted) return true;
  if (pendingRequest) return pendingRequest;
  try {
    pendingRequest = new Promise<boolean>(resolve => {
      // No answer in time: carry on and let the location request itself
      // succeed or report that access is denied
      const timer = setTimeout(() => resolve(true), PERMISSION_TIMEOUT_MS);
      Geolocation.requestAuthorization(
        () => {
          clearTimeout(timer);
          resolve(true);
        },
        () => {
          clearTimeout(timer);
          resolve(false);
        }
      );
    });
    const granted = await pendingRequest;
    permissionGranted = granted;
    return granted;
  } catch (error) {
    console.error('Error requesting location permission:', error);
    return false;
  } finally {
    pendingRequest = null;
  }
};

const requestPosition = (options: {
  enableHighAccuracy: boolean;
  timeout: number;
  maximumAge: number;
}): Promise<Location> =>
  new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      position => {
        const { latitude, longitude } = position.coords;
        resolve({ latitude, longitude });
      },
      reject,
      options
    );
  });

// Get current location: try a precise fix first, then settle for a coarse
// (network-based or recently cached) one rather than failing outright.
export const getCurrentLocation = async (): Promise<Location> => {
  try {
    return await requestPosition({
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 10000,
    });
  } catch (error: any) {
    // PERMISSION_DENIED won't get better with a second try
    if (error?.code === 1) {
      console.error('Error getting location:', error);
      throw error;
    }
    try {
      return await requestPosition({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 5 * 60 * 1000,
      });
    } catch (fallbackError) {
      console.error('Error getting location:', fallbackError);
      throw fallbackError;
    }
  }
};

// Watch location updates
export const watchLocation = (
  callback: (location: Location) => void,
  onError?: (error: any) => void
): number => {
  return Geolocation.watchPosition(
    position => {
      const { latitude, longitude } = position.coords;
      callback({ latitude, longitude });
    },
    error => {
      console.error('Error watching location:', error);
      onError?.(error);
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 1000,
    }
  );
};

// Stop watching location
export const stopWatchingLocation = (watchId: number) => {
  Geolocation.clearWatch(watchId);
};

// Calculate distance between two points (in km)
export const calculateDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.round(distance * 100) / 100; // Round to 2 decimal places
};

// Format distance for display
export const formatDistance = (km: number): string => {
  if (km < 1) {
    return t('distance.m', { value: Math.round(km * 1000) });
  }
  return t('distance.km', { value: km.toFixed(1) });
};

// Check if location is within radius
export const isWithinRadius = (
  userLat: number,
  userLon: number,
  pointLat: number,
  pointLon: number,
  radiusKm: number
): boolean => {
  const distance = calculateDistance(userLat, userLon, pointLat, pointLon);
  return distance <= radiusKm;
};
