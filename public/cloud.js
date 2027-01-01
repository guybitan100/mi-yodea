'use strict';
/* החשבון של המנהל והחידונים שלו ב-Supabase, ישירות דרך ה-REST, בלי ספרייה.
   המפתח שבדף ציבורי. מה שמגן על החידונים הוא ההרשאות שב-cloud/schema.sql */
const Cloud = (() => {
  const SAY = { invalid_credentials: 'האימייל או הסיסמה לא נכונים', user_already_exists: 'כבר יש חשבון עם האימייל הזה. נסו להיכנס', email_exists: 'כבר יש חשבון עם האימייל הזה. נסו להיכנס', weak_password: 'הסיסמה חלשה מדי. בחרו סיסמה ארוכה יותר', email_address_invalid: 'כתובת האימייל לא תקינה', validation_failed: 'כתובת האימייל לא תקינה', email_not_confirmed: 'צריך לאשר קודם את האימייל. חפשו הודעה מאיתנו', signup_disabled: 'אי אפשר לפתוח עכשיו חשבונות חדשים', over_request_rate_limit: 'יותר מדי ניסיונות. חכו כמה דקות', over_email_send_rate_limit: 'יותר מדי ניסיונות. חכו כמה דקות', quiz_count: 'אפשר לשמור עד 300 חידונים בחשבון', quiz_space: 'החשבון מלא. מחקו חידונים ישנים או תמונות' };
  const oops = (text, more = {}) => Object.assign(new Error(text), more), UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  /* seat: איפה שומרים את ההתחברות. get מחזיר את מה ששמור עכשיו, כי לשונית אחרת יכולה לחדש אותה */
  return ({ url, key, seat, fetch: go = (...a) => fetch(...a), lock = (f) => globalThis.navigator?.locks ? navigator.locks.request('mi:cloud', f) : f(), now = Date.now }) => {
    let rows = new Map(), whose = '', line = Promise.resolve();
    const me = () => { const s = seat.get(); return s && typeof s.access === 'string' && typeof s.refresh === 'string' && s.id ? s : null; };
    const keep = r => { if (!r?.access_token || !r.user?.id) throw oops('שרת החשבונות החזיר תשובה לא צפויה. נסו שוב'); const s = { access: r.access_token, refresh: r.refresh_token, until: now() + 1000 * (r.expires_in || 3600), id: r.user.id, email: r.user.email || '' }; seat.set(s); return s; };
    const send = async (path, { method = 'GET', body, token, headers, slow } = {}) => {
      let r, d = null;
      try { r = await go(url + path, { method, headers: { apikey: key, ...(token && { authorization: 'Bearer ' + token }), ...(body !== undefined && { 'content-type': 'application/json' }), ...headers }, ...(body !== undefined && { body: JSON.stringify(body) }), signal: AbortSignal.timeout(slow ? 120000 : 20000), keepalive: JSON.stringify(body ?? '').length < 30000 }); const t = await r.text(); try { d = t ? JSON.parse(t) : null; } catch { } }
      catch { throw oops('אין חיבור לחשבון. בדקו את האינטרנט ונסו שוב', { offline: true }); }
      if (r.ok) return d;
      const code = d?.error_code || (SAY[d?.message] ? d.message : d?.code);
      throw oops(SAY[code] || (r.status === 429 ? SAY.over_request_rate_limit : r.status >= 500 ? 'שירות החשבונות לא זמין כרגע. נסו שוב בעוד כמה דקות' : 'הפעולה בחשבון לא הצליחה. נסו שוב'), { http: r.status, code });
    };
    /* רק לשונית אחת מחדשת. השנייה מוצאת אחרי הנעילה התחברות חדשה ומשתמשת בה */
    const renew = old => lock(async () => {
      const s = me(); if (!s) throw oops('צריך להיכנס שוב לחשבון', { signedOut: true }); if (s.access !== old) return s;
      try { return keep(await send('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } })); }
      catch (e) { if (e.http >= 400 && e.http < 500 && e.http !== 429) { seat.set(null); throw oops('צריך להיכנס שוב לחשבון', { signedOut: true }); } throw e; }
    });
    /* who: החשבון שביקש את הפעולה. אם הוא הוחלף בזמן ההמתנה, לא שולחים כלום בשם החשבון החדש */
    const mine = async (path, o, who) => {
      const check = s => { if (!s) throw oops('צריך להיכנס לחשבון', { signedOut: true }); if (who !== undefined && s.id !== who) throw oops('החשבון הוחלף בזמן הפעולה', { signedOut: true }); return s; };
      let s = check(me()); if (s.until - now() < 60000) s = check(await renew(s.access));
      try { return await send(path, { ...o, token: s.access }); } catch (e) { if (e.http !== 401) throw e; s = check(await renew(s.access)); return send(path, { ...o, token: s.access }); }
    };
    /* פעולה אחת בכל פעם, כדי שרשימה שנקראה לפני שמירה לא תדרוס אותה */
    const queue = f => { const who = me()?.id, p = line.then(() => { if (!who) throw oops('צריך להיכנס לחשבון', { signedOut: true }); return f((path, o) => mine(path, o, who)); }); line = p.catch(() => {}); return p; };
    const own = () => { const id = me()?.id || ''; if (id !== whose) { rows = new Map(); whose = id; } };
    const Q = '/rest/v1/quizzes';
    const api = {
      get me() { const s = me(); return s && { id: s.id, email: s.email }; },
      async signIn(email, password) { keep(await send('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })); },
      /* true: בפנים. false: צריך קודם לאשר את האימייל */
      async signUp(email, password) { const r = await send('/auth/v1/signup', { method: 'POST', body: { email, password } }); if (!r?.access_token) return false; keep(r); return true; },
      /* המזהה לא נשמר במדידה; JWT נשלח רק כדי שהמסד יחריג מנהל-על מחובר. */
      track: p => me() ? mine('/rest/v1/rpc/track', { method: 'POST', body: { p } }) : send('/rest/v1/rpc/track', { method: 'POST', body: { p } }),
      stats: args => mine('/rest/v1/rpc/stats', { method: 'POST', body: args, slow: true }),
      accounts: args => mine('/rest/v1/rpc/stats_accounts', { method: 'POST', body: args, slow: true }),
      async signOut() { const s = me(); seat.set(null); own(); if (s) await send('/auth/v1/logout?scope=local', { method: 'POST', token: s.access }).catch(() => {}); },
      async remove() { await mine('/rest/v1/rpc/delete_account', { method: 'POST', body: {} }); seat.set(null); own(); },
      /* מאגר השאלות המוכנות. פתוח לכולם, ולכן בלי התחברות. Supabase מחזיר עד 1000 שורות בכל פעם */
      async questions() { const all = []; for (let page; all.length < 20000; all.push(...page)) { page = await send(`/rest/v1/questions?select=id,subject,grade,topic,text,options,correct,explain,source,seconds,tf,typed&order=id&limit=1000&offset=${all.length}`); if (!Array.isArray(page) || !page.length) break; } return all; },
      /* קודם רק מזהים ותאריכים, ואז רק מה שהשתנה. כך תמונות לא יורדות שוב בכל כניסה למסך */
      list: () => queue(async mine => {
        own(); const heads = await mine(`${Q}?select=id,updated_at&order=created_at.desc&limit=300`), old = heads.filter(h => rows.get(h.id)?.at !== h.updated_at).map(h => h.id), got = new Map(rows);
        for (let i = 0; i < old.length; i += 30) for (const r of await mine(`${Q}?select=id,updated_at,data&id=in.(${old.slice(i, i + 30).join(',')})`, { slow: true })) got.set(r.id, { at: r.updated_at, quiz: r.data });
        rows = new Map(heads.filter(h => got.has(h.id)).map(h => [h.id, got.get(h.id)])); return [...rows].map(([id, r]) => ({ ...r.quiz, id }));
      }),
      save: ({ id, ...quiz }) => queue(async mine => {
        own(); const back = { prefer: 'return=representation' }, slow = true; let r = [];
        if (UUID.test(id)) r = await mine(`${Q}?id=eq.${id}&select=id,updated_at`, { method: 'PATCH', body: { data: quiz }, headers: back, slow });
        const fresh = !r.length; if (fresh) r = await mine(`${Q}?select=id,updated_at`, { method: 'POST', body: { data: quiz }, headers: back, slow });
        const row = [r[0].id, { at: r[0].updated_at, quiz }]; if (fresh) rows = new Map([row, ...rows]); else rows.set(...row); return r[0].id;
      }),
      drop: id => queue(async mine => { own(); if (UUID.test(id)) await mine(`${Q}?id=eq.${id}`, { method: 'DELETE' }); rows.delete(id); })
    };
    return api;
  };
})();
if (typeof module !== 'undefined') module.exports = Cloud;
