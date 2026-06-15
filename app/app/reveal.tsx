import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { CardView } from "@draft/shared";
import { Button, Body, Label, Screen } from "@/components/ui";
import { consumeRevealCard, peekRevealCard } from "@/reveal/revealStore";
import { colors, font, radius, spacing, tierLabel } from "@/theme";

type RevealStage =
  | "sealedFoil"
  | "ripStart"
  | "ripOpen"
  | "cardExtract"
  | "foilExit"
  | "inspectRaw"
  | "slabSeal"
  | "complete";

export default function RevealScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ from?: string; next?: string; tier?: string }>();
  const [card] = useState<CardView | null>(() => consumeRevealCard() ?? peekRevealCard());
  const [stage, setStage] = useState<RevealStage>("sealedFoil");
  const [fullView, setFullView] = useState(false);

  const rip = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const slab = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!card) return;

    setStage("ripStart");
    Animated.sequence([
      Animated.timing(rip, { toValue: 0.35, duration: 320, useNativeDriver: true }),
      Animated.timing(rip, { toValue: 1, duration: 640, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 1, duration: 700, useNativeDriver: true }),
    ]).start(() => {
      setStage("inspectRaw");
      setTimeout(() => {
        setStage("slabSeal");
        Animated.timing(slab, { toValue: 1, duration: 960, useNativeDriver: true }).start(() => {
          setStage("complete");
        });
      }, 720);
    });
  }, [card, rip, rise, slab]);

  const shareCopy = useMemo(() => {
    if (!card) return "";
    return `I locked my 2026 Draft Conviction: ${card.player.name}. Cert ${card.claim.cert_number}.`;
  }, [card]);

  if (!card) {
    return (
      <Screen>
        <Body center muted>
          No claim reveal is ready right now.
        </Body>
        <Button title="Back to Board" onPress={() => router.replace("/(tabs)/board")} />
      </Screen>
    );
  }

  const rotation = spin.interpolate({
    inputRange: [-1, 1],
    outputRange: ["-10deg", "10deg"],
  });

  const foilLeftX = rip.interpolate({ inputRange: [0, 1], outputRange: [0, -170] });
  const foilRightX = rip.interpolate({ inputRange: [0, 1], outputRange: [0, 170] });
  const foilTopY = rip.interpolate({ inputRange: [0, 1], outputRange: [0, -86] });
  const cardY = rise.interpolate({ inputRange: [0, 1], outputRange: [120, 0] });
  const shadowScale = slab.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1.06] });
  const glareX = spin.interpolate({ inputRange: [-1, 1], outputRange: [-120, 120] });

  const onContinue = () => {
    if (params.from === "onboarding" && params.next === "claim") {
      router.back();
      return;
    }
    if (params.from === "onboarding" && params.next === "complete") {
      router.replace("/(tabs)/board");
      return;
    }
    router.replace("/(tabs)/cards");
  };

  return (
    <Screen>
      <Pressable style={styles.root} onPress={() => fullView && setFullView(false)}>
        {!fullView ? (
          <View style={styles.topRow}>
            <Button title="Done" variant="secondary" onPress={onContinue} />
            <Button
              title="Hide UI"
              variant="ghost"
              onPress={() => setFullView(true)}
            />
          </View>
        ) : null}

        <View style={styles.scene}>
          <Animated.View
            style={[
              styles.shadow,
              {
                transform: [{ scaleX: shadowScale }],
                opacity: slab.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.42] }),
              },
            ]}
          />
          <Animated.View
            style={[
              styles.reflection,
              {
                opacity: slab.interpolate({ inputRange: [0, 1], outputRange: [0, 0.1] }),
              },
            ]}
          />

          {stage !== "complete" ? (
            <View style={styles.foilShell}>
              <Animated.View
                style={[
                  styles.foilFlap,
                  styles.foilLeft,
                  { transform: [{ translateX: foilLeftX }, { rotate: "-18deg" }] },
                ]}
              />
              <Animated.View
                style={[
                  styles.foilFlap,
                  styles.foilRight,
                  { transform: [{ translateX: foilRightX }, { rotate: "18deg" }] },
                ]}
              />
              <Animated.View
                style={[
                  styles.foilTop,
                  { transform: [{ translateY: foilTopY }, { rotate: "-6deg" }] },
                ]}
              />
            </View>
          ) : null}

          <Pressable
            onPressIn={() => {
              Animated.spring(spin, { toValue: 1, useNativeDriver: true }).start();
            }}
            onPressOut={() => {
              Animated.spring(spin, { toValue: 0, useNativeDriver: true }).start();
            }}
          >
            <Animated.View
              style={[
                styles.slabWrap,
                {
                  transform: [
                    { perspective: 900 },
                    { translateY: cardY },
                    { rotateY: rotation },
                  ],
                },
              ]}
            >
              <Animated.View style={[styles.glare, { transform: [{ translateX: glareX }] }]} />
              <View style={styles.label}>
                <View style={styles.labelBorder}>
                  <Text style={styles.labelLeft}>2026 DRAFT CONVICTION</Text>
                  <Text style={styles.labelPlayer} numberOfLines={1}>{card.player.name}</Text>
                  <View style={styles.labelMetaRow}>
                    <Text style={styles.labelMeta}>{card.player.team ?? "Team TBD"}</Text>
                    <Text style={styles.labelRight}>DC CERT</Text>
                  </View>
                </View>
              </View>
              <View style={styles.innerCard}>
                <View style={styles.innerTop}>
                  <Text style={styles.rawText}>RAW</Text>
                  <Text style={styles.tierText}>{tierLabel[card.claim.slot_used]}</Text>
                </View>
                <Text style={styles.playerName}>{card.player.name}</Text>
                <Text style={styles.playerMeta}>
                  {card.player.team ?? "Team TBD"} ·{" "}
                  {card.player.draft_slot ? `#${card.player.draft_slot}` : "Slot TBD"}
                </Text>
                <View style={styles.heroGlow}>
                  <View style={styles.heroPhotoMatte} />
                  <View style={styles.heroPhotoShadow} />
                  <View style={styles.heroPortrait} />
                </View>
                <View style={styles.scoreBlock}>
                  <Text style={styles.scoreLabel}>CONVICTION SCORE</Text>
                  <Text style={styles.scoreCopy}>Locked before the league knew.</Text>
                </View>
                <View style={styles.certRow}>
                  <Text style={styles.certMono}>CERT {card.claim.cert_number}</Text>
                  <Text style={styles.certMono}>
                    {new Date(card.claim.claimed_at).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </Text>
                </View>
              </View>
            </Animated.View>
          </Pressable>
        </View>

        {!fullView ? (
          <View style={styles.footer}>
            <Text style={styles.statusLine}>{stage === "complete" ? "View Certified Card" : "Reveal Claim"}</Text>
            <Label>{card.player.name}</Label>
            <Body muted>
              {stage === "complete"
                ? "Certified and sealed with your permanent claim timestamp."
                : "Foil opens, card rises, then the DC CERT slab locks into place."}
            </Body>
            <View style={styles.actions}>
              <Button title="Share Card" onPress={() => Share.share({ message: shareCopy })} variant="secondary" />
              <Button title="Add to Apple Wallet" onPress={() => {}} variant="ghost" />
            </View>
            <Button title={params.next === "complete" ? "Enter Draft Conviction" : "Continue"} onPress={onContinue} />
          </View>
        ) : null}
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: spacing.lg },
  topRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  scene: { flex: 1, alignItems: "center", justifyContent: "center" },
  shadow: {
    position: "absolute",
    bottom: 72,
    width: 250,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: "rgba(17, 24, 39, 0.14)",
  },
  reflection: {
    position: "absolute",
    bottom: 40,
    width: 240,
    height: 70,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.6)",
  },
  foilShell: { position: "absolute", width: 280, height: 420, alignItems: "center", justifyContent: "center" },
  foilFlap: {
    position: "absolute",
    width: 140,
    height: 360,
    backgroundColor: "#D8D8D6",
    top: 20,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.55)",
  },
  foilLeft: { left: 10 },
  foilRight: { right: 10 },
  foilTop: {
    position: "absolute",
    top: 0,
    width: 240,
    height: 92,
    borderRadius: 20,
    backgroundColor: "#DCDCD9",
  },
  slabWrap: {
    width: 300,
    height: 500,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.76)",
    borderWidth: 1,
    borderColor: "rgba(17,24,39,0.12)",
    padding: spacing.md,
    overflow: "hidden",
  },
  glare: {
    position: "absolute",
    top: -40,
    left: -80,
    width: 140,
    height: 620,
    backgroundColor: "rgba(255,255,255,0.26)",
    transform: [{ rotate: "-26deg" }],
  },
  label: {
    height: 78,
    borderRadius: 18,
    backgroundColor: "#FBFAF7",
    paddingHorizontal: 0,
    justifyContent: "center",
  },
  labelBorder: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "rgba(17,24,39,0.28)",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    justifyContent: "space-between",
  },
  labelLeft: { ...font.micro, color: colors.text },
  labelPlayer: { ...font.label, color: colors.text, textTransform: "none" },
  labelMetaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  labelMeta: { ...font.micro, color: colors.textMuted },
  labelRight: { ...font.micro, color: colors.text },
  innerCard: {
    flex: 1,
    marginTop: spacing.md,
    borderRadius: 22,
    backgroundColor: colors.paperPure,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  innerTop: { flexDirection: "row", justifyContent: "space-between" },
  rawText: { ...font.micro, color: colors.textMuted },
  tierText: { ...font.micro, color: colors.marketGreenDark },
  playerName: { ...font.title, color: colors.text, marginTop: spacing.md },
  playerMeta: { ...font.body, color: colors.textMuted },
  heroGlow: {
    flex: 1,
    marginVertical: spacing.lg,
    borderRadius: 24,
    backgroundColor: "#E9E4D8",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  heroPhotoMatte: {
    position: "absolute",
    top: 18,
    right: 18,
    bottom: 18,
    left: 18,
    borderRadius: 18,
    backgroundColor: "#DDD7CB",
  },
  heroPhotoShadow: {
    position: "absolute",
    bottom: 24,
    width: 150,
    height: 14,
    borderRadius: radius.pill,
    backgroundColor: "rgba(17,24,39,0.12)",
  },
  heroPortrait: {
    width: 146,
    height: 196,
    borderRadius: 22,
    backgroundColor: "#F5F1E7",
    borderWidth: 1,
    borderColor: "rgba(17,24,39,0.08)",
  },
  scoreBlock: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    gap: spacing.xs,
  },
  scoreLabel: { ...font.label, color: colors.textFaint },
  scoreCopy: { ...font.body, color: colors.text },
  certRow: {
    marginTop: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  certMono: { ...font.mono, color: colors.textMuted, fontSize: 11 },
  footer: { gap: spacing.sm },
  statusLine: { ...font.micro, color: colors.textFaint, letterSpacing: 1.1, textTransform: "uppercase" },
  actions: { flexDirection: "row", gap: spacing.sm },
});
