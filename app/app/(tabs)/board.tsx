import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Player, Tier } from "@draft/shared";
import { useApi, usePolledResource } from "@/api/useApi";
import { ClaimCarousel } from "@/components/claim/ClaimCarousel";
import { Body, Button, Card, ErrorState, H1, Label, Loading, Screen } from "@/components/ui";
import { colors, font, radius, spacing, tierLabel } from "@/theme";

const TIERS: Tier[] = ["lottery", "first_round", "second_round"];

export default function BoardScreen() {
  const api = useApi();
  const router = useRouter();
  const [tier, setTier] = useState<Tier>("lottery");
  const [selectedByTier, setSelectedByTier] = useState<Record<Tier, number>>({
    lottery: 0,
    first_round: 0,
    second_round: 0,
  });

  const me = usePolledResource(() => api.getMe(), [], false);
  const lottery = usePolledResource(() => api.getPlayers("lottery"), [], false);
  const firstRound = usePolledResource(() => api.getPlayers("first_round"), [], false);
  const secondRound = usePolledResource(() => api.getPlayers("second_round"), [], false);

  const playersByTier = {
    lottery: lottery.data?.players ?? [],
    first_round: firstRound.data?.players ?? [],
    second_round: secondRound.data?.players ?? [],
  } satisfies Record<Tier, Player[]>;

  const claimedTiers = useMemo(() => {
    return new Set((me.data?.cards ?? []).map((card) => card.claim.slot_used));
  }, [me.data]);

  const activePlayers = playersByTier[tier];
  const selectedPlayer = activePlayers[selectedByTier[tier] ?? 0] ?? null;
  const tierLocked = claimedTiers.has(tier);

  return (
    <Screen
      scroll
      refreshControl={
        <RefreshControl
          refreshing={me.loading || lottery.loading || firstRound.loading || secondRound.loading}
          onRefresh={() => {
            me.refresh();
            lottery.refresh();
            firstRound.refresh();
            secondRound.refresh();
          }}
          tintColor={colors.accent}
        />
      }
    >
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>{claimedTiers.size}/3 claimed</Text>
        <H1>Your Conviction Board</H1>
        <Body muted>
          Card-first rookie selection, one permanent claim per tier, with DC CERT reveals after
          every lock.
        </Body>
      </View>

      <View style={styles.segmentRow}>
        {TIERS.map((item) => {
          const active = item === tier;
          const locked = claimedTiers.has(item);
          return (
            <Pressable
              key={item}
              onPress={() => setTier(item)}
              style={[styles.segment, active && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {tierLabel[item]}
              </Text>
              <Text style={styles.segmentState}>{locked ? "Locked" : "Open"}</Text>
            </Pressable>
          );
        })}
      </View>

      {lottery.error || firstRound.error || secondRound.error ? (
        <ErrorState message={lottery.error || firstRound.error || secondRound.error || "Could not load board."} />
      ) : activePlayers.length === 0 ? (
        <Loading />
      ) : (
        <ClaimCarousel
          players={activePlayers}
          tier={tier}
          locked={tierLocked}
          selectedIndex={selectedByTier[tier] ?? 0}
          onSelect={(index) => setSelectedByTier((current) => ({ ...current, [tier]: index }))}
        />
      )}

      <Card>
        <Label>{tierLocked ? "Tier locked" : "Selected card"}</Label>
        <Body muted>
          {tierLocked
            ? `Your ${tierLabel[tier]} slot is already sealed. Visit My Cards to inspect it.`
            : selectedPlayer
              ? `You’re lined up to lock ${selectedPlayer.name} for your ${tierLabel[tier]} slot.`
              : "Choose a player to continue."}
        </Body>
      </Card>

      <View style={styles.actions}>
        <Button
          title={tierLocked ? "View Certified Card" : selectedPlayer ? `Lock ${selectedPlayer.name}` : "Lock Claim"}
          onPress={() => {
            if (tierLocked) {
              router.push("/(tabs)/cards");
              return;
            }
            if (!selectedPlayer) return;
            router.push({
              pathname: "/claim/[playerId]",
              params: {
                playerId: selectedPlayer.id,
                tier,
                name: selectedPlayer.name,
                slot: selectedPlayer.draft_slot != null ? String(selectedPlayer.draft_slot) : "",
                year: String(selectedPlayer.draft_year),
                team: selectedPlayer.team ?? "",
              },
            });
          }}
          disabled={!selectedPlayer}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.sm },
  eyebrow: { ...font.micro, color: colors.textFaint, letterSpacing: 1.1, textTransform: "uppercase" },
  segmentRow: { flexDirection: "row", gap: spacing.sm },
  segment: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
    padding: spacing.md,
    gap: 2,
  },
  segmentActive: { backgroundColor: colors.softGreen, borderColor: colors.marketGreenLine },
  segmentText: { ...font.label, color: colors.textMuted, textTransform: "none" },
  segmentTextActive: { color: colors.marketGreenDark },
  segmentState: { ...font.micro, color: colors.textFaint },
  actions: { gap: spacing.sm, paddingBottom: spacing.xl },
});
