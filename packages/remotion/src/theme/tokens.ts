import { RemotionTheme } from '../types';

export const palette = {
  // Foundation Material Roles
  warmInk: '#171514',         // Fountain pen ink. Primary text, primary buttons, highest-contrast elements.
  cottonPaper: '#F7F4EE',     // Handmade cotton paper. App background and the canvas the whole product sits on.
  linen: '#F1EEE8',           // Natural woven fabric. Surface backgrounds and cards.
  limestone: '#DDD7CE',       // Quarried stone. Hairline borders and dividers.
  weatheredSlate: '#7E7A74',  // Aged stone inscriptions. Secondary text, captions, and helper timestamps.

  // Accent Application Rules
  oxidizedCopper: '#2B6F6A',  // AI Only: Aged bronze / river water. Reserved exclusively for AI suggestions, thinking states, and generated content.
  monsoonForest: '#1D3429',   // Dense wet forest. Team and collaboration surfaces, progress states, and growth moments.
  jaipurSandstone: '#A98563', // Quarried stone. Enterprise surfaces, trust-building moments, and archival content.
  harvestMarigold: '#C68A34', // Fresh cut flowers. Discovery, optimism, and new idea milestones.
  indigoDye: '#31425E',       // Natural dyed textile. Knowledge bases, documentation, and scholarship surfaces.
  terracottaClay: '#744739',  // Fired imperfect clay. Human warmth, editorial content, and human-authored moments.
} as const;

export const defaultTheme: RemotionTheme = {
  primaryColor: palette.oxidizedCopper,
  secondaryColor: palette.monsoonForest,
  accentColor: palette.harvestMarigold,
  backgroundColor: palette.cottonPaper,
  cardBackgroundColor: palette.linen,
  borderColor: palette.limestone,
  textColor: palette.warmInk,
  textMutedColor: palette.weatheredSlate,
  sandstoneColor: palette.jaipurSandstone,
  indigoColor: palette.indigoDye,
  terracottaColor: palette.terracottaClay,
  fontFamily: "'DM Sans', system-ui, -apple-system, sans-serif",
  borderRadius: 16,
};

export const warmDarkTheme: RemotionTheme = {
  primaryColor: palette.oxidizedCopper,
  secondaryColor: palette.jaipurSandstone,
  accentColor: palette.harvestMarigold,
  backgroundColor: palette.warmInk,
  cardBackgroundColor: '#201D1B',
  borderColor: '#35312E',
  textColor: palette.cottonPaper,
  textMutedColor: palette.limestone,
  sandstoneColor: palette.jaipurSandstone,
  indigoColor: palette.indigoDye,
  terracottaColor: palette.terracottaClay,
  fontFamily: "'DM Sans', system-ui, -apple-system, sans-serif",
  borderRadius: 16,
};

export const chartColors = [
  palette.oxidizedCopper,
  palette.harvestMarigold,
  palette.jaipurSandstone,
  palette.indigoDye,
  palette.terracottaClay,
  palette.monsoonForest,
];
