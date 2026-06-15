import { Animated } from "react-native";

export function OnboardingPager({
  opacity,
  children,
}: {
  opacity: Animated.Value;
  children: React.ReactNode;
}) {
  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
}
