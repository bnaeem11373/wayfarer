/** Map colors. Every theme keeps its own land, traveled and wish colors on its own ocean. */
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

export const linesFor = (t: AppTheme) => (t.dark
  ? { border: 'rgba(255,255,255,0.55)', coast: 'rgba(255,255,255,0.34)', region: 'rgba(255,255,255,0.32)', onColor: '#08121F', both: '#FFF3CF', glow: '#FFFFFF', ring: '#08121F' }
  : { border: 'rgba(8,24,32,0.5)', coast: 'rgba(8,24,32,0.36)', region: 'rgba(8,24,32,0.3)', onColor: '#FFFFFF', both: '#DE9B00', glow: '#FFFFFF', ring: '#0D2A3D' });

/** `share` of color a over color b, both as #RRGGBB. */
export const mix = (a: string, b: string, share: number) => '#' + [1, 3, 5]
  .map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * share + parseInt(b.slice(i, i + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('');
