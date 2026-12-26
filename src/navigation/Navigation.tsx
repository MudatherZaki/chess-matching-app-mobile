import React, { useCallback, useEffect, useState } from 'react';
import { I18nManager, View } from 'react-native';
import {
  NavigationContainer,
  DarkTheme,
  Theme,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuthStore } from '@/store/authStore';
import { useGatheringStore } from '@/store/gatheringStore';
import { useLocationStore } from '@/store/locationStore';
import { useQuickMatchStore, pruneExpiredQuickMatches } from '@/store/quickMatchStore';
import { useChatStore } from '@/store/chatStore';
import { startRealtime, stopRealtime } from '@/services/realtime';
import {
  RootStackParamList,
  AuthStackParamList,
  AppTabParamList,
  HomeStackParamList,
  GatheringsStackParamList,
  ProfileStackParamList,
  SettingsStackParamList,
  MemberJoinedPayload,
  QuickMatch,
} from '@/types';
import { colors, fonts } from '@/theme';
import { LoadingSpinner, JoinedBanner, IncomingQuickMatchPrompt } from '@/components';
import { t } from '@/i18n';

// Auth screens
import LoginScreen from '@/screens/auth/LoginScreen';
import RegisterScreen from '@/screens/auth/RegisterScreen';
import VerifyEmailScreen from '@/screens/auth/VerifyEmailScreen';
import { requireVerifiedEmail } from '@/components/EmailGate';

// Home stack screens
import MapScreen from '@/screens/home/MapScreen';
import UserProfileScreen from '@/screens/home/UserProfileScreen';
import SetAvailabilityScreen from '@/screens/home/SetAvailabilityScreen';

// Gatherings stack screens
import GatheringsListScreen from '@/screens/gatherings/GatheringsListScreen';
import GatheringDetailScreen from '@/screens/gatherings/GatheringDetailScreen';
import CreateGatheringScreen from '@/screens/gatherings/CreateGatheringScreen';
import ReviewGatheringScreen from '@/screens/gatherings/ReviewGatheringScreen';
import GatheringChatScreen from '@/screens/gatherings/GatheringChatScreen';

// Profile stack screens
import ProfileScreen from '@/screens/profile/ProfileScreen';
import EditProfileScreen from '@/screens/profile/EditProfileScreen';

// Settings stack screens
import SettingsScreen from '@/screens/settings/SettingsScreen';
import BlockListScreen from '@/screens/settings/BlockListScreen';
import AboutScreen from '@/screens/settings/AboutScreen';

// Meeting people needs a confirmed email; these show a "confirm first" card until then
const RadarScreen = requireVerifiedEmail(MapScreen, () => t('emailGate.radarTitle'));
const GatheringsScreen = requireVerifiedEmail(GatheringsListScreen, () =>
  t('emailGate.gatheringsTitle'),
);
const navigationRef = createNavigationContainerRef<RootStackParamList>();

const RootStack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const AppTabs = createBottomTabNavigator<AppTabParamList>();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const GatheringsStack = createNativeStackNavigator<GatheringsStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();
const SettingsStack = createNativeStackNavigator<SettingsStackParamList>();

const navTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.background,
    text: colors.textPrimary,
    border: colors.borderLight,
    notification: colors.primary,
  },
};

const screenOptions = {
  headerTintColor: colors.textPrimary,
  headerStyle: { backgroundColor: colors.background },
  headerShadowVisible: false,
  // iOS would otherwise label the back button with the previous route's name
  headerBackTitleVisible: false,
  headerTitleStyle: { fontWeight: '800' as const },
  contentStyle: { backgroundColor: colors.background },
};

// Main screens render their own branded AppHeader
const noHeader = { headerShown: false };

const TAB_ICONS: Record<keyof AppTabParamList, string> = {
  HomeStack: 'radar',
  GatheringsStack: 'account-group',
  ProfileStack: 'account-circle-outline',
  SettingsStack: 'cog-outline',
};

const AuthStackNavigator = () => (
  <AuthStack.Navigator screenOptions={{ headerShown: false }}>
    <AuthStack.Screen name="Login" component={LoginScreen} />
    <AuthStack.Screen name="Register" component={RegisterScreen} />
  </AuthStack.Navigator>
);

const HomeStackNavigator = () => (
  <HomeStack.Navigator screenOptions={screenOptions}>
    <HomeStack.Screen name="Map" component={RadarScreen} options={noHeader} />
    <HomeStack.Screen
      name="UserProfile"
      component={UserProfileScreen}
      options={() => ({ headerTitle: t('nav.playerProfile') })}
    />
    <HomeStack.Screen
      name="SetAvailability"
      component={SetAvailabilityScreen}
      options={noHeader}
    />
  </HomeStack.Navigator>
);

const GatheringsStackNavigator = () => (
  <GatheringsStack.Navigator screenOptions={screenOptions}>
    <GatheringsStack.Screen
      name="GatheringsList"
      component={GatheringsScreen}
      options={noHeader}
    />
    <GatheringsStack.Screen
      name="GatheringDetail"
      component={GatheringDetailScreen}
      options={() => ({ headerTitle: t('nav.gathering') })}
    />
    <GatheringsStack.Screen
      name="CreateGathering"
      component={CreateGatheringScreen}
      options={() => ({ headerTitle: t('nav.hostGathering') })}
    />
    <GatheringsStack.Screen
      name="ReviewGathering"
      component={ReviewGatheringScreen}
      options={() => ({ headerTitle: t('nav.howDidItGo') })}
    />
    <GatheringsStack.Screen
      name="GatheringChat"
      component={GatheringChatScreen}
      options={() => ({ headerTitle: t('nav.groupChat') })}
    />
  </GatheringsStack.Navigator>
);

const ProfileStackNavigator = () => (
  <ProfileStack.Navigator screenOptions={screenOptions}>
    <ProfileStack.Screen name="Profile" component={ProfileScreen} options={noHeader} />
    <ProfileStack.Screen
      name="EditProfile"
      component={EditProfileScreen}
      options={() => ({ headerTitle: t('nav.editProfile') })}
    />
  </ProfileStack.Navigator>
);

const SettingsStackNavigator = () => (
  <SettingsStack.Navigator screenOptions={screenOptions}>
    <SettingsStack.Screen
      name="Settings"
      component={SettingsScreen}
      options={noHeader}
    />
    <SettingsStack.Screen
      name="BlockList"
      component={BlockListScreen}
      options={() => ({ headerTitle: t('nav.blockedPlayers') })}
    />
    <SettingsStack.Screen name="About" component={AboutScreen} options={{ headerTitle: 'About' }} />
  </SettingsStack.Navigator>
);

const AppTabNavigator = () => {
  const requestCount = useGatheringStore(s => s.requestsToApprove.length);
  const fetchRequests = useGatheringStore(s => s.fetchRequests);
  const fetchMine = useGatheringStore(s => s.fetchMine);
  const applyGatheringUpdate = useGatheringStore(s => s.applyGatheringUpdate);
  // A fixed height overrides the tab bar's own safe-area padding, so add the
  // home-indicator inset back in
  const { bottom } = useSafeAreaInsets();
  const emailVerified = useAuthStore(s => s.user?.emailVerified !== false);
  const myId = useAuthStore(s => s.user?.id);
  const beaconChanged = useLocationStore(s => s.beaconChanged);
  const incomingQuickMatch = useQuickMatchStore(s => s.incoming[0] ?? null);
  const quickMatchReceived = useQuickMatchStore(s => s.received);
  const quickMatchResolved = useQuickMatchStore(s => s.resolved);
  const fetchQuickMatches = useQuickMatchStore(s => s.fetch);
  const acceptQuickMatch = useQuickMatchStore(s => s.accept);
  const declineQuickMatch = useQuickMatchStore(s => s.decline);
  const [joined, setJoined] = useState<MemberJoinedPayload | null>(null);
  const dismissJoined = useCallback(() => setJoined(null), []);
  const openGathering = useCallback((gatheringId: string) => {
    navigationRef.navigate('App', {
      screen: 'GatheringsStack',
      params: { screen: 'GatheringDetail', params: { gatheringId }, initial: false },
    });
  }, []);

  const onAcceptQuickMatch = useCallback(
    async (request: QuickMatch, boards: number) => {
      const gatheringId = await acceptQuickMatch(request.id, boards);
      fetchMine().catch(() => {});
      if (gatheringId) openGathering(gatheringId);
    },
    [acceptQuickMatch, fetchMine, openGathering],
  );
  const onDeclineQuickMatch = useCallback(
    (request: QuickMatch) => declineQuickMatch(request.id),
    [declineQuickMatch],
  );

  // Requests last two minutes; drop them on time even if the server's notice is missed
  useEffect(() => {
    const timer = setInterval(pruneExpiredQuickMatches, 5000);
    return () => clearInterval(timer);
  }, []);

  // Load join requests up front so the Gatherings badge is accurate, then keep
  // it current over the live connection. GatheringsListScreen retries and
  // surfaces errors when opened; here we just make sure failures are logged.
  useEffect(() => {
    // Gatherings answer 403 until the email is confirmed
    if (!emailVerified) return;
    const refresh = () =>
      fetchRequests().catch(error => {
        console.warn('Failed to load join requests for tab badge:', error);
      });
    refresh();
    const catchUpQuickMatches = () =>
      fetchQuickMatches().catch(error => console.warn('Failed to load quick matches:', error));
    catchUpQuickMatches();
    startRealtime({
      onUserAvailabilityChanged: ({ userId, isAvailable }) => {
        // The server switches your own beacon off once you're matched
        if (userId === myId && !isAvailable) {
          const { user, updateUser } = useAuthStore.getState();
          if (user) updateUser({ ...user, isAvailable: false });
        }
        beaconChanged(userId, isAvailable);
      },
      onQuickMatchReceived: quickMatchReceived,
      onQuickMatchResolved: payload => {
        const wasMine = useQuickMatchStore.getState().outgoing?.id === payload.requestId;
        quickMatchResolved(payload);
        // Your request was accepted: you're in a gathering now, so go there
        if (wasMine && payload.status === 'accepted' && payload.gatheringId) {
          fetchMine().catch(() => {});
          openGathering(payload.gatheringId);
        }
      },
      onJoinRequestReceived: refresh,
      onJoinRequestResolved: () => {
        refresh();
        fetchMine().catch(() => {});
      },
      onMemberJoined: setJoined,
      onGatheringUpdated: payload => {
        applyGatheringUpdate(payload);
        refresh();
        fetchMine().catch(() => {});
        // Someone joined or left: the open chat's receipts need their names
        const { openChatId, load } = useChatStore.getState();
        if (openChatId === payload.gatheringId) load(payload.gatheringId).catch(() => {});
      },
      onGatheringMessageReceived: ({ message }) => useChatStore.getState().receive(message),
      onGatheringChatReceipt: payload => useChatStore.getState().applyReceipt(payload),
      // Events sent while the connection was down never arrive, so catch up
      onReconnected: () => {
        catchUpQuickMatches();
        const { openChatId, load } = useChatStore.getState();
        if (openChatId) load(openChatId).catch(() => {});
      },
    });
    return () => {
      stopRealtime();
    };
  }, [
    emailVerified,
    myId,
    fetchRequests,
    fetchMine,
    applyGatheringUpdate,
    beaconChanged,
    fetchQuickMatches,
    quickMatchReceived,
    quickMatchResolved,
    openGathering,
  ]);

  // Chat state belongs to the signed-in account and is dropped on sign-out
  useEffect(() => {
    if (!myId) return;
    useChatStore.getState().setUser(myId);
    return () => useChatStore.getState().reset();
  }, [myId]);

  return (
    <View style={{ flex: 1 }}>
      <AppTabs.Navigator
        screenOptions={({ route }: { route: { name: keyof AppTabParamList } }) => ({
          headerShown: false,
          // Android resizes the window for the keyboard, which would otherwise
          // lift the tab bar above it and squeeze screens like the chat
          tabBarHideOnKeyboard: true,
          tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => (
            <Icon name={TAB_ICONS[route.name]} size={focused ? 26 : 24} color={color} />
          ),
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textTertiary,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.borderLight,
            height: 68 + bottom,
            paddingTop: 8,
            paddingBottom: 10 + bottom,
          },
          tabBarLabelStyle: {
            fontFamily: fonts.mono,
            fontSize: 10,
            fontWeight: '700' as const,
            letterSpacing: I18nManager.isRTL ? 0 : 0.8,
          },
          tabBarBadgeStyle: {
            backgroundColor: colors.secondary,
            color: colors.textInverse,
            fontSize: 10,
            fontWeight: '800' as const,
          },
        })}>
        <AppTabs.Screen
          name="HomeStack"
          component={HomeStackNavigator}
          options={{ tabBarLabel: t('tabs.radar') }}
        />
        <AppTabs.Screen
          name="GatheringsStack"
          component={GatheringsStackNavigator}
          options={{
            tabBarLabel: t('tabs.gatherings'),
            tabBarBadge: requestCount > 0 ? requestCount : undefined,
          }}
        />
        <AppTabs.Screen
          name="ProfileStack"
          component={ProfileStackNavigator}
          options={{ tabBarLabel: t('tabs.profile') }}
        />
        <AppTabs.Screen
          name="SettingsStack"
          component={SettingsStackNavigator}
          options={{ tabBarLabel: t('tabs.settings') }}
        />
      </AppTabs.Navigator>
      <JoinedBanner joined={joined} onPress={openGathering} onDismiss={dismissJoined} />
      <IncomingQuickMatchPrompt
        request={incomingQuickMatch}
        onAccept={onAcceptQuickMatch}
        onDecline={onDeclineQuickMatch}
      />
    </View>
  );
};

export const Navigation = () => {
  const { user, restoreToken, verifyEmailLater } = useAuthStore();
  // Only the startup session check gets a full-screen spinner. Sign-in and
  // sign-up also set isLoading; swapping the screen out for them would
  // unmount the form and wipe what the user typed.
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    restoreToken().finally(() => setRestoring(false));
  }, [restoreToken]);

  if (restoring) {
    return <LoadingSpinner message={t('common.loading')} />;
  }

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          user.emailVerified === false && !verifyEmailLater ? (
            <RootStack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
          ) : (
            <RootStack.Screen name="App" component={AppTabNavigator} />
          )
        ) : (
          <RootStack.Screen name="Auth" component={AuthStackNavigator} />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
};
