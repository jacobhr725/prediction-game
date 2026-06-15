import { useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import type { CardView } from "@draft/shared";
import { colors, experienceLabel, font, milestoneColors, radius, spacing, trajectoryColor } from "../theme";

function formatStamp(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function deltaText(pct: number | null): string | null {
  if (pct == null) return null;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
}

export function HeroCard({ card, onPress }: { card: CardView; onPress?: () => void }) {
  const tilt = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const press = useRef(new Animated.Value(0)).current;

  const traj = card.conviction;
  const current = traj.current_value;
  const delta = deltaText(traj.delta_pct);
  const accent = trajectoryColor(traj.delta_pct);
  const badges = card.milestones.slice(0, 3);

  const onIn = () => {
    Animated.parallel([
      Animated.spring(press, { toValue: 1, useNativeDriver: true }),
      Animated.spring(tilt, { toValue: { x: 6, y: -6 }, useNativeDriver: true }),
    ]).start();
  };

  const onOut = () => {
    Animated.parallel([
      Animated.spring(press, { toValue: 0, useNativeDriver: true }),
      Animated.spring(tilt, { toValue: { x: 0, y: 0 }, useNativeDriver: true }),
    ]).start();
  };

  const rotateY = tilt.x.interpolate({ inputRange: [-12, 12], outputRange: ["-12deg", "12deg"] });
  const rotateX = tilt.y.interpolate({ inputRange: [-12, 12], outputRange: ["-12deg", "12deg"] });
  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 1.02] });

  return (
    <Pressable onPress={onPress} onPressIn={onIn} onPressOut={onOut}>
      <Animated.View
        style={[
          styles.slab,
          {
            transform: [{ perspective: 900 }, { rotateX }, { rotateY }, { scale }],
          },
        ]}
      >
        <View style={styles.shadow} />
        <View style={styles.reflection} />
        <View style={styles.shell}>
          <View style={styles.label}>
            <View style={styles.labelInner}>
              <Text style={styles.labelTop}>CONVICTION CALL</Text>
              <Text style={styles.labelName} numberOfLines={1}>
                {card.player.name} {card.player.team ? `— ${card.player.team}` : ""}
              </Text>
              <View style={styles.labelBottom}>
                <Text style={[styles.labelMeta, { color: accent }]}>{delta ?? "NEW"}</Text>
                <Text style={styles.labelMeta}>DC CERT</Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.headerLeft}>VALUE CALL</Text>
              <Text style={[styles.headerRight, { color: accent }]}>{delta ?? "NEW"}</Text>
            </View>

            <Text style={styles.name}>{card.player.name}</Text>
            <Text style={styles.meta}>
              {card.player.team ?? "Team TBD"} · {card.player.position ?? "—"} ·{" "}
              {experienceLabel(card.player.experience_years)}
            </Text>

            <View style={styles.heroArea}>
              <View style={styles.photoMatte} />
              <View style={[styles.holo, { opacity: traj.delta_pct && traj.delta_pct > 0 ? 0.22 : 0.12 }]} />
              <View style={styles.photoCard}>
                <View style={styles.photoFigure} />
                <View style={styles.photoShadow} />
              </View>
              <View style={styles.gradePlate}>
                <Text style={[styles.gradeState, { color: accent }]}>
                  {current != null ? current.toFixed(1) : "—"}
                </Text>
                <Text style={styles.subcopy}>
                  from {traj.value_at_pick.toFixed(1)} at pick
                  {delta ? ` · ${delta}` : ""}
                </Text>
              </View>
            </View>

            {badges.length > 0 ? (
              <View style={styles.badgeRow}>
                {badges.map((m) => (
                  <View key={m.id} style={[styles.badge, { borderColor: milestoneColors[m.kind] }]}>
                    <Text style={[styles.badgeText, { color: milestoneColors[m.kind] }]} numberOfLines={1}>
                      {m.label}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.scoreArea}>
              <Text style={styles.scoreTitle}>CONVICTION VALUE</Text>
              <Text style={styles.scoreCopy}>Locked before the league knew.</Text>
            </View>

            <View style={styles.footer}>
              <Text style={styles.cert}>CERT {card.claim.cert_number}</Text>
              <Text style={styles.cert}>{formatStamp(card.claim.claimed_at)}</Text>
            </View>
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slab: {
    width: 312,
    height: 520,
    borderRadius: 30,
    backgroundColor: "rgba(255,255,255,0.62)",
    borderWidth: 1,
    borderColor: "rgba(17,24,39,0.12)",
    overflow: "hidden",
  },
  shadow: {
    position: "absolute",
    bottom: 26,
    left: 44,
    right: 44,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: "rgba(17,24,39,0.14)",
  },
  reflection: {
    position: "absolute",
    bottom: 4,
    left: 54,
    right: 54,
    height: 54,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.48)",
  },
  shell: { flex: 1, padding: spacing.md, gap: spacing.md },
  label: {
    height: 86,
    borderRadius: 18,
    backgroundColor: "#FBFAF7",
  },
  labelInner: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "rgba(17,24,39,0.22)",
    backgroundColor: colors.paperPure,
    padding: spacing.md,
    justifyContent: "space-between",
  },
  labelTop: { ...font.micro, color: colors.textFaint },
  labelName: { ...font.label, color: colors.text, textTransform: "none" },
  labelBottom: { flexDirection: "row", justifyContent: "space-between" },
  labelMeta: { ...font.micro, color: colors.textMuted },
  card: {
    flex: 1,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between" },
  headerLeft: { ...font.micro, color: colors.textFaint },
  headerRight: { ...font.micro },
  name: { ...font.title, color: colors.text },
  meta: { ...font.body, color: colors.textMuted },
  heroArea: {
    flex: 1,
    borderRadius: 22,
    backgroundColor: "#EDE7DA",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  photoMatte: {
    position: "absolute",
    top: 16,
    right: 16,
    bottom: 16,
    left: 16,
    borderRadius: 18,
    backgroundColor: "#DDD6C7",
  },
  holo: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 999,
    backgroundColor: "#F3EFE5",
  },
  photoCard: {
    width: 176,
    height: 220,
    borderRadius: 22,
    backgroundColor: "#F8F5EC",
    borderWidth: 1,
    borderColor: "rgba(17,24,39,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoFigure: {
    width: 126,
    height: 168,
    borderRadius: 64,
    backgroundColor: "rgba(17,24,39,0.10)",
  },
  photoShadow: {
    position: "absolute",
    bottom: 18,
    width: 118,
    height: 12,
    borderRadius: radius.pill,
    backgroundColor: "rgba(17,24,39,0.12)",
  },
  gradePlate: {
    position: "absolute",
    bottom: 18,
    left: 18,
    right: 18,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.90)",
    borderWidth: 1,
    borderColor: "rgba(17,24,39,0.08)",
    padding: spacing.md,
    gap: 2,
  },
  gradeState: { fontSize: 28, fontWeight: "800", color: colors.text, letterSpacing: -0.8 },
  subcopy: { ...font.label, color: colors.textMuted, textTransform: "none" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  badge: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    backgroundColor: colors.paperPure,
  },
  badgeText: { ...font.micro, textTransform: "none" },
  scoreArea: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    gap: 2,
  },
  scoreTitle: { ...font.label, color: colors.textFaint },
  scoreCopy: { ...font.body, color: colors.text },
  footer: { flexDirection: "row", justifyContent: "space-between" },
  cert: { ...font.mono, color: colors.textMuted, fontSize: 10 },
});
