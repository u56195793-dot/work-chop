// مزامنة مع Supabase. التغييرات تنتظر في pending حتى يتوفر الإنترنت.
const Sync = (() => {
  const { url, key } = window.CONFIG;
  const on = Boolean(url && key);
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let session = read('shop-session', null);
  const pending = read('shop-pending', {});
  let running = false, again = false;

  async function call(path, opts = {}, token) {
    const res = await fetch(url.replace(/\/$/, '') + path, {
      ...opts,
      headers: { apikey: key, 'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}), ...opts.headers }
    });
    if (!res.ok) { const e = new Error('HTTP ' + res.status); e.status = res.status; throw e; }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }
  async function auth(type, body) {
    const s = await call('/auth/v1/token?grant_type=' + type, { method: 'POST', body: JSON.stringify(body) });
    session = { token: s.access_token, refresh: s.refresh_token, until: Date.now() + s.expires_in * 1000 };
    write('shop-session', session);
  }
  function mark(date) { pending[date] = Date.now() + Math.random(); write('shop-pending', pending); }

  async function run(data, done) {
    if (!on || !session) return;
    if (running) { again = true; return; }
    running = true;
    try {
      if (Date.now() > session.until - 60000) await auth('refresh_token', { refresh_token: session.refresh });
      for (const [date, stamp] of Object.entries(pending)) {
        const r = data[date];
        if (r) await call('/rest/v1/days?on_conflict=user_id,date', { method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ date, ...r }) }, session.token);
        else await call('/rest/v1/days?date=eq.' + date, { method: 'DELETE' }, session.token);
        if (pending[date] === stamp) delete pending[date];
        write('shop-pending', pending);
      }
      const rows = [];
      for (let page; !page || page.length === 500;) {
        page = await call('/rest/v1/days?select=date,sales,cost,exp&order=date&limit=500&offset=' + rows.length, {}, session.token);
        rows.push(...page);
      }
      const server = Object.fromEntries(rows.map(r => [r.date, { sales: +r.sales, cost: +r.cost, exp: +r.exp }]));
      for (const d of Object.keys(data)) if (!pending[d] && !server[d]) delete data[d];
      for (const d of Object.keys(server)) if (!pending[d]) data[d] = server[d];
      done('متصل ✓');
    } catch (e) {
      if (session && (e.status === 400 || e.status === 401)) { session = null; write('shop-session', null); done('سجل الدخول من جديد'); }
      else done('محفوظ في الهاتف، وسيُرسل لاحقاً');
    } finally {
      running = false;
      if (again) { again = false; run(data, done); }
    }
  }
  return { on, mark, run, logged: () => Boolean(session),
    login: (email, password) => auth('password', { email, password }) };
})();
