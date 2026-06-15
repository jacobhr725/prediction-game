/**
 * PLAYER / VALUE DETAIL — the explainable value-trajectory view for one player.
 * Polls /players/:id/value every 60s so the current value + milestones refresh in place.
 * Shows the value sparkline, the user's own pick (value-at-pick vs now, if they called this
 * player), how value is computed (auditable), milestones, and "who else claimed".
 */
import { useLocalSearchParams } from "expo-router";
import { Share, StyleSheet, Text, View } from "react-native";
import type { ValueSnapshot } from "@draft/shared";
import {
  Body,
  Button,
  Card,
  Divider,
  ErrorState,
  H1,
  Label,
  Loading,
  Screen,
} from "@/components/ui";
import { useApi, usePolledResource } from "@/api/useApi";
import { colors, font, milestoneColors, radius, slotLabel, spacing, trajectoryColor } from "@/theme";

function formatStamp(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function Sparkline({ data }: { data: ValueSnapshot[] }) {
  if (data.length < 2) return null;
  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const rising = values[values.length - 1] >= values[0];
  const tint = rising ? colors.marketGreen : colors.marketRed;
  return (
    <View style={styles.spark}>
      {data.map((d, i) => {
        const h = 12 + ((d.value - min) / span) * 64;
        return <View key={`${d.as_of}-${i}`} style={[styles.sparkBar, { height: h, backgroundColor: tint }]} />;
      })}
    </View>
  );
}

export default function PlayerDetailScreen() {
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] ?? "" : params.id ?? "";
  const api = useApi();

  const { data, loading, error, refresh } = usePolledResource(() => api.getPlayerValue(id), [id], true);
  const me = usePolledResource(() => api.getMe(), [], false);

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
        <View style={styles.retry}>
          <Button title="Retry" variant="ghost" onPress={refresh} />
        </View>
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <ErrorState message="Player not found." />
      </Screen>
    );
  }

  const { player, history, milestones, also_claimed_by } = data;
  const current = player.current_value;

  // The user's own call on this player (if any) — drives the "you bought at" delta.
  const myCard = me.data?.cards.find((c) => c.player.id === id);
  const myTraj = myCard?.conviction;
  const accent = trajectoryColor(myTraj?.delta_pct ?? null);
  const delta =
    myTraj?.delta_pct != null ? `${myTraj.delta_pct >= 0 ? "+" : ""}${myTraj.delta_pct.toFixed(1)}%` : null;

  const onShare = () => {
    const headline = myTraj
      ? `I called ${player.name} at ${myTraj.value_at_pick.toFixed(1)} — now ${
          current?.toFixed(1) ?? "—"
        }${delta ? ` (${delta})` : ""} on Draft Conviction.`
      : `${player.name} is at ${current?.toFixed(1) ?? "—"} on Draft Conviction.`;
    const cert = myCard ? ` Cert ${myCard.claim.cert_number}` : "";
    Share.share({ message: `${headline}${cert}` }).catch(() => {});
  };

  return (
    <Screen scroll>
      <H1>{player.name}</H1>
      <Body muted>
        {player.team ?? "Free agent"} · {player.position ?? player.kind}
      </Body>

      {/* Focal value + trajectory */}
      <Card style={{ borderColor: accent, alignItems: "center", gap: spacing.sm }}>
        <Text style={styles.eyebrow}>Current value</Text>
        <Text style={[styles.valueText, { color: accent }]}>{current != null ? current.toFixed(1) : "—"}</Text>
        {myTraj ? (
          <Label color={accent}>
            {slotLabel(myCard!.claim.slot_used)} · called at {myTraj.value_at_pick.toFixed(1)}
            {delta ? ` · ${delta}` : ""}
          </Label>
        ) : (
          <Label color={colors.textFaint}>You haven't called this player</Label>
        )}
        <Sparkline data={history} />
      </Card>

      {/* Milestones */}
      <Card>
        <Label>Milestones</Label>
        {milestones.length === 0 ? (
          <Body muted>No milestones recorded yet.</Body>
        ) : (
          <View style={styles.badgeRow}>
            {milestones.map((m) => (
              <View key={m.id} style={[styles.badge, { borderColor: milestoneColors[m.kind] }]}>
                <Text style={[styles.badgeText, { color: milestoneColors[m.kind] }]}>{m.label}</Text>
                <Text style={styles.badgeDate}>{formatStamp(m.achieved_at)}</Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* Explainability */}
      <Card>
        <Label>How value is computed</Label>
        <View style={styles.kv}>
          <Body muted>Value version</Body>
          <Body>{player.value_version ?? "—"}</Body>
        </View>
        <View style={styles.kv}>
          <Body muted>Last updated</Body>
          <Body>{formatStamp(player.value_updated_at)}</Body>
        </View>
        <Divider />
        <Body muted>
          Value is a transparent, server-side composite of per-game production
          (pts/reb/ast/stl/blk minus turnovers). It refreshes automatically — this screen polls
          for updates, and your value-at-pick stays locked forever.
        </Body>
      </Card>

      {/* Who else claimed */}
      <Card>
        <Label>Who else called this player</Label>
        {also_claimed_by.length === 0 ? (
          <Body muted>You're the only one who called this player. Bold.</Body>
        ) : (
          also_claimed_by.map((u, i) => (
            <View key={u.id}>
              {i > 0 && <Divider />}
              <Body>{u.handle ? `@${u.handle}` : "Anonymous caller"}</Body>
            </View>
          ))
        )}
      </Card>

      <Button title="Share this call" onPress={onShare} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  retry: { marginTop: spacing.md },
  eyebrow: { ...font.micro, color: colors.textFaint, textTransform: "uppercase", letterSpacing: 1.1 },
  valueText: { fontSize: 84, fontWeight: "900", letterSpacing: -3 },
  spark: { flexDirection: "row", alignItems: "flex-end", gap: 5, height: 80, marginTop: spacing.sm },
  sparkBar: { width: 14, borderRadius: 4, opacity: 0.85 },
  kv: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  badge: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.paperPure,
    gap: 2,
  },
  badgeText: { ...font.label, textTransform: "none" },
  badgeDate: { ...font.micro, color: colors.textFaint },
});
