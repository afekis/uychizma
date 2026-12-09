/* UyChizma — chek (to'lov skrinshoti) qabul qilish xizmati.
   Sayt chekni shu yerga yuboradi → admin Telegramda rasmni oladi → "✅ Tasdiqlash" / "❌ Rad etish" havolasini bosadi.
   Kerakli sozlamalar: PAYKV (KV), BOT_TOKEN (secret), ADMIN_CHAT_ID (oddiy o'zgaruvchi). */
const ORIGINS = [/^https?:\/\/(www\.)?uychzma\.uz$/, /^https:\/\/afekis\.github\.io$/, /^https?:\/\/localhost(:\d+)?$/, /^capacitor:\/\/localhost$/];
const cors = req => { const o = req.headers.get('Origin') || ''; return { 'Access-Control-Allow-Origin': ORIGINS.some(r => r.test(o)) ? o : 'https://uychzma.uz', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' }; };
const J = (req, o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: { ...cors(req), 'content-type': 'application/json' } });
const H = (t, ok) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:20px system-ui;display:grid;place-items:center;height:90vh;text-align:center;background:${ok ? '#E9F7EF' : '#FDECEC'}"><div>${t}</div>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
async function sign(env, s) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('uc-pay|' + env.BOT_TOKEN), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); const b = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32); }
const esc = s => String(s == null ? '' : s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const safeUrl = u => /^https:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '';

/* ===== Kichik ma'lumotlar bazasi (Firebase o'rniga): sayt yozadi, admin o'qiydi ===== */
const COLS = { resets: 'Parol tiklash so\'rovlari', regs: 'Ro\'yxatdan o\'tganlar', gens: 'Chiqarilgan loyihalar', feedback: 'Fikrlar (xabarlar)', reviews: 'Ochiq fikrlar', orders: 'Buyurtmalar', leads: 'Usta / Biznes so\'rovlari', ustalar: 'Ustalar', refs: 'Takliflar (referal)' };
const tsKey = () => String(9e15 - Date.now()).padStart(16, '0') + '-' + crypto.randomUUID().slice(0, 6);
function clean(o, depth) { if (depth > 3) return null; if (o == null || typeof o === 'number' || typeof o === 'boolean') return o; if (typeof o === 'string') return o.slice(0, 3000); if (Array.isArray(o)) return o.slice(0, 30).map(x => clean(x, depth + 1)); if (typeof o === 'object') { const r = {}; for (const k of Object.keys(o).slice(0, 40)) r[String(k).slice(0, 40)] = clean(o[k], depth + 1); return r; } return null; }
async function listCol(env, col, limit) { const ls = await env.PAYKV.list({ prefix: 'd:' + col + ':', limit: limit || 200 }); const out = []; for (const k of ls.keys) { const v = JSON.parse(await env.PAYKV.get(k.name) || 'null'); if (v) { v._id = k.name; out.push(v); } } return out; }

/* ===== Akkauntlar (server tomonda, parol PBKDF2 bilan) ===== */
const normLogin = l => String(l || '').trim().toLowerCase().slice(0, 80);
async function pwHash(pass, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pass)), 'PBKDF2', false, ['deriveBits']); const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, k, 256); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
const pubUser = a => ({ id: a.id, name: a.name, phone: a.phone, city: a.city, email: a.email || '' });
async function ipLimit(env, key, max, ttl) { const n = +(await env.PAYKV.get(key) || 0); if (n >= max) return false; await env.PAYKV.put(key, String(n + 1), { expirationTtl: ttl }); return true; }

/* ===== Adminga bildirishnoma: ntfy (telefon ilovasi) va/yoki Telegram ===== */
async function notify(env, title, text) {
  const jobs = [];
  /* ntfy ochiq xizmat: shaxsiy ma'lumot (ism, telefon) va admin havolasi YUBORILMAYDI — faqat "nima bo'ldi" */
  if (env.NTFY_TOPIC) jobs.push(fetch('https://ntfy.sh/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ topic: env.NTFY_TOPIC, title: 'UyChizma', message: title + ' — admin sahifani oching', tags: ['house'] }) }).then(async r => { if (!r.ok) await env.PAYKV.put('dbg:ntfy', r.status + ' ' + (await r.text()).slice(0, 300), { expirationTtl: 86400 }); }).catch(async e => { await env.PAYKV.put('dbg:ntfy', 'ERR ' + e.message, { expirationTtl: 86400 }); }));
  if (env.BOT_TOKEN && env.ADMIN_CHAT_ID) jobs.push(fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: env.ADMIN_CHAT_ID, text: title + '\n' + text, disable_web_page_preview: true }) }).catch(() => {}));
  await Promise.all(jobs);
}
const NOTE = { regs: '🆕 Yangi ro\'yxatdan o\'tish', feedback: '💬 Yangi fikr', orders: '📐 Yangi buyurtma', leads: '📩 Yangi so\'rov (usta/biznes)', ustalar: '👷 Yangi usta ro\'yxatdan o\'tdi', resets: '🔑 Parol tiklash so\'rovi' };
const loginPage = err => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>UyChizma — admin</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(115deg,#061A55,#11358F);font:16px system-ui;color:#0E1626"><form method="post" action="/login" style="background:#fff;padding:28px 24px;border-radius:18px;width:min(340px,90vw);display:grid;gap:12px;box-shadow:0 20px 60px rgba(0,0,0,.3)"><div style="font-size:22px;font-weight:800">⚙️ UyChizma admin</div><label style="font-size:14px;color:#566275">Admin kodi</label><input name="code" type="password" autocomplete="current-password" required autofocus style="font:inherit;padding:12px;border:1px solid #D6DEEA;border-radius:10px"><button style="font:inherit;font-weight:700;padding:12px;border:0;border-radius:10px;background:#1F5FE0;color:#fff;cursor:pointer">Kirish</button>${err ? `<div style="color:#C62828;font-size:14px">${err}</div>` : ''}<a href="https://uychzma.uz/?go=admin" style="text-align:center;color:#11358F;font-weight:700;text-decoration:none;padding:10px;border:2px solid #11358F;border-radius:12px">G  Google bilan kirish</a></form>`;
const line = o => ['name', 'phone', 'city', 'email', 'company', 'plan', 'region', 'text', 'note', 'login'].filter(k => o[k]).map(k => `${k}: ${String(o[k]).slice(0, 200)}`).join('\n');

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
    if (!env.PAYKV) return J(req, { ok: false, error: 'no_kv' }, 500);

    /* Saytdagi admin kodi bilan kirish → admin sahifa havolasi (kod hash'i saytdagi bilan bir xil) */
    if (url.pathname === '/admin/enter' && req.method === 'POST') {
      const b = await req.json().catch(() => ({})); const ip = req.headers.get('CF-Connecting-IP') || '';
      if (!(await ipLimit(env, 'rladm:' + ip, 8, 3600))) return J(req, { ok: false, error: 'too_many' }, 429);
      const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('uychizma-admin:' + String(b.code || '').trim())))].map(x => x.toString(16).padStart(2, '0')).join('');
      if (!env.ADMIN_KEY || h !== '182217fabbb6ecdaa667c8b6625cfa7be651fe3f76de042c6f7396d4fcf2bbdf') return J(req, { ok: false, error: 'bad' }, 401);
      return J(req, { ok: true, url: url.origin + '/admin?k=' + encodeURIComponent(env.ADMIN_KEY) });
    }
    if (url.pathname.startsWith('/acc/') && req.method === 'POST') {
      const b = await req.json().catch(() => ({})); const ip = req.headers.get('CF-Connecting-IP') || ''; const login = normLogin(b.login);
      if (!login || login.length < 5) return J(req, { ok: false, error: 'login' }, 400);
      if (url.pathname === '/acc/reg') {
        if (!(await ipLimit(env, 'rlreg:' + ip, 10, 3600))) return J(req, { ok: false, error: 'too_many' }, 429);
        const pass = String(b.pass || ''); if (pass.length < 6 || pass.length > 100) return J(req, { ok: false, error: 'weak' }, 400);
        if (await env.PAYKV.get('acc:' + login)) return J(req, { ok: false, error: 'exists' }, 409);
        const salt = crypto.randomUUID(), a = { id: 'u' + crypto.randomUUID().replace(/-/g, '').slice(0, 15), login, name: String(b.name || '').slice(0, 60), phone: String(b.phone || '').slice(0, 20), city: String(b.city || '').slice(0, 40), email: String(b.email || '').slice(0, 80), salt, hash: await pwHash(pass, salt), at: Date.now() };
        await env.PAYKV.put('acc:' + login, JSON.stringify(a));
        await env.PAYKV.put('d:regs:' + tsKey(), JSON.stringify({ name: a.name, phone: a.phone, city: a.city, email: a.email, login, via: 'server', at: a.at }));
        await notify(env, 'Yangi ro\'yxatdan o\'tish', line({ name: a.name, phone: a.phone, city: a.city, email: a.email }) || login);
        return J(req, { ok: true, user: pubUser(a) });
      }
      if (url.pathname === '/acc/login') {
        if (!(await ipLimit(env, 'rllog:' + ip, 30, 3600))) return J(req, { ok: false, error: 'too_many' }, 429);
        const a = JSON.parse(await env.PAYKV.get('acc:' + login) || 'null'); if (!a) return J(req, { ok: false, error: 'nouser' }, 404);
        if (await pwHash(String(b.pass || ''), a.salt) !== a.hash) return J(req, { ok: false, error: 'badpass' }, 401);
        return J(req, { ok: true, user: pubUser(a) });
      }
      /* Akkauntni butunlay o'chirish (App Store talabi): login + parol bilan */
      if (url.pathname === '/acc/delete') {
        if (!(await ipLimit(env, 'rldel:' + ip, 10, 3600))) return J(req, { ok: false, error: 'too_many' }, 429);
        const a = JSON.parse(await env.PAYKV.get('acc:' + login) || 'null'); if (!a) return J(req, { ok: false, error: 'nouser' }, 404);
        if (await pwHash(String(b.pass || ''), a.salt) !== a.hash) return J(req, { ok: false, error: 'badpass' }, 401);
        await env.PAYKV.delete('acc:' + login);
        await env.PAYKV.put('d:deletes:' + tsKey(), JSON.stringify({ id: a.id, at: Date.now() }));
        return J(req, { ok: true });
      }
      if (url.pathname === '/acc/reset') {
        if (!(await ipLimit(env, 'rlrst:' + ip, 5, 3600))) return J(req, { ok: false, error: 'too_many' }, 429);
        const a = JSON.parse(await env.PAYKV.get('acc:' + login) || 'null'); if (!a) return J(req, { ok: false, error: 'nouser' }, 404);
        await env.PAYKV.put('d:resets:' + tsKey(), JSON.stringify({ login, name: a.name, phone: a.phone, email: a.email, status: 'new', at: Date.now() }));
        await notify(env, 'Parol tiklash so\'rovi', line({ name: a.name, phone: a.phone, login }));
        return J(req, { ok: true });
      }
      return J(req, { ok: false }, 404);
    }

    if (url.pathname === '/db/add' && req.method === 'POST') {
      const b = await req.json().catch(() => ({})); const col = String(b.col || ''); if (!COLS[col]) return J(req, { ok: false, error: 'col' }, 400);
      const raw = JSON.stringify(b.doc || {}); if (raw.length > 1300000) return J(req, { ok: false, error: 'big' }, 413);
      const ip = req.headers.get('CF-Connecting-IP') || '', rk = 'rl2:' + ip, n = +(await env.PAYKV.get(rk) || 0); if (n >= 80) return J(req, { ok: false, error: 'too_many' }, 429); await env.PAYKV.put(rk, String(n + 1), { expirationTtl: 3600 });
      const doc = clean(b.doc || {}, 0); doc.at = Date.now(); if (col === 'ustalar' || col === 'leads' || col === 'orders') doc.status = col === 'ustalar' ? 'pending' : (doc.status || 'new');
      if (doc.img && String(doc.img).length > 3000) delete doc.img; if (b.doc && typeof b.doc.img === 'string' && IMG_RE.test(b.doc.img) && b.doc.img.length < 1200000) { const iid = 'i' + crypto.randomUUID().slice(0, 12); await env.PAYKV.put('img:' + iid, b.doc.img, { expirationTtl: 180 * 86400 }); doc.imgId = iid; }
      if (col === 'refs') { const ref = String(doc.ref || '').slice(0, 40), cid = String(doc.cid || '').slice(0, 40); if (!ref || !cid || ref === cid) return J(req, { ok: false, error: 'bad' }, 400);
        const rr = 'rlref:' + ip, rn = +(await env.PAYKV.get(rr) || 0); if (rn >= 2) return J(req, { ok: false, error: 'too_many' }, 429); await env.PAYKV.put(rr, String(rn + 1), { expirationTtl: 86400 }); /* bitta IP'dan kuniga 2 ta taklif — soxta referal ko'paytirishga qarshi */
        await env.PAYKV.put('rf:' + ref + ':' + cid, '1'); }
      const id = 'd:' + col + ':' + tsKey(); await env.PAYKV.put(id, JSON.stringify(doc));
      if (NOTE[col]) await notify(env, NOTE[col].replace(/^\S+ /, ''), line(doc) || '—');
      return J(req, { ok: true, id });
    }
    if (url.pathname === '/db/reviews') { const rs = (await listCol(env, 'reviews', 80)).filter(r => !r.hidden).map(r => ({ name: String(r.name || 'Mehmon').slice(0, 40), rating: Math.max(1, Math.min(5, +r.rating || 5)), text: String(r.text || '').slice(0, 600), at: r.at })); return J(req, { ok: true, items: rs }); }
    if (url.pathname === '/db/ustalar') { const rs = (await listCol(env, 'ustalar', 500)).filter(r => r.status === 'ok').map(r => ({ id: r._id, name: r.name, work: r.work, region: r.region, city: r.city, phone: r.phone, tg: r.tg, exp: r.exp, team: r.team, about: r.about, top: r.top || 0, at: r.at })); return J(req, { ok: true, items: rs }); }
    /* Boshqa saytlardagi ustalar (OLX) ro'yxati: KV 'ustalar_ext' kalitida, ixcham massiv [nom, ishlar, viloyat, shahar, olx yo'li] */
    if (url.pathname === '/db/ext/put' && req.method === 'POST') { const t = url.searchParams.get('t') || ''; if (!env.EXT_TOKEN || t !== env.EXT_TOKEN) return J(req, { ok: false }, 403); const txt = await req.text(); let a; try { a = JSON.parse(txt); } catch (e) { return J(req, { ok: false, error: 'json' }, 400); } if (!Array.isArray(a) || a.length < 50 || txt.length > 3000000) return J(req, { ok: false, error: 'size' }, 400); await env.PAYKV.put('ustalar_ext', JSON.stringify({ at: Date.now(), items: a })); return J(req, { ok: true, n: a.length }); }
    if (url.pathname === '/db/ext') { const v = await env.PAYKV.get('ustalar_ext'); return new Response(v || '{"at":0,"items":[]}', { headers: { ...cors(req), 'content-type': 'application/json', 'cache-control': 'public, max-age=1800' } }); }
    if (url.pathname === '/db/refcount') { const ref = String(url.searchParams.get('ref') || '').slice(0, 40); if (!ref) return J(req, { ok: false }); const ls = await env.PAYKV.list({ prefix: 'rf:' + ref + ':', limit: 500 }); return J(req, { ok: true, n: ls.keys.length }); }

    if (url.pathname === '/pay/chek' && req.method === 'POST') {
      const b = await req.json().catch(() => ({})); const img = String(b.img || ''), cid = String(b.cid || '').slice(0, 40);
      const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(img); /* to'liq tekshiruv: rasm emas — rad */
      if (!m || img.length > 1200000 || !cid) return J(req, { ok: false, error: 'bad' }, 400);
      const ip = req.headers.get('CF-Connecting-IP') || '', rk = 'rl:' + ip, n = +(await env.PAYKV.get(rk) || 0);
      if (n >= 12) return J(req, { ok: false, error: 'too_many' }, 429);
      await env.PAYKV.put(rk, String(n + 1), { expirationTtl: 3600 });
      const id = 'c' + crypto.randomUUID().replace(/-/g, '').slice(0, 15);
      const o = { id, cid, name: String(b.name || '').slice(0, 60), phone: String(b.phone || '').slice(0, 20), n: Math.max(1, Math.min(10, +b.n || 1)), at: Date.now(), status: 'wait' };
      await env.PAYKV.put('ord:' + id, JSON.stringify(o), { expirationTtl: 30 * 86400 });
      await env.PAYKV.put('img:' + id, img, { expirationTtl: 30 * 86400 });
      await notify(env, 'Yangi chek', line({ name: o.name, phone: o.phone }) + '\nAdmin sahifada tasdiqlang.');
      if (!env.BOT_TOKEN || !env.ADMIN_CHAT_ID) return J(req, { ok: true, id });
      const base = url.origin + '/pay/act?id=' + id;
      const okU = base + '&a=ok&s=' + await sign(env, id + '|ok'), noU = base + '&a=no&s=' + await sign(env, id + '|no');
      const bin = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)), fd = new FormData();
      fd.append('chat_id', String(env.ADMIN_CHAT_ID));
      fd.append('photo', new Blob([bin], { type: 'image/' + m[1] }), 'chek.' + (m[1] === 'jpeg' ? 'jpg' : m[1]));
      fd.append('caption', `🧾 Yangi chek (saytdan)\n👤 ${o.name || '—'}\n📞 ${o.phone || '—'}\n🏠 ${o.n} ta uy\n🆔 ${cid}`);
      fd.append('reply_markup', JSON.stringify({ inline_keyboard: [[{ text: '✅ Tasdiqlash', url: okU }, { text: '❌ Rad etish', url: noU }]] }));
      const tr = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendPhoto`, { method: 'POST', body: fd }).then(r => r.json()).catch(() => ({}));
      return J(req, { ok: true, id });
    }

    if (url.pathname === '/pay/act') {
      const id = String(url.searchParams.get('id') || '').slice(0, 20), a = url.searchParams.get('a') === 'ok' ? 'ok' : 'no';
      if (!env.BOT_TOKEN || url.searchParams.get('s') !== await sign(env, id + '|' + a)) return H('⛔ Havola noto\'g\'ri', false);
      const o = JSON.parse(await env.PAYKV.get('ord:' + id) || 'null'); if (!o) return H('Chek topilmadi (eskirgan)', false);
      o.status = a === 'ok' ? 'paid' : 'no'; o.doneAt = Date.now(); await env.PAYKV.put('ord:' + id, JSON.stringify(o), { expirationTtl: 30 * 86400 });
      return a === 'ok' ? H(`✅ Tasdiqlandi<br><small>${esc(o.name)} — Premium ochildi</small>`, true) : H(`❌ Rad etildi<br><small>${esc(o.name)}</small>`, false);
    }

    /* ===== Admin panel faqat alohida manzilda: panel.uychizma.workers.dev (kod bilan kirish, cookie) ===== */
    const PANEL = url.hostname.startsWith('panel.');
    const ck = PANEL ? (req.headers.get('Cookie') || '').match(/(?:^|;\s*)uca=([^;]+)/) : null; const okC = !!(ck && env.ADMIN_KEY && ck[1] === await sign({ BOT_TOKEN: env.ADMIN_KEY }, 'panel'));
    /* ===== Google bilan kirish: saytda egasi Google orqali kirgan bo'lsa, saytdagi "Admin panel" tugmasi shu yerni ochadi ===== */
    if (PANEL && url.pathname === '/glogin' && req.method === 'GET') {
      return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>UyChizma — admin</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(115deg,#061A55,#11358F);font:16px system-ui;color:#fff"><p id="m">Google akkaunt tekshirilmoqda…</p><script>
const OK=['https://uychzma.uz','https://www.uychzma.uz','https://afekis.github.io'];const m=document.getElementById('m');let done=false;
addEventListener('message',async e=>{ if(done||!OK.includes(e.origin)||!e.data||e.data.t!=='uc-tok'||typeof e.data.tok!=='string') return; done=true;
  try{ const r=await fetch('/admin/google',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tok:e.data.tok})}); const j=await r.json(); if(j.ok){ location.replace('/admin'); return; } m.textContent=j.error==='notowner'?'Bu Google akkaunt admin emas.':'Kirib bo\\'lmadi. Saytdan qayta urinib ko\\'ring.'; }catch(_){ m.textContent='Internet xatosi. Qayta urinib ko\\'ring.'; } });
const ping=()=>{ if(done||!opener) return; OK.forEach(o=>{ try{ opener.postMessage({t:'uc-ready'},o); }catch(_){} }); setTimeout(ping,400); }; ping();
setTimeout(()=>{ if(!done) m.innerHTML='Saytda Google bilan kiring, keyin hisobingiz oynasidagi «⚙️ Admin panel» tugmasini bosing. Yoki <a style="color:#9fd" href="/">kod bilan kiring</a>.'; },6000);
</script>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    }
    if (PANEL && url.pathname === '/admin/google' && req.method === 'POST') {
      const ip = req.headers.get('CF-Connecting-IP') || ''; if (!(await ipLimit(env, 'rlgadm:' + ip, 20, 3600))) return J(req, { ok: false, error: 'limit' }, 429);
      let b = {}; try { b = await req.json(); } catch (_) { }
      const tok = String(b.tok || ''); if (tok.length < 100 || tok.length > 4000) return J(req, { ok: false, error: 'bad' }, 400);
      const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=AIzaSyC9zJhKMXVnMd-wB72hcWkF-2sG4phnlto', { method: 'POST', headers: { 'content-type': 'application/json', 'Referer': 'https://uychzma.uz/' }, body: JSON.stringify({ idToken: tok }) });
      const j = r.ok ? await r.json() : null; const u = j && j.users && j.users[0];
      const OWN = ['amirhonjumanyozv@gmail.com', 'macbookmmacbook@gmail.com'];
      const email = u && String(u.email || '').toLowerCase(); const google = u && (u.providerUserInfo || []).some(p => p.providerId === 'google.com');
      if (!u) return J(req, { ok: false, error: 'bad' }, 401);
      if (!OWN.includes(email) || !(u.emailVerified || google)) return J(req, { ok: false, error: 'notowner' }, 403);
      return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json', 'Set-Cookie': `uca=${await sign({ BOT_TOKEN: env.ADMIN_KEY }, 'panel')}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict` } });
    }
    if (PANEL && (url.pathname === '/' || url.pathname === '/login')) {
      if (url.pathname === '/login' && req.method === 'POST') {
        const ip = req.headers.get('CF-Connecting-IP') || ''; if (!(await ipLimit(env, 'rladm:' + ip, 8, 3600))) return H('Juda ko\'p urinish. 1 soatdan keyin qayta urinib ko\'ring.', false);
        const f = await req.formData(); const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('uychizma-admin:' + String(f.get('code') || '').trim())))].map(x => x.toString(16).padStart(2, '0')).join('');
        if (h !== '182217fabbb6ecdaa667c8b6625cfa7be651fe3f76de042c6f7396d4fcf2bbdf') return new Response(loginPage("Kod noto'g'ri."), { status: 401, headers: { 'content-type': 'text/html; charset=utf-8' } });
        return new Response(null, { status: 303, headers: { 'Location': '/admin', 'Set-Cookie': `uca=${await sign({ BOT_TOKEN: env.ADMIN_KEY }, 'panel')}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict` } });
      }
      if (okC) return Response.redirect(url.origin + '/admin', 303);
      return new Response(loginPage(''), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    }
    if (PANEL && url.pathname === '/logout') return new Response(null, { status: 303, headers: { 'Location': '/', 'Set-Cookie': 'uca=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict' } });
    if (!PANEL && (url.pathname === '/admin' || url.pathname === '/admin/act')) return Response.redirect('https://panel.uychizma.workers.dev/', 302);
    /* Admin sahifasi: /admin?k=ADMIN_KEY — cheklar ro'yxati, ✅/❌ */
    if (url.pathname === '/admin' || url.pathname === '/admin/act') {
      if (!env.ADMIN_KEY || !(okC || url.searchParams.get('k') === env.ADMIN_KEY)) return PANEL ? Response.redirect(url.origin + '/', 303) : H('⛔ Ruxsat yo\'q', false);
      const k = okC ? '' : encodeURIComponent(env.ADMIN_KEY); /* cookie bilan kirilganda kalit havolalarda ko'rinmaydi */
      const tab = url.searchParams.get('t') || 'chek';
      if (url.pathname === '/admin/act' && req.method === 'POST' && url.searchParams.get('t')) {
        const f = await req.formData(); const id = String(f.get('id') || ''), a = String(f.get('a') || '');
        if (/^d:resets:/.test(id)) { const o = JSON.parse(await env.PAYKV.get(id) || 'null'); if (o) { if (a === 'del') await env.PAYKV.delete(id); else if (a === 'newpass') { const acc = JSON.parse(await env.PAYKV.get('acc:' + o.login) || 'null'); if (acc) { const np = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)); acc.salt = crypto.randomUUID(); acc.hash = await pwHash(np, acc.salt); await env.PAYKV.put('acc:' + o.login, JSON.stringify(acc)); o.status = 'done'; o.newPass = np; await env.PAYKV.put(id, JSON.stringify(o), { expirationTtl: 7 * 86400 }); } } } return Response.redirect(url.origin + '/admin?k=' + k + '&t=resets', 303); }
        if (/^d:(ustalar|leads|orders|reviews):/.test(id)) { const o = JSON.parse(await env.PAYKV.get(id) || 'null'); if (o) { if (a === 'del') await env.PAYKV.delete(id); else { if (a === 'hide') o.hidden = !o.hidden; else o.status = a === 'ok' ? 'ok' : a === 'no' ? 'no' : a === 'done' ? 'done' : o.status; await env.PAYKV.put(id, JSON.stringify(o)); } } }
        return Response.redirect(url.origin + '/admin?k=' + k + '&t=' + encodeURIComponent(tab), 303);
      }
      const NAV = `<nav><a href="/logout">🚪 Chiqish</a>${[['chek', '🧾 Cheklar'], ...Object.entries(COLS).filter(([c]) => c !== 'refs')].map(([c, t]) => `<a href="/admin?k=${k}&t=${c}" ${c === tab ? 'class="on"' : ''}>${t}</a>`).join('')}</nav>`;
      const STYLE = `<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex"><style>body{font:15px system-ui;margin:0;background:#F3F6FB;color:#0E1626}h1{font-size:20px;margin:0;padding:14px 16px;background:#061A55;color:#fff}nav{display:flex;gap:6px;overflow:auto;padding:10px 12px;background:#0A2672}nav a{flex:none;color:#fff;text-decoration:none;padding:7px 12px;border-radius:99px;background:rgba(255,255,255,.12);font-weight:600;font-size:14px}nav a.on{background:#fff;color:#0A2672}.w{padding:12px;display:grid;gap:12px;max-width:820px;margin:0 auto}.c{background:#fff;border:1px solid #D6DEEA;border-radius:14px;padding:10px;display:flex;gap:12px}.c img{width:120px;height:160px;object-fit:cover;border-radius:10px;background:#eee}.i{display:grid;gap:4px;flex:1;word-break:break-word}form{display:flex;gap:8px;margin-top:6px;flex-wrap:wrap}button{flex:1;border:0;border-radius:10px;padding:10px;font:inherit;font-weight:700;cursor:pointer;background:#E6EDF8}.ok{background:#1F7A4D;color:#fff}.no{background:#FDECEC;color:#C62828}small{color:#566275}</style>`;
      if (tab !== 'chek' && COLS[tab]) {
        const rows = await listCol(env, tab, 300); const fmtT = t => t ? new Date(t + 5 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') : '';
        const cards = await Promise.all(rows.map(async r => { const img = r.imgId ? await env.PAYKV.get('img:' + r.imgId) || '' : ''; const skip = ['_id', 'at', 'imgId'];
          const body = Object.entries(r).filter(([kk, v]) => !skip.includes(kk) && v !== '' && v != null).map(([kk, v]) => `<div><small>${esc(kk)}:</small> ${(kk === 'link' || kk === 'project') && safeUrl(v) ? `<a href="${esc(safeUrl(v))}" target="_blank" rel="noopener noreferrer">ochish</a>` : esc(typeof v === 'object' ? JSON.stringify(v) : String(v))}</div>`).join('');
          const acts = tab === 'ustalar' ? `<button name="a" value="ok" class="ok">✅ Ro'yxatga qo'shish</button><button name="a" value="no" class="no">❌ Rad etish</button>` : tab === 'reviews' ? `<button name="a" value="hide">${r.hidden ? '👁 Ko\'rsatish' : '🙈 Yashirish'}</button><button name="a" value="del" class="no">🗑 O'chirish</button>` : tab === 'resets' ? (r.status === 'done' ? `<button name="a" value="del" class="no">🗑 O'chirish</button>` : `<button name="a" value="newpass" class="ok">🔑 Yangi parol berish</button><button name="a" value="del" class="no">🗑 O'chirish</button>`) : (tab === 'leads' || tab === 'orders') ? `<button name="a" value="done" class="ok">✅ Bajarildi</button><button name="a" value="del" class="no">🗑 O'chirish</button>` : '';
          return `<div class="c">${img ? `<a href="${img}" target="_blank"><img src="${img}" alt=""></a>` : ''}<div class="i"><small>${fmtT(r.at)}</small>${body}${acts ? `<form method="post" action="/admin/act?k=${k}&t=${tab}"><input type="hidden" name="id" value="${esc(r._id)}">${acts}</form>` : ''}</div></div>`; }));
        return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>UyChizma — admin</title>${STYLE}<h1>⚙️ UyChizma admin — ${COLS[tab]} (${rows.length})</h1>${NAV}<div class="w">${cards.join('') || '<p>Hozircha yo\'q.</p>'}</div>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
      }
      if (url.pathname === '/admin/act' && req.method === 'POST') {
        const f = await req.formData(); const id = String(f.get('id') || '').slice(0, 20), a = f.get('a') === 'ok' ? 'paid' : 'no';
        const o = JSON.parse(await env.PAYKV.get('ord:' + id) || 'null'); if (o) { o.status = a; o.doneAt = Date.now(); await env.PAYKV.put('ord:' + id, JSON.stringify(o), { expirationTtl: 30 * 86400 }); }
        return Response.redirect(url.origin + '/admin?k=' + k, 303);
      }
      const ls = await env.PAYKV.list({ prefix: 'ord:', limit: 200 }); const rows = [];
      for (const x of ls.keys) { const o = JSON.parse(await env.PAYKV.get(x.name) || 'null'); if (o && o.id && o.id[0] === 'c') rows.push(o); }
      rows.sort((a, b) => (a.status === 'wait' ? 0 : 1) - (b.status === 'wait' ? 0 : 1) || b.at - a.at);
      const cards = await Promise.all(rows.slice(0, 60).map(async o => { const img = await env.PAYKV.get('img:' + o.id) || '';
        const st = o.status === 'wait' ? '<b style="color:#B26A00">⏳ Kutilmoqda</b>' : o.status === 'paid' ? '<b style="color:#1F7A4D">✅ Tasdiqlangan</b>' : '<b style="color:#C62828">❌ Rad etilgan</b>';
        return `<div class="c">${img ? `<a href="${img}" target="_blank"><img src="${img}" alt="chek"></a>` : ''}<div class="i"><div>${st}</div><div>👤 ${esc(o.name) || '—'}</div><div>📞 ${esc(o.phone) || '—'}</div><div>🏠 ${o.n} ta uy · ${new Date(o.at + 5 * 3600e3).toISOString().slice(0, 16).replace('T', ' ')}</div>
          <form method="post" action="/admin/act?k=${k}"><input type="hidden" name="id" value="${o.id}"><button name="a" value="ok" class="ok">✅ Tasdiqlash</button><button name="a" value="no" class="no">❌ Rad etish</button></form></div></div>`; }));
      return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>UyChizma — cheklar</title>${STYLE}<h1>🧾 Cheklar (${rows.filter(r => r.status === 'wait').length} ta kutilmoqda)</h1>${NAV}<div class="w">${cards.join('') || '<p>Hozircha chek yo\'q.</p>'}</div>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    }

    if (url.pathname === '/pay/st') {
      const o = JSON.parse(await env.PAYKV.get('ord:' + String(url.searchParams.get('id') || '').slice(0, 20)) || 'null');
      return J(req, o ? { ok: true, status: o.status } : { ok: false, status: 'none' });
    }
    return new Response('UyChizma chek xizmati ishlayapti' + (env.BOT_TOKEN ? '' : ' (BOT_TOKEN hali qo\'yilmagan)') + (env.ADMIN_CHAT_ID ? '' : ' (ADMIN_CHAT_ID yo\'q)'), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
};
