/**
 * Draft Board — the claim surface. Pick a tier, browse prospects, tap to commit.
 * One claim per tier, FOREVER: tiers the user has already claimed in render LOCKED.
 * The actual irreversible confirm lives on /claim/[playerId]; this screen only routes there.
 */
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import type { Player, Tier } from "@draft/shared";
import { useApi, usePolledResource } from "@/api/useApi";
import { Body, Card, Divider, ErrorState, H1, Label, Loading, Pill } from "@/components/ui";
import { colors, radius, spacing, tierLabel } from "@/theme";

const TIERS: Tier[] = ["lottery", "first_round", "second_round"];

export default function BoardScreen() {
  const api = useApi();
  const router = useRouter();
  const [tier, setTier] = useState<Tier>("lottery");

  const board = usePolledResource(() => api.getPlayers(tier), [tier], false);
  const me = usePolledResource(() => api.getMe(), [], false);

  const claimedTiers = useMemo(() => {
    const set = new Set<Tier>();
    for (const card of me.data?.cards ?? []) {
      set.add(card.claim.slot_used);
    }
    return set;
  }, [me.data]);

  const tierLocked = claimedTiers.has(tier);
  const players = board.data?.players ?? [];

  const refreshing = board.loading || me.loading;
  const onRefresh = () => {
    board.refresh();
    me.refresh();
  };

  const openClaim = (p: Player) => {
    const slot = p.draft_slot ?? "";
    router.push(
      `/claim/${p.id}?tier=${tier}&name=${encodeURIComponent(p.name)}&slot=${slot}&year=${p.draft_year}`,
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.pad}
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
      <H1>Draft Board</H1>
      <Body muted>One conviction call per tier. No take-backs.</Body>

      <Segmented value={tier} onChange={setTier} claimedTiers={claimedTiers} />

      {tierLocked ? (
        <Card style={styles.lockedBanner}>
          <Label color={colors.warning}>Tier locked</Label>
          <Body muted>
            You already locked in your {tierLabel[tier] ?? tier} pick. It is permanent — view it in
            your vault.
          </Body>
        </Card>
      ) : null}

      <Divider />

      {board.error ? (
        <ErrorState message={board.error} />
      ) : board.loading && players.length === 0 ? (
        <Loading />
      ) : players.length === 0 ? (
        <View style={styles.empty}>
          <Body muted>No prospects in this tier yet. Pull to refresh.</Body>
        </View>
      ) : (
        <View style={styles.list}>
          {players.map((p) => (
            <ProspectRow key={p.id} player={p} locked={tierLocked} onPress={() => openClaim(p)} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function ProspectRow({
  player,
  locked,
  onPress,
}: {
  player: Player;
  locked: boolean;
  onPress: () => void;
}) {
  const slotText = player.draft_slot != null ? `#${player.draft_slot}` : "—";
  return (
    <Pressable
      onPress={locked ? undefined : onPress}
      disabled={locked}
      style={({ pressed }) => [styles.row, { opacity: locked ? 0.4 : pressed ? 0.8 : 1 }]}
    >
      <View style={styles.slotBadge}>
        <Body>{slotText}</Body>
      </View>
      <View style={styles.rowMain}>
        <Body>{player.name}</Body>
        <Label>
          {player.team ?? "FA"} · {player.draft_year}
        </Label>
      </View>
      {locked ? (
        <Pill text="LOCKED" color={colors.textFaint} />
      ) : (
        <Pill text="CLAIM ›" color={colors.accent} />
      )}
    </Pressable>
  );
}

function Segmented({
  value,
  onChange,
  claimedTiers,
}: {
  value: Tier;
  onChange: (t: Tier) => void;
  claimedTiers: Set<Tier>;
}) {
  return (
    <View style={styles.segment}>
      {TIERS.map((t) => {
        const active = t === value;
        const claimed = claimedTiers.has(t);
        return (
          <Pressable
            key={t}
            onPress={() => onChange(t)}
            style={[styles.segItem, active && styles.segItemActive]}
          >
            <Body muted={!active}>{tierLabel[t] ?? t}</Body>
            {claimed ? <View style={styles.segDot} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: spacing.lg, gap: spacing.md },
  segment: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  segItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.sm,
  },
  segItemActive: { backgroundColor: colors.surfaceAlt },
  segDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.warning },
  lockedBanner: { borderColor: colors.warning },
  list: { gap: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  slotBadge: {
    minWidth: 44,
    height: 44,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  rowMain: { flex: 1, gap: 2 },
  empty: { paddingVertical: spacing.xl, alignItems: "center" },
});
