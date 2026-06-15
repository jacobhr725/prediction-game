import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, font, radius, spacing, uiShadow } from "../theme";

export function Screen({
  children,
  scroll,
  ...rest
}: {
  children: React.ReactNode;
  scroll?: boolean;
} & ScrollViewProps) {
  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollPad}
          showsVerticalScrollIndicator={false}
          {...rest}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.scrollPad, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function H1({ children }: { children: React.ReactNode }) {
  return <Text style={styles.h1}>{children}</Text>;
}

export function H2({ children }: { children: React.ReactNode }) {
  return <Text style={styles.h2}>{children}</Text>;
}

export function Body({
  children,
  muted,
  center,
}: {
  children: React.ReactNode;
  muted?: boolean;
  center?: boolean;
}) {
  return (
    <Text style={[styles.body, muted && styles.bodyMuted, center && { textAlign: "center" }]}>
      {children}
    </Text>
  );
}

export function Label({
  children,
  color,
}: {
  children: React.ReactNode;
  color?: string;
}) {
  return <Text style={[styles.label, color ? { color } : null]}>{children}</Text>;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled,
  loading,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  loading?: boolean;
}) {
  const styleMap = {
    primary: {
      backgroundColor: colors.ink,
      borderColor: colors.ink,
      textColor: colors.paperPure,
      spinner: colors.paperPure,
    },
    secondary: {
      backgroundColor: colors.paperPure,
      borderColor: colors.border,
      textColor: colors.ink,
      spinner: colors.ink,
    },
    ghost: {
      backgroundColor: "transparent",
      borderColor: colors.border,
      textColor: colors.inkSoft,
      spinner: colors.inkSoft,
    },
    danger: {
      backgroundColor: colors.softRed,
      borderColor: colors.marketRedLine,
      textColor: colors.marketRedDark,
      spinner: colors.marketRedDark,
    },
  } as const;

  const current = styleMap[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: current.backgroundColor,
          borderColor: current.borderColor,
          opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={current.spinner} />
      ) : (
        <Text style={[styles.buttonText, { color: current.textColor }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.cardBox, style]}>{children}</View>;
}

export function Pill({
  text,
  color = colors.accent,
  fill,
}: {
  text: string;
  color?: string;
  fill?: string;
}) {
  return (
    <View style={[styles.pill, { borderColor: color, backgroundColor: fill ?? colors.paperPure }]}>
      <Text style={[styles.pillText, { color }]}>{text}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <View style={styles.center}>
      <Text style={[styles.body, { color: colors.danger, textAlign: "center" }]}>{message}</Text>
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scrollPad: { padding: spacing.lg, gap: spacing.md },
  h1: { ...font.display, color: colors.text },
  h2: { ...font.title, color: colors.text },
  body: { ...font.body, color: colors.text },
  bodyMuted: { color: colors.textMuted },
  label: { ...font.micro, color: colors.textMuted, textTransform: "uppercase" },
  button: {
    height: 54,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  buttonText: { fontSize: 16, fontWeight: "700", letterSpacing: -0.2 },
  cardBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    ...uiShadow.card,
  },
  pill: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    alignSelf: "flex-start",
  },
  pillText: { ...font.micro },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.xs },
});
