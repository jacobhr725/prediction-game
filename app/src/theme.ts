/**
 * Design tokens. Dark, "trading-card vault" aesthetic. RAW vs GRADED must read instantly,
 * so band colors are loud and distinct (gem/mint/solid/cold). Shared by every screen.
 */
import type { GradeBand } from "@draft/shared";

export const colors = {
  bg: "#0B0B12",
  bgElevated: "#14141F",
  surface: "#1C1C2B",
  surfaceAlt: "#23233A",
  border: "#2E2E44",
  text: "#F4F4FB",
  textMuted: "#9A9AB5",
  textFaint: "#6A6A85",
  accent: "#7C5CFF", // conviction purple
  accentSoft: "#A892FF",
  danger: "#FF5C7A",
  success: "#39E0A3",
  warning: "#FFC24B",
  raw: "#6A6A85", // RAW cards read as "ungraded slab"
} as const;

export const bandColors: Record<GradeBand, string> = {
  gem: "#39E0FF", // icy diamond
  mint: "#39E0A3", // mint green
  solid: "#FFC24B", // gold
  cold: "#FF5C7A", // cold/miss red
};

export const bandLabel: Record<GradeBand, string> = {
  gem: "GEM",
  mint: "MINT",
  solid: "SOLID",
  cold: "COLD",
};

export const tierLabel: Record<string, string> = {
  lottery: "Lottery",
  first_round: "First Round",
  second_round: "Second Round",
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;

export const font = {
  display: { fontSize: 34, fontWeight: "800" as const, letterSpacing: -0.5 },
  title: { fontSize: 24, fontWeight: "700" as const, letterSpacing: -0.3 },
  heading: { fontSize: 18, fontWeight: "700" as const },
  body: { fontSize: 15, fontWeight: "500" as const },
  label: { fontSize: 13, fontWeight: "600" as const, letterSpacing: 0.4 },
  mono: { fontSize: 12, fontWeight: "600" as const, letterSpacing: 1.5 },
};
