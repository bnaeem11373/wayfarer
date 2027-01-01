// delete-account: permanently deletes the signed-in caller's own Safarpolis account and nothing else.
// Saap Seedhi and Imposter share the login, so the login only goes when neither of them still needs it.
// The user id comes only from the verified login token, never from the request body.
// verify_jwt is off at the gateway because this code checks the login itself with auth.getUser().
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

const BUCKET = 'trip-photos';
const PAGE = 100;

function serverKey(): string {
  const raw = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (raw) {
    try {
      const key = JSON.parse(raw)['default'];
      if (key) return key;
    } catch { /* use the legacy key below */ }
  }
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!legacy) throw new Error('Server key is missing');
  return legacy;
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, serverKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function photoPaths(folder: string): Promise<string[]> {
  const found: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await admin.storage.from(BUCKET).list(folder, { limit: PAGE, offset });
    if (error) throw error;
    for (const item of data) {
      const path = `${folder}/${item.name}`;
      // Folders come back without an id.
      if (item.id) found.push(path);
      else found.push(...await photoPaths(path));
    }
    if (data.length < PAGE) return found;
  }
}

async function deleteEverything(userId: string) {
  const paths = await photoPaths(userId);
  for (let i = 0; i < paths.length; i += PAGE) {
    const { error } = await admin.storage.from(BUCKET).remove(paths.slice(i, i + PAGE));
    if (error) throw error;
  }
  // The rest happens in one step in the database: 0005_separate_accounts.sql.
  const { error } = await admin.rpc('safarpolis_delete_account', { login: userId });
  if (error) throw error;
}

Deno.serve(async (req) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers':
      req.headers.get('Access-Control-Request-Headers') ?? 'authorization, x-client-info, apikey, content-type',
  };
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return Response.json({ error: 'Use POST.' }, { status: 405, headers });

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return Response.json({ error: 'Not signed in.' }, { status: 401, headers });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return Response.json({ error: 'Not signed in.' }, { status: 401, headers });

  try {
    await deleteEverything(data.user.id);
    return Response.json({ ok: true }, { headers });
  } catch (e) {
    console.error('delete-account failed', e instanceof Error ? e.message : e);
    return Response.json({ error: 'The account could not be deleted. Try again.' }, { status: 500, headers });
  }
});
