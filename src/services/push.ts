import { PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from '@services/api';

// What the server puts in each push (Services/PushNotifications.cs), so a tap
// can open the right screen
export interface PushData {
  type?:
    | 'join_request'
    | 'join_approved'
    | 'member_joined'
    | 'chat_message'
    | 'quick_match_request'
    | 'quick_match_accepted'
    | 'starts_soon'
    | 'gathering_cancelled'
    | 'still_playing';
  gatheringId?: string;
  requestId?: string;
}

const TOKEN_KEY = 'pushToken';

type Messaging = ReturnType<typeof import('@react-native-firebase/messaging').default>;

/**
 * Firebase messaging, or null where push isn't available: on iPhone (a free
 * Apple developer account can't receive pushes, so Firebase isn't in the iOS
 * build) and in Android builds made without google-services.json.
 */
export function getMessaging(): Messaging | null {
  if (Platform.OS !== 'android') return null;
  try {
    const messaging = require('@react-native-firebase/messaging').default;
    return messaging();
  } catch {
    return null;
  }
}

// Android 13+ asks before an app may show notifications
async function askPermission() {
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(
      () => {},
    );
  }
}

async function register(token: string, language: string) {
  await apiClient.registerDevice(token, 'android', language);
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

// A notice that opened the app from closed is handled once, not again each
// time the signed-in screens remount (they do on a language change)
let handledLaunchNotice = false;

/**
 * Registers this phone for push notifications and calls onOpen when someone
 * taps one. Best effort: without push the app still gets live events while
 * it's open. Returns a function that stops listening.
 */
export async function startPush(
  language: string,
  onOpen: (data: PushData) => void,
): Promise<() => void> {
  const messaging = getMessaging();
  if (!messaging) return () => {};

  const open = (data?: { [key: string]: string | object }) => {
    if (data) onOpen(data as PushData);
  };
  const unsubscribers = [
    messaging.onNotificationOpenedApp(message => open(message.data)),
    messaging.onTokenRefresh(token =>
      register(token, language).catch(error => console.warn('Push token refresh failed:', error)),
    ),
  ];

  if (!handledLaunchNotice) {
    handledLaunchNotice = true;
    messaging
      .getInitialNotification()
      .then(message => open(message?.data))
      .catch(() => {});
  }

  try {
    await askPermission();
    await register(await messaging.getToken(), language);
  } catch (error) {
    console.warn('Push notifications unavailable:', error);
  }

  return () => unsubscribers.forEach(unsubscribe => unsubscribe());
}

/** On sign-out: this phone stops getting the account's notifications. */
export async function stopPush() {
  const token = await AsyncStorage.getItem(TOKEN_KEY).catch(() => null);
  if (!token) return;
  await apiClient.unregisterDevice(token).catch(error => {
    console.warn('Failed to unregister push token:', error);
  });
  // A new token next time, so the old one can't reach this phone even if the
  // server call above failed
  await getMessaging()?.deleteToken().catch(() => {});
  await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
}
