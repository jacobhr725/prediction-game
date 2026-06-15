/**
 * RANKS — the leaderboard tab. Rewards bold, accurate late-round calls: the score is
 * "grade above expectation, summed", so going out on a limb on a deep sleeper and being
 * right pays more than safe, obvious picks. Top 3 get a medal + band glow. Tapping a row
 * routes to that user's profile. Polls (60s) + pull-to-refresh.
 *
 * NOTE: the score formula is a flagged placeholder (beta) — copy stays vague on purpose.
 */
import { useRouter } from "expo-router";
import { useCallback } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import type { GradeBand, LeaderboardEntry } from "@draft/shared";
import { Body, ErrorState, H1, Label, Loading, Screen } from "@/components/ui";
import { useApi, usePolledResource } from "@/api/useApi";
import { bandColors, bandLabel, colors, font, radius, spacing } from "@/theme";

const MEDALS: Record<number, string> = { 1: "①", 2: "②", 3: "③" };
const MEDAL_TINT: Record<number, string> = { 1: "#FFD75E", 2: "#D5D9E6", 3: "#E08B4B" };

function bandGlow(band: GradeBand | null): string {
  return band ? bandColors[band] : colors.border;
}

function Header() {
  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <H1>Ranks</H1>
        <View style={styles.betaTag}>
          <Text style={styles.betaText}>BETA</Text>
        </View>
      </View>
      <Body muted>
        The board rewards bold, accurate late-round calls. Conviction on a deep sleeper that
        grades out beats a safe, obvious pick.
      </Body>
      <Text style={styles.caption}>
        Score = grade above expectation, summed. Higher = bolder, more accurate calls. Formula is
        an early placeholder and may shift.
      </Text>
    </View>
  );
}

function Row({ entry, onPress }: { entry: LeaderboardEntry; onPress: () => void }) {
  const top3 = entry.rank <= 3;
  const glow = bandGlow(entry.best_band);
  const medal = MEDALS[entry.rank];
  const medalTint = MEDAL_TINT[entry.rank] ?? colors.textMuted;
  const handle = entry.user.handle ?? "anon";

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        top3 && styles.rowTop3,
        top3 && { borderColor: glow, shadowColor: glow },
        pressed && { opacity: 0.8 },
      ]}
    >
      {top3 && <View style={[styles.glowEdge, { backgroundColor: glow }]} />}

      <View style={styles.rankCol}>
        {medal ? (
          <Text style={[styles.medal, { color: medalTint }]}>{medal}</Text>
        ) : (
          <Text style={styles.rankNum}>{entry.rank}</Text>
        )}
      </View>

      <View style={styles.mid}>
        <Text style={[styles.handle, top3 && styles.handleTop3]} numberOfLines={1}>
          {handle}
        </Text>
        <Text style={styles.subline} numberOfLines={1}>
          {entry.graded_cards} graded
          {entry.user.favorite_team ? ` · ${entry.user.favorite_team}` : ""}
        </Text>
      </View>

      <View style={styles.scoreCol}>
        <Text style={[styles.score, top3 && { color: glow }]}>
          {entry.score > 0 ? "+" : ""}
          {entry.score.toFixed(1)}
        </Text>
        {entry.best_band ? (
          <View style={[styles.bandChip, { borderColor: glow }]}>
            <Text style={[styles.bandChipText, { color: glow }]}>{bandLabel[entry.best_band]}</Text>
          </View>
        ) : (
          <View style={[styles.bandChip, styles.bandChipEmpty]}>
            <Text style={styles.bandChipEmptyText}>RAW</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

export default function LeaderboardScreen() {
  const api = useApi();
  const router = useRouter();
  const { data, loading, error, refresh } = usePolledResource(
    () => api.getLeaderboard(),
    [],
    true,
  );

  const renderItem = useCallback(
    ({ item }: { item: LeaderboardEntry }) => (
      <Row entry={item} onPress={() => router.push(`/user/${item.user.id}`)} />
    ),
    [router],
  );

  if (loading && !data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (error && !data) {
    return (
      <Screen>
        <ErrorState message={error} />
      </Screen>
    );
  }

  const entries = data?.entries ?? [];

  return (
    <Screen>
      <FlatList
        data={entries}
        keyExtractor={(item) => item.user.id}
        renderItem={renderItem}
        ListHeaderComponent={Header}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        contentContainerStyle={styles.listPad}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={refresh}
            tintColor={colors.accentSoft}
            colors={[colors.accent]}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Label>No ranks yet</Label>
            <Body muted>Once cards start grading out, the boldest accurate callers climb here.</Body>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listPad: { gap: spacing.sm, paddingBottom: spacing.xxl },
  header: { gap: spacing.sm, marginBottom: spacing.md },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  betaTag: {
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  betaText: { ...font.mono, fontSize: 9, color: colors.accentSoft },
  caption: { ...font.label, color: colors.textFaint, textTransform: "none", lineHeight: 17 },

  sep: { height: spacing.sm },

  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    paddingLeft: spacing.lg,
    overflow: "hidden",
  },
  rowTop3: {
    backgroundColor: colors.bgElevated,
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  glowEdge: { position: "absolute", left: 0, top: 0, bottom: 0, width: 4 },

  rankCol: { width: 40, alignItems: "center" },
  medal: { fontSize: 26, fontWeight: "900" },
  rankNum: { ...font.mono, fontSize: 15, color: colors.textMuted },

  mid: { flex: 1, paddingHorizontal: spacing.md, gap: 2 },
  handle: { ...font.heading, color: colors.text },
  handleTop3: { fontSize: 20 },
  subline: { ...font.label, color: colors.textFaint, textTransform: "none" },

  scoreCol: { alignItems: "flex-end", gap: spacing.xs },
  score: { fontSize: 20, fontWeight: "900", color: colors.text, letterSpacing: -0.5 },
  bandChip: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    alignSelf: "flex-end",
  },
  bandChipText: { ...font.mono, fontSize: 9 },
  bandChipEmpty: { borderColor: colors.border },
  bandChipEmptyText: { ...font.mono, fontSize: 9, color: colors.textFaint },

  empty: { alignItems: "center", gap: spacing.sm, paddingTop: spacing.xxl, paddingHorizontal: spacing.lg },
});
