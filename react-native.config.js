// Push notifications use Firebase on Android only. iPhones can't get pushes
// on a free Apple developer account (no push entitlement), so Firebase stays
// out of the iOS build; iPhones show notices in the app while it's open.
module.exports = {
  dependencies: {
    '@react-native-firebase/app': { platforms: { ios: null } },
    '@react-native-firebase/messaging': { platforms: { ios: null } },
  },
};
