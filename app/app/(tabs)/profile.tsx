/**
 * Profile tab — the owner's own vault + call record.
 *
 * Call record is PERMANENT: every claim (raw, graded, hit OR miss) stays on the record.
 * COLD cards are never hidden — conviction means living with the misses too.
 */
import { useCallback, useState } from "react";
import { RefreshControl, StyleSheet, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/auth/provider";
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
import { bandColors, bandLabel, colors, font, radius, spacing } from "@/theme";

function formatJoin(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: "numeric", month: "long" });
}

/** Highest-grade graded card, or null if none graded yet. */
function bestCard(cards: CardView[]): CardView | null {
  let best: CardView | null = null;
  for (const c of cards) {
    if (c.grade.state !== "graded" || c.grade.grade == null) continue;
    if (best == null || c.grade.grade > (best.grade.grade ?? -Infinity)) best = c;
  }
  return best;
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

export default function Profile() {
  const api = useApi();
  const router = useRouter();
  const { signOut } = useAuth();

  const me = usePolledResource<{ user: User; cards: CardView[] }>(() => api.getMe(), [], false);
  const friends = usePolledResource<{ friends: { user: User; cards: CardView[] }[] }>(
    () => api.getFriends(),
    [],
    false,
  );

  const [friendInput, setFriendInput] = useState("");
  const [adding, setAdding] = useState(false);
  const [addMsg, setAddMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const onAddFriend = useCallback(async () => {
    const value = friendInput.trim();
    if (!value) return;
    setAdding(true);
    setAddMsg(null);
    try {
      await api.addFriend(value);
      setAddMsg({ ok: true, text: `Added ${value} to your circle.` });
      setFriendInput("");
      friends.refresh();
    } catch (e) {
      setAddMsg({ ok: false, text: (e as Error).message || "Could not add friend." });
    } finally {
      setAdding(false);
    }
  }, [friendInput, api, friends]);

  const onSignOut = useCallback(() => {
    void signOut();
  }, [signOut]);

  const refreshAll = useCallback(() => {
    me.refresh();
    friends.refresh();
  }, [me, friends]);

  if (me.loading && !me.data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (me.error && !me.data) {
    return (
      <Screen>
        <ErrorState message={me.error} />
      </Screen>
    );
  }

  const user = me.data?.user;
  const cards = me.data?.cards ?? [];
  const best = bestCard(cards);
  const friendList = friends.data?.friends ?? [];

  return (
    <Screen
      scroll
      refreshControl={
        <RefreshControl
          refreshing={me.loading || friends.loading}
          onRefresh={refreshAll}
          tintColor={colors.accent}
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <H1>{user?.handle ?? "Unclaimed handle"}</H1>
        <View style={styles.pillRow}>
          {user?.favorite_team ? <Pill text={user.favorite_team} /> : null}
          {user?.location ? <Pill text={user.location} color={colors.accentSoft} /> : null}
        </View>
        {user?.created_at ? <Label>Member since {formatJoin(user.created_at)}</Label> : null}
      </View>

      {/* Call record summary */}
      <Card>
        <H2>Call Record</H2>
        <Body muted>Every call stays on the record — hits and misses, locked forever.</Body>
        <View style={styles.statsRow}>
          <StatBox value={String(cards.length)} label="Total Calls" />
          <StatBox value={String(gradedCount(cards))} label="Graded" />
          <StatBox
            value={best && best.grade.grade != null ? best.grade.grade.toFixed(1) : "—"}
            label="Best Grade"
          />
        </View>
      </Card>

      {/* Featured best card */}
      {best ? (
        <View style={styles.featured}>
          <Label
            color={best.grade.band ? bandColors[best.grade.band] : colors.accentSoft}
          >
            {best.grade.band ? `${bandLabel[best.grade.band]} · ` : ""}Top Call
          </Label>
          <HeroCard card={best} onPress={() => router.push(`/user/${user?.id}`)} />
        </View>
      ) : cards.length > 0 ? (
        <Card>
          <Body muted>
            No graded calls yet. Your cards stay RAW until qualifying games are played.
          </Body>
        </Card>
      ) : (
        <Card>
          <Body muted>No calls on the record yet. Make your first call from the Board.</Body>
        </Card>
      )}

      <Divider />

      {/* Friends */}
      <View style={styles.section}>
        <H2>Circle</H2>
        {friends.error && !friends.data ? (
          <Body muted>Could not load friends: {friends.error}</Body>
        ) : friendList.length === 0 ? (
          <Body muted>No friends yet. Add someone by their user id or handle below.</Body>
        ) : (
          friendList.map((f) => (
            <Card key={f.user.id} style={styles.friendRow}>
              <View style={styles.friendInfo}>
                <Body>{f.user.handle ?? f.user.id}</Body>
                <Label>{f.cards.length} calls</Label>
              </View>
              <Button
                title="View"
                variant="ghost"
                onPress={() => router.push(`/user/${f.user.id}`)}
              />
            </Card>
          ))
        )}

        {/* Add friend */}
        <Card>
          <Label>Add a friend</Label>
          <TextInput
            value={friendInput}
            onChangeText={setFriendInput}
            placeholder="user id or handle"
            placeholderTextColor={colors.textFaint}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <Button
            title="Add Friend"
            onPress={onAddFriend}
            loading={adding}
            disabled={friendInput.trim().length === 0}
          />
          {addMsg ? (
            <View style={styles.addMsg}>
              <Label color={addMsg.ok ? colors.success : colors.danger}>
                {addMsg.ok ? "SUCCESS" : "ERROR"}
              </Label>
              <Body muted>{addMsg.text}</Body>
            </View>
          ) : null}
        </Card>
      </View>

      <Divider />

      <Button title="Sign Out" variant="ghost" onPress={onSignOut} />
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
  featured: { gap: spacing.sm, alignItems: "center" },
  section: { gap: spacing.md },
  friendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  friendInfo: { gap: spacing.xs },
  addMsg: { gap: spacing.xs },
  input: {
    ...font.body,
    color: colors.text,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
});
