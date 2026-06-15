import { useRouter } from "expo-router";
import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import type { CardView } from "@draft/shared";
import { useApi, usePolledResource } from "@/api/useApi";
import { HeroCard } from "@/components/HeroCard";
import { Body, Button, Card, ErrorState, H1, Label, Loading } from "@/components/ui";
import { font } from "@/theme";
import { colors, spacing } from "@/theme";

export default function CardsScreen() {
  const router = useRouter();
  const api = useApi();
  const { data, loading, error, refresh } = usePolledResource(() => api.getMe(), [], true);
  const [refreshing, setRefreshing] = useState(false);

  const cards: CardView[] = data?.cards ?? [];
  const inProfit = cards.filter((card) => (card.conviction.delta_pct ?? 0) > 0).length;
  const milestoneCount = cards.reduce((sum, card) => sum + card.milestones.length, 0);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            refresh();
            setTimeout(() => setRefreshing(false), 600);
          }}
          tintColor={colors.accent}
        />
      }
    >
      <Text style={styles.eyebrow}>{cards.length} sealed</Text>
      <H1>Certified Cards</H1>
      <Body muted>
        Your immutable call record lives here. Each card tracks the player's value from the day you
        locked it, plus any milestones earned since.
      </Body>

      {loading && cards.length === 0 ? (
        <Loading />
      ) : error && cards.length === 0 ? (
        <ErrorState message={error} />
      ) : cards.length === 0 ? (
        <Card>
          <Body muted>No cards sealed yet.</Body>
          <Button title="Start Claiming" onPress={() => router.push("/(tabs)/board")} />
        </Card>
      ) : (
        <>
          <Card>
            <Label>Collection status</Label>
            <Body muted>
              {cards.length} sealed calls · {inProfit} in profit · {milestoneCount} milestones earned
            </Body>
          </Card>

          <View style={styles.stack}>
            {cards.map((card) => (
              <View key={card.claim.id} style={styles.cardWrap}>
                <HeroCard card={card} onPress={() => router.push(`/player/${card.player.id}`)} />
              </View>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  stack: { gap: spacing.xl },
  cardWrap: { alignItems: "center" },
  eyebrow: { ...font.micro, color: colors.textFaint, letterSpacing: 1.1, textTransform: "uppercase" },
});
