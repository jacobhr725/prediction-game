/**
 * Public profile / call-record for any user (locked, read-only).
 *
 * The full call record is shown — RAW, GRADED, and COLD alike. Misses are permanent and
 * public; that's the whole point of a conviction record.
 */
import { useCallback, useState } from "react";
import { RefreshControl, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import type { CardView, User } from "@draft/shared";
import { HeroCard } from "@/components/HeroCard";
import {
  Body,
  Button,
  Card,
  Divider,
  ErrorState,
  H1,
  H2,
  Label,
  Loading,
  Pill,
  Screen,
} from "@/components/ui";
import { useApi, usePolledResource } from "@/api/useApi";
import { colors, radius, spacing } from "@/theme";

function formatJoin(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: "numeric", month: "long" });
}

function gradedCount(cards: CardView[]): number {
  return cards.filter((c) => c.grade.state === "graded" && c.grade.grade != null).length;
}

function StatBox({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statBox}>
      <Body>{value}</Body>
      <Label>{label}</Label>
    </View>
  );
}

export default function PublicProfile() {
  const api = useApi();
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === "string" ? params.id : "";

  const res = usePolledResource<{ user: User; cards: CardView[] }>(
    () => api.getUser(id),
    [id],
    false,
  );

  const [adding, setAdding] = useState(false);
  const [addMsg, setAddMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const onAddFriend = useCallback(async () => {
    if (!id) return;
    setAdding(true);
    setAddMsg(null);
    try {
      await api.addFriend(id);
      setAddMsg({ ok: true, text: "Added to your circle." });
    } catch (e) {
      setAddMsg({ ok: false, text: (e as Error).message || "Could not add friend." });
    } finally {
      setAdding(false);
    }
  }, [id, api]);

  if (!id) {
    return (
      <Screen>
        <ErrorState message="No user specified." />
      </Screen>
    );
  }

  if (res.loading && !res.data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (res.error && !res.data) {
    return (
      <Screen>
        <ErrorState message={res.error} />
      </Screen>
    );
  }

  const user = res.data?.user;
  const cards = res.data?.cards ?? [];

  return (
    <Screen
      scroll
      refreshControl={
        <RefreshControl refreshing={res.loading} onRefresh={res.refresh} tintColor={colors.accent} />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <H1>{user?.handle ?? id}</H1>
        <View style={styles.pillRow}>
          {user?.favorite_team ? <Pill text={user.favorite_team} /> : null}
          {user?.location ? <Pill text={user.location} color={colors.accentSoft} /> : null}
        </View>
        {user?.created_at ? <Label>Member since {formatJoin(user.created_at)}</Label> : null}
      </View>

      {/* Add friend */}
      <Button title="Add Friend" onPress={onAddFriend} loading={adding} />
      {addMsg ? (
        <View style={styles.addMsg}>
          <Label color={addMsg.ok ? colors.success : colors.danger}>
            {addMsg.ok ? "SUCCESS" : "ERROR"}
          </Label>
          <Body muted>{addMsg.text}</Body>
        </View>
      ) : null}

      {/* Call record summary */}
      <Card>
        <H2>Call Record</H2>
        <Body muted>Locked and permanent — every call shown, hits and misses.</Body>
        <View style={styles.statsRow}>
          <StatBox value={String(cards.length)} label="Total Calls" />
          <StatBox value={String(gradedCount(cards))} label="Graded" />
        </View>
      </Card>

      <Divider />

      {/* The record */}
      {cards.length === 0 ? (
        <Card>
          <Body muted>No calls on the record yet.</Body>
        </Card>
      ) : (
        cards.map((card) => (
          <View key={card.claim.id} style={styles.cardWrap}>
            <HeroCard card={card} />
          </View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  pillRow: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  statsRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  statBox: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    gap: spacing.xs,
  },
  addMsg: { gap: spacing.xs },
  cardWrap: { alignItems: "center" },
});
