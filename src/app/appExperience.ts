import AsyncStorage from '@react-native-async-storage/async-storage';
import DeviceInfo from 'react-native-device-info';
import {
  AppExperienceKey,
  resolveCourierAppKey,
  type AppExperienceView,
  type CourierProfileLike,
} from '@city-market/shared';
import { createMobileAppExperience } from '@city-market/mobile-ui';
import { getApiBaseURL } from '../utils/serverConfig';

// App Experience (MEM P1-18.7): one controller for the Courier app. Created at module load so
// the API client can attach to it; started by <AppExperienceProvider> in App.tsx.
// The key starts as COURIER (signed out, profile not loaded yet) and follows the server's courier
// profile: courierType FREELANCE → FREE_COURIER (resolveCourierAppKey, decision D-5). Each key
// has its own cache and dismissals; switching drops the previous key's state.
export const appExperience = createMobileAppExperience({
  appKey: AppExperienceKey.COURIER,
  version: DeviceInfo.getVersion(),
  getApiBaseURL,
  storage: AsyncStorage,
});

/** Screens that stay usable for existing work while the app is blocked with allowActiveWork. */
export const ACTIVE_WORK_ROUTES = ['Deliveries', 'DeliveryDetails'] as const;

/** Follows the server-provided courier profile (null when signed out). */
export const syncCourierAppKey = (profile: CourierProfileLike | null | undefined) => {
  appExperience.setAppKey(resolveCourierAppKey(profile));
};

/** The Jobs tab (new freelance work) is hidden while FREE_COURIER blocks new work. */
export const isJobsTabBlocked = (appKey: AppExperienceKey, view: Pick<AppExperienceView, 'blocking' | 'blockNewWork'>) =>
  appKey === AppExperienceKey.FREE_COURIER && view.blocking && view.blockNewWork;
