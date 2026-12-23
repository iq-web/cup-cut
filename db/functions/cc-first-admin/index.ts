// Makes the salon's admin account from a one-time link (panel address + "#new=<token>"). The person types the email and password themselves;
// nothing of it is written to a log. Without a valid token, which only the holder of the link has, nothing happens. The token works once.
const URL_ = Deno.env.get('SUPABASE_URL')!, KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const HEAD = { 'Access-Control-Allow-Origin': 'https://iq-web.github.io', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type', 'Access-Control-Allow-Methods': 'POST', 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
const say = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: HEAD });
const ask = async (path: string, body: unknown, key = KEY, method = 'POST') => {
  const a = await fetch(URL_ + path, { method, headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { ok: a.ok, status: a.status, data: await a.json().catch(() => null) };
};

Deno.serve(async (q: Request) => {
  if (q.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEAD });
  if (q.method !== 'POST') return say(405, { message: 'bad_method' });
  try {
    const text = await q.text();
    if (text.length > 2000) return say(400, { message: 'bad_request' });
    let p: Record<string, unknown> | null = null;
    try { p = JSON.parse(text); } catch { /* not JSON */ }
    const token = String(p?.token ?? ''), email = String(p?.email ?? '').trim().toLowerCase(), password = String(p?.password ?? '');
    if (!/^[\w-]{40,64}$/.test(token)) return say(400, { message: 'bad_link' });
    const open = await ask('/rest/v1/rpc/cc_invite_open', { p_token: token });
    if (!open.ok) return say(500, { message: 'down' });
    if (open.data !== true) return say(400, { message: 'bad_link' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return say(400, { message: 'bad_email' });
    if (password.length < 8 || password.length > 72) return say(400, { message: 'short_password' });

    let id = '', made = false;
    const n = await ask('/auth/v1/admin/users', { email, password, email_confirm: true });
    if (n.ok) { id = n.data.id; made = true; }
    else if (n.data?.error_code === 'email_exists') { // the same person may have an account from another site of this project: its own password proves it
      const s = await ask('/auth/v1/token?grant_type=password', { email, password }, ANON);
      if (!s.ok) return say(400, { message: 'email_used' });
      id = s.data.user.id;
    } else if (n.data?.error_code === 'weak_password') return say(400, { message: 'weak_password' });
    else return say(n.status < 500 ? 400 : 500, { message: n.data?.error_code === 'validation_failed' ? 'bad_email' : 'other' });

    const done = await ask('/rest/v1/rpc/cc_invite_use', { p_token: token, p_user: id });
    if (done.data === true) return say(200, { ok: true });
    if (made) await ask('/auth/v1/admin/users/' + id, undefined, KEY, 'DELETE');
    return say(400, { message: 'bad_link' });
  } catch { return say(500, { message: 'down' }); }
});
