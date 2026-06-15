import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import type { Player, Tier } from "@draft/shared";
import { spacing } from "@/theme";
import { ClaimPlayerCard } from "./ClaimPlayerCard";

export function ClaimCarousel({
  players,
  tier,
  locked,
  selectedIndex,
  onSelect,
}: {
  players: Player[];
  tier: Tier;
  locked?: boolean;
  selectedIndex: number;
  onSelect: (index: number) => void;
}) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 72, 320);
  const sideInset = Math.max((width - cardWidth) / 2, 16);
  const snap = cardWidth + spacing.md;

  return (
    <FlatList
      horizontal
      data={players}
      keyExtractor={(item) => item.id}
      showsHorizontalScrollIndicator={false}
      snapToInterval={snap}
      decelerationRate="fast"
      contentContainerStyle={[styles.list, { paddingHorizontal: sideInset }]}
      renderItem={({ item, index }) => (
        <Pressable onPress={() => onSelect(index)} disabled={locked}>
          <View style={{ opacity: index === selectedIndex ? 1 : 0.76 }}>
            <ClaimPlayerCard
              player={item}
              tier={tier}
              active={index === selectedIndex}
              locked={locked}
              width={cardWidth}
            />
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, paddingHorizontal: spacing.sm },
});
