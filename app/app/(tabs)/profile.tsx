import { useState } from "react";
import { RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/auth/provider";
import { useApi, usePolledResource } from "@/api/useApi";
import { Body, Button, Card, H1, Label, Loading, Screen } from "@/components/ui";
import { colors, font, radius, spacing } from "@/theme";

export default function ProfileScreen() {
  const api = useApi();
  const router = useRouter();
  const { signOut } = useAuth();
  const me = usePolledResource(() => api.getMe(), [], false);
  const friends = usePolledResource(() => api.getFriends(), [], false);

  const [friendInput, setFriendInput] = useState("");
  const [adding, setAdding] = useState(false);

  if (me.loading && !me.data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  const user = me.data?.user;

  return (
    <Screen
      scroll
      refreshControl={
        <RefreshControl
          refreshing={me.loading || friends.loading}
          onRefresh={() => {
            me.refresh();
            friends.refresh();
          }}
          tintColor={colors.accent}
        />
      }
    >
      <Text style={styles.eyebrow}>Profile</Text>
      <H1>@{user?.handle ?? "yourhandle"}</H1>
      <Body muted>
        {[user?.favorite_team, user?.location].filter(Boolean).join(" · ") || "No team or location set yet."}
      </Body>

      <Card>
        <Label>Immutable record</Label>
        <Body muted>
          {me.data?.cards.length ?? 0} permanent calls ·{" "}
          {(me.data?.cards ?? []).filter((card) => (card.conviction.delta_pct ?? 0) > 0).length} in profit
        </Body>
      </Card>

      <Card>
        <Label>Add a friend</Label>
        <TextInput
          value={friendInput}
          onChangeText={setFriendInput}
          placeholder="user id or handle"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="none"
          style={styles.input}
        />
        <Button
          title="Add Friend"
          onPress={async () => {
            if (!friendInput.trim()) return;
            setAdding(true);
            try {
              await api.addFriend(friendInput.trim());
              setFriendInput("");
              friends.refresh();
            } finally {
              setAdding(false);
            }
          }}
          loading={adding}
          disabled={!friendInput.trim()}
        />
      </Card>

      <Card>
        <Label>Circle</Label>
        {(friends.data?.friends ?? []).length === 0 ? (
          <Body muted>No friends added yet.</Body>
        ) : (
          (friends.data?.friends ?? []).map((friend) => (
            <View key={friend.user.id} style={styles.friendRow}>
              <View>
                <Body>{friend.user.handle ?? friend.user.id}</Body>
                <Label>{friend.cards.length} cards</Label>
              </View>
              <Button title="View" variant="secondary" onPress={() => router.push(`/user/${friend.user.id}`)} />
            </View>
          ))
        )}
      </Card>

      <Button title="Sign Out" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: { ...font.micro, color: colors.textFaint, letterSpacing: 1.1, textTransform: "uppercase" },
  input: {
    ...font.body,
    color: colors.text,
    height: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
    paddingHorizontal: spacing.md,
  },
  friendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
});
