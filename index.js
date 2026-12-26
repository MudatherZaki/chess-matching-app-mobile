import { AppRegistry, Platform } from 'react-native';
import App from './src/App';
import { name as appName } from './app.json';

// Android shows push notifications itself while the app is in the
// background; Firebase still wants a handler for them. iPhones have no push
// for now (see react-native.config.js).
if (Platform.OS === 'android') {
  try {
    const messaging = require('@react-native-firebase/messaging').default;
    messaging().setBackgroundMessageHandler(async () => {});
  } catch {
    // Built without google-services.json: no push
  }
}

AppRegistry.registerComponent(appName, () => App);
