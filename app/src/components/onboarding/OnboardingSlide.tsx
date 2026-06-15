import { StyleSheet, View } from "react-native";
import { colors, radius, spacing } from "@/theme";

export function OnboardingSlide({ children }: { children: React.ReactNode }) {
  return <View style={styles.slide}>{children}</View>;
}

const styles = StyleSheet.create({
  slide: {
    borderRadius: radius.xl,
    backgroundColor: colors.paperPure,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.md,
    shadowColor: "#111827",
    shadowOpacity: 0.08,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
  },
});
