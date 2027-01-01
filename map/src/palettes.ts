/** Map colors for every app theme, in both looks. The app's own theme supplies the traveled and wish colors. */
export type Look = 'clean' | 'realistic';

export interface AppTheme {
  id: string;
  dark: boolean;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accentInk: string;
  visited: string;
  wish: string;
  land: string;
  ocean: string;
}

export interface MapPalette {
  ocean: string;
  land: string;
  border: string;
  coast: string;
  region: string;
  label: string;
  halo: string;
  /** Light around the edge of the globe. */
  glow: string;
  /** Strength of the traveled / wish color over a country. */
  tint: number;
  imagery?: { set: 'satellite' | 'terrain'; opacity: number; saturation: number; hue: number; min: number; max: number; contrast: number };
}

type Colors = Omit<MapPalette, 'tint' | 'imagery'>;

const clean: Record<string, Colors> = {
  aurora: { ocean: '#121C42', land: '#36437F', border: 'rgba(178,190,255,0.42)', coast: 'rgba(160,175,255,0.75)', region: 'rgba(200,210,255,0.3)', label: '#F3F5FF', halo: 'rgba(16,24,58,0.9)', glow: '#7C6CFF' },
  deepsea: { ocean: '#0A2C47', land: '#2D5D7B', border: 'rgba(170,222,245,0.42)', coast: 'rgba(130,208,240,0.75)', region: 'rgba(190,230,250,0.3)', label: '#EFF9FF', halo: 'rgba(8,34,56,0.9)', glow: '#35B6EA' },
  rainforest: { ocean: '#0B2C2A', land: '#2F6148', border: 'rgba(180,235,200,0.4)', coast: 'rgba(140,222,175,0.7)', region: 'rgba(200,240,215,0.3)', label: '#F1FBF3', halo: 'rgba(9,34,30,0.9)', glow: '#46C98A' },
  glacier: { ocean: '#B9DAED', land: '#FBFDFE', border: 'rgba(60,104,134,0.45)', coast: 'rgba(40,98,136,0.7)', region: 'rgba(60,104,134,0.35)', label: '#0D2A3D', halo: 'rgba(255,255,255,0.92)', glow: '#5FA9D6' },
  lagoon: { ocean: '#A9DEE0', land: '#FAFEFC', border: 'rgba(30,104,94,0.42)', coast: 'rgba(11,108,96,0.65)', region: 'rgba(30,104,94,0.33)', label: '#08302C', halo: 'rgba(255,255,255,0.92)', glow: '#3FB8AA' },
  meadow: { ocean: '#C3DEE6', land: '#F8F8EA', border: 'rgba(84,104,52,0.45)', coast: 'rgba(78,102,48,0.65)', region: 'rgba(84,104,52,0.34)', label: '#1E2B14', halo: 'rgba(255,255,250,0.92)', glow: '#8DB356' },
};

const darkLines = { border: 'rgba(255,255,255,0.45)', coast: 'rgba(255,255,255,0.3)', region: 'rgba(255,255,255,0.3)', label: '#FFFFFF' };
const lightLines = { border: 'rgba(40,40,40,0.5)', coast: 'rgba(30,60,80,0.4)', region: 'rgba(40,40,40,0.34)' };

const realistic: Record<string, Colors & { imagery: NonNullable<MapPalette['imagery']> }> = {
  aurora: { ...darkLines, ocean: '#2B1F8F', land: '#2A2A5C', halo: 'rgba(12,12,44,0.85)', glow: '#8C7BFF', imagery: { set: 'satellite', opacity: 1, saturation: 0, hue: 0, min: 0, max: 1, contrast: 0.05 } },
  deepsea: { ...darkLines, ocean: '#005C8F', land: '#1F4A66', halo: 'rgba(2,20,36,0.85)', glow: '#43BCEF', imagery: { set: 'satellite', opacity: 1, saturation: 0.05, hue: 0, min: 0, max: 1, contrast: 0.05 } },
  rainforest: { ...darkLines, ocean: '#00705A', land: '#23543C', halo: 'rgba(3,26,20,0.85)', glow: '#52D598', imagery: { set: 'satellite', opacity: 1, saturation: 0.08, hue: 0, min: 0, max: 1, contrast: 0.05 } },
  glacier: { ...lightLines, ocean: '#CFEBFB', land: '#F4F9FC', label: '#0D2A3D', halo: 'rgba(255,255,255,0.88)', glow: '#5FA9D6', imagery: { set: 'terrain', opacity: 1, saturation: -0.18, hue: 0, min: 0.06, max: 1, contrast: 0 } },
  lagoon: { ...lightLines, ocean: '#8FF0E4', land: '#EFFAF6', label: '#08302C', halo: 'rgba(255,255,255,0.88)', glow: '#3FB8AA', imagery: { set: 'terrain', opacity: 1, saturation: 0.05, hue: 0, min: 0.03, max: 1, contrast: 0 } },
  meadow: { ...lightLines, ocean: '#DDF0CF', land: '#F4F3DC', label: '#1E2B14', halo: 'rgba(255,255,250,0.88)', glow: '#8DB356', imagery: { set: 'terrain', opacity: 1, saturation: 0.05, hue: 0, min: 0.03, max: 1, contrast: 0 } },
};

export function paletteFor(theme: AppTheme, look: Look): MapPalette {
  const fallback = theme.dark ? 'aurora' : 'glacier';
  if (look === 'realistic') return { ...(realistic[theme.id] ?? realistic[fallback]), tint: theme.dark ? 0.6 : 0.7 };
  return { ...(clean[theme.id] ?? clean[fallback]), tint: 1 };
}
