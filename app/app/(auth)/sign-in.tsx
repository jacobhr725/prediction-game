/**
 * Branded welcome for DRAFT CONVICTION.
 *
 * Local placeholder mode: the Clerk publishable key is a placeholder, so a real sign-in
 * never completes. This screen renders a vault-style welcome and a "Get started" button
 * that routes straight into onboarding. A Clerk useSignIn scaffold is kept present below
 * (the documented swap point) but is guarded so the dev path always works.
 */
import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { useSignIn } from "@/auth/provider";
import { Screen, H1, Body, Button } from "@/components/ui";
import { DEV_SKIP_ONBOARDING } from "@/devConfig";
import { colors, font, radius, spacing } from "@/theme";

// Toggle when real Clerk keys are wired. While false, the dev path is always used.
const REAL_AUTH_ENABLED = false;

export default function SignIn() {
  const router = useRouter();
  // Scaffold kept present for the real-auth swap point. Guarded — never invoked in dev mode.
  const { isLoaded, signIn } = useSignIn();

  const onGetStarted = useCallback(async () => {
    if (REAL_AUTH_ENABLED && isLoaded && signIn) {
      // SWAP POINT: drive the real Clerk sign-in / OAuth flow here, then route on success.
      // e.g. await signIn.create({ ... }); await setActive({ ... });
    }
    router.push("/onboarding");
  }, [isLoaded, signIn, router]);

  // DEV: with the onboarding bypass on, skip the welcome/login screen too.
  if (DEV_SKIP_ONBOARDING) return <Redirect href="/(tabs)/board" />;

  return (
    <Screen>
      <View style={styles.root}>
        {/* Vault mark / hero stack */}
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>Rookie Draft · Conviction Engine</Text>

          <View style={styles.slab}>
            <View style={styles.slabSheen} />
            <Text style={styles.kicker}>WELCOME TO</Text>
            <Text style={styles.brand}>DRAFT{"\n"}CONVICTION</Text>
            <View style={styles.slabSeal}>
              <Text style={styles.seal}>RAW · UNGRADED · LOCKED FOREVER</Text>
            </View>
          </View>

          <H1>Make the call. Live with it.</H1>
          <Body muted>
            Stake your conviction on rookie-draft prospects before the games are played.
            Every pick is sealed the moment you make it — permanent, immutable, no take-backs.
          </Body>
        </View>

        {/* Belief bullets */}
        <View style={styles.points}>
          <Point label="PERMANENT" text="Picks lock the instant you make them. Conviction doesn't get edited." />
          <Point label="NO COINS, NO PACKS" text="No currency, no loot. Just your read on the board." />
          <Point label="GRADED LATER" text="A server engine grades your slab once the games play out." />
        </View>

        <View style={styles.footer}>
          <Button title="Get started" onPress={onGetStarted} />
          <Text style={styles.note}>
            Dev build · real authentication is a documented swap point.
          </Text>
        </View>
      </View>
    </Screen>
  );
}

function Point({ label, text }: { label: string; text: string }) {
  return (
    <View style={styles.point}>
      <View style={styles.dot} />
      <View style={styles.pointBody}>
        <Text style={styles.pointLabel}>{label}</Text>
        <Text style={styles.pointText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "space-between", gap: spacing.lg },
  hero: { gap: spacing.md },
  eyebrow: { ...font.micro, color: colors.textFaint, letterSpacing: 1.1, textTransform: "uppercase" },
  slab: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.accent,
    padding: spacing.lg,
    overflow: "hidden",
    shadowColor: colors.accent,
    shadowOpacity: 0.45,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
    gap: spacing.sm,
  },
  slabSheen: {
    position: "absolute",
    top: -110,
    left: -60,
    right: -60,
    height: 240,
    backgroundColor: colors.accent,
    opacity: 0.1,
    transform: [{ rotate: "-18deg" }],
  },
  kicker: { ...font.mono, color: colors.accentSoft, fontSize: 11 },
  brand: { fontSize: 42, fontWeight: "900", color: colors.text, letterSpacing: -1.5, lineHeight: 44 },
  slabSeal: {
    marginTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  seal: { ...font.mono, color: colors.textFaint, fontSize: 9 },
  points: { gap: spacing.md },
  point: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    marginTop: 5,
  },
  pointBody: { flex: 1, gap: 2 },
  pointLabel: { ...font.label, color: colors.text, textTransform: "uppercase" },
  pointText: { ...font.body, color: colors.textMuted },
  footer: { gap: spacing.sm },
  note: { ...font.mono, color: colors.textFaint, fontSize: 9, textAlign: "center" },
});
