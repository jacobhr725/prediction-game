import { StyleSheet, Text, View } from "react-native";
import type { Player } from "@draft/shared";
import { colors, font, radius, spacing, uiShadow } from "@/theme";

export function ClaimPlayerCard({
  player,
  active,
  locked,
  width = 290,
}: {
  player: Player;
  active?: boolean;
  locked?: boolean;
  width?: number;
}) {
  return (
    <View
      style={[
        styles.card,
        { width },
        active && styles.cardActive,
        locked && styles.cardLocked,
      ]}
    >
      <View style={styles.topRow}>
        <Text style={styles.year}>CONVICTION CALL</Text>
        <Text style={styles.tierText}>
          {locked ? "Claim locked" : player.current_value != null ? `Value ${player.current_value.toFixed(1)}` : "—"}
        </Text>
      </View>

      <View style={styles.header}>
        <Text style={styles.name}>{player.name}</Text>
        <Text style={styles.meta}>
          {player.team ?? "Free agent"} · {player.position ?? player.kind}
        </Text>
      </View>

      <View style={styles.heroArea}>
        <View style={styles.photoMatte} />
        <View style={styles.photoShadow} />
        <View style={styles.holoCircle} />
        <View style={styles.silhouetteWrap}>
          <View style={styles.silhouette}>
          <Text style={styles.silhouetteText}>
            {player.name
              .split(" ")
              .map((part) => part[0])
              .join("")
              .slice(0, 2)}
          </Text>
        </View>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerLabel}>{locked ? "Claim sealed" : "One claim available"}</Text>
        <Text style={styles.footerCopy}>
          {locked ? "This slot is already permanent." : "Lock your conviction."}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 404,
    backgroundColor: "#F8F8F6",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(17,24,39,0.10)",
    padding: spacing.lg,
    gap: spacing.md,
    ...uiShadow.floating,
  },
  cardActive: { transform: [{ scale: 1.01 }], borderColor: "rgba(17,24,39,0.18)" },
  cardLocked: { backgroundColor: "#F4F4F1" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  year: { ...font.micro, color: colors.textFaint },
  tierText: { ...font.micro, color: colors.textMuted },
  header: { gap: spacing.xs },
  name: { ...font.title, color: colors.text },
  meta: { ...font.body, color: colors.textMuted },
  heroArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: radius.lg,
    backgroundColor: "#EFEDE7",
    borderWidth: 1,
    borderColor: "rgba(17,24,39,0.08)",
  },
  photoMatte: {
    position: "absolute",
    top: 16,
    right: 16,
    bottom: 16,
    left: 16,
    borderRadius: 18,
    backgroundColor: "#DDD8CD",
  },
  photoShadow: {
    position: "absolute",
    width: 180,
    height: 18,
    bottom: 26,
    borderRadius: radius.pill,
    backgroundColor: "rgba(17,24,39,0.10)",
  },
  holoCircle: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 120,
    backgroundColor: "#DCD7C8",
    opacity: 0.9,
  },
  silhouetteWrap: {
    width: 190,
    height: 240,
    borderRadius: 22,
    backgroundColor: "#F6F3EA",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(17,24,39,0.08)",
  },
  silhouette: {
    width: 140,
    height: 180,
    borderRadius: 70,
    backgroundColor: "rgba(17,24,39,0.10)",
    alignItems: "center",
    justifyContent: "center",
  },
  silhouetteText: { fontSize: 44, fontWeight: "800", color: "#6D6A64", letterSpacing: -1 },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.xs,
  },
  footerLabel: { ...font.label, color: colors.textFaint },
  footerCopy: { ...font.body, color: colors.text },
});
