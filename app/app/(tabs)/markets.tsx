import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import type { Player, PlayerEventKind } from "@draft/shared";
import { useApi, usePolledResource } from "@/api/useApi";
import { Body, ErrorState, H1, Loading } from "@/components/ui";
import { StockChart, type ChartEvent, type ChartLine } from "@/components/StockChart";
import { MarketChart } from "@/components/MarketChart";
import {
  draftClassLabel,
  eventMarkers,
  eventsForPlayer,
  marketSeries,
  SEASON_MONTHS,
  seriesDeltaPct,
} from "@/markets";
import { colors, font, radius, spacing, trajectoryColor } from "@/theme";

type Mode = "player" | "class" | "team";
const MODES: { key: Mode; label: string }[] = [
  { key: "player", label: "Player" },
  { key: "class", label: "Draft Class" },
  { key: "team", label: "Team" },
];
const LINE_COLORS = ["#1BA672", "#3B82F6", "#8B5CF6", "#EC4899", "#F59E0B", "#EF4444", "#06B6D4", "#6366F1"];
const MAX_LINES = 8;
const MAX_LIST = 24;
const EVENT_COLOR: Record<PlayerEventKind, string> = {
  mvp: "#DFAE43",
  all_nba: "#1BA672",
  all_star: "#DFAE43",
  champion: "#C9A24C",
  scoring_title: "#0E7A51",
  big_game: "#42D9FF",
  triple_double: "#8B5CF6",
};

export default function MarketsScreen() {
  const api = useApi();
  const router = useRouter();
  const all = usePolledResource(() => api.getPlayers(undefined, undefined, 600), [], false);
  const [mode, setMode] = useState<Mode>("player");
  const [selected, setSelected] = useState<Record<Mode, string | null>>({ player: null, class: null, team: null });
  const [query, setQuery] = useState("");

  const players = all.data?.players ?? [];

  // Group option lists (sorted by aggregate value so the strongest surface first).
  const { classOptions, teamOptions } = useMemo(() => {
    const byClass = new Map<string, Player[]>();
    const byTeam = new Map<string, Player[]>();
    for (const p of players) {
      const c = draftClassLabel(p);
      (byClass.get(c) ?? byClass.set(c, []).get(c)!).push(p);
      const t = p.team ?? "Free agents";
      (byTeam.get(t) ?? byTeam.set(t, []).get(t)!).push(p);
    }
    const rank = (m: Map<string, Player[]>) =>
      [...m.entries()]
        .map(([k, v]) => ({ key: k, members: v, avg: v.reduce((s, p) => s + (p.current_value ?? 0), 0) / v.length }))
        .sort((a, b) => b.avg - a.avg);
    return { classOptions: rank(byClass), teamOptions: rank(byTeam) };
  }, [players]);

  const selKey =
    mode === "player"
      ? selected.player ?? players[0]?.id ?? null
      : mode === "class"
        ? selected.class ?? classOptions[0]?.key ?? null
        : selected.team ?? teamOptions[0]?.key ?? null;

  // Members + chart for the current selection.
  const view = useMemo(() => {
    if (!selKey) return null;
    if (mode === "player") {
      const player = players.find((p) => p.id === selKey);
      if (!player) return null;
      const series = marketSeries(player);
      const lines: ChartLine[] = [
        { id: player.id, name: player.name, color: trajectoryColor(seriesDeltaPct(series)), values: series },
      ];
      const events: ChartEvent[] = eventMarkers(player).map((m) => ({ index: m.index, label: m.label, color: EVENT_COLOR[m.kind] }));
      return { player, members: [player], lines, events, single: true as const, series };
    }
    const group = (mode === "class" ? classOptions : teamOptions).find((g) => g.key === selKey);
    if (!group) return null;
    const members = [...group.members].sort((a, b) => (b.current_value ?? 0) - (a.current_value ?? 0));
    const lines: ChartLine[] = members.slice(0, MAX_LINES).map((p, i) => ({
      id: p.id,
      name: p.name,
      color: LINE_COLORS[i % LINE_COLORS.length]!,
      values: marketSeries(p),
    }));
    return { player: null, members, lines, events: [] as ChartEvent[], single: false as const, series: [] as number[] };
  }, [selKey, mode, players, classOptions, teamOptions]);

  const headline = useMemo(() => {
    if (!view) return { title: "", value: 0, delta: 0, sub: "" };
    if (view.single && view.player) {
      return {
        title: view.player.name,
        value: view.player.current_value ?? 0,
        delta: seriesDeltaPct(view.series),
        sub: `${view.player.team ?? "Free agent"} · ${view.player.position ?? "—"}`,
      };
    }
    const members = view.members;
    const avg = members.reduce((s, p) => s + (p.current_value ?? 0), 0) / members.length;
    const deltas = members.map((p) => seriesDeltaPct(marketSeries(p)));
    const avgDelta = deltas.reduce((s, d) => s + d, 0) / deltas.length;
    return { title: selKey ?? "", value: Math.round(avg * 10) / 10, delta: Math.round(avgDelta * 10) / 10, sub: `${members.length} players · avg value` };
  }, [view, selKey]);

  const playerResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? players.filter((p) => p.name.toLowerCase().includes(q) || (p.team ?? "").toLowerCase().includes(q)) : players;
    return list.slice(0, 8);
  }, [players, query]);

  const pick = (key: string) => setSelected((s) => ({ ...s, [mode]: key }));

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={all.loading} onRefresh={all.refresh} tintColor={colors.accent} />}
    >
      <Text style={styles.eyebrow}>Conviction Markets</Text>
      <H1>The Market</H1>
      <Body muted>Chart any player, a whole draft class, or a team. Value reacts to current events — awards step it up, big games spike then settle.</Body>

      <View style={styles.segmentRow}>
        {MODES.map((m) => {
          const active = m.key === mode;
          return (
            <Pressable key={m.key} onPress={() => setMode(m.key)} style={[styles.segment, active && styles.segmentActive]}>
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Picker */}
      {mode === "player" ? (
        <View style={styles.pickerWrap}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search a player…"
            placeholderTextColor={colors.textFaint}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.search}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {playerResults.map((p) => (
              <Pressable key={p.id} onPress={() => pick(p.id)} style={[styles.chip, selKey === p.id && styles.chipActive]}>
                <Text style={[styles.chipText, selKey === p.id && styles.chipTextActive]} numberOfLines={1}>{p.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {(mode === "class" ? classOptions : teamOptions).map((g) => (
            <Pressable key={g.key} onPress={() => pick(g.key)} style={[styles.chip, selKey === g.key && styles.chipActive]}>
              <Text style={[styles.chipText, selKey === g.key && styles.chipTextActive]} numberOfLines={1}>{g.key}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {all.loading && players.length === 0 ? (
        <Loading />
      ) : all.error && players.length === 0 ? (
        <ErrorState message={all.error} />
      ) : !view ? (
        <Body muted>Pick something to chart.</Body>
      ) : (
        <>
          {/* Headline + chart */}
          <View style={styles.chartCard}>
            <View style={styles.headRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.headTitle} numberOfLines={1}>{headline.title}</Text>
                <Text style={styles.headSub}>{headline.sub}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.headValue}>{headline.value.toFixed(1)}</Text>
                <Text style={[styles.headDelta, { color: trajectoryColor(headline.delta) }]}>
                  {headline.delta >= 0 ? "▲" : "▼"} {Math.abs(headline.delta).toFixed(1)}% season
                </Text>
              </View>
            </View>

            <StockChart lines={view.lines} events={view.events} fill={view.single} height={248} xLabels={SEASON_MONTHS} />

            {!view.single ? (
              <View style={styles.legend}>
                {view.lines.map((l) => (
                  <View key={l.id} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: l.color }]} />
                    <Text style={styles.legendText} numberOfLines={1}>{l.name}</Text>
                  </View>
                ))}
                {view.members.length > MAX_LINES ? (
                  <Text style={styles.legendMore}>+{view.members.length - MAX_LINES} more below</Text>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* Player events legend */}
          {view.single && view.player ? (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Value-moving events</Text>
              {eventsForPlayer(view.player.id).length === 0 ? (
                <Body muted>No tracked events yet — value is pure production.</Body>
              ) : (
                eventsForPlayer(view.player.id).map((e) => (
                  <View key={e.id} style={styles.eventRow}>
                    <View style={[styles.legendDot, { backgroundColor: EVENT_COLOR[e.kind] }]} />
                    <Text style={styles.eventLabel}>{e.label}</Text>
                    <Text style={styles.eventMeta}>
                      {e.kind === "big_game" || e.kind === "triple_double" ? "spike" : "permanent"}
                    </Text>
                  </View>
                ))
              )}
              <Pressable onPress={() => router.push(`/player/${view.player!.id}`)} style={styles.openBtn}>
                <Text style={styles.openBtnText}>Open full card →</Text>
              </Pressable>
            </View>
          ) : null}

          {/* Group member list */}
          {!view.single ? (
            <View style={styles.list}>
              {view.members.slice(0, MAX_LIST).map((p) => {
                const s = marketSeries(p);
                const d = seriesDeltaPct(s);
                return (
                  <Pressable key={p.id} onPress={() => router.push(`/player/${p.id}`)} style={styles.memberRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.memberName} numberOfLines={1}>{p.name}</Text>
                      <Text style={styles.memberSub} numberOfLines={1}>{p.position ?? "—"}</Text>
                    </View>
                    <View style={styles.spark}>
                      <MarketChart series={s} up={d >= 0} height={28} />
                    </View>
                    <View style={{ alignItems: "flex-end", width: 64 }}>
                      <Text style={styles.memberValue}>{(p.current_value ?? 0).toFixed(1)}</Text>
                      <Text style={[styles.memberDelta, { color: trajectoryColor(d) }]}>
                        {d >= 0 ? "+" : ""}{d.toFixed(1)}%
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
              {view.members.length > MAX_LIST ? (
                <Text style={styles.legendMore}>+{view.members.length - MAX_LIST} more</Text>
              ) : null}
            </View>
          ) : null}
        </>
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
  pickerWrap: { gap: spacing.sm },
  search: {
    ...font.body,
    color: colors.text,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
    paddingHorizontal: spacing.lg,
  },
  chipRow: { gap: spacing.sm, paddingVertical: 2 },
  chip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    maxWidth: 200,
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { ...font.label, color: colors.textMuted, textTransform: "none" },
  chipTextActive: { color: colors.paperPure },
  chartCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
    padding: spacing.md,
    gap: spacing.sm,
  },
  headRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  headTitle: { ...font.title, color: colors.text },
  headSub: { ...font.body, color: colors.textMuted },
  headValue: { ...font.display, color: colors.text },
  headDelta: { ...font.label, textTransform: "none" },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingTop: spacing.xs },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5, maxWidth: 150 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { ...font.micro, color: colors.textMuted, textTransform: "none" },
  legendMore: { ...font.micro, color: colors.textFaint, textTransform: "none" },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardLabel: { ...font.micro, color: colors.textMuted, textTransform: "uppercase" },
  eventRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  eventLabel: { ...font.body, color: colors.text, flex: 1 },
  eventMeta: { ...font.micro, color: colors.textFaint, textTransform: "uppercase" },
  openBtn: { paddingTop: spacing.xs },
  openBtnText: { ...font.label, color: colors.marketGreenDark, textTransform: "none" },
  list: { gap: spacing.sm },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
  },
  memberName: { ...font.label, color: colors.text, textTransform: "none" },
  memberSub: { ...font.micro, color: colors.textFaint, textTransform: "none" },
  spark: { width: 72, height: 28 },
  memberValue: { ...font.heading, color: colors.text },
  memberDelta: { ...font.micro, textTransform: "none" },
});
