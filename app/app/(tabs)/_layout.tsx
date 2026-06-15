/**
 * Main tab navigation. Board (claim), My Cards (vault), Leaderboard, Profile.
 * Text glyphs keep it dependency-light (no icon font needed for the spine).
 */
import { Tabs } from "expo-router";
import { Text } from "react-native";
import { colors } from "../../src/theme";

function TabGlyph({ glyph, color }: { glyph: string; color: string }) {
  return <Text style={{ fontSize: 20, color }}>{glyph}</Text>;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.bgElevated, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.accentSoft,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="board"
        options={{ title: "Board", tabBarIcon: ({ color }) => <TabGlyph glyph="◆" color={color} /> }}
      />
      <Tabs.Screen
        name="cards"
        options={{ title: "My Cards", tabBarIcon: ({ color }) => <TabGlyph glyph="▣" color={color} /> }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{ title: "Ranks", tabBarIcon: ({ color }) => <TabGlyph glyph="▲" color={color} /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", tabBarIcon: ({ color }) => <TabGlyph glyph="●" color={color} /> }}
      />
    </Tabs>
  );
}
