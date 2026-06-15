import { useRouter } from "expo-router";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import { FlatList, Pressable } from "react-native";
import type { LeaderboardEntry } from "@draft/shared";
import { useApi, usePolledResource } from "@/api/useApi";
import { Body, H1, Label, Loading, Screen } from "@/components/ui";
import { colors, font, radius, spacing } from "@/theme";

export default function LeaderboardScreen() {
  const api = useApi();
  const router = useRouter();
  const { data, loading, error, refresh } = usePolledResource(() => api.getLeaderboard(), [], true);

  if (loading && !data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={data?.entries ?? []}
        keyExtractor={(item) => item.user.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.accent} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.eyebrow}>Social Board</Text>
            <H1>Leaderboard</H1>
            <Body muted>
              Ranked by how much your calls have appreciated plus milestones earned since you picked.
            </Body>
            {data?.entries?.[0]?.is_placeholder_metric ? (
              <Text style={styles.betaTag}>BETA SCORING · placeholder formula</Text>
            ) : null}
            {error ? <Body muted>{error}</Body> : null}
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        renderItem={({ item }) => <Row entry={item} onPress={() => router.push(`/user/${item.user.id}`)} />}
      />
    </Screen>
  );
}

function Row({ entry, onPress }: { entry: LeaderboardEntry; onPress: () => void }) {
  const deltaColor = entry.trajectory_pct >= 0 ? colors.marketGreenDark : colors.marketRedDark;
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <Text style={styles.rank}>{entry.rank}</Text>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.handle}>{entry.user.handle ?? "anon"}</Text>
        <Text style={styles.subline}>
          {entry.milestone_count} milestone{entry.milestone_count === 1 ? "" : "s"}
          {entry.user.favorite_team ? ` · ${entry.user.favorite_team}` : ""}
        </Text>
      </View>
      <View style={styles.scoreBox}>
        <Text style={[styles.score, { color: deltaColor }]}>
          {entry.trajectory_pct > 0 ? "+" : ""}
          {entry.trajectory_pct.toFixed(1)}%
        </Text>
        <Label color={colors.textFaint}>score {entry.score.toFixed(0)}</Label>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm, paddingBottom: spacing.xxl },
  header: { gap: spacing.sm, marginBottom: spacing.md },
  eyebrow: { ...font.micro, color: colors.textFaint, letterSpacing: 1.1, textTransform: "uppercase" },
  betaTag: { ...font.micro, color: colors.warning, letterSpacing: 0.8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
  },
  rank: { ...font.title, color: colors.text, width: 28 },
  handle: { ...font.heading, color: colors.text },
  subline: { ...font.body, color: colors.textMuted },
  scoreBox: { alignItems: "flex-end" },
  score: { ...font.heading },
});
