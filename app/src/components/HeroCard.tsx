/**
 * THE HERO CARD — the visible product. A collectible "slab" rendering one CardView.
 *
 * RAW vs GRADED must read instantly from across a room:
 *   • RAW    → muted holo, "UNGRADED" plate, grade slot shows a pending shimmer. Most cards
 *              live RAW until games start in October. Cert + immutable timestamp already shown.
 *   • GRADED → band-colored glow, the grade is the focal point (huge), band label, slab seal.
 *
 * Interaction: subtle parallax tilt while pressed (gyro-free, pointer-driven) for the
 * "holding a slab" feel. Pure RN Animated — no extra deps. Grades are never computed here;
 * the card only renders server-provided grade state (guardrail).
 */
import { useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import type { CardView } from "@draft/shared";
import { bandColors, bandLabel, colors, font, radius, spacing, tierLabel } from "../theme";

function formatStamp(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function HeroCard({ card, onPress }: { card: CardView; onPress?: () => void }) {
  const { claim, player, grade } = card;
  const graded = grade.state === "graded" && grade.grade != null;
  const band = graded && grade.band ? grade.band : null;
  const glow = band ? bandColors[band] : colors.raw;

  const tilt = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const press = useRef(new Animated.Value(0)).current;

  const onIn = (e: { nativeEvent: { locationX: number; locationY: number } }) => {
    const { locationX, locationY } = e.nativeEvent;
    Animated.spring(tilt, {
      toValue: { x: (locationX / CARD_W - 0.5) * 12, y: -(locationY / CARD_H - 0.5) * 12 },
      useNativeDriver: true,
      friction: 7,
    }).start();
    Animated.spring(press, { toValue: 1, useNativeDriver: true, friction: 7 }).start();
  };
  const onOut = () => {
    Animated.spring(tilt, { toValue: { x: 0, y: 0 }, useNativeDriver: true, friction: 7 }).start();
    Animated.spring(press, { toValue: 0, useNativeDriver: true, friction: 7 }).start();
  };

  const rotateY = tilt.x.interpolate({ inputRange: [-12, 12], outputRange: ["-12deg", "12deg"] });
  const rotateX = tilt.y.interpolate({ inputRange: [-12, 12], outputRange: ["-12deg", "12deg"] });
  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] });

  return (
    <Pressable onPress={onPress} onPressIn={onIn} onPressOut={onOut}>
      <Animated.View
        style={[
          styles.card,
          {
            borderColor: glow,
            shadowColor: glow,
            transform: [{ perspective: 900 }, { rotateX }, { rotateY }, { scale }],
          },
        ]}
      >
        {/* holo sheen */}
        <View style={[styles.sheen, { backgroundColor: glow, opacity: graded ? 0.16 : 0.06 }]} />

        {/* top plate: tier + state */}
        <View style={styles.topRow}>
          <View style={[styles.statePlate, { borderColor: glow }]}>
            <Text style={[styles.stateText, { color: glow }]}>
              {graded ? "GRADED" : "UNGRADED"}
            </Text>
          </View>
          <Text style={styles.tier}>{tierLabel[claim.slot_used] ?? claim.slot_used}</Text>
        </View>

        {/* focal area */}
        <View style={styles.focal}>
          {graded ? (
            <>
              <Text style={[styles.grade, { color: glow, textShadowColor: glow }]}>
                {grade.grade!.toFixed(1)}
              </Text>
              {band && (
                <View style={[styles.bandPlate, { backgroundColor: glow }]}>
                  <Text style={styles.bandText}>{bandLabel[band]}</Text>
                </View>
              )}
            </>
          ) : (
            <View style={styles.rawSlot}>
              <Text style={styles.rawDash}>—.—</Text>
              <Text style={styles.rawHint}>
                {grade.games_played > 0
                  ? `${grade.games_played} GP · awaiting qualifying games`
                  : "Locks in once games are played"}
              </Text>
            </View>
          )}
        </View>

        {/* player */}
        <Text style={styles.name} numberOfLines={1}>
          {player.name}
        </Text>
        <Text style={styles.meta}>
          {player.draft_slot ? `Proj. #${player.draft_slot}` : "Undrafted"} · {player.draft_year}
        </Text>

        {/* seal: cert + immutable timestamp */}
        <View style={styles.seal}>
          <Text style={styles.cert}>{claim.cert_number}</Text>
          <Text style={styles.stamp}>LOCKED {formatStamp(claim.claimed_at)}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const CARD_W = 300;
const CARD_H = 420;

const styles = StyleSheet.create({
  card: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: radius.lg,
    borderWidth: 2,
    backgroundColor: colors.bgElevated,
    padding: spacing.lg,
    overflow: "hidden",
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
    alignSelf: "center",
  },
  sheen: { position: "absolute", top: -120, left: -60, right: -60, height: 260, transform: [{ rotate: "-18deg" }] },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statePlate: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  stateText: { ...font.mono, fontSize: 10 },
  tier: { ...font.mono, color: colors.textMuted, fontSize: 10 },
  focal: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm },
  grade: { fontSize: 110, fontWeight: "900", letterSpacing: -4, textShadowRadius: 24, textShadowOffset: { width: 0, height: 0 } },
  bandPlate: { borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 4 },
  bandText: { color: "#0B0B12", fontWeight: "900", letterSpacing: 2, fontSize: 14 },
  rawSlot: { alignItems: "center", gap: spacing.sm },
  rawDash: { fontSize: 72, fontWeight: "900", color: colors.raw, letterSpacing: -2 },
  rawHint: { ...font.label, color: colors.textFaint, textAlign: "center", textTransform: "none" },
  name: { ...font.title, color: colors.text, marginTop: spacing.sm },
  meta: { ...font.body, color: colors.textMuted },
  seal: {
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cert: { ...font.mono, color: colors.accentSoft, fontSize: 11 },
  stamp: { ...font.mono, color: colors.textFaint, fontSize: 9 },
});
