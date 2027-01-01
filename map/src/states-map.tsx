/** The 50 states as a picture you can tap. */
import type * as ReactTypes from 'react';
import type { AppTheme } from './palettes';

interface Props { t: AppTheme; on: readonly string[]; onPick(code: string): void }
type Shapes = typeof import('./us-shapes.json');

export function makeStatesMap(React: typeof ReactTypes) {
  const { useEffect, useState } = React;
  return function StatesMap({ t, on, onPick }: Props) {
    const [shapes, setShapes] = useState<Shapes | null>(null);
    useEffect(() => {
      let gone = false;
      import('./us-shapes.json').then((m) => { if (!gone) setShapes((m as any).default ?? m); }).catch((error) => console.error('The state map could not load', error));
      return () => { gone = true; };
    }, []);
    return (
      <div style={{ height: 220, padding: 8, borderRadius: 14, background: t.ocean, border: `1px solid ${t.line}` }}>
        {/* The names below do the same, for the keyboard and for screen readers. */}
        {shapes && (
          <svg viewBox={`0 0 ${shapes.width} ${shapes.height}`} aria-hidden style={{ width: '100%', height: '100%', display: 'block' }}>
            {Object.entries(shapes.paths).map(([code, d]) => (
              <path key={code} d={d} data-state={code} onClick={() => onPick(code)} fill={on.includes(code) ? t.visited : t.land} stroke={t.ocean} strokeWidth={1} vectorEffect="non-scaling-stroke" strokeLinejoin="round" style={{ cursor: 'pointer', transition: 'fill 160ms' }} />
            ))}
          </svg>
        )}
      </div>
    );
  };
}
