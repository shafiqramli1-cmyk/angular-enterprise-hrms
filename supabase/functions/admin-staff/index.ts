// Owner-only staff login management: create a login for a staff member or reset their PIN.
// Runs on Supabase Edge Functions; the service-role key never leaves the server.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const STAFF_DOMAIN = Deno.env.get('STAFF_EMAIL_DOMAIN') ?? 'staff.ecodistrict.local';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!;
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: role } = await caller.rpc('my_role');
  if (role !== 'owner') return json({ error: 'Only the owner can manage logins.' }, 403);

  const { staffId, pin } = await req.json().catch(() => ({}));
  if (typeof staffId !== 'string' || !/^\d{6}$/.test(pin ?? '')) return json({ error: 'staffId and a 6-digit PIN are required.' }, 400);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: staff, error } = await admin.from('staff').select('id,user_id,phone').eq('id', staffId).single();
  if (error || !staff) return json({ error: 'Staff not found.' }, 404);

  const email = `${staff.phone}@${STAFF_DOMAIN}`;
  if (staff.user_id) {
    const r = await admin.auth.admin.updateUserById(staff.user_id, { email, password: pin, email_confirm: true });
    if (r.error) return json({ error: r.error.message }, 400);
  } else {
    const r = await admin.auth.admin.createUser({ email, password: pin, email_confirm: true });
    if (r.error) return json({ error: r.error.message }, 400);
    await admin.from('staff').update({ user_id: r.data.user.id }).eq('id', staffId);
  }
  await admin.from('staff').update({ failed_pin: 0, locked: false }).eq('id', staffId);
  return json({ ok: true });
});
