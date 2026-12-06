/**
 * The Ledger — mobile tokens (aligned with frontend/src/index.css).
 * Cool paper, cheque-ink stamp blue, flat credit/debit inks. No glow.
 */
export const colors = {
  paper: "#DFE1D7",
  paperRaised: "#FBFBF6",
  paperSunken: "#ECEEE4",
  ink: "#18251F",
  inkSoft: "#4B5A53",
  inkFaint: "#77857D",
  rule: "#D0D3C4",
  ruleStrong: "#AEB2A1",
  stamp: "#203FB8",
  stampDeep: "#18328F",
  credit: "#1C6B4A",
  debit: "#B23A2C",
  warn: "#8F600E",
  white: "#FFFFFF",
  overlay: "rgba(24, 37, 31, 0.45)",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
};

export const typography = {
  display: { fontSize: 28, fontWeight: "800", letterSpacing: -0.4, color: colors.ink },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.3, color: colors.ink },
  section: { fontSize: 15, fontWeight: "800", color: colors.ink },
  body: { fontSize: 15, fontWeight: "500", color: colors.ink, lineHeight: 22 },
  muted: { fontSize: 13, fontWeight: "500", color: colors.inkSoft, lineHeight: 18 },
  label: { fontSize: 12, fontWeight: "700", color: colors.inkSoft },
  mono: { fontSize: 14, fontWeight: "700", color: colors.ink },
};

export const shadow = {
  card: {
    shadowColor: "#18251F",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
};
