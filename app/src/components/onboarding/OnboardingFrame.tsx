import { StyleSheet, View } from "react-native";
import { colors, spacing } from "@/theme";
import { RookieCardRail } from "./RookieCardRail";
import { OnboardingProgress } from "./OnboardingProgress";

export function OnboardingFrame({
  stepIndex,
  stepCount,
  showRails = true,
  children,
}: {
  stepIndex: number;
  stepCount: number;
  showRails?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <OnboardingProgress stepIndex={stepIndex} count={stepCount} />
      </View>
      {showRails ? <RookieCardRail position="top" stepIndex={stepIndex} /> : null}
      <View style={styles.center}>{children}</View>
      {showRails ? <RookieCardRail position="bottom" stepIndex={stepIndex} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "space-between", gap: spacing.lg },
  top: { paddingTop: spacing.xs },
  center: { gap: spacing.lg },
});
