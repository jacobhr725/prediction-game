import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Tier } from "@draft/shared";
import { useApi } from "@/api/useApi";
import { Button, Body, Card, H1, Label } from "@/components/ui";
import { setRevealCard } from "@/reveal/revealStore";
import { colors, font, radius, spacing, tierLabel } from "@/theme";

const TIERS: Tier[] = ["lottery", "first_round", "second_round"];

function asString(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function isTier(value: string): value is Tier {
  return (TIERS as string[]).includes(value);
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
    team?: string | string[];
  }>();

  const playerId = asString(params.playerId);
  const tierParam = asString(params.tier);
  const tier = isTier(tierParam) ? tierParam : null;
  const name = asString(params.name) || "this prospect";
  const slot = asString(params.slot);
  const year = asString(params.year);
  const team = asString(params.team) || "Team TBD";

  const [understood, setUnderstood] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = useMemo(
    () => understood && !submitting && tier != null && playerId.length > 0,
    [playerId.length, submitting, tier, understood],
  );

  const onLock = async () => {
    if (!canSubmit || tier == null) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await api.postClaim({ player_id: playerId, slot_used: tier });
      if (response.already_existed) {
        setError(`You already locked your ${tierLabel[tier]} claim.`);
        setSubmitting(false);
        return;
      }
      setRevealCard(response.card);
      router.replace("/reveal?from=board&next=vault");
    } catch (err) {
      setError((err as Error).message || "Could not lock this claim.");
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>{tier ? tierLabel[tier] : "Claim"}</Text>
      <H1>Lock this claim?</H1>
      <Body muted>
        You are about to permanently claim {name} for your {tier ? tierLabel[tier] : "selected"} slot.
      </Body>

      <Card style={styles.playerCard}>
        <Label>Your pick</Label>
        <Text style={styles.playerName}>{name}</Text>
        <Text style={styles.playerMeta}>
          {team} · {slot ? `Projected #${slot}` : "Slot TBD"} {year ? `· ${year}` : ""}
        </Text>
      </Card>

      <Card style={styles.warningCard}>
        <Text style={styles.warningEyebrow}>Permanent</Text>
        <Body>
          This timestamp and cert number are immutable. No edits, no retries, and no switching
          players later.
        </Body>
      </Card>

      <Pressable style={styles.checkboxRow} onPress={() => setUnderstood((value) => !value)}>
        <View style={[styles.checkbox, understood && styles.checkboxOn]}>
          {understood ? <Text style={styles.check}>✓</Text> : null}
        </View>
        <Body>I understand this is a permanent claim.</Body>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.actions}>
        <Button
          title={submitting ? "Confirming Permanent Claim" : "Confirm Permanent Claim"}
          onPress={onLock}
          disabled={!canSubmit}
          loading={submitting}
        />
        <Button title="Keep Browsing" onPress={() => router.back()} variant="secondary" />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md },
  eyebrow: { ...font.micro, color: colors.textFaint, letterSpacing: 1.1, textTransform: "uppercase" },
  playerCard: { backgroundColor: colors.paperPure },
  playerName: { ...font.title, color: colors.text },
  playerMeta: { ...font.body, color: colors.textMuted },
  warningCard: { backgroundColor: colors.softRed, borderColor: colors.marketRedLine },
  warningEyebrow: { ...font.micro, color: colors.marketRedDark, textTransform: "uppercase", letterSpacing: 1.1 },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
  },
  checkbox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
  checkboxOn: { borderColor: colors.marketRedLine, backgroundColor: colors.softRed },
  check: { color: colors.marketRedDark, fontWeight: "800" },
  actions: { gap: spacing.sm },
  error: { ...font.body, color: colors.danger, textAlign: "center" },
});
