import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { isAppUnavailableError } from '@city-market/shared';

// MEM P1-18.6/7: App Experience wiring of the Courier app (the shared logic is tested in
// @city-market/shared and @city-market/mobile-ui).

const handlers: Record<string, (p: unknown) => void> = {};
jest.mock('socket.io-client', () => ({
  io: jest.fn(() => ({ on: (e: string, f: any) => (handlers[e] = f), disconnect: jest.fn() })),
}));
jest.mock('../src/app/AuthContext', () => ({ useAuth: () => ({ userToken: 'token' }) }));
jest.mock('../src/utils/serverConfig', () => ({
  getApiBaseURL: async () => 'https://api.test/api/v1',
  getSocketURL: async () => 'https://api.test',
}));

import { appExperience, ACTIVE_WORK_ROUTES } from '../src/app/appExperience';
import apiClient from '../src/services/api/apiClient';
import { SocketProvider } from '../src/app/SocketContext';

afterAll(() => appExperience.stop());
afterEach(() => jest.restoreAllMocks());

// Source checks without Node types (the app's tsconfig has none)
const readSource = (rel: string): string => {
  const fs = jest.requireActual('fs') as { readFileSync: (p: string, e: string) => string };
  const dir = expect.getState().testPath!.replace(/[\\/][^\\/]+$/, '');
  return fs.readFileSync(`${dir}/../src/${rel}`, 'utf8');
};

test('controller: COURIER key, installed version', () => {
  expect(appExperience.getAppKey()).toBe('COURIER');
  expect(appExperience.getVersion()).toBe('1.0');
});

test('API requests carry X-App-* context; 503 app_unavailable → localized error + config refresh', async () => {
  const seen: any[] = [];
  const refresh = jest.spyOn(appExperience, 'handleApiResponse');
  apiClient.defaults.adapter = async (config: any) => {
    seen.push(config.headers);
    return Promise.reject(Object.assign(new Error('503'), { config, response: { status: 503, data: { success: false, message: 'app_unavailable' }, headers: {}, config } }));
  };
  const err: any = await apiClient.post('/orders', {}).catch(e => e);
  expect(seen[0]['X-App-Key']).toBe('COURIER');
  expect(seen[0]['X-Platform']).toMatch(/^(android|ios)$/);
  expect(seen[0]['X-App-Version']).toBe('1.0');
  expect(isAppUnavailableError(err)).toBe(true);
  expect(err.response.data.code).toBe('app_unavailable');
  expect(err.response.data.message).not.toBe('app_unavailable');
  expect(refresh).toHaveBeenCalledWith(503, expect.anything());
});

test('socket APP_CONFIG_CHANGED is handed to the controller', async () => {
  const spy = jest.spyOn(appExperience, 'handleSocketEvent').mockReturnValue(true);
  await act(async () => {
    TestRenderer.create(<SocketProvider><></></SocketProvider>);
  });
  expect(handlers.APP_CONFIG_CHANGED).toBeDefined();
  const payload = { appKey: 'COURIER', configVersion: 2, eventId: 'e1' };
  handlers.APP_CONFIG_CHANGED(payload);
  expect(spy).toHaveBeenCalledWith(payload);
});

test('every allowlisted active-work route is a real screen name', () => {
  const src = ['RootNavigator.tsx']
    .map(f => readSource(`navigation/${f}`))
    .join('\n');
  for (const name of ACTIVE_WORK_ROUTES) expect(src).toMatch(new RegExp(`name="${name}"|name=\\{?['"]${name}['"]`));
  expect(src).toContain('<AppExperienceGate');
});

describe('Courier key follows the server profile', () => {
  const { syncCourierAppKey, isJobsTabBlocked } = require('../src/app/appExperience');

  test('FREELANCE → FREE_COURIER; office / none / signed out → COURIER; requests follow the key', async () => {
    syncCourierAppKey({ courierType: 'FREELANCE' });
    expect(appExperience.getAppKey()).toBe('FREE_COURIER');
    const seen: any[] = [];
    apiClient.defaults.adapter = async (config: any) => {
      seen.push(config.headers['X-App-Key']);
      return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
    };
    await apiClient.get('/delivery/jobs');
    expect(seen).toEqual(['FREE_COURIER']);
    syncCourierAppKey({ courierType: 'OFFICE' });
    expect(appExperience.getAppKey()).toBe('COURIER');
    syncCourierAppKey({ courierType: 'FREELANCE' });
    syncCourierAppKey(null);
    expect(appExperience.getAppKey()).toBe('COURIER');
  });

  test('no state leaks between keys: switching drops the other key\'s view', () => {
    syncCourierAppKey({ courierType: 'FREELANCE' });
    const snap = appExperience.getSnapshot();
    expect(snap.appKey).toBe('FREE_COURIER');
    expect(snap.view.appKey).toBe('FREE_COURIER');
    syncCourierAppKey(null);
    expect(appExperience.getSnapshot().view.appKey).toBe('COURIER');
  });

  test('socket: only the current key acts (the courier socket is in both rooms)', () => {
    syncCourierAppKey(null);
    expect(appExperience.handleSocketEvent({ appKey: 'FREE_COURIER', configVersion: 3, eventId: 'f-1' })).toBe(false);
  });

  test('Jobs tab hidden only while FREE_COURIER blocks new work', () => {
    expect(isJobsTabBlocked('FREE_COURIER', { blocking: true, blockNewWork: true })).toBe(true);
    expect(isJobsTabBlocked('FREE_COURIER', { blocking: true, blockNewWork: false })).toBe(false);
    expect(isJobsTabBlocked('FREE_COURIER', { blocking: false, blockNewWork: false })).toBe(false);
    expect(isJobsTabBlocked('COURIER', { blocking: true, blockNewWork: true })).toBe(false);
    const src = readSource('navigation/RootNavigator.tsx');
    expect(src).toContain('isFreelance && !jobsBlocked');
    expect(src).toContain('syncCourierAppKey(profile ?? null)');
  });
});
