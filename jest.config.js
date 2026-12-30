module.exports = {
  preset: 'react-native',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // Our local packages and the RN libraries ship untranspiled ESM / TS
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-native-firebase|@react-navigation|@city-market|lucide-react-native|react-native-toast-message|react-native-svg|react-native-safe-area-context|react-native-screens)/)',
  ],
  // Like metro.config.js: modules imported from ../shared-ui resolve from this app (one React)
  modulePaths: ['<rootDir>/node_modules'],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/'],
};
