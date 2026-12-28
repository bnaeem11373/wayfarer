import type { ReactNode } from 'react';

const base = (d: ReactNode, s = 22) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
export const IconGlobe = (p: { s?: number }) => base(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></>, p.s);
export const IconList = (p: { s?: number }) => base(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>, p.s);
export const IconUsers = (p: { s?: number }) => base(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5" /><circle cx="17" cy="9" r="2.5" /><path d="M17 14c2.4 0 4 1.5 4.6 4" /></>, p.s);
export const IconTrophy = (p: { s?: number }) => base(<><path d="M8 4h8v5a4 4 0 0 1-8 0V4z" /><path d="M8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8 20h8" /></>, p.s);
export const IconGear = (p: { s?: number }) => base(<><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></>, p.s);
export const IconPlus = (p: { s?: number }) => base(<path d="M12 5v14M5 12h14" />, p.s);
export const IconX = (p: { s?: number }) => base(<path d="M6 6l12 12M18 6L6 18" />, p.s);
export const IconChevron = (p: { s?: number; dir?: 'l' | 'r' }) => base(<path d={p.dir === 'l' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />, p.s);
export const IconGithub = (p: { s?: number }) => (
  <svg width={p.s ?? 22} height={p.s ?? 22} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.3-3.4-1.3-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 2.9.8.1-.6.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2z" /></svg>
);
export const Logo = ({ size = 96, color, accent }: { size?: number; color: string; accent: string }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Wayfarer">
    <circle className="wf-ring" cx="50" cy="50" r="40" fill="none" stroke={color} strokeWidth="3" />
    <ellipse className="wf-meridian" cx="50" cy="50" rx="16" ry="40" fill="none" stroke={color} strokeWidth="2" />
    <path d="M10 50h80" stroke={color} strokeWidth="2" />
    <path className="wf-path" d="M24 66 C 38 30, 62 74, 76 34" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
    <circle className="wf-pin" cx="76" cy="34" r="5" fill={accent} />
  </svg>
);
