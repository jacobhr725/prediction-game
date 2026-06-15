import type { GradeBand, Tier } from "@draft/shared";

export const uiColors = {
  paper: "#FBFCF8",
  paperPure: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceAlt: "#F5F7F2",
  elevated: "#FFFFFF",
  ink: "#111827",
  inkSoft: "#344054",
  muted: "#667085",
  faint: "#98A2B3",
  hairline: "#E5EAE3",
  hairlineStrong: "#D7DED5",
  marketGreen: "#1BA672",
  marketGreenDark: "#0E7A51",
  softGreen: "#EAF7F1",
  marketGreenLine: "#A8DEC3",
  marketRed: "#D94C48",
  marketRedDark: "#A93632",
  softRed: "#FCECEB",
  marketRedLine: "#F0B7B7",
  warningGold: "#DFAE43",
  softGold: "#FFF6DD",
  slabWhite: "#F7F8FA",
  glassStroke: "rgba(17, 24, 39, 0.12)",
  glassFill: "rgba(255, 255, 255, 0.54)",
  holoCyan: "#42D9FF",
  shadow: "rgba(17, 24, 39, 0.14)",
} as const;

export const uiRadii = {
  xs: 8,
  sm: 12,
  md: 18,
  lg: 24,
  xl: 32,
  pill: 999,
} as const;

export const uiSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const uiShadow = {
  card: {
    shadowColor: "#111827",
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  floating: {
    shadowColor: "#111827",
    shadowOpacity: 0.14,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 18 },
    elevation: 8,
  },
} as const;

export const font = {
  display: { fontSize: 34, fontWeight: "800" as const, letterSpacing: -0.8 },
  title: { fontSize: 24, fontWeight: "700" as const, letterSpacing: -0.4 },
  heading: { fontSize: 18, fontWeight: "700" as const, letterSpacing: -0.2 },
  body: { fontSize: 15, fontWeight: "500" as const, lineHeight: 22 },
  label: { fontSize: 13, fontWeight: "600" as const, letterSpacing: 0.2 },
  micro: { fontSize: 11, fontWeight: "700" as const, letterSpacing: 0.6 },
  mono: { fontSize: 12, fontWeight: "600" as const, letterSpacing: 1.1 },
} as const;

export const bandColors: Record<GradeBand, string> = {
  gem: "#1BA672",
  mint: "#0E7A51",
  solid: "#DFAE43",
  cold: "#D94C48",
};

export const bandLabel: Record<GradeBand, string> = {
  gem: "GEM",
  mint: "MINT",
  solid: "SOLID",
  cold: "COLD",
};

export const tierLabel: Record<Tier, string> = {
  lottery: "Lottery",
  first_round: "First Round",
  second_round: "Second Round",
};
