import { Component, type ReactNode } from 'react';

/** Catches a crash in one screen so the rest of the app keeps working. */
export class SafeScreen extends Component<{ name: string; children: ReactNode; colors?: { bg: string; ink: string; muted: string; accent: string; accentInk: string } }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { console.error(`[${this.props.name}] crashed:`, err); }
  render() {
    if (!this.state.err) return this.props.children;
    const c = this.props.colors ?? { bg: '#0B1026', ink: '#F2F5FF', muted: '#A9B3D6', accent: '#7C5CFF', accentInk: '#FFFFFF' };
    return (
      <div role="alert" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, textAlign: 'center', background: c.bg }}>
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke={c.muted} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5v.5" /></svg>
        <div style={{ fontSize: 18, fontWeight: 800, color: c.ink }}>{this.props.name} hit a snag</div>
        <div style={{ fontSize: 13, color: c.muted, maxWidth: 280, lineHeight: 1.4 }}>The rest of the app still works. Try again, or switch tabs and come back.</div>
        <div style={{ fontSize: 11, color: c.muted, fontFamily: 'ui-monospace, monospace' }}>{this.state.err.name}: {this.state.err.message.slice(0, 80)}</div>
        <button onClick={() => this.setState({ err: null })} style={{ height: 42, padding: '0 22px', borderRadius: 12, border: 0, background: c.accent, color: c.accentInk, fontWeight: 700, cursor: 'pointer' }}>Try again</button>
      </div>
    );
  }
}
