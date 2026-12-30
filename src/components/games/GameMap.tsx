import { useEffect, useRef } from 'react';
import Highcharts from '../../lib/highcharts-setup';
import worldMap from '@highcharts/map-collection/custom/world.topo.json';
import type { Theme } from '../../lib/store';
import { featureByKey } from './geo';
import { PALESTINE_FEATURE } from '../../lib/palestine';

export interface Pin { lon: number; lat: number; color: string; name?: string }

/** kind="outline": draws only one country's silhouette (no names, no context).
 *  kind="pin": blank world map with no labels; tap anywhere to drop a pin. */
export function GameMap({ kind, target, pins = [], onPick, t }: { kind: 'outline' | 'pin'; target?: string; pins?: Pin[]; onPick?: (lon: number, lat: number) => void; t: Theme }) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const pickRef = useRef(onPick); pickRef.current = onPick;

  useEffect(() => {
    if (!ref.current) return;
    const base = { backgroundColor: 'transparent', margin: 0, spacing: [0, 0, 0, 0], animation: false };
    let chart: any;
    if (kind === 'outline') {
      const f = featureByKey(target ?? '');
      chart = Highcharts.mapChart(ref.current, {
        chart: base, title: { text: undefined }, credits: { enabled: false }, legend: { enabled: false }, tooltip: { enabled: false },
        mapView: { projection: { name: 'Miller' }, padding: 24 },
        series: [{ type: 'map', mapData: f ? [f] : [], data: [], allAreas: true, nullColor: t.visited, borderColor: t.ink, borderWidth: 1.2, enableMouseTracking: false, animation: false }],
      } as any);
    } else {
      chart = Highcharts.mapChart(ref.current, {
        chart: { ...base, map: worldMap as any, events: {
          click: function (this: any, e: any) {
            const ll = this.mapView?.pixelsToLonLat({ x: e.chartX - this.plotLeft, y: e.chartY - this.plotTop });
            if (ll && isFinite(ll.lon) && isFinite(ll.lat)) pickRef.current?.(ll.lon, ll.lat);
          },
        } },
        title: { text: undefined }, credits: { enabled: false }, legend: { enabled: false }, tooltip: { enabled: false },
        mapNavigation: {
          enabled: true, enableMouseWheelZoom: true, enableTouchZoom: true, enableDoubleClickZoom: false, enableDoubleClickZoomTo: false,
          enableButtons: true,
          buttonOptions: { align: 'right', verticalAlign: 'bottom', x: -8, y: -8, width: 18, height: 18, padding: 7,
            theme: { fill: t.surface, stroke: t.line, 'stroke-width': 1, r: 8, style: { color: t.ink, fontSize: '16px', fontWeight: '700' },
              states: { hover: { fill: t.line }, select: { fill: t.line } } } as any },
        },
        mapView: { projection: { name: 'Miller' }, padding: 2 },
        series: [
          { type: 'map', data: [], allAreas: true, nullColor: t.land, borderColor: t.bg, borderWidth: 0.4, enableMouseTracking: false, animation: false },
          { type: 'map', mapData: [PALESTINE_FEATURE], data: [], allAreas: true, nullColor: t.land, borderColor: t.bg, borderWidth: 0.4, enableMouseTracking: false, animation: false },
          { type: 'mappoint', name: 'Pins', data: [], enableMouseTracking: false, animation: false, marker: { radius: 7, lineWidth: 2, lineColor: '#fff', symbol: 'circle' },
            dataLabels: { enabled: true, format: '{point.name}', y: -12, style: { fontSize: '11px', color: t.ink, textOutline: `2px ${t.bg}` } } },
        ],
      } as any);
    }
    if (kind === 'pin') {
      // Cap zoom at 5x the starting view, and never zoom out past the whole world
      const mv: any = chart.mapView;
      if (mv) {
        const base = mv.zoom;
        mv.minZoom = base;
        mv.update({ maxZoom: base + Math.log2(5) }, true, false);
      }
    }
    chartRef.current = chart;
    return () => { chart.destroy(); chartRef.current = null; };
  }, [kind, target, t.id]);

  useEffect(() => {
    const s = chartRef.current?.series?.find((x: any) => x.name === 'Pins');
    s?.setData(pins.map(p => ({ lon: p.lon, lat: p.lat, name: p.name ?? '', color: p.color })), true, false, false);
  }, [JSON.stringify(pins)]);

  return <div ref={ref} style={{ position: 'absolute', inset: 0, cursor: kind === 'pin' ? 'crosshair' : 'default', touchAction: 'none' }} />;
}
