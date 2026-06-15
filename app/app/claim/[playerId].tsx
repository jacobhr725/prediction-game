/**
 * LOCK IT IN — the irreversible confirm. This is the most dangerous screen in the app.
 * A claim is PERMANENT: it can never be changed, deleted, or traded. Misses stay on your
 * record forever. There are no coins, no packs, no take-backs.
 *
 * We render from query params passed by the board (no extra round-trip), but always send
 * slot_used = tier to postClaim. already_existed is handled gracefully (you already claimed
 * in this tier). Errors render inline.
 */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { Tier } from "@draft/shared";
import { useApi } from "@/api/useApi";
import { Body, Button, Card, Divider, H1, H2, Label, Pill } from "@/components/ui";
import { colors, radius, spacing, tierLabel } from "@/theme";

const TIERS: Tier[] = ["lottery", "first_round", "second_round"];

function asString(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return v[0] ?? "";
  return v ?? "";
}

function isTier(v: string): v is Tier {
  return (TIERS as string[]).includes(v);
}

export default function ClaimScreen() {
  const api = useApi();
  const router = useRouter();
  const params = useLocalSearchParams<{
    playerId: string | string[];
    tier?: string | string[];
    name?: string | string[];
    slot?: string | string[];
    year?: string | string[];
  }>();

  const playerId = asString(params.playerId);
  const tierParam = asString(params.tier);
  const name = asString(params.name) || "this prospect";
  const slot = asString(params.slot);
  const year = asString(params.year);

  const [understood, setUnderstood] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alreadyClaimed, setAlreadyClaimed] = useState(false);

  const tier: Tier | null = isTier(tierParam) ? tierParam : null;
  const canSubmit = understood && !submitting && tier != null && playerId.length > 0;

  const onLockIn = async () => {
    if (tier == null || playerId.length === 0) {
      setError("Missing prospect or tier. Go back to the board and try again.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.postClaim({ player_id: playerId, slot_used: tier });
      if (res.already_existed) {
        // Idempotent replay: a claim for this tier already exists. Surface it, don't pretend.
        setAlreadyClaimed(true);
        setSubmitting(false);
        return;
      }
      router.replace("/(tabs)/cards");
    } catch (e) {
      setError((e as Error).message || "Could not lock in your pick. Try again.");
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.pad}
      showsVerticalScrollIndicator={false}
    >
      <Pill text={tier ? (tierLabel[tier] ?? tier).toUpperCase() : "UNKNOWN TIER"} color={colors.accent} />
      <H1>Lock it in?</H1>

      {/* The prospect being committed to. */}
      <Card style={styles.prospectCard}>
        <Label color={colors.textMuted}>Your pick</Label>
        <H2>{name}</H2>
        <Body muted>
          {slot ? `Projected #${slot}` : "Slot TBD"}
          {year ? ` · ${year}` : ""}
        </Body>
      </Card>

      {/* The viscerally permanent warning block. */}
      <Card style={styles.warnCard}>
        <Label color={colors.danger}>This is permanent</Label>
        <Body>
          Once you lock this in, it can NEVER be changed, deleted, or traded. There are no coins,
          no packs, and no take-backs.
        </Body>
        <Divider />
        <Body>
          If this pick misses, the miss stays on your record forever. You get one claim in the{" "}
          {tier ? tierLabel[tier] ?? tier : "this"} tier — this is it.
        </Body>
      </Card>

      {alreadyClaimed ? (
        <Card style={styles.warnCard}>
          <Label color={colors.warning}>Already claimed</Label>
          <Body muted>
            You have already locked in a pick in this tier. It is permanent and lives in your
            vault.
          </Body>
          <View style={styles.spacer} />
          <Button title="GO TO VAULT" onPress={() => router.replace("/(tabs)/cards")} />
        </Card>
      ) : (
        <>
          {/* Explicit confirmation gesture — required before LOCK IT IN enables. */}
          <Pressable
            onPress={() => setUnderstood((v) => !v)}
            disabled={submitting}
            style={({ pressed }) => [styles.consent, { opacity: pressed ? 0.85 : 1 }]}
          >
            <View style={[styles.checkbox, understood && styles.checkboxOn]}>
              {understood ? <Body>✓</Body> : null}
            </View>
            <Body>I understand this pick is permanent and can never be undone.</Body>
          </Pressable>

          {error ? (
            <Card style={styles.errorCard}>
              <Label color={colors.danger}>Couldn’t lock in</Label>
              <Body muted>{error}</Body>
            </Card>
          ) : null}

          <View style={styles.actions}>
            <Button
              title="LOCK IT IN — FOREVER"
              variant="danger"
              onPress={onLockIn}
              disabled={!canSubmit}
              loading={submitting}
            />
            <Button
              title="Cancel"
              variant="ghost"
              onPress={() => router.back()}
              disabled={submitting}
            />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: spacing.lg, gap: spacing.md },
  prospectCard: { borderColor: colors.accent },
  warnCard: { borderColor: colors.danger, backgroundColor: colors.bgElevated },
  errorCard: { borderColor: colors.danger },
  consent: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  checkboxOn: { borderColor: colors.danger, backgroundColor: colors.surfaceAlt },
  actions: { gap: spacing.sm },
  spacer: { height: spacing.xs },
});
