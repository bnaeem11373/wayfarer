/**
 * The trip replay: a plane that flies from stop to stop while the globe turns along.
 * The route is drawn on its own canvas above the map, so its arcs can rise over the globe and never lag behind it.
 */
import type { Map as Engine } from 'maplibre-gl';
import type { AppTheme } from './palettes';
import type { Film } from './worldmap';

type Vec = [number, number, number];
const RAD = Math.PI / 180;
const toVec = ([lon, lat]: number[]): Vec => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
const unit = (v: Vec): Vec => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angle = (a: Vec, b: Vec) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
function between(a: Vec, b: Vec, k: number): Vec {
  const w = angle(a, b);
  if (w < 1e-6) return a;
  // Exactly opposite sides of the world have no single shortest way, so the route goes over a point beside it.
  if (Math.PI - w < 1e-3) return between(a, unit([b[0] + 0.01, b[1] - 0.01, b[2] + 0.01]), k);
  const p = Math.sin((1 - k) * w) / Math.sin(w), q = Math.sin(k * w) / Math.sin(w);
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
}
const smooth = (k: number) => k * k * (3 - 2 * k);
/** Arcs on long flights rise higher, as a share of the size of the globe. */
const rise = (w: number) => Math.min(0.2, w * 0.13);

const EARTH_KM = 6371;
const TOTAL_MS = 24000;
/** The last turn, and how long the view then rests on home before the film ends. */
const TURN_MS = 4000, REST_MS = 1600;
const PLANE = new Path2D('M9 0C9-1 7.6-1.3 6-1.3H2.6L-1.6-7.4H-3.6L-1.4-1.3H-5L-6.8-3.6H-8.2L-7.2 0-8.2 3.6H-6.8L-5 1.3H-1.4L-3.6 7.4H-1.6L2.6 1.3H6C7.6 1.3 9 1 9 0Z');

interface Leg { from: Vec; to: Vec; w: number; ms: number; zoom: number }

export class Flight {
  reached = new Set<string>();
  private canvas = document.createElement('canvas');
  private stops: Vec[];
  private legs: Leg[];
  private index = -1; // -1 waits at the first stop
  private clock = 0;
  private km = 0;
  private eye: Vec;
  private zoom: number;
  private frame = 0;
  private before = 0;
  private finale = false;
  /** Where the last turn starts, in degrees, and how far it goes. */
  private turn = { lon: 0, lat: 0, by: 0 };
  private ended = false;
  private landedAt = new Map<number, number>();
  private now = 0;
  private visited: Set<string>;

  constructor(private o: {
    map: Engine; film: Film; host: HTMLElement; theme(): AppTheme; color: { both: string; ring: string }; homeZoom: number;
    places: [number, number][]; end: [number, number]; onReach(): void; radius(): number;
  }) {
    this.visited = new Set(o.film.visited);
    this.stops = o.places.map(toVec);
    this.eye = this.stops[0];
    this.zoom = o.homeZoom;
    const pace = Math.max(330, Math.min(1900, TOTAL_MS / Math.max(1, this.stops.length)));
    this.legs = this.stops.slice(1).map((to, i) => {
      const from = this.stops[i], w = angle(from, to);
      // Short hops get closer and go quicker.
      return { from, to, w, ms: pace * (0.72 + Math.min(1, w / 1.2) * 0.45), zoom: o.homeZoom + Math.max(0, Math.min(2, Math.log2(0.75 / Math.max(w, 0.02)))) };
    });
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none';
    o.host.append(this.canvas);
    this.resize();
  }

  resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = this.o.host.clientWidth * ratio;
    this.canvas.height = this.o.host.clientHeight * ratio;
  }

  start() {
    this.o.map.on('render', this.draw);
    this.before = performance.now();
    this.land(0);
    this.frame = requestAnimationFrame(this.step);
  }

  private land(i: number) {
    const { film } = this.o, key = film.stops[i].key;
    this.landedAt.set(i, this.now);
    if (this.visited.has(key) && !this.reached.has(key)) { this.reached.add(key); this.o.onReach(); }
    film.onStop(i, this.km);
  }

  private leave() { if (this.index < this.legs.length) this.o.film.onLeave(this.index + 1); }

  private step = (now: number) => {
    this.frame = requestAnimationFrame(this.step);
    // A pause in between, for example another app, never makes the plane jump.
    const dt = Math.min(100, now - this.before);
    this.before = now;
    this.clock += dt;
    this.now += dt;
    const { film, homeZoom, map } = this.o;
    const wait = this.index < 0 ? this.o.film.opening : 0;
    if (!this.finale && this.index < 0 && this.clock >= wait) { this.index = 0; this.clock = 0; this.leave(); }
    const leg = this.legs[this.index];
    if (!this.finale && leg && this.clock >= leg.ms * 1.28) {
      this.index++; this.clock = 0; this.leave();
    } else if (!this.finale && leg && this.clock >= leg.ms && !this.landedAt.has(this.index + 1)) {
      this.km += leg.w * EARTH_KM;
      this.land(this.index + 1);
    }
    if (!this.finale && this.index >= this.legs.length) {
      this.finale = true; this.clock = 0;
      const lon = Math.atan2(this.eye[1], this.eye[0]) / RAD, lat = Math.asin(this.eye[2]) / RAD;
      // At least half the world passes by, whichever way is shorter.
      const east = (((this.o.end[0] - lon) % 360) + 360) % 360;
      this.turn = { lon, lat, by: east < 1 || east >= 180 ? east || 360 : east - 360 };
      film.onFinale();
    }
    if (this.finale && !this.ended && this.clock >= TURN_MS + REST_MS) { this.ended = true; film.onEnd(); }

    // The camera follows softly, a little behind the plane.
    const follow = 1 - Math.exp(-dt / 260);
    if (this.finale) {
      const k = smooth(Math.min(1, this.clock / TURN_MS)), { lon, lat, by } = this.turn;
      this.eye = toVec([lon + by * k, lat + (Math.max(-50, Math.min(50, this.o.end[1] * 0.85)) - lat) * k]);
    } else this.eye = unit(between(this.eye, this.plane()?.at ?? this.stops[Math.max(0, Math.min(this.index, this.stops.length - 1))], follow));
    const wanted = this.finale ? homeZoom : (this.legs[Math.max(0, this.index)]?.zoom ?? homeZoom + 1);
    this.zoom += (wanted - this.zoom) * (1 - Math.exp(-dt / 480));
    map.jumpTo({ center: [Math.atan2(this.eye[1], this.eye[0]) / RAD, Math.asin(this.eye[2]) / RAD], zoom: this.zoom });
    map.triggerRepaint();
  };

  private plane() {
    const leg = this.legs[this.index];
    if (this.finale || !leg) return null;
    const k = smooth(Math.min(1, this.clock / leg.ms));
    return { leg, k, at: unit(between(leg.from, leg.to, k)) };
  }

  /** Where a point above the ground is on screen, seen by the map's own camera. Null when the globe is in front of it. */
  private project() {
    const { map } = this.o, { width: w, height: h } = this.canvas;
    const ratio = w / this.o.host.clientWidth;
    const c = map.getCenter(), lon = c.lng * RAD, lat = c.lat * RAD;
    const r = ((512 * 2 ** map.getZoom()) / (2 * Math.PI * Math.cos(lat))) * ratio;
    const d = h / 2 / Math.tan((36.87 / 2) * RAD), far = d + r;
    const out: Vec = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
    const east: Vec = [-Math.sin(lon), Math.cos(lon), 0];
    const north: Vec = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)];
    const edge = d * Math.tan(Math.asin(r / far));
    return (v: Vec, height = 0): [number, number] | null => {
      const s = r * (1 + height), z = dot(v, out) * s, k = d / (far - z);
      const x = dot(v, east) * s * k, y = dot(v, north) * s * k;
      if (z < (r * r) / far && Math.hypot(x, y) < edge) return null;
      return [w / 2 + x, h / 2 - y];
    };
  }

  private draw = () => {
    const { film, color } = this.o, theme = this.o.theme();
    const g = this.canvas.getContext('2d')!, px = this.canvas.width / this.o.host.clientWidth;
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const spot = this.project(), flying = this.plane();
    const trail = theme.dark ? '#FFFFFF' : theme.ink;
    g.lineCap = g.lineJoin = 'round';

    const arc = (leg: Leg, to: number, alpha: number) => {
      const n = Math.max(10, Math.ceil(leg.w * 48)), top = rise(leg.w);
      g.beginPath();
      let pen = false;
      for (let i = 0; i <= n; i++) {
        const k = (i / n) * to, p = spot(unit(between(leg.from, leg.to, k)), Math.sin(k * Math.PI) * top);
        if (p) pen ? g.lineTo(...p) : g.moveTo(...p);
        pen = !!p;
      }
      g.globalAlpha = alpha * 0.22; g.lineWidth = 6 * px; g.strokeStyle = theme.accent; g.stroke();
      g.globalAlpha = alpha; g.lineWidth = 1.7 * px; g.strokeStyle = trail; g.stroke();
      g.globalAlpha = 1;
    };
    const last = this.finale ? this.legs.length : Math.max(0, this.index);
    this.legs.slice(0, last).forEach((leg, i) => arc(leg, 1, this.finale ? 0.75 : Math.max(0.28, 0.85 - (last - i) * 0.12)));
    if (flying) arc(flying.leg, flying.k, 1);

    for (const [i, when] of this.landedAt) {
      const p = spot(this.stops[i]);
      if (!p) continue;
      const age = (this.now - when) / 700;
      if (age < 1) { g.globalAlpha = 1 - age; g.lineWidth = 2 * px; g.strokeStyle = trail; g.beginPath(); g.arc(p[0], p[1], (4 + age * 20) * px, 0, 7); g.stroke(); g.globalAlpha = 1; }
      g.beginPath(); g.arc(p[0], p[1], 3.4 * px, 0, 7); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 1.5 * px; g.strokeStyle = color.ring; g.stroke();
    }
    // Home keeps beating softly once the globe has come to rest.
    const home = this.finale && this.clock > TURN_MS * 0.85 ? spot(toVec(this.o.end)) : null;
    if (home) {
      const beat = (this.clock % 1600) / 1600;
      g.globalAlpha = 1 - beat; g.lineWidth = 2.4 * px; g.strokeStyle = trail; g.beginPath(); g.arc(home[0], home[1], (6 + beat * 22) * px, 0, 7); g.stroke(); g.globalAlpha = 1;
      g.beginPath(); g.arc(home[0], home[1], 6 * px, 0, 7); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 3 * px; g.strokeStyle = theme.accent; g.stroke();
    }
    if (flying && flying.k < 0.999) {
      const { leg, k } = flying, top = rise(leg.w), at = (q: number) => spot(unit(between(leg.from, leg.to, q)), Math.sin(q * Math.PI) * top);
      const p = at(k), a = at(Math.max(0, k - 0.01)), b = at(Math.min(1, k + 0.01));
      if (p && a && b && leg.w > 0.002) {
        const size = (1.5 + Math.sin(k * Math.PI) * 0.75) * px;
        g.save(); g.translate(...p); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); g.scale(size, size);
        g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 6 * px; g.shadowOffsetY = 4 * px;
        g.fillStyle = '#FFFFFF'; g.fill(PLANE); g.shadowColor = 'transparent';
        g.lineWidth = 0.7; g.strokeStyle = color.ring; g.stroke(PLANE); g.restore();
      }
    }
    film.onFrame(this.o.map.getCanvas(), this.canvas, this.o.radius());
  };

  destroy() {
    cancelAnimationFrame(this.frame);
    this.o.map.off('render', this.draw);
    this.canvas.remove();
  }
}
