import {
  experienceLabel,
  font,
  milestoneColors,
  slotLabel,
  trajectoryColor,
  trajectoryColors,
  uiColors,
  uiRadii,
  uiShadow,
  uiSpacing,
} from "../design/tokens";

export const colors = {
  ...uiColors,
  bg: uiColors.paper,
  bgElevated: uiColors.paperPure,
  border: uiColors.hairline,
  text: uiColors.ink,
  textMuted: uiColors.inkSoft,
  textFaint: uiColors.faint,
  accent: uiColors.marketGreen,
  accentSoft: uiColors.marketGreenLine,
  danger: uiColors.marketRed,
  success: uiColors.marketGreen,
  warning: uiColors.warningGold,
  raw: uiColors.faint,
} as const;

export const spacing = uiSpacing;
export const radius = uiRadii;
export { experienceLabel, font, milestoneColors, slotLabel, trajectoryColor, trajectoryColors, uiShadow };
