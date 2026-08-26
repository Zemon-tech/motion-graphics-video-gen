export type AspectRatio = '16:9' | '9:16';

export interface RemotionTheme {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  cardBackgroundColor: string;
  textColor: string;
  textMutedColor: string;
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
