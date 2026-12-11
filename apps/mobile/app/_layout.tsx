import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DataProvider } from '../src/state';
import { colors } from '../src/ui';

export default function Layout() {
  return (
    <DataProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.dark } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="location" options={{ presentation: 'modal' }} />
      </Stack>
    </DataProvider>
  );
}
