/**
 * Root layout: Clerk provider + auth gate. Unauthenticated users are routed to (auth),
 * authenticated users to the app. In local placeholder mode Clerk renders a dev sign-in;
 * the Worker still accepts the dev identity so the full flow is exercisable.
 */
import { Slot } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { View } from "react-native";
import { AuthGate } from "../src/auth/provider";
import { colors } from "../src/theme";

export default function RootLayout() {
  return (
    <AuthGate>
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <StatusBar style="light" />
          <Slot />
        </View>
      </SafeAreaProvider>
    </AuthGate>
  );
}
