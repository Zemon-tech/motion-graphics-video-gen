export type AspectRatio = '16:9' | '9:16';

export interface RemotionTheme {
  primaryColor: string;        // Oxidized Copper (#2B6F6A)
  secondaryColor: string;      // Monsoon Forest (#1D3429)
  accentColor: string;         // Harvest Marigold (#C68A34)
  backgroundColor: string;     // Cotton Paper (#F7F4EE) / Warm Ink (#171514)
  cardBackgroundColor: string; // Linen (#F1EEE8)
  borderColor: string;         // Limestone (#DDD7CE)
  textColor: string;           // Warm Ink (#171514)
  textMutedColor: string;      // Weathered Slate (#7E7A74)
  sandstoneColor: string;      // Jaipur Sandstone (#A98563)
  indigoColor: string;         // Indigo Dye (#31425E)
  terracottaColor: string;     // Terracotta Clay (#744739)
  fontFamily: string;
  borderRadius: number;
}

export interface WordTimestamp {
  word: string;
  start: number; // in seconds
  end: number;   // in seconds
}

export type RemotionComponentType =
  | 'title_card'
  | 'stat_counter'
  | 'bar_chart'
  | 'kinetic_text'
  | 'manim_clip';

export interface SceneRenderItem {
  id: string;
  sceneKey: string;
  sceneType: 'remotion' | 'manim';
  componentType: RemotionComponentType;
  params: Record<string, any>;
  narrationAudioUrl?: string | null;
  videoAssetUrl?: string | null;
  durationInFrames: number;
  wordTimestamps?: WordTimestamp[];
}

export interface MasterCompositionProps {
  scenes: SceneRenderItem[];
  aspectRatio: AspectRatio;
  theme?: Partial<RemotionTheme>;
  backgroundMusicUrl?: string | null;
  backgroundMusicVolume?: number;
  showCaptions?: boolean;
}

export interface ScenePlayerProps {
  scene: SceneRenderItem;
  aspectRatio: AspectRatio;
  theme?: Partial<RemotionTheme>;
}
