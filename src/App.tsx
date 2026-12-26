import React, { useEffect } from 'react';
import { StatusBar, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { Navigation } from '@/navigation/Navigation';
import { initI18n, useI18nStore } from '@/i18n';
import { colors } from '@/theme';
import { DialogHost } from '@/components/AppDialog';

const App = () => {
  const ready = useI18nStore(s => s.ready);
  const language = useI18nStore(s => s.language);

  useEffect(() => {
    initI18n();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" backgroundColor={colors.background} />
        {/* Wait for the saved language so the first screen isn't drawn in the
            wrong one; keyed so every screen redraws if it changes in place */}
        {ready ? <Navigation key={language} /> : <View style={{ flex: 1 }} />}
        {/* The app's own popups (showAlert), drawn over every screen */}
        {ready ? <DialogHost key={`dialogs-${language}`} /> : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

export default App;
