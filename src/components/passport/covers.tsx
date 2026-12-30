import type { ReactNode } from 'react';

/** 10 passport cover emblems, drawn in gold foil style on a colored cover. */
export interface Cover { id: string; name: string; bg: string; foil: string; emblem: (c: string) => ReactNode }

const g = (c: string, children: ReactNode) => (
  <g fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{children}</g>
);

export const COVERS: Cover[] = [
  { id: 'globe', name: 'Globe', bg: '#1B2A5C', foil: '#E8C66A', emblem: c => g(c, <>
    <circle cx="50" cy="50" r="26" /><ellipse cx="50" cy="50" rx="11" ry="26" /><path d="M24 50h52M28 37h44M28 63h44" /></>) },
  { id: 'compass', name: 'Compass', bg: '#5A1E1E', foil: '#E8C66A', emblem: c => g(c, <>
    <circle cx="50" cy="50" r="26" /><circle cx="50" cy="50" r="20" strokeWidth="1.2" />
    <path d="M50 22l6 28-6 28-6-28z" fill={c} fillOpacity=".35" /><path d="M22 50l28-6 28 6-28 6z" />
    <text x="50" y="18" textAnchor="middle" fontSize="8" fill={c} stroke="none" fontWeight="700">N</text></>) },
  { id: 'plane', name: 'Jet', bg: '#0F3D3E', foil: '#E8C66A', emblem: c => g(c, <>
    <circle cx="50" cy="50" r="27" strokeDasharray="3 4" />
    <path d="M50 28l4 14 16 9v4l-16-4-1 11 5 4v3l-8-2-8 2v-3l5-4-1-11-16 4v-4l16-9z" fill={c} fillOpacity=".3" /></>) },
  { id: 'mountain', name: 'Summit', bg: '#2B3A2A', foil: '#E8C66A', emblem: c => g(c, <>
    <circle cx="50" cy="50" r="27" /><path d="M26 64l15-22 8 10 9-16 16 28z" fill={c} fillOpacity=".25" />
    <path d="M55 41l3-5 4 6M37 47l4-5" /><circle cx="64" cy="32" r="4" /></>) },
  { id: 'wave', name: 'Ocean', bg: '#123E66', foil: '#E8C66A', emblem: c => g(c, <>
    <circle cx="50" cy="50" r="27" />
    <path d="M27 48c5-6 10-6 15 0s10 6 15 0 10-6 15 0M27 58c5-6 10-6 15 0s10 6 15 0 10-6 15 0" />
    <path d="M38 38c6-10 18-10 24 0" /></>) },
  { id: 'sun', name: 'Sun', bg: '#6B2D0E', foil: '#F0C75E', emblem: c => g(c, <>
    <circle cx="50" cy="50" r="12" fill={c} fillOpacity=".3" />
    {Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return <path key={i} d={`M${50 + Math.cos(a) * 17} ${50 + Math.sin(a) * 17}L${50 + Math.cos(a) * 27} ${50 + Math.sin(a) * 27}`} />; })}</>) },
  { id: 'crescent', name: 'Crescent', bg: '#0E3B2E', foil: '#E8C66A', emblem: c => g(c, <>
    <circle cx="50" cy="50" r="27" />
    <path d="M58 30a20 20 0 1 0 0 40a16 16 0 1 1 0-40z" fill={c} fillOpacity=".3" />
    <path d="M66 44l2 5 5 .5-4 3.5 1.2 5-4.2-2.8-4.2 2.8 1.2-5-4-3.5 5-.5z" fill={c} /></>) },
  { id: 'eagle', name: 'Wings', bg: '#2A1F4F', foil: '#E8C66A', emblem: c => g(c, <>
    <circle cx="50" cy="44" r="5" fill={c} fillOpacity=".4" />
    <path d="M50 49v16M44 70l6-5 6 5" />
    <path d="M45 50c-6-2-12-8-20-8 4 4 5 8 12 10M55 50c6-2 12-8 20-8-4 4-5 8-12 10" />
    <path d="M40 55c-5 0-10-3-14-2 4 3 8 5 14 4M60 55c5 0 10-3 14-2-4 3-8 5-14 4" /></>) },
  { id: 'star', name: 'Star', bg: '#1A1A1A', foil: '#E8C66A', emblem: c => g(c, <>
    <circle cx="50" cy="50" r="27" /><circle cx="50" cy="50" r="22" strokeWidth="1" />
    <path d="M50 30l5.9 12 13.2 1.9-9.6 9.3 2.3 13.1L50 60.1l-11.8 6.2 2.3-13.1-9.6-9.3 13.2-1.9z" fill={c} fillOpacity=".3" /></>) },
  { id: 'pin', name: 'Pin', bg: '#4A1033', foil: '#F2C9D8', emblem: c => g(c, <>
    <circle cx="50" cy="50" r="27" strokeDasharray="1 4" />
    <path d="M50 72s-14-12-14-24a14 14 0 0 1 28 0c0 12-14 24-14 24z" fill={c} fillOpacity=".3" /><circle cx="50" cy="47" r="5" /></>) },
];
export const coverById = (id?: string) => COVERS.find(c => c.id === id) ?? COVERS[0];

/** A passport cover: emblem, "PASSPORT", owner name, foil edge. */
export function PassportCover({ cover, name, width = 220 }: { cover: Cover; name: string; width?: number }) {
  const h = width * 1.4;
  return (
    <svg width={width} height={h} viewBox="0 0 100 140" role="img" aria-label={`${cover.name} passport cover`} style={{ borderRadius: width * 0.06, boxShadow: '0 14px 34px rgba(0,0,0,.45)', display: 'block' }}>
      <rect width="100" height="140" rx="6" fill={cover.bg} />
      <rect x="0" y="0" width="7" height="140" fill="#000" opacity=".18" />
      <rect x="11" y="8" width="83" height="124" rx="3" fill="none" stroke={cover.foil} strokeWidth=".5" opacity=".6" />
      <text x="52" y="26" textAnchor="middle" fontSize="7.5" fontWeight="800" fill={cover.foil} letterSpacing="2.5" fontFamily="system-ui, sans-serif">PASSPORT</text>
      <text x="52" y="34" textAnchor="middle" fontSize="3.6" fill={cover.foil} letterSpacing="1.4" opacity=".8" fontFamily="system-ui, sans-serif">WAYFARER · WORLD TRAVELER</text>
      <g transform="translate(2 22)">{cover.emblem(cover.foil)}</g>
      <text x="52" y="112" textAnchor="middle" fontSize="5" fontWeight="700" fill={cover.foil} fontFamily="system-ui, sans-serif">{name.toUpperCase().slice(0, 22)}</text>
      <rect x="40" y="119" width="24" height="5" rx="1" fill="none" stroke={cover.foil} strokeWidth=".6" />
      <circle cx="46" cy="121.5" r="1" fill={cover.foil} /><rect x="49" y="121" width="12" height="1" fill={cover.foil} opacity=".7" />
    </svg>
  );
}
