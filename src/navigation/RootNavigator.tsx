import React from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useTranslation } from 'react-i18next';

export const navigationRef = createNavigationContainerRef();

import {
  LayoutDashboard,
  Truck,
  Briefcase,
  Banknote,
  User,

} from 'lucide-react-native';
import { TouchableOpacity, View } from 'react-native';
import {
  AppText as Text,
  BackIcon,
  palette,
  AppExperienceGate,
  useAppExperience,
} from '@city-market/mobile-ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACTIVE_WORK_ROUTES, isJobsTabBlocked, syncCourierAppKey } from '../app/appExperience';
import { theme } from '../theme';
import AsyncStorage from '@react-native-async-storage/async-storage';

import LoginScreen from '../screens/LoginScreen';
import SignupScreen from '../screens/SignupScreen';
import FreelanceOnboardingScreen from '../screens/FreelanceOnboardingScreen';
import ApplicationStatusScreen from '../screens/ApplicationStatusScreen';
import DeliveryDetailsScreen from '../screens/DeliveryDetailsScreen';
import MyRatingsScreen from '../screens/MyRatingsScreen';
import DashboardScreen from '../screens/DashboardScreen';
import DeliveriesScreen from '../screens/DeliveriesScreen';
import JobsScreen from '../screens/JobsScreen';
import EarningsScreen from '../screens/EarningsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SplashScreen from '../screens/SplashScreen';
import TermsAndConditionsScreen from '../screens/TermsAndConditionsScreen';

import { useAuth } from '../app/AuthContext';
import { useSocket } from '../app/SocketContext';
import { useQuery } from '@tanstack/react-query';
import { DeliveryService } from '../services/api/deliveryService';
import { useLocationHeartbeat } from '../hooks/useLocationHeartbeat';

const TERMS_ACCEPTED_KEY = '@citymarket_courier_terms_accepted';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const MainTabNavigator = () => {
  const { t } = useTranslation();
  const { data: profile } = useQuery({
    queryKey: ['courierProfile'],
    queryFn: () => DeliveryService.getProfile(),
  });
  const isFreelance = profile?.courierType === 'FREELANCE';
  // App Experience: no new freelance jobs while FREE_COURIER blocks new work (existing
  // deliveries stay reachable through the Deliveries tab)
  const { appKey, view } = useAppExperience();
  const jobsBlocked = isJobsTabBlocked(appKey, view);
  useLocationHeartbeat(
    isFreelance && profile?.approvalStatus === 'APPROVED' && !!profile?.isAvailable,
  );

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: { backgroundColor: palette.surface, borderTopColor: palette.border },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarBadgeStyle: { backgroundColor: palette.warning, color: palette.white, fontSize: 11 },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          title: t('dashboard.title'),
          tabBarIcon: ({ color, size }) => (
            <LayoutDashboard color={color} size={size} />
          ),
        }}
      />
      {isFreelance && !jobsBlocked && (
        <Tab.Screen
          name="Jobs"
          component={JobsScreen}
          options={{
            title: t('jobs.title'),
            tabBarIcon: ({ color, size }) => <Briefcase color={color} size={size} />,
          }}
        />
      )}
      <Tab.Screen
        name="Deliveries"
        component={DeliveriesScreen}
        options={{
          title: t('deliveries.title'),
          tabBarIcon: ({ color, size }) => <Truck color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Earnings"
        component={EarningsScreen}
        options={{
          title: t('earnings.title'),
          tabBarIcon: ({ color, size }) => (
            <Banknote color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: t('profile.title'),
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
};

const RootNavigator = () => {
  const { userToken, isLoading } = useAuth();
  const { i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  // App Experience: ready within 2 s (cached or NORMAL), so it fits inside the splash time
  const { ready: appExperienceReady } = useAppExperience();
  const [routeName, setRouteName] = React.useState<string | null>(null);
  const trackRoute = React.useCallback(() => {
    setRouteName(navigationRef.getCurrentRoute()?.name ?? null);
  }, []);
  const openActiveWork = React.useCallback(() => {
    if (navigationRef.isReady()) {
      (navigationRef as any).navigate('Courier', { screen: 'Tabs', params: { screen: 'Deliveries' } });
    }
  }, []);
  // Signed out: back to the COURIER key (no FREE_COURIER state survives a sign-out)
  React.useEffect(() => {
    if (userToken == null) syncCourierAppKey(null);
  }, [userToken]);
  const [showSplash, setShowSplash] = React.useState(true);
  const [termsAccepted, setTermsAccepted] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    AsyncStorage.getItem(TERMS_ACCEPTED_KEY).then(value => {
      setTermsAccepted(value === 'true');
    });
  }, []);

  const handleAcceptTerms = async () => {
    await AsyncStorage.setItem(TERMS_ACCEPTED_KEY, 'true');
    setTermsAccepted(true);
  };

  if (showSplash || isLoading || termsAccepted === null || !appExperienceReady) {
    return <SplashScreen />;
  }

  const gate = (children: React.ReactNode, route: string | null) => (
    <AppExperienceGate
      routeName={route}
      allowlist={ACTIVE_WORK_ROUTES}
      language={i18n.language}
      onOpenActiveWork={openActiveWork}
      activeWorkAvailable={userToken != null}
      topInset={insets.top}
      bottomInset={insets.bottom}
    >
      {children}
    </AppExperienceGate>
  );

  if (!termsAccepted) {
    return gate(<TermsAndConditionsScreen onAccept={handleAcceptTerms} />, null);
  }

  return gate(
    <NavigationContainer ref={navigationRef} onReady={trackRoute} onStateChange={trackRoute}>
      <Stack.Navigator
        screenOptions={({ navigation }) => ({
          headerShown: true,
          headerLeft: () =>
            navigation.canGoBack() ? (
              <TouchableOpacity
                onPress={() => navigation.goBack()}
                style={{ marginLeft: 10 }}
              >
                <BackIcon color={palette.primary} size={24} />
              </TouchableOpacity>
            ) : null,
          headerTitleStyle: { fontWeight: 'bold', color: theme.colors.primary },
        })}
      >
        {userToken == null ? (
          <Stack.Screen
            name="Auth"
            component={LoginStack}
            options={{ headerShown: false }}
          />
        ) : (
          <Stack.Screen
            name="Courier"
            component={CourierGate}
            options={{ headerShown: false }}
          />
        )}
      </Stack.Navigator>
    </NavigationContainer>,
    routeName,
  );
};

const LoginStack = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
    </Stack.Navigator>
  );
};

type GateState = 'loading' | 'error' | 'onboarding' | 'review' | 'ready';

// Decides what a signed-in courier sees from their profile:
//   no profile yet (new freelance signup)   -> onboarding (details + documents)
//   pending review / rejected / suspended   -> application status
//   (freelance signups and office couriers added by a manager both need admin approval)
//   otherwise                               -> the app
const CourierGate = () => {
  const { t } = useTranslation();
  const { signOut } = useAuth();
  const { socket } = useSocket();
  const { data: profile, error, isLoading, refetch } = useQuery({
    queryKey: ['courierProfile'],
    queryFn: () => DeliveryService.getProfile(),
    // 404 just means "no profile yet"; don't retry it
    retry: (count, err: any) => err?.response?.status !== 404 && count < 2,
  });

  // App Experience key follows the server's profile: FREELANCE → FREE_COURIER, else COURIER
  React.useEffect(() => {
    syncCourierAppKey(profile ?? null);
  }, [profile]);

  const notFound = (error as any)?.response?.status === 404;
  const state: GateState = isLoading
    ? 'loading'
    : notFound
    ? 'onboarding'
    : error || !profile
    ? 'error'
    : profile.approvalStatus && profile.approvalStatus !== 'APPROVED'
    ? 'review'
    : 'ready';

  // The gateway joins courier rooms (courier:<id>, courier:freelance) only on connect,
  // so reconnect once the courier gets access to the app.
  const previous = React.useRef<GateState>(state);
  React.useEffect(() => {
    if (state === 'ready' && previous.current !== 'ready' && previous.current !== 'loading' && socket) {
      socket.disconnect();
      socket.connect();
    }
    previous.current = state;
  }, [state, socket]);

  if (state === 'loading') return <SplashScreen />;

  if (state === 'error') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16 }}>
        <Text style={{ color: theme.colors.textMuted, textAlign: 'center' }}>{t('common.error')}</Text>
        <TouchableOpacity onPress={() => refetch()}>
          <Text style={{ color: theme.colors.primary, fontWeight: 'bold' }}>{t('common.retry')}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={signOut}>
          <Text style={{ color: theme.colors.textMuted }}>{t('common.logout')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (state === 'onboarding') return <FreelanceOnboardingScreen />;
  if (state === 'review') return <ApplicationStatusScreen />;

  return (
    <Stack.Navigator>
      <Stack.Screen name="Tabs" component={MainTabNavigator} options={{ headerShown: false }} />
      <Stack.Screen
        name="MyRatings"
        component={MyRatingsScreen}
        options={({ navigation }) => ({
          title: t('ratings.my_ratings'),
          headerTitleStyle: { fontWeight: 'bold', color: theme.colors.primary },
          headerLeft: () => (
            <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginEnd: 10 }} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.back')}>
              <BackIcon color={palette.primary} size={24} />
            </TouchableOpacity>
          ),
        })}
      />
      <Stack.Screen
        name="DeliveryDetails"
        component={DeliveryDetailsScreen}
        options={({ navigation }) => ({
          title: t('deliveries.details'),
          headerTitleStyle: { fontWeight: 'bold', color: theme.colors.primary },
          headerLeft: () => (
            <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginEnd: 10 }} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.back')}>
              <BackIcon color={palette.primary} size={24} />
            </TouchableOpacity>
          ),
        })}
      />
    </Stack.Navigator>
  );
};

export default RootNavigator;
