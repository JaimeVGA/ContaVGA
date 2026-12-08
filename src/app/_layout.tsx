import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LaunchSplash } from '../components/LaunchSplash';
import { AppDataProvider, useAppData } from '../context/AppDataContext';
import { useTheme } from '../theme/themes';

function RootNavigator() {
  const { theme, isDark } = useTheme();
  const { ready } = useAppData();

  return (
    <>
      <StatusBar style={!ready ? 'light' : isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.surface },
          headerTintColor: theme.text,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="savings" options={{ title: 'Ahorro' }} />
        <Stack.Screen name="settings" options={{ title: 'Configuración' }} />
        <Stack.Screen name="categories" options={{ title: 'Categorías' }} />
      </Stack>
      <LaunchSplash ready={ready} />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppDataProvider>
        <RootNavigator />
      </AppDataProvider>
    </SafeAreaProvider>
  );
}
