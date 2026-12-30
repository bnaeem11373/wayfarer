// Supabase Edge Function: delete-account
// Deletes all of the caller's data, then their login. Required by Apple and Google.
// Deploy:  supabase functions deploy delete-account
// The service role key is provided automatically to Edge Functions; never put it in the app.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const auth = req.headers.get('Authorization') ?? '';
    // Act as the signed-in user to delete their rows (RLS + delete_my_data checks auth.uid())
    const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: { user }, error: uErr } = await asUser.auth.getUser();
    if (uErr || !user) return new Response(JSON.stringify({ error: 'Not signed in.' }), { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } });

    const { error: dErr } = await asUser.rpc('delete_my_data');
    if (dErr) throw dErr;

    // Remove their avatar files, then the login itself (admin action)
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: files } = await admin.storage.from('avatars').list(user.id);
    if (files?.length) await admin.storage.from('avatars').remove(files.map(f => `${user.id}/${f.name}`));
    const { error: aErr } = await admin.auth.admin.deleteUser(user.id);
    if (aErr) throw aErr;

    return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Delete failed' }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
});
