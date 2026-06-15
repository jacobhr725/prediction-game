import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { Player } from "@draft/shared";
import { CONVICTION_SLOT_CAP, convictionSlots } from "@draft/shared";
import { useApi, usePolledResource } from "@/api/useApi";
import { Body, Button, Card, H1, Label, Loading } from "@/components/ui";
import { colors, experienceLabel, font, radius, slotLabel, spacing } from "@/theme";

const CAP = CONVICTION_SLOT_CAP;
const SLOTS = convictionSlots(CAP);

export default function BoardScreen() {
  const api = useApi();
  const router = useRouter();

  const me = usePolledResource(() => api.getMe(), [], false);

  const [query, setQuery] = useState("");
  const [players, setPlayers] = useState<Player[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (q: string, cur?: string) => {
      setLoading(true);
      try {
        const res = await api.getPlayers(q.trim() || undefined, cur);
        setPlayers((prev) => (cur ? [...prev, ...res.players] : res.players));
        setCursor(res.next_cursor);
      } finally {
        setLoading(false);
      }
    },
    [api],
  );

  // Debounced search: a new query resets the list; cursor loads append.
  useEffect(() => {
    const t = setTimeout(() => load(query), 220);
    return () => clearTimeout(t);
  }, [query, load]);

  const usedSlots = useMemo(
    () => new Set((me.data?.cards ?? []).map((c) => c.claim.slot_used)),
    [me.data],
  );
  const calledPlayerIds = useMemo(
    () => new Set((me.data?.cards ?? []).map((c) => c.player.id)),
    [me.data],
  );
  const openSlot = SLOTS.find((s) => !usedSlots.has(s)) ?? null;

  const onPick = (player: Player) => {
    if (!openSlot || calledPlayerIds.has(player.id)) return;
    router.push({
      pathname: "/claim/[playerId]",
      params: {
        playerId: player.id,
        slot: openSlot,
        name: player.name,
        team: player.team ?? "",
        value: player.current_value != null ? String(player.current_value) : "",
        kind: player.kind,
      },
    });
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={me.loading}
          onRefresh={() => {
            me.refresh();
            load(query);
          }}
          tintColor={colors.accent}
        />
      }
    >
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>{usedSlots.size}/{CAP} conviction slots used</Text>
        <H1>Back a Player Early</H1>
        <Body muted>
          Search any NBA player — rookie or vet. Lock your conviction at today's value and watch the
          trajectory prove you called it.
        </Body>
      </View>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search players or teams…"
        placeholderTextColor={colors.textFaint}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.search}
      />

      {openSlot ? (
        <Text style={styles.slotHint}>
          Next pick fills <Text style={styles.slotHintStrong}>{slotLabel(openSlot)}</Text>
        </Text>
      ) : (
        <Card>
          <Label>All slots locked</Label>
          <Body muted>
            You've used all {CAP} conviction slots. Visit My Cards to track them.
          </Body>
          <Button title="View My Cards" onPress={() => router.push("/(tabs)/cards")} />
        </Card>
      )}

      {loading && players.length === 0 ? (
        <Loading />
      ) : players.length === 0 ? (
        <Card>
          <Body muted>No players match "{query}".</Body>
        </Card>
      ) : (
        <View style={styles.list}>
          {players.map((player) => {
            const called = calledPlayerIds.has(player.id);
            const disabled = called || !openSlot;
            return (
              <Pressable
                key={player.id}
                onPress={() => onPick(player)}
                disabled={disabled}
                style={[styles.row, disabled && styles.rowDisabled]}
              >
                <View style={styles.rowMain}>
                  <Text style={styles.rowName}>{player.name}</Text>
                  <Text style={styles.rowMeta}>
                    {player.team ?? "Free agent"} · {player.position ?? "—"} ·{" "}
                    {experienceLabel(player.experience_years)}
                  </Text>
                </View>
                <View style={styles.rowRight}>
                  <Text style={styles.rowValue}>
                    {player.current_value != null ? player.current_value.toFixed(1) : "—"}
                  </Text>
                  <Text style={styles.rowValueLabel}>{called ? "CALLED" : "VALUE"}</Text>
                </View>
              </Pressable>
            );
          })}

          {cursor ? (
            <Button
              title={loading ? "Loading…" : "Load more"}
              variant="secondary"
              loading={loading}
              onPress={() => load(query, cursor)}
            />
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  hero: { gap: spacing.sm },
  eyebrow: { ...font.micro, color: colors.textFaint, letterSpacing: 1.1, textTransform: "uppercase" },
  search: {
    ...font.body,
    color: colors.text,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
    paddingHorizontal: spacing.lg,
  },
  slotHint: { ...font.label, color: colors.textMuted, textTransform: "none" },
  slotHintStrong: { color: colors.marketGreenDark, fontWeight: "700" },
  list: { gap: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
  },
  rowDisabled: { opacity: 0.55 },
  rowMain: { flex: 1, gap: 2 },
  rowName: { ...font.heading, color: colors.text },
  rowMeta: { ...font.body, color: colors.textMuted },
  rowRight: { alignItems: "flex-end" },
  rowValue: { ...font.heading, color: colors.text },
  rowValueLabel: { ...font.micro, color: colors.textFaint },
});
