import { useRouter } from "expo-router";
import { useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import type { CardView } from "@draft/shared";
import { useApi, usePolledResource } from "@/api/useApi";
import { HeroCard } from "@/components/HeroCard";
import { Body, Button, Card, ErrorState, H1, Label, Loading } from "@/components/ui";
import { colors, font, radius, spacing } from "@/theme";

// HeroCard renders at a fixed 312×520; we scale it down to mount several on a "shelf".
const CARD_W = 312;
const CARD_H = 520;

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export default function CardsScreen() {
  const router = useRouter();
  const api = useApi();
  const { width } = useWindowDimensions();
  const { data, loading, error, refresh } = usePolledResource(() => api.getMe(), [], true);
  const [refreshing, setRefreshing] = useState(false);

  const cards: CardView[] = data?.cards ?? [];
  const inProfit = cards.filter((card) => (card.conviction.delta_pct ?? 0) > 0).length;
  const milestoneCount = cards.reduce((sum, card) => sum + card.milestones.length, 0);

  // Responsive trophy grid: more columns on wider screens.
  const cols = width >= 1000 ? 4 : width >= 700 ? 3 : 2;
  const gap = spacing.md;
  const innerW = width - spacing.lg * 2 - spacing.lg * 2; // screen pad + case pad
  const cellW = (innerW - gap * (cols - 1)) / cols;
  const scale = Math.min(cellW / CARD_W, 0.62);
  const mountW = CARD_W * scale;
  const mountH = CARD_H * scale;
  const rows = chunk(cards, cols);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            refresh();
            setTimeout(() => setRefreshing(false), 600);
          }}
          tintColor={colors.accent}
        />
      }
    >
      <Text style={styles.eyebrow}>{cards.length} sealed</Text>
      <H1>Trophy Case</H1>
      <Body muted>
        Your permanent calls, mounted. Each plaque tracks the player's value from the day you locked
        it, with milestones earned since.
      </Body>

      {loading && cards.length === 0 ? (
        <Loading />
      ) : error && cards.length === 0 ? (
        <ErrorState message={error} />
      ) : cards.length === 0 ? (
        <Card>
          <Body muted>No cards sealed yet.</Body>
          <Button title="Start Claiming" onPress={() => router.push("/(tabs)/board")} />
        </Card>
      ) : (
        <>
          <Card>
            <Label>Collection status</Label>
            <Body muted>
              {cards.length} sealed calls · {inProfit} in profit · {milestoneCount} milestones earned
            </Body>
          </Card>

          {/* Trophy wall: cards mounted side-by-side on lit shelves */}
          <View style={styles.case}>
            <View style={styles.caseGlow} />
            {rows.map((row, ri) => (
              <View key={ri} style={styles.shelfBlock}>
                <View style={[styles.shelfRow, { gap }]}>
                  {row.map((card) => (
                    <View key={card.claim.id} style={[styles.mount, { width: mountW, height: mountH }]}>
                      <View
                        style={[
                          styles.scaler,
                          // transformOrigin keeps the scaled card anchored to the cell's top-left.
                          { transform: [{ scale }], transformOrigin: "top left" } as object,
                        ]}
                      >
                        <HeroCard card={card} onPress={() => router.push(`/player/${card.player.id}`)} />
                      </View>
                    </View>
                  ))}
                </View>
                <View style={styles.shelf}>
                  <View style={styles.shelfLip} />
                </View>
              </View>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const CASE_BG = "#1B1712"; // warm espresso display case
const SHELF = "#2A241C";
const BRASS = "#C9A24C";

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  eyebrow: { ...font.micro, color: colors.textFaint, letterSpacing: 1.1, textTransform: "uppercase" },
  case: {
    backgroundColor: CASE_BG,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: "#000000",
    padding: spacing.lg,
    gap: spacing.lg,
    overflow: "hidden",
  },
  caseGlow: {
    position: "absolute",
    top: -80,
    left: -40,
    right: -40,
    height: 200,
    backgroundColor: "rgba(201,162,76,0.12)",
    transform: [{ rotate: "-6deg" }],
  },
  shelfBlock: { gap: 0 },
  shelfRow: {
    flexDirection: "row",
    flexWrap: "nowrap",
    justifyContent: "space-around",
    alignItems: "flex-end",
  },
  mount: {
    alignItems: "flex-start",
    justifyContent: "flex-start",
    // soft drop shadow so the plaque reads as mounted on the wall
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  scaler: {
    width: CARD_W,
    height: CARD_H,
  },
  shelf: {
    height: 12,
    marginTop: spacing.sm,
    borderRadius: 3,
    backgroundColor: SHELF,
    borderTopWidth: 2,
    borderTopColor: BRASS,
    shadowColor: "#000000",
    shadowOpacity: 0.5,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 6 },
  },
  shelfLip: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    top: -1,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.25)",
  },
});
