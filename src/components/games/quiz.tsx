import type { ReactNode } from 'react';

/** Flags drawn as SVG in code: works offline and inside the app sandbox. */
interface FlagSpec { s?: 'h' | 'v'; c?: string[]; w?: number[]; bg?: string; circle?: { color: string; r: number; cx?: number }; tri?: string; nordic?: string[]; swiss?: string; hoist?: { color: string; w: number }; star?: { color: string; r: number; cx?: number; cy?: number } }
const starPath = (cx: number, cy: number, r: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.4 : r; pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`); }
  return `M${pts.join('L')}Z`;
};
export const FLAGS: Record<string, FlagSpec> = {
  fr: { s: 'v', c: ['#0055A4', '#FFFFFF', '#EF4135'] }, it: { s: 'v', c: ['#009246', '#FFFFFF', '#CE2B37'] },
  ie: { s: 'v', c: ['#169B62', '#FFFFFF', '#FF883E'] }, be: { s: 'v', c: ['#000000', '#FDDA24', '#EF3340'] },
  ng: { s: 'v', c: ['#008751', '#FFFFFF', '#008751'] }, ml: { s: 'v', c: ['#14B53A', '#FCD116', '#CE1126'] },
  td: { s: 'v', c: ['#002664', '#FECB00', '#C60C30'] }, ro: { s: 'v', c: ['#002B7F', '#FCD116', '#CE1126'] },
  pe: { s: 'v', c: ['#D91023', '#FFFFFF', '#D91023'] }, gn: { s: 'v', c: ['#CE1126', '#FCD116', '#009460'] },
  ci: { s: 'v', c: ['#F77F00', '#FFFFFF', '#009E60'] },
  de: { s: 'h', c: ['#000000', '#DD0000', '#FFCE00'] }, nl: { s: 'h', c: ['#AE1C28', '#FFFFFF', '#21468B'] },
  ru: { s: 'h', c: ['#FFFFFF', '#0039A6', '#D52B1E'] }, at: { s: 'h', c: ['#ED2939', '#FFFFFF', '#ED2939'] },
  hu: { s: 'h', c: ['#CE2939', '#FFFFFF', '#477050'] }, bg: { s: 'h', c: ['#FFFFFF', '#00966E', '#D62612'] },
  ee: { s: 'h', c: ['#0072CE', '#000000', '#FFFFFF'] }, lt: { s: 'h', c: ['#FDB913', '#006A44', '#C1272D'] },
  ua: { s: 'h', c: ['#0057B7', '#FFD700'] }, pl: { s: 'h', c: ['#FFFFFF', '#DC143C'] }, id: { s: 'h', c: ['#CE1126', '#FFFFFF'] },
  co: { s: 'h', c: ['#FCD116', '#003893', '#CE1126'], w: [2, 1, 1] }, ye: { s: 'h', c: ['#CE1126', '#FFFFFF', '#000000'] },
  ga: { s: 'h', c: ['#009E60', '#FCD116', '#3A75C4'] }, sl: { s: 'h', c: ['#1EB53A', '#FFFFFF', '#0072C6'] },
  bo: { s: 'h', c: ['#D52B1E', '#F9E300', '#007934'] }, lu: { s: 'h', c: ['#EF3340', '#FFFFFF', '#00A3E0'] },
  am: { s: 'h', c: ['#D90012', '#0033A0', '#F2A800'] }, th: { s: 'h', c: ['#A51931', '#F4F5F8', '#2D2A4A', '#F4F5F8', '#A51931'], w: [1, 1, 2, 1, 1] },
  ar: { s: 'h', c: ['#74ACDF', '#FFFFFF', '#74ACDF'], circle: { color: '#F6B40E', r: 18 } },
  in: { s: 'h', c: ['#FF9933', '#FFFFFF', '#138808'], circle: { color: '#000080', r: 22 } },
  jp: { bg: '#FFFFFF', circle: { color: '#BC002D', r: 60 } }, bd: { bg: '#006A4E', circle: { color: '#F42A41', r: 60, cx: 135 } },
  ps: { s: 'h', c: ['#000000', '#FFFFFF', '#009736'], tri: '#EE2A35' }, cz: { s: 'h', c: ['#FFFFFF', '#D7141A'], tri: '#11457E' },
  ph: { s: 'h', c: ['#0038A8', '#CE1126'], tri: '#FFFFFF' },
  se: { bg: '#006AA7', nordic: ['#FECC00'] }, fi: { bg: '#FFFFFF', nordic: ['#002F6C'] }, dk: { bg: '#C8102E', nordic: ['#FFFFFF'] },
  no: { bg: '#BA0C2F', nordic: ['#FFFFFF', '#00205B'] }, is: { bg: '#02529C', nordic: ['#FFFFFF', '#DC1E35'] },
  ch: { bg: '#DA291C', swiss: '#FFFFFF' },
  // Added set
  lv: { s: 'h', c: ['#9E3039', '#FFFFFF', '#9E3039'], w: [2, 1, 2] }, mc: { s: 'h', c: ['#CE1126', '#FFFFFF'] },
  mu: { s: 'h', c: ['#EA2839', '#1A206D', '#FFD500', '#00A551'] }, gm: { s: 'h', c: ['#CE1126', '#FFFFFF', '#0C1C8C', '#FFFFFF', '#3A7728'], w: [6, 1, 4, 1, 6] },
  la: { s: 'h', c: ['#CE1126', '#002868', '#CE1126'], w: [1, 2, 1], circle: { color: '#FFFFFF', r: 40 } },
  ne: { s: 'h', c: ['#E05206', '#FFFFFF', '#0DB02B'], circle: { color: '#E05206', r: 18 } },
  pw: { bg: '#4AADD6', circle: { color: '#FFDE00', r: 55, cx: 130 } },
  ae: { s: 'h', c: ['#00732F', '#FFFFFF', '#000000'], hoist: { color: '#FF0000', w: 0.25 } },
  mg: { s: 'h', c: ['#FC3D32', '#007E3A'], hoist: { color: '#FFFFFF', w: 0.33 } },
  bj: { s: 'h', c: ['#FCD116', '#E8112D'], hoist: { color: '#008751', w: 0.4 } },
  vn: { bg: '#DA251D', star: { color: '#FFFF00', r: 60 } }, so: { bg: '#4189DD', star: { color: '#FFFFFF', r: 55 } },
  cn: { bg: '#EE1C25', star: { color: '#FFFF00', r: 30, cx: 55, cy: 55 } },
  sn: { s: 'v', c: ['#00853F', '#FDEF42', '#E31B23'], star: { color: '#00853F', r: 26 } },
  cm: { s: 'v', c: ['#007A5E', '#CE1126', '#FCD116'], star: { color: '#FCD116', r: 26 } },
  gh: { s: 'h', c: ['#CE1126', '#FCD116', '#006B3F'], star: { color: '#000000', r: 30 } },
  bf: { s: 'h', c: ['#EF2B2D', '#009E49'], star: { color: '#FCD116', r: 30 } },
};

export function Flag({ code, width = 240 }: { code: string; width?: number }) {
  const f = FLAGS[code]; if (!f) return null;
  const W = 300, H = 200, parts: ReactNode[] = [];
  if (f.bg) parts.push(<rect key="bg" width={W} height={H} fill={f.bg} />);
  if (f.s && f.c) {
    const w = f.w ?? f.c.map(() => 1), sum = w.reduce((a, b) => a + b, 0);
    let pos = 0;
    f.c.forEach((col, i) => {
      const size = ((f.s === 'h' ? H : W) * w[i]) / sum;
      parts.push(f.s === 'h' ? <rect key={i} x={0} y={pos} width={W} height={size + 0.5} fill={col} /> : <rect key={i} x={pos} y={0} width={size + 0.5} height={H} fill={col} />);
      pos += size;
    });
  }
  if (f.hoist) parts.push(<rect key="hoist" x={0} y={0} width={W * f.hoist.w} height={H} fill={f.hoist.color} />);
  if (f.star) parts.push(<path key="star" d={starPath(f.star.cx ?? W / 2, f.star.cy ?? H / 2, f.star.r)} fill={f.star.color} />);
  if (f.tri) parts.push(<path key="tri" d={`M0 0 L${W * 0.42} ${H / 2} L0 ${H}Z`} fill={f.tri} />);
  if (f.nordic) {
    const [a, b] = f.nordic, x = 110, y = 100;
    parts.push(<rect key="n1" x={x - 25} y={0} width={50} height={H} fill={a} />, <rect key="n2" x={0} y={y - 25} width={W} height={50} fill={a} />);
    if (b) parts.push(<rect key="n3" x={x - 12} y={0} width={24} height={H} fill={b} />, <rect key="n4" x={0} y={y - 12} width={W} height={24} fill={b} />);
  }
  if (f.swiss) parts.push(<rect key="s1" x={135} y={50} width={30} height={100} fill={f.swiss} />, <rect key="s2" x={100} y={85} width={100} height={30} fill={f.swiss} />);
  if (f.circle) parts.push(<circle key="c" cx={f.circle.cx ?? W / 2} cy={H / 2} r={f.circle.r} fill={f.circle.color} />);
  return (
    <svg width={width} height={(width * H) / W} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Mystery flag" style={{ borderRadius: 8, boxShadow: '0 6px 20px rgba(0,0,0,.35)', border: '1px solid rgba(255,255,255,.25)' }}>{parts}</svg>
  );
}

export const CAPITALS: Record<string, string> = {
  fr: 'Paris', de: 'Berlin', it: 'Rome', es: 'Madrid', pt: 'Lisbon', gb: 'London', ie: 'Dublin', nl: 'Amsterdam', be: 'Brussels', ch: 'Bern',
  at: 'Vienna', pl: 'Warsaw', cz: 'Prague', hu: 'Budapest', gr: 'Athens', se: 'Stockholm', no: 'Oslo', fi: 'Helsinki', dk: 'Copenhagen', is: 'Reykjavik',
  ru: 'Moscow', ua: 'Kyiv', tr: 'Ankara', eg: 'Cairo', ma: 'Rabat', za: 'Pretoria', ke: 'Nairobi', ng: 'Abuja', et: 'Addis Ababa', gh: 'Accra',
  tz: 'Dodoma', sn: 'Dakar', jp: 'Tokyo', cn: 'Beijing', kr: 'Seoul', in: 'New Delhi', pk: 'Islamabad', bd: 'Dhaka', th: 'Bangkok', vn: 'Hanoi',
  id: 'Jakarta', ph: 'Manila', my: 'Kuala Lumpur', np: 'Kathmandu', lk: 'Sri Jayawardenepura Kotte', ae: 'Abu Dhabi', sa: 'Riyadh', qa: 'Doha',
  jo: 'Amman', lb: 'Beirut', ps: 'Jerusalem (East)', ir: 'Tehran', iq: 'Baghdad', af: 'Kabul', au: 'Canberra', nz: 'Wellington', ca: 'Ottawa',
  us: 'Washington, D.C.', mx: 'Mexico City', cu: 'Havana', br: 'Brasília', ar: 'Buenos Aires', cl: 'Santiago', pe: 'Lima', co: 'Bogotá', ve: 'Caracas',
  // Europe
  al: 'Tirana', ad: 'Andorra la Vella', by: 'Minsk', ba: 'Sarajevo', bg: 'Sofia', hr: 'Zagreb', cy: 'Nicosia', ee: 'Tallinn', lv: 'Riga', lt: 'Vilnius',
  lu: 'Luxembourg', mt: 'Valletta', md: 'Chișinău', mc: 'Monaco', me: 'Podgorica', mk: 'Skopje', ro: 'Bucharest', rs: 'Belgrade', sk: 'Bratislava',
  si: 'Ljubljana', li: 'Vaduz', sm: 'San Marino', xk: 'Pristina',
  // Asia
  am: 'Yerevan', az: 'Baku', ge: 'Tbilisi', kz: 'Astana', kg: 'Bishkek', tj: 'Dushanbe', tm: 'Ashgabat', uz: 'Tashkent', mn: 'Ulaanbaatar',
  kp: 'Pyongyang', tw: 'Taipei', la: 'Vientiane', kh: 'Phnom Penh', mm: 'Naypyidaw', bt: 'Thimphu', mv: 'Malé', sg: 'Singapore', bn: 'Bandar Seri Begawan',
  tl: 'Dili', il: 'Jerusalem', sy: 'Damascus', ye: "Sana'a", om: 'Muscat', kw: 'Kuwait City', bh: 'Manama',
  // Africa
  dz: 'Algiers', tn: 'Tunis', ly: 'Tripoli', sd: 'Khartoum', ss: 'Juba', er: 'Asmara', dj: 'Djibouti', so: 'Mogadishu', ug: 'Kampala', rw: 'Kigali',
  bi: 'Gitega', cd: 'Kinshasa', cg: 'Brazzaville', ga: 'Libreville', gq: 'Malabo', cm: 'Yaoundé', cf: 'Bangui', td: "N'Djamena", ne: 'Niamey', ml: 'Bamako',
  bf: 'Ouagadougou', mr: 'Nouakchott', gm: 'Banjul', gw: 'Bissau', gn: 'Conakry', sl: 'Freetown', lr: 'Monrovia', ci: 'Yamoussoukro', tg: 'Lomé', bj: 'Porto-Novo',
  ao: 'Luanda', zm: 'Lusaka', zw: 'Harare', mw: 'Lilongwe', mz: 'Maputo', bw: 'Gaborone', na: 'Windhoek', ls: 'Maseru', sz: 'Mbabane', mg: 'Antananarivo',
  mu: 'Port Louis', sc: 'Victoria', km: 'Moroni', cv: 'Praia', st: 'São Tomé',
  // Americas
  gt: 'Guatemala City', bz: 'Belmopan', hn: 'Tegucigalpa', sv: 'San Salvador', ni: 'Managua', cr: 'San José', pa: 'Panama City', jm: 'Kingston',
  ht: 'Port-au-Prince', do: 'Santo Domingo', bs: 'Nassau', tt: 'Port of Spain', bb: 'Bridgetown', ec: 'Quito', bo: 'Sucre', py: 'Asunción', uy: 'Montevideo',
  gy: 'Georgetown', sr: 'Paramaribo',
  // Oceania
  pg: 'Port Moresby', fj: 'Suva', sb: 'Honiara', vu: 'Port Vila', ws: 'Apia', to: "Nuku'alofa", ki: 'Tarawa', pw: 'Ngerulmud', fm: 'Palikir', mh: 'Majuro',
};
