import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import type { Player } from "@draft/shared";
import { useApi, usePolledResource } from "@/api/useApi";
import { Body, ErrorState, H1, Loading } from "@/components/ui";
import { MarketChart } from "@/components/MarketChart";
import { averageSeries, draftClassLabel, seriesDeltaPct, valueSeries } from "@/markets";
import { colors, font, radius, spacing, trajectoryColor } from "@/theme";

type Mode = "players" | "classes" | "teams";
const MODES: { key: Mode; label: string }[] = [
  { key: "players", label: "Players" },
  { key: "classes", label: "Draft Classes" },
  { key: "teams", label: "Teams" },
];
const PLAYER_LIMIT = 50; // cap rendered rows in players mode for performance

interface Row {
  id: string;
  title: string;
  subtitle: string;
  value: number;
  series: number[];
  delta: number;
  navPlayerId?: string;
}

export default function MarketsScreen() {
  const api = useApi();
  const router = useRouter();
  const all = usePolledResource(() => api.getPlayers(undefined, undefined, 600), [], false);
  const [mode, setMode] = useState<Mode>("players");
  const [movers, setMovers] = useState(true);

  const players = all.data?.players ?? [];

  const enriched = useMemo(
    () =>
      players.map((p) => {
        const series = valueSeries(p.id, p.current_value ?? 8);
        return { player: p, series, delta: seriesDeltaPct(series) };
      }),
    [players],
  );

  const rows: Row[] = useMemo(() => {
    if (mode === "players") {
      const sorted = [...enriched].sort((a, b) =>
        movers
          ? Math.abs(b.delta) - Math.abs(a.delta)
          : (b.player.current_value ?? 0) - (a.player.current_value ?? 0),
      );
      return sorted.slice(0, PLAYER_LIMIT).map(({ player, series, delta }) => ({
        id: player.id,
        title: player.name,
        subtitle: `${player.team ?? "Free agent"} · ${player.position ?? "—"}`,
        value: player.current_value ?? 0,
        series,
        delta,
        navPlayerId: player.id,
      }));
    }

    const keyOf = (p: Player) => (mode === "classes" ? draftClassLabel(p) : p.team ?? "Free agents");
    const groups = new Map<string, typeof enriched>();
    for (const e of enriched) {
      const k = keyOf(e.player);
      const list = groups.get(k);
      if (list) list.push(e);
      else groups.set(k, [e]);
    }
    const out: Row[] = [];
    groups.forEach((members, k) => {
      const series = averageSeries(members.map((m) => m.series));
      const value =
        Math.round((members.reduce((s, m) => s + (m.player.current_value ?? 0), 0) / members.length) * 10) / 10;
      out.push({ id: k, title: k, subtitle: `${members.length} players`, value, series, delta: seriesDeltaPct(series) });
    });
    return out.sort((a, b) => b.value - a.value);
  }, [enriched, mode, movers]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={all.loading} onRefresh={all.refresh} tintColor={colors.accent} />}
    >
      <Text style={styles.eyebrow}>Conviction Markets</Text>
      <H1>The Board, as a Market</H1>
      <Body muted>
        Every player's value charted like a stock. Track individual players, whole draft classes, or
        teams — green is trending up, red is cooling.
      </Body>

      <View style={styles.segmentRow}>
        {MODES.map((m) => {
          const active = m.key === mode;
          return (
            <Pressable
              key={m.key}
              onPress={() => setMode(m.key)}
              style={[styles.segment, active && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {mode === "players" ? (
        <View style={styles.sortRow}>
          <Text style={styles.sortLabel}>Sort</Text>
          {[
            { k: true, label: "Top Movers" },
            { k: false, label: "Highest Value" },
          ].map((opt) => (
            <Pressable
              key={String(opt.k)}
              onPress={() => setMovers(opt.k)}
              style={[styles.sortChip, movers === opt.k && styles.sortChipActive]}
            >
              <Text style={[styles.sortChipText, movers === opt.k && styles.sortChipTextActive]}>
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {all.loading && players.length === 0 ? (
        <Loading />
      ) : all.error && players.length === 0 ? (
        <ErrorState message={all.error} />
      ) : (
        <View style={styles.list}>
          {mode === "players" ? (
            <Text style={styles.count}>Top {Math.min(PLAYER_LIMIT, rows.length)} of {players.length} players</Text>
          ) : (
            <Text style={styles.count}>{rows.length} {mode === "classes" ? "draft classes" : "teams"}</Text>
          )}
          {rows.map((row) => (
            <Pressable
              key={row.id}
              onPress={() => row.navPlayerId && router.push(`/player/${row.navPlayerId}`)}
              style={styles.row}
            >
              <View style={styles.rowTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{row.title}</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>{row.subtitle}</Text>
                </View>
                <View style={styles.rowRight}>
                  <Text style={styles.rowValue}>{row.value.toFixed(1)}</Text>
                  <Text style={[styles.rowDelta, { color: trajectoryColor(row.delta) }]}>
                    {row.delta >= 0 ? "▲" : "▼"} {Math.abs(row.delta).toFixed(1)}%
                  </Text>
                </View>
              </View>
              <MarketChart series={row.series} up={row.delta >= 0} height={56} />
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  eyebrow: { ...font.micro, color: colors.textFaint, letterSpacing: 1.1, textTransform: "uppercase" },
  segmentRow: { flexDirection: "row", gap: spacing.sm },
  segment: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  segmentActive: { backgroundColor: colors.softGreen, borderColor: colors.marketGreenLine },
  segmentText: { ...font.label, color: colors.textMuted, textTransform: "none" },
  segmentTextActive: { color: colors.marketGreenDark },
  sortRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  sortLabel: { ...font.micro, color: colors.textFaint, textTransform: "uppercase" },
  sortChip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    backgroundColor: colors.paperPure,
  },
  sortChipActive: { borderColor: colors.ink, backgroundColor: colors.ink },
  sortChipText: { ...font.micro, color: colors.textMuted, textTransform: "none" },
  sortChipTextActive: { color: colors.paperPure },
  list: { gap: spacing.sm },
  count: { ...font.micro, color: colors.textFaint, textTransform: "uppercase", letterSpacing: 0.8 },
  row: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
    padding: spacing.md,
    gap: spacing.sm,
  },
  rowTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  rowTitle: { ...font.heading, color: colors.text },
  rowSub: { ...font.body, color: colors.textMuted },
  rowRight: { alignItems: "flex-end" },
  rowValue: { ...font.heading, color: colors.text },
  rowDelta: { ...font.label, textTransform: "none" },
});
