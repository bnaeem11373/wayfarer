// Emails the new reports from all three apps to the shared mailbox. The database calls this once a day:
// 0009_report_email.sql. verify_jwt is off because the x-caller secret is checked in the database.
// Reports only count as emailed once Resend has accepted them, so after a failure they go out the next day.

const TO = 'safarpolis@gmail.com';
const FROM = 'App reports <onboarding@resend.dev>';
const APPS: Record<string, string> = { safarpolis: 'Safarpolis', saap: 'Saap Seedhi', imposter: 'Imposter' };
const REASONS: Record<string, string> = {
  abuse: 'Bullying or abuse', sexual: 'Nudity or sexual content', hate: 'Hate speech', threat: 'Threats or danger',
  child: 'A CHILD IS AT RISK', name: 'Offensive name or photo', cheating: 'Cheating', other: 'Something else',
};

type Report = {
  id: number; created_at: string; app: string; reason: string;
  reported_name: string | null; reported_handle: string | null; room: string | null; details: string | null;
};

function serverKey(): string {
  const named = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (named) {
    const key = JSON.parse(named).default;
    if (key) return key;
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

async function ask(name: string, body: object): Promise<unknown> {
  const key = serverKey();
  const reply = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify(body),
  });
  if (!reply.ok) throw new Error(`${name} failed with ${reply.status}.`);
  return reply.json();
}

const day = (date: Date) => date.toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' });

function describe(report: Report): string {
  const lines = [
    `${APPS[report.app] ?? report.app}: ${REASONS[report.reason] ?? report.reason}`,
    `Reported: ${report.reported_name ?? 'no name'}${report.reported_handle ? ` (@${report.reported_handle})` : ''}`,
  ];
  if (report.room) lines.push(`Room: ${report.room}`);
  if (report.details) lines.push(`They wrote: ${report.details.replace(/\s+/g, ' ')}`);
  lines.push(`Sent: ${new Date(report.created_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })} UTC`, `Number: ${report.id}`);
  return lines.join('\n');
}

function letter(reports: Report[]) {
  const child = reports.filter((report) => report.reason === 'child').length;
  const oldest = new Date(Math.min(...reports.map((report) => Date.parse(report.created_at))));
  const until = new Date(Date.UTC(oldest.getUTCFullYear(), oldest.getUTCMonth() + 6, Math.min(oldest.getUTCDate(), 28)));
  return {
    from: FROM,
    to: [TO],
    subject: `${child ? 'URGENT, child at risk: ' : ''}${reports.length} new ${reports.length === 1 ? 'report' : 'reports'} from your apps`,
    text: [
      reports.map(describe).join('\n\n----------\n\n'),
      '==========',
      ...(child ? ['Look at the child reports first. Where to report them: https://report.cybertip.org'] : []),
      'These texts come from players, so do not trust links in them.',
      'When you have dealt with a report, tick "handled" in the safety_reports table in Supabase.',
      `Delete this email by ${day(until)}. The privacy policies promise that reports are gone after 6 months.`,
    ].join('\n\n'),
  };
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return Response.json({ error: 'Use POST.' }, { status: 405 });
  const caller = req.headers.get('x-caller');
  if (!caller) return Response.json({ error: 'Not allowed.' }, { status: 401 });

  try {
    const batch = (await ask('report_email_batch', { caller })) as { key: string | null; reports: Report[] } | null;
    if (!batch) return Response.json({ error: 'Not allowed.' }, { status: 401 });
    const { key, reports } = batch;
    if (!key) return Response.json({ sent: 0, waiting: reports.length, reason: 'There is no resend_key in the vault.' });
    if (!reports.length) return Response.json({ sent: 0 });
    const ids = reports.map((report) => report.id);
    const reply = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      // The same reports are not emailed twice if this runs again before they are marked.
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `reports-${ids[0]}-${ids.at(-1)}-${ids.length}` },
      body: JSON.stringify(letter(reports)),
    });
    if (!reply.ok) throw new Error(`Resend answered ${reply.status}: ${(await reply.text()).slice(0, 200)}`);
    await ask('report_email_sent', { caller, ids });
    return Response.json({ sent: ids.length });
  } catch (error) {
    console.error('email-reports failed', error instanceof Error ? error.message : error);
    return Response.json({ error: 'The reports could not be emailed.' }, { status: 502 });
  }
});
