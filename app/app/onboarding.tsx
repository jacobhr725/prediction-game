/**
 * Multi-slide onboarding. Collects profile basics (handle, favorite team, optional
 * location) and persists them via patchMe before dropping the user on the board.
 *
 * Reinforces the brand promise throughout: conviction is permanent, there are no
 * coins/packs, and grades are computed by the server later — never here.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useApi } from "@/api/useApi";
import { Screen, H1, Body, Button, Pill } from "@/components/ui";
import { colors, font, radius, spacing } from "@/theme";

type StepId = "intro" | "handle" | "team" | "location";

const STEPS: StepId[] = ["intro", "handle", "team", "location"];

// A short, on-brand list of common favorite teams as quick-select chips. Free text still wins.
const TEAM_SUGGESTIONS = [
  "Lakers",
  "Celtics",
  "Warriors",
  "Knicks",
  "Spurs",
  "Thunder",
];

export default function Onboarding() {
  const router = useRouter();
  const api = useApi();

  const [stepIndex, setStepIndex] = useState(0);
  const [handle, setHandle] = useState("");
  const [favoriteTeam, setFavoriteTeam] = useState("");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fade = useRef(new Animated.Value(1)).current;

  const step = STEPS[stepIndex] ?? "intro";
  const isLast = stepIndex === STEPS.length - 1;

  const handleTrimmed = handle.trim();
  const teamTrimmed = favoriteTeam.trim();

  // Per-step gate for the advance button. Location is optional; handle is required.
  const canAdvance = useMemo(() => {
    switch (step) {
      case "handle":
        return handleTrimmed.length >= 3;
      case "team":
        return teamTrimmed.length >= 2;
      default:
        return true;
    }
  }, [step, handleTrimmed, teamTrimmed]);

  const animateTo = useCallback(
    (next: number) => {
      Animated.timing(fade, { toValue: 0, duration: 120, useNativeDriver: true }).start(() => {
        setStepIndex(next);
        Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: true }).start();
      });
    },
    [fade],
  );

  const finish = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      const loc = location.trim();
      await api.patchMe({
        handle: handleTrimmed,
        favorite_team: teamTrimmed,
        ...(loc ? { location: loc } : {}),
      });
      router.replace("/(tabs)/board");
    } catch (e) {
      setError((e as Error).message || "Could not save your profile. Try again.");
      setSaving(false);
    }
  }, [api, router, handleTrimmed, teamTrimmed, location]);

  const onNext = useCallback(() => {
    if (!canAdvance || saving) return;
    if (isLast) {
      void finish();
      return;
    }
    animateTo(stepIndex + 1);
  }, [canAdvance, saving, isLast, finish, animateTo, stepIndex]);

  const onBack = useCallback(() => {
    if (saving || stepIndex === 0) return;
    setError(null);
    animateTo(stepIndex - 1);
  }, [saving, stepIndex, animateTo]);

  return (
    <Screen>
      <View style={styles.root}>
        {/* Progress + back */}
        <View style={styles.topRow}>
          <Pressable
            onPress={onBack}
            disabled={stepIndex === 0 || saving}
            hitSlop={12}
            style={{ opacity: stepIndex === 0 ? 0 : 1 }}
          >
            <Text style={styles.back}>‹ Back</Text>
          </Pressable>
          <Dots count={STEPS.length} active={stepIndex} />
          <Text style={styles.counter}>
            {stepIndex + 1}/{STEPS.length}
          </Text>
        </View>

        {/* Slide body */}
        <Animated.View style={[styles.body, { opacity: fade }]}>
          {step === "intro" && <IntroSlide />}

          {step === "handle" && (
            <FieldSlide
              kicker="STEP 1"
              title="Claim your handle"
              hint="This is how your sealed picks show up on the leaderboard. Pick something you'll stand behind."
            >
              <Field
                value={handle}
                onChangeText={setHandle}
                placeholder="conviction_guy"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={20}
                prefix="@"
              />
              <Text style={styles.fieldNote}>3–20 characters · letters, numbers, underscores.</Text>
            </FieldSlide>
          )}

          {step === "team" && (
            <FieldSlide
              kicker="STEP 2"
              title="Your team"
              hint="Whose board do you watch closest? We use it to flavor your profile slab."
            >
              <Field
                value={favoriteTeam}
                onChangeText={setFavoriteTeam}
                placeholder="Type a team"
                autoCapitalize="words"
                maxLength={32}
              />
              <View style={styles.chips}>
                {TEAM_SUGGESTIONS.map((t) => {
                  const selected = teamTrimmed.toLowerCase() === t.toLowerCase();
                  return (
                    <Pressable
                      key={t}
                      onPress={() => setFavoriteTeam(t)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{t}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </FieldSlide>
          )}

          {step === "location" && (
            <FieldSlide
              kicker="STEP 3 · OPTIONAL"
              title="Where you reppin'?"
              hint="Optional. Lights up regional leaderboards later. Skip it if you'd rather stay off the grid."
            >
              <Field
                value={location}
                onChangeText={setLocation}
                placeholder="City, State"
                autoCapitalize="words"
                maxLength={48}
              />
              <Text style={styles.fieldNote}>You can leave this blank.</Text>
            </FieldSlide>
          )}
        </Animated.View>

        {/* Footer / CTA */}
        <View style={styles.footer}>
          {error && <Text style={styles.error}>{error}</Text>}
          <Button
            title={isLast ? (saving ? "Sealing your profile" : "Enter the vault") : "Continue"}
            onPress={onNext}
            disabled={!canAdvance}
            loading={saving}
          />
          {step === "intro" && (
            <Text style={styles.footNote}>No coins. No packs. Just conviction.</Text>
          )}
        </View>
      </View>
    </Screen>
  );
}

function IntroSlide() {
  return (
    <View style={styles.intro}>
      <Pill text="BEFORE THE GAMES ARE PLAYED" />
      <H1>Conviction, sealed.</H1>
      <Body muted>
        Draft Conviction is one thing: your permanent read on rookie-draft prospects. Lock a
        pick and it's frozen — no edits, no undos, no second-guessing.
      </Body>
      <View style={styles.beliefs}>
        <Belief label="PERMANENT" text="Every pick is immutable the moment it's made." />
        <Belief label="NO ECONOMY" text="No coins, no packs, no pay-to-win. Just the board." />
        <Belief label="GRADED LATER" text="The server engine grades your slab when results land." />
      </View>
      <Text style={styles.introClose}>Let's set up your profile.</Text>
    </View>
  );
}

function Belief({ label, text }: { label: string; text: string }) {
  return (
    <View style={styles.belief}>
      <View style={styles.beliefDot} />
      <View style={{ flex: 1 }}>
        <Text style={styles.beliefLabel}>{label}</Text>
        <Text style={styles.beliefText}>{text}</Text>
      </View>
    </View>
  );
}

function FieldSlide({
  kicker,
  title,
  hint,
  children,
}: {
  kicker: string;
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.fieldSlide}>
      <Text style={styles.kicker}>{kicker}</Text>
      <H1>{title}</H1>
      <Body muted>{hint}</Body>
      <View style={styles.fieldWrap}>{children}</View>
    </View>
  );
}

function Field({
  prefix,
  ...props
}: { prefix?: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.inputRow}>
      {prefix ? <Text style={styles.inputPrefix}>{prefix}</Text> : null}
      <TextInput
        {...props}
        placeholderTextColor={colors.textFaint}
        style={styles.input}
        returnKeyType="next"
      />
    </View>
  );
}

function Dots({ count, active }: { count: number; active: number }) {
  return (
    <View style={styles.dots}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={[styles.dotBase, i === active ? styles.dotActive : styles.dotIdle]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "space-between", gap: spacing.lg },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  back: { ...font.label, color: colors.textMuted },
  counter: { ...font.mono, color: colors.textFaint, fontSize: 11, width: 40, textAlign: "right" },
  dots: { flexDirection: "row", gap: spacing.xs, alignItems: "center" },
  dotBase: { height: 6, borderRadius: radius.pill },
  dotIdle: { width: 6, backgroundColor: colors.border },
  dotActive: { width: 20, backgroundColor: colors.accent },

  body: { flex: 1, justifyContent: "center" },

  intro: { gap: spacing.md },
  introClose: { ...font.label, color: colors.accentSoft, marginTop: spacing.sm },
  beliefs: { gap: spacing.md, marginTop: spacing.sm },
  belief: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  beliefDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    marginTop: 5,
  },
  beliefLabel: { ...font.label, color: colors.text, textTransform: "uppercase" },
  beliefText: { ...font.body, color: colors.textMuted },

  fieldSlide: { gap: spacing.md },
  kicker: { ...font.mono, color: colors.accentSoft, fontSize: 11 },
  fieldWrap: { gap: spacing.sm, marginTop: spacing.sm },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    height: 58,
  },
  inputPrefix: { ...font.title, color: colors.textMuted, marginRight: 2 },
  input: { flex: 1, ...font.title, color: colors.text, paddingVertical: 0 },
  fieldNote: { ...font.body, color: colors.textFaint, fontSize: 13 },

  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.xs },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceAlt,
  },
  chipSelected: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  chipText: { ...font.label, color: colors.textMuted, textTransform: "none" },
  chipTextSelected: { color: colors.bg },

  footer: { gap: spacing.sm },
  error: { ...font.body, color: colors.danger, textAlign: "center" },
  footNote: { ...font.mono, color: colors.textFaint, fontSize: 9, textAlign: "center" },
});
