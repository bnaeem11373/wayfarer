/** Report and block on a friend's page. The server side is in server/supabase/migrations/0006_safety.sql. */
import type * as ReactTypes from 'react';

const REASONS = [
  ['abuse', 'Bullying or abuse'], ['hate', 'Hate speech'], ['sexual', 'Nudity or sexual content'], ['threat', 'Threats or danger'],
  ['child', 'A child is at risk'], ['name', 'Offensive name or photo'], ['cheating', 'Cheating'], ['other', 'Something else'],
];

type Theme = Record<'line' | 'surface' | 'ink' | 'muted' | 'accent' | 'accentInk' | 'danger', string>;
type Cloud = { cloud: { rpc: (name: string, args: object) => PromiseLike<{ error: unknown }> }; blockCloud: (handle: string) => Promise<void> };

export function makeSafety({ React, cloud }: { React: typeof ReactTypes; cloud: () => Promise<Cloud> }) {
  return function Safety({ t, friend, onBack }: { t: Theme; friend: { handle: string; name: string }; onBack: () => void }) {
    const [open, setOpen] = React.useState<'' | 'report' | 'block'>('');
    const [why, setWhy] = React.useState('abuse');
    const [more, setMore] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [said, setSaid] = React.useState('');
    const field = { width: '100%', height: 42, boxSizing: 'border-box', borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, padding: '0 12px', fontSize: 16 } as const;
    const link = { border: 0, background: 'none', color: t.muted, fontSize: 12, textDecoration: 'underline', cursor: 'pointer', padding: '8px 0' } as const;
    const main = { height: 42, borderRadius: 10, border: 0, fontSize: 14, fontWeight: 700, cursor: 'pointer', opacity: busy ? 0.6 : 1 } as const;
    const label = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted } as const;
    const run = async (work: (c: Cloud) => Promise<void>, failed: string) => {
      setBusy(true);
      setSaid('');
      try { await work(await cloud()); } catch { setSaid(failed); }
      setBusy(false);
    };
    const report = () => run(async ({ cloud: db }) => {
      const { error } = await db.rpc('report_player', { from_app: 'safarpolis', why, their_name: friend.name, their_handle: friend.handle, more });
      if (error) throw error;
      setOpen('');
      setMore('');
      setSaid('Thanks. We got your report and will look at it.');
    }, 'The report was not sent. Check your connection and try again.');
    const block = () => run(async (c) => { await c.blockCloud(friend.handle); onBack(); }, 'That did not work. Check your connection and try again.');

    return <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 16 }}>
        <button onClick={() => { setSaid(''); setOpen(open === 'report' ? '' : 'report'); }} aria-expanded={open === 'report'} style={link}>Report</button>
        <button onClick={() => { setSaid(''); setOpen(open === 'block' ? '' : 'block'); }} aria-expanded={open === 'block'} style={link}>Block</button>
      </div>
      {open === 'report' && <form onSubmit={(e) => { e.preventDefault(); void report(); }} style={{ display: 'flex', flexDirection: 'column', gap: 10, border: `1px solid ${t.line}`, borderRadius: 14, padding: 12 }}>
        <label style={label}>What happened?
          <select value={why} onChange={(e) => setWhy(e.target.value)} style={field}>{REASONS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
        </label>
        <label style={label}>Details, if you like
          <input value={more} maxLength={500} onChange={(e) => setMore(e.target.value)} style={field} />
        </label>
        <div style={{ fontSize: 12, color: t.muted, lineHeight: 1.4 }}>We get their name and handle and what you write here. If someone is in danger, call your local emergency number.</div>
        <button type="submit" disabled={busy} style={{ ...main, background: t.accent, color: t.accentInk }}>Send report</button>
      </form>}
      {open === 'block' && <div style={{ display: 'flex', flexDirection: 'column', gap: 10, border: `1px solid ${t.line}`, borderRadius: 14, padding: 12 }}>
        <div style={{ fontSize: 13, color: t.ink, lineHeight: 1.4 }}>They leave your friends, can't find or add you, and no longer see your trips or photos. They aren't told. You can unblock them in Settings.</div>
        <button disabled={busy} onClick={() => void block()} style={{ ...main, background: 'transparent', border: `1px solid ${t.danger}`, color: t.danger }}>Block @{friend.handle}</button>
      </div>}
      {said && <div role="status" style={{ fontSize: 12, color: t.ink, textAlign: 'end' }}>{said}</div>}
    </div>;
  };
}
