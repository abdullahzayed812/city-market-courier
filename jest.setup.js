/* eslint-env jest */
// Native modules have no implementation under Jest (MEM P1-18.6/7; same mocks as the Admin app).
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-device-info', () => ({
  __esModule: true,
  default: { getVersion: jest.fn(() => '1.0'), getUniqueId: jest.fn(async () => 'test-device') },
  getVersion: jest.fn(() => '1.0'),
  getUniqueId: jest.fn(async () => 'test-device'),
}));
jest.mock('react-native-keychain', () => {
  const store = new Map();
  return {
    ACCESSIBLE: { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY' },
    setGenericPassword: jest.fn(async (_u, p, { service }) => store.set(service, p)),
    getGenericPassword: jest.fn(async ({ service }) => (store.has(service) ? { password: store.get(service) } : false)),
    resetGenericPassword: jest.fn(async ({ service }) => store.delete(service)),
  };
});
