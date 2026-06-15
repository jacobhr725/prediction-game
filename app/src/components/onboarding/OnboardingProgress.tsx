import { StyleSheet, View } from "react-native";
import { colors, radius, spacing } from "@/theme";

export function OnboardingProgress({
  stepIndex,
  count,
}: {
  stepIndex: number;
  count: number;
}) {
  return (
    <View style={styles.row}>
      {Array.from({ length: count }).map((_, index) => (
        <View
          key={index}
          style={[
            styles.dot,
            index === stepIndex ? styles.dotActive : styles.dotIdle,
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs },
  dot: { height: 7, borderRadius: radius.pill },
  dotActive: { width: 28, backgroundColor: colors.accent },
  dotIdle: { width: 7, backgroundColor: colors.border },
});
