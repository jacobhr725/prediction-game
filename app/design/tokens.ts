import type { ConvictionSlot, MilestoneKind } from "@draft/shared";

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

/** Trajectory direction colors — the "stock chart" semantics for a value delta. */
export const trajectoryColors = {
  up: uiColors.marketGreen,
  upStrong: uiColors.marketGreenDark,
  down: uiColors.marketRed,
  downStrong: uiColors.marketRedDark,
  flat: uiColors.faint,
} as const;

/** Pick a trajectory color from a signed delta. */
export function trajectoryColor(delta: number | null | undefined): string {
  if (delta == null || Math.abs(delta) < 0.05) return trajectoryColors.flat;
  return delta > 0 ? trajectoryColors.up : trajectoryColors.down;
}

/** Badge accent per milestone kind. */
export const milestoneColors: Record<MilestoneKind, string> = {
  all_star: uiColors.warningGold,
  all_nba: uiColors.marketGreen,
  all_rookie: uiColors.marketGreenDark,
  roty: uiColors.warningGold,
  mvp: uiColors.warningGold,
  stat_leap: uiColors.marketGreen,
  scoring_leader: uiColors.marketGreenDark,
  triple_double: uiColors.holoCyan,
};

/** "slot_3" → "Conviction Slot 3". */
export function slotLabel(slot: ConvictionSlot): string {
  const n = slot.replace("slot_", "");
  return `Conviction Slot ${n}`;
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** Career-stage label from completed NBA seasons: null→Prospect, 0→Rookie, 5→"6th season". */
export function experienceLabel(exp: number | null): string {
  if (exp == null) return "Prospect";
  if (exp <= 0) return "Rookie";
  return `${ordinal(exp + 1)} season`;
}
