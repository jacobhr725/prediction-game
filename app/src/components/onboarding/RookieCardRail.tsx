import { StyleSheet, Text, View } from "react-native";
import { colors, font, radius, spacing } from "@/theme";

const MOCK_CARDS = [
  { name: "AJ Dybantsa", tier: "Lottery", accent: colors.marketGreen },
  { name: "Darryn Peterson", tier: "Lottery", accent: colors.marketRed },
  { name: "Cam Boozer", tier: "Lottery", accent: colors.warning },
  { name: "Brayden Burries", tier: "Lottery", accent: colors.marketGreen },
  { name: "Isaiah Evans", tier: "First Round", accent: colors.marketRed },
  { name: "Karim Lopez", tier: "Lottery", accent: colors.warningGold },
  { name: "Jayden Quaintance", tier: "First Round", accent: colors.marketGreen },
  { name: "Trey Kaufman-Renn", tier: "Second Round", accent: colors.marketRed },
] as const;

export function RookieCardRail({
  stepIndex,
  position,
}: {
  stepIndex: number;
  position: "top" | "bottom";
}) {
  const direction = position === "top" ? -1 : 1;
  return (
    <View style={styles.viewport}>
      <View
        style={[
          styles.track,
          {
            transform: [{ translateX: stepIndex * 34 * direction }],
          },
        ]}
      >
        {Array.from({ length: 14 }).map((_, index) => {
          const card = MOCK_CARDS[index % MOCK_CARDS.length]!;
          const offset = index % 7;
          const scale = offset === 0 || offset === 6 ? 0.86 : offset === 1 || offset === 5 ? 0.9 : offset === 2 || offset === 4 ? 0.95 : 1;
          const opacity = offset === 0 || offset === 6 ? 0.42 : offset === 1 || offset === 5 ? 0.62 : offset === 2 || offset === 4 ? 0.82 : 1;
          const rotation = `${(offset - 3) * 1.8}deg`;
          return (
            <View
              key={`${position}-${index}`}
              style={[
                styles.card,
                {
                  borderColor: card.accent,
                  opacity,
                  transform: [{ rotate: rotation }, { scale }],
                },
              ]}
            >
              <View style={styles.label}>
                <Text style={styles.year}>2026 DRAFT CONVICTION</Text>
                <Text style={styles.tier}>{card.tier}</Text>
              </View>
              <View style={styles.photoArea}>
                <View style={styles.photoMatte} />
                <View style={styles.photoFigure} />
              </View>
              <Text style={styles.name} numberOfLines={1}>{card.name}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: { overflow: "hidden", marginHorizontal: -spacing.lg },
  track: { flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.md },
  card: {
    width: 120,
    height: 172,
    borderRadius: radius.md,
    backgroundColor: "#F8F8F6",
    borderWidth: 1,
    borderColor: "rgba(17,24,39,0.10)",
    padding: spacing.md,
    justifyContent: "space-between",
    shadowColor: "#111827",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 10 },
  },
  label: { gap: 3 },
  year: { ...font.micro, color: colors.textFaint, fontSize: 9 },
  tier: { ...font.micro, color: colors.textMuted, fontSize: 9 },
  photoArea: {
    height: 78,
    borderRadius: 12,
    backgroundColor: "#EEE7D9",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  photoMatte: {
    position: "absolute",
    top: 8,
    right: 8,
    bottom: 8,
    left: 8,
    borderRadius: 8,
    backgroundColor: "#DDD6C7",
  },
  photoFigure: {
    width: 48,
    height: 58,
    borderRadius: 20,
    backgroundColor: "rgba(17,24,39,0.12)",
  },
  name: { ...font.heading, color: colors.text, fontSize: 14 },
});
