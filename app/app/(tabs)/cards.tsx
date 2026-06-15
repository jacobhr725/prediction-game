/**
 * MY CARDS — the user's vault. Composes the HeroCard slab for every call the user has
 * locked. Polls /me every 60s so a RAW slab flips to GRADED in place once games are
 * played (the "watch it get graded" loop). Tapping a slab opens its player/grade detail.
 */
import { useRouter } from "expo-router";
import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HeroCard } from "@/components/HeroCard";
import { Body, Button, ErrorState, H1, Label, Loading } from "@/components/ui";
import { useApi, usePolledResource } from "@/api/useApi";
import { colors, spacing } from "@/theme";
import type { CardView } from "@draft/shared";

export default function CardsScreen() {
  const router = useRouter();
  const api = useApi();
  const { data, loading, error, refresh } = usePolledResource(() => api.getMe(), [], true);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = () => {
    setRefreshing(true);
    refresh();
    // The poller resolves quickly; release the spinner on the next tick so the
    // RefreshControl doesn't hang if the request is already cached/fast.
    setTimeout(() => setRefreshing(false), 600);
  };

  const cards: CardView[] = data?.cards ?? [];
  const gradedCount = cards.filter(
    (c) => c.grade.state === "graded" && c.grade.grade != null,
  ).length;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        <H1>My Cards</H1>

        {loading && cards.length === 0 ? (
          <Loading />
        ) : error && cards.length === 0 ? (
          <ErrorState message={error} />
        ) : cards.length === 0 ? (
          <View style={styles.empty}>
            <Body muted>No calls locked yet.</Body>
            <Body muted>
              Claim a prospect from the board and your collectible slab lands here.
            </Body>
            <View style={styles.emptyBtn}>
              <Button title="Go to the board" onPress={() => router.push("/(tabs)/board")} />
            </View>
          </View>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <Label color={colors.accentSoft}>
                {cards.length} {cards.length === 1 ? "call" : "calls"} locked
              </Label>
              <Label color={gradedCount > 0 ? colors.success : colors.textFaint}>
                {gradedCount} graded
              </Label>
            </View>

            <Body muted>
              Grades update automatically once games are played — leave this open and watch a
              RAW slab flip to GRADED.
            </Body>

            <View style={styles.stack}>
              {cards.map((c) => (
                <View key={c.claim.id} style={styles.slab}>
                  <HeroCard
                    card={c}
                    onPress={() => router.push(`/player/${c.player.id}`)}
                  />
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  stack: { gap: spacing.xl, marginTop: spacing.sm },
  slab: { alignItems: "center" },
  empty: { gap: spacing.sm, marginTop: spacing.xl, alignItems: "flex-start" },
  emptyBtn: { alignSelf: "stretch", marginTop: spacing.md },
});
