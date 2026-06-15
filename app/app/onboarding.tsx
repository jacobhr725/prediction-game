import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import type { CardView, Player, Tier } from "@draft/shared";
import { useApi, usePolledResource } from "@/api/useApi";
import { ClaimCarousel } from "@/components/claim/ClaimCarousel";
import { Body, Button, Card, H1, Label } from "@/components/ui";
import { OnboardingFrame } from "@/components/onboarding/OnboardingFrame";
import { OnboardingPager } from "@/components/onboarding/OnboardingPager";
import { OnboardingRoot } from "@/components/onboarding/OnboardingRoot";
import { OnboardingSlide } from "@/components/onboarding/OnboardingSlide";
import { setRevealCard } from "@/reveal/revealStore";
import { colors, font, radius, spacing, tierLabel } from "@/theme";

type StepId =
  | "logo"
  | "explain"
  | "profile"
  | "notifications"
  | "location"
  | "claim";

const STEPS: StepId[] = ["logo", "explain", "profile", "notifications", "location", "claim"];
const CLAIM_TIERS: Tier[] = ["lottery", "first_round", "second_round"];
const NBA_TEAMS = [
  "Atlanta Hawks",
  "Boston Celtics",
  "Brooklyn Nets",
  "Charlotte Hornets",
  "Chicago Bulls",
  "Cleveland Cavaliers",
  "Dallas Mavericks",
  "Denver Nuggets",
  "Detroit Pistons",
  "Golden State Warriors",
  "Houston Rockets",
  "Indiana Pacers",
  "LA Clippers",
  "Los Angeles Lakers",
  "Memphis Grizzlies",
  "Miami Heat",
  "Milwaukee Bucks",
  "Minnesota Timberwolves",
  "New Orleans Pelicans",
  "New York Knicks",
  "Oklahoma City Thunder",
  "Orlando Magic",
  "Philadelphia 76ers",
  "Phoenix Suns",
  "Portland Trail Blazers",
  "Sacramento Kings",
  "San Antonio Spurs",
  "Toronto Raptors",
  "Utah Jazz",
  "Washington Wizards",
] as const;

export default function OnboardingScreen() {
  const router = useRouter();
  const api = useApi();
  const fade = useRef(new Animated.Value(1)).current;

  const me = usePolledResource(() => api.getMe(), [], false);
  const lottery = usePolledResource(() => api.getPlayers("lottery"), [], false);
  const firstRound = usePolledResource(() => api.getPlayers("first_round"), [], false);
  const secondRound = usePolledResource(() => api.getPlayers("second_round"), [], false);

  const [stepIndex, setStepIndex] = useState(0);
  const [handle, setHandle] = useState("");
  const [favoriteTeam, setFavoriteTeam] = useState("");
  const [notifState, setNotifState] = useState<"idle" | "enabled" | "skipped">("idle");
  const [locationState, setLocationState] = useState<"idle" | "enabled" | "skipped">("idle");
  const [savingProfile, setSavingProfile] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [teamMenuOpen, setTeamMenuOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTier, setSelectedTier] = useState<Tier>("lottery");
  const [selectedPlayerByTier, setSelectedPlayerByTier] = useState<Record<Tier, number>>({
    lottery: 0,
    first_round: 0,
    second_round: 0,
  });
  const [localCards, setLocalCards] = useState<CardView[]>([]);

  useEffect(() => {
    if (me.data?.user) {
      setHandle((value) => value || me.data?.user.handle || "");
      setFavoriteTeam((value) => value || me.data?.user.favorite_team || "");
    }
    if (me.data?.cards) {
      setLocalCards(me.data.cards);
    }
  }, [me.data]);

  const cards = localCards.length > 0 ? localCards : me.data?.cards ?? [];
  const claimedTiers = useMemo(() => new Set(cards.map((card) => card.claim.slot_used)), [cards]);

  const playersByTier = {
    lottery: lottery.data?.players ?? [],
    first_round: firstRound.data?.players ?? [],
    second_round: secondRound.data?.players ?? [],
  } satisfies Record<Tier, Player[]>;

  const nextUnclaimedTier = CLAIM_TIERS.find((tier) => !claimedTiers.has(tier)) ?? "lottery";

  useEffect(() => {
    if (!claimedTiers.has(selectedTier)) return;
    setSelectedTier(nextUnclaimedTier);
  }, [claimedTiers, nextUnclaimedTier, selectedTier]);

  const step = STEPS[stepIndex] ?? "logo";
  const activePlayers = playersByTier[selectedTier];
  const selectedIndex = selectedPlayerByTier[selectedTier] ?? 0;
  const selectedPlayer = activePlayers[selectedIndex] ?? activePlayers[0] ?? null;
  const allClaimsComplete = claimedTiers.size === CLAIM_TIERS.length;

  const animateTo = useCallback(
    (nextIndex: number) => {
      Animated.sequence([
        Animated.timing(fade, { toValue: 0, duration: 170, useNativeDriver: true }),
        Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
      setStepIndex(nextIndex);
      setError(null);
    },
    [fade],
  );

  const saveProfile = useCallback(async () => {
    setSavingProfile(true);
    setError(null);
    try {
      await api.patchMe({
        handle: handle.trim(),
        favorite_team: favoriteTeam.trim(),
      });
      animateTo(stepIndex + 1);
    } catch (err) {
      setError((err as Error).message || "Could not save your profile.");
    } finally {
      setSavingProfile(false);
    }
  }, [api, animateTo, favoriteTeam, handle, stepIndex]);

  const submitClaim = useCallback(async () => {
    if (!selectedPlayer) return;
    setClaiming(true);
    setError(null);
    try {
      const response = await api.postClaim({
        player_id: selectedPlayer.id,
        slot_used: selectedTier,
      });
      if (response.already_existed) {
        setError(`You already locked your ${tierLabel[selectedTier]} claim.`);
        setClaiming(false);
        return;
      }

      setLocalCards((existing) => [...existing, response.card]);
      setRevealCard(response.card);

      const nextTier = CLAIM_TIERS.find(
        (tier) =>
          !new Set([...cards, response.card].map((card) => card.claim.slot_used)).has(tier),
      );

      router.push(
        `/reveal?from=onboarding&next=${nextTier ? "claim" : "complete"}&tier=${selectedTier}`,
      );
    } catch (err) {
      setError((err as Error).message || "Could not lock this claim.");
      setClaiming(false);
      return;
    }
    setClaiming(false);
  }, [api, cards, router, selectedPlayer, selectedTier]);

  const onPrimary = useCallback(() => {
    if (step === "profile") {
      void saveProfile();
      return;
    }
    if (step === "claim") {
      if (allClaimsComplete) {
        router.replace("/(tabs)/board");
        return;
      }
      void submitClaim();
      return;
    }
    animateTo(Math.min(stepIndex + 1, STEPS.length - 1));
  }, [allClaimsComplete, animateTo, router, saveProfile, step, stepIndex, submitClaim]);

  const profileReady = handle.trim().length >= 3 && favoriteTeam.trim().length >= 2;
  const primaryDisabled =
    savingProfile ||
    claiming ||
    (step === "profile" && !profileReady) ||
    (step === "claim" && (!selectedPlayer || claimedTiers.has(selectedTier)));

  return (
    <OnboardingRoot>
      <OnboardingFrame stepIndex={stepIndex} stepCount={STEPS.length} showRails={step !== "claim"}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <OnboardingPager opacity={fade}>
            <OnboardingSlide>
            {step === "logo" && (
              <View style={styles.hero}>
                <View style={styles.logoMark}>
                  <View style={styles.logoShell}>
                    <Text style={styles.logoText}>DC</Text>
                  </View>
                  <View style={styles.logoTick} />
                </View>
                <H1>Make your rookie calls before the league finds out.</H1>
                <Body muted>
                  Premium rookie claims, permanent records, and certified card reveals built for
                  bragging rights.
                </Body>
              </View>
            )}

            {step === "explain" && (
              <View style={styles.stack}>
                <H1>Pick rookies. Lock your conviction. Watch the season grade your call.</H1>
                <Body muted>No trading. No marketplace. Just conviction.</Body>
                <Card style={styles.explainCard}>
                  <Bullet text="Choose one player per tier" />
                  <Bullet text="Claims are permanent" />
                  <Bullet text="Grades update from performance" />
                </Card>
              </View>
            )}

            {step === "profile" && (
              <View style={styles.stack}>
                <H1>Create your profile.</H1>
                <Body muted>
                  Keep it low-friction. Your handle and favorite team power social bragging rights.
                </Body>
                <Field
                  label="Handle"
                  value={handle}
                  onChangeText={setHandle}
                  placeholder="@yourhandle"
                  autoCapitalize="none"
                />
                <View style={styles.fieldWrap}>
                  <Label>Favorite team</Label>
                  <Pressable style={styles.selectButton} onPress={() => setTeamMenuOpen(true)}>
                    <Text style={[styles.selectText, !favoriteTeam && styles.selectPlaceholder]}>
                      {favoriteTeam || "Select an NBA team"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {step === "notifications" && (
              <View style={styles.stack}>
                <H1>Get claim and grade updates.</H1>
                <Body muted>
                  We’ll let you know when your rookies hit grading milestones, grades unlock, or
                  friends make calls.
                </Body>
                <Card>
                  <Body muted>
                    Status:{" "}
                    <Text style={styles.inlineStrong}>
                      {notifState === "enabled"
                        ? "Enabled"
                        : notifState === "skipped"
                          ? "Skipped for now"
                          : "Not set yet"}
                    </Text>
                  </Body>
                </Card>
                <View style={styles.inlineActions}>
                  <Button
                    title="Enable Notifications"
                    onPress={() => setNotifState("enabled")}
                    variant="primary"
                  />
                  <Button title="Not Now" onPress={() => setNotifState("skipped")} variant="secondary" />
                </View>
              </View>
            )}

            {step === "location" && (
              <View style={styles.stack}>
                <H1>Add local bragging rights.</H1>
                <Body muted>
                  Location helps place your calls on local boards and find nearby friends. You can
                  skip this.
                </Body>
                <Card>
                  <Body muted>
                    Status:{" "}
                    <Text style={styles.inlineStrong}>
                      {locationState === "enabled"
                        ? "Enabled"
                        : locationState === "skipped"
                          ? "Skipped for now"
                          : "Not set yet"}
                    </Text>
                  </Body>
                </Card>
                <View style={styles.inlineActions}>
                  <Button title="Enable Location" onPress={() => setLocationState("enabled")} />
                  <Button title="Skip" onPress={() => setLocationState("skipped")} variant="secondary" />
                </View>
              </View>
            )}

            {step === "claim" && (
              <View style={styles.stack}>
                <View style={styles.claimHeader}>
                  <View>
                    <H1>Claim your players.</H1>
                    <Body muted>
                      Choose one rookie from each tier. Once you lock a claim, it stays on your
                      record.
                    </Body>
                  </View>
                </View>

                <View style={styles.segmentRow}>
                  {CLAIM_TIERS.map((tier) => {
                    const active = tier === selectedTier;
                    const locked = claimedTiers.has(tier);
                    return (
                      <Pressable
                        key={tier}
                        onPress={() => setSelectedTier(tier)}
                        style={[styles.segment, active && styles.segmentActive]}
                      >
                        <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                          {tierLabel[tier]}
                        </Text>
                        <Text style={styles.segmentState}>{locked ? "Locked" : "Open"}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                {activePlayers.length > 0 ? (
                  <ClaimCarousel
                    players={activePlayers}
                    tier={selectedTier}
                    locked={claimedTiers.has(selectedTier)}
                    selectedIndex={selectedIndex}
                    onSelect={(index) =>
                      setSelectedPlayerByTier((current) => ({ ...current, [selectedTier]: index }))
                    }
                  />
                ) : (
                  <Card>
                    <Body muted>Loading rookies for this tier.</Body>
                  </Card>
                )}

                <Card>
                  <Label>{claimedTiers.has(selectedTier) ? "Tier locked" : "Permanent claim"}</Label>
                  <Body muted>
                    {claimedTiers.has(selectedTier)
                      ? `Your ${tierLabel[selectedTier]} slot is already sealed.`
                      : selectedPlayer
                        ? `You are about to permanently claim ${selectedPlayer.name} for your ${tierLabel[selectedTier]} slot.`
                        : "Choose a player to lock your claim."}
                  </Body>
                </Card>
              </View>
            )}
            </OnboardingSlide>
          </OnboardingPager>
        </ScrollView>
      </OnboardingFrame>

      <View style={styles.footer}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button
          title={
            step === "logo"
              ? "Get Started"
              : step === "explain"
                ? "Create Profile"
                : step === "profile"
                  ? savingProfile
                    ? "Saving Profile"
                    : "Save Profile"
                  : step === "notifications"
                    ? "Continue"
                    : step === "location"
                      ? "Start Claiming"
                      : allClaimsComplete
                        ? "Enter Draft Conviction"
                        : claiming
                          ? "Locking Claim"
                          : selectedPlayer
                            ? `Lock ${selectedPlayer.name}`
                            : "Lock Claim"
          }
          onPress={onPrimary}
          disabled={primaryDisabled}
          loading={savingProfile || claiming}
        />
      </View>
      <Modal visible={teamMenuOpen} transparent animationType="fade" onRequestClose={() => setTeamMenuOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setTeamMenuOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Select favorite team</Text>
            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              {NBA_TEAMS.map((team) => (
                <Pressable
                  key={team}
                  style={[styles.modalRow, favoriteTeam === team && styles.modalRowActive]}
                  onPress={() => {
                    setFavoriteTeam(team);
                    setTeamMenuOpen(false);
                  }}
                >
                  <Text style={[styles.modalRowText, favoriteTeam === team && styles.modalRowTextActive]}>
                    {team}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </OnboardingRoot>
  );
}

function Field({
  label,
  ...props
}: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.fieldWrap}>
      <Label>{label}</Label>
      <TextInput {...props} placeholderTextColor={colors.textFaint} style={styles.input} />
    </View>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bulletRow}>
      <View style={styles.bulletDot} />
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: spacing.md },
  logoMark: { alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
  logoShell: {
    width: 120,
    height: 144,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.paperPure,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { fontSize: 44, fontWeight: "800", color: colors.text, letterSpacing: -2 },
  logoTick: {
    position: "absolute",
    right: 16,
    bottom: 20,
    width: 44,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.marketGreen,
    transform: [{ rotate: "-34deg" }],
  },
  stack: { gap: spacing.md },
  scrollContent: { flexGrow: 1, paddingBottom: spacing.md },
  explainCard: { backgroundColor: colors.surfaceAlt },
  fieldWrap: { gap: spacing.xs },
  input: {
    ...font.body,
    height: 56,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.paperPure,
    paddingHorizontal: spacing.lg,
    color: colors.text,
  },
  selectButton: {
    height: 56,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.paperPure,
    paddingHorizontal: spacing.lg,
    justifyContent: "center",
  },
  selectText: { ...font.body, color: colors.text },
  selectPlaceholder: { color: colors.textFaint },
  inlineStrong: { color: colors.text, fontWeight: "700" },
  inlineActions: { gap: spacing.sm },
  claimHeader: { gap: spacing.md },
  segmentRow: { flexDirection: "row", gap: spacing.sm },
  segment: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paperPure,
    padding: spacing.md,
    gap: 2,
  },
  segmentActive: { borderColor: colors.marketGreenLine, backgroundColor: colors.softGreen },
  segmentText: { ...font.label, color: colors.textMuted, textTransform: "none" },
  segmentTextActive: { color: colors.marketGreenDark },
  segmentState: { ...font.micro, color: colors.textFaint },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(17,24,39,0.28)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "78%",
    borderRadius: radius.xl,
    backgroundColor: colors.paperPure,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalTitle: { ...font.title, color: colors.text },
  modalList: { flexGrow: 0 },
  modalRow: {
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalRowActive: { backgroundColor: colors.softGreen },
  modalRowText: { ...font.body, color: colors.text },
  modalRowTextActive: { color: colors.marketGreenDark, fontWeight: "700" },
  footer: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  error: { ...font.body, color: colors.danger, textAlign: "center" },
  bulletRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  bulletDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.marketGreen,
  },
  bulletText: { ...font.body, color: colors.text },
});
