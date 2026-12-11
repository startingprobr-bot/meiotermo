require('dotenv').config();
const express = require('express');
const cookieSession = require('cookie-session');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');
const webpush = require('web-push');
const { pool, ensureDatabase, migrate, seedFamily, getSetting, setSetting } = require('./db');
const ai = require('./ai');
const nfce = require('./nfce');

const app = express();
const prod = process.env.NODE_ENV === 'production';
if (prod && !process.env.SESSION_SECRET) { console.error('SESSION_SECRET não configurado.'); process.exit(1); }
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
  if (prod) res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
});
app.use(express.json({ limit: '20mb' })); // fotos da nota (até 6) chegam aqui já reduzidas pelo celular
app.use(cookieSession({ name: 'mt', keys: [process.env.SESSION_SECRET || 'dev-secret'], maxAge: 365 * 864e5, httpOnly: true, sameSite: 'lax', secure: prod }));

const wrap = (fn) => (req, res) => fn(req, res).catch(e => {
  if (e.status) return res.status(e.status).json({ error: e.message });
  console.error(e); res.status(500).json({ error: 'Algo deu errado. Tente de novo.' });
});
const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });
const auth = (req, res, next) => req.session?.mid ? next() : res.status(401).json({ error: 'Entre de novo' });
const me = async (req) => {
  const [[m]] = await pool.query('SELECT * FROM members WHERE id=?', [req.session.mid]);
  if (!m) throw bad('Entre de novo', 401);
  return m;
};

// Tentativas de senha: no máximo 8 por minuto por IP
const tries = new Map();
const tooMany = (k) => { const t = (tries.get(k) || []).filter(x => Date.now() - x < 60000); tries.set(k, t); return t.length >= 8; };
const failed = (k) => tries.get(k).push(Date.now());

const STYLES = ['poupador', 'equilibrado', 'vivedor'];
const COLORS = ['#B8A9F5', '#F7B9C4', '#9FD8C3', '#F9D58E', '#A9D3F5', '#F5C2A0'];
const ymd = (d) => d.toISOString().slice(0, 10);
const today = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); // horário de Brasília
const money = (v) => Math.round((+String(v).replace(',', '.') || 0) * 100) / 100;
const brl = (n) => 'R$ ' + (+n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function memberInput(b) {
  const name = String(b.name || '').trim().slice(0, 40), email = String(b.email || '').trim().toLowerCase();
  if (!name) throw bad('Como você se chama?');
  if (!/^\S+@\S+\.\S+$/.test(email)) throw bad('E-mail inválido');
  if (String(b.password || '').length < 6) throw bad('Senha com pelo menos 6 caracteres');
  return { name, email, hash: bcrypt.hashSync(String(b.password), 10), style: STYLES.includes(b.style) ? b.style : 'equilibrado',
    emoji: String(b.emoji || '🙂').slice(0, 8) };
}
async function addMember(fid, m) {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM members WHERE family_id=?', [fid]);
  const [r] = await pool.query('INSERT INTO members (family_id,name,email,password_hash,emoji,color,style) VALUES (?,?,?,?,?,?,?)',
    [fid, m.name, m.email, m.hash, m.emoji, COLORS[n % COLORS.length], m.style]);
  return r.insertId;
}
const emailTaken = async (email) => (await pool.query('SELECT 1 FROM members WHERE email=?', [email]))[0].length > 0;

// ---- Entrar / criar família / entrar na família ----
app.post('/api/auth/register', wrap(async (req, res) => {
  const m = memberInput(req.body);
  if (await emailTaken(m.email)) throw bad('Este e-mail já tem conta. Use "Entrar".', 409);
  let code;
  do code = crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
  while ((await pool.query('SELECT 1 FROM families WHERE invite_code=?', [code]))[0].length);
  const [f] = await pool.query('INSERT INTO families (name,invite_code) VALUES (?,?)', [String(req.body.family || `Família de ${m.name}`).slice(0, 80), code]);
  await seedFamily(f.insertId);
  req.session = { mid: await addMember(f.insertId, m), fid: f.insertId };
  res.json({ ok: true });
}));
app.post('/api/auth/join', wrap(async (req, res) => {
  const [[f]] = await pool.query('SELECT id FROM families WHERE invite_code=?', [String(req.body.code || '').trim().toUpperCase()]);
  if (!f) throw bad('Código da família não encontrado');
  const m = memberInput(req.body);
  if (await emailTaken(m.email)) throw bad('Este e-mail já tem conta. Use "Entrar".', 409);
  const mid = await addMember(f.id, m);
  // "Família de Bruno" vira "Bruno & Carol" quando o segundo entra
  const [[first]] = await pool.query('SELECT name FROM members WHERE family_id=? AND id<>? ORDER BY id LIMIT 1', [f.id, mid]);
  if (first) await pool.query("UPDATE families SET name=? WHERE id=? AND name LIKE 'Família de %'", [`${first.name} & ${m.name}`, f.id]);
  req.session = { mid, fid: f.id };
  notifyOthers(f.id, mid, `${m.emoji} ${m.name} entrou na família! Agora vocês cuidam do dinheiro juntos 💜`, null).catch(console.error);
  res.json({ ok: true });
}));
app.post('/api/auth/login', wrap(async (req, res) => {
  const k = req.ip;
  if (tooMany(k)) throw bad('Muitas tentativas. Espere 1 minuto.', 429);
  const [[m]] = await pool.query('SELECT id,family_id,password_hash FROM members WHERE email=?', [String(req.body.email || '').trim().toLowerCase()]);
  if (!m || !bcrypt.compareSync(String(req.body.password || ''), m.password_hash)) { failed(k); throw bad('E-mail ou senha não conferem', 401); }
  req.session = { mid: m.id, fid: m.family_id };
  res.json({ ok: true });
}));
app.post('/api/auth/logout', (req, res) => { req.session = null; res.json({ ok: true }); });

// ---- Senha ----
// Trocar a própria senha (sabendo a atual)
app.put('/api/me/password', auth, wrap(async (req, res) => {
  const k = 'pw' + req.session.mid;
  if (tooMany(k)) throw bad('Muitas tentativas. Espere 1 minuto.', 429);
  const [[m]] = await pool.query('SELECT password_hash FROM members WHERE id=?', [req.session.mid]);
  if (!bcrypt.compareSync(String(req.body.current || ''), m.password_hash)) { failed(k); throw bad('A senha atual não confere'); }
  if (String(req.body.next || '').length < 6) throw bad('A nova senha precisa de pelo menos 6 caracteres');
  await pool.query('UPDATE members SET password_hash=? WHERE id=?', [bcrypt.hashSync(String(req.body.next), 10), req.session.mid]);
  res.json({ ok: true });
}));
// Esqueceu a senha: alguém da mesma família gera um código de 6 números que vale 30 minutos (não precisa de e-mail)
app.post('/api/family/reset-code', auth, wrap(async (req, res) => {
  const [[m]] = await pool.query('SELECT id FROM members WHERE id=? AND family_id=?', [+req.body.member_id || 0, req.session.fid]);
  if (!m) throw bad('Pessoa não encontrada na família', 404);
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
  await pool.query('UPDATE members SET reset_hash=?, reset_exp=DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE) WHERE id=?', [bcrypt.hashSync(code, 8), m.id]);
  res.json({ code });
}));
app.post('/api/auth/reset', wrap(async (req, res) => {
  const k = req.ip;
  if (tooMany(k)) throw bad('Muitas tentativas. Espere 1 minuto.', 429);
  const [[m]] = await pool.query('SELECT id,family_id,reset_hash FROM members WHERE email=? AND reset_exp > UTC_TIMESTAMP()', [String(req.body.email || '').trim().toLowerCase()]);
  if (!m || !m.reset_hash || !bcrypt.compareSync(String(req.body.code || '').trim(), m.reset_hash)) { failed(k); throw bad('E-mail ou código não conferem (ou o código passou de 30 minutos)', 401); }
  if (String(req.body.password || '').length < 6) throw bad('A nova senha precisa de pelo menos 6 caracteres');
  await pool.query('UPDATE members SET password_hash=?, reset_hash=NULL, reset_exp=NULL WHERE id=?', [bcrypt.hashSync(String(req.body.password), 10), m.id]);
  req.session = { mid: m.id, fid: m.family_id };
  res.json({ ok: true });
}));

// ---- Dados da família ----
app.get('/api/me', auth, wrap(async (req, res) => {
  const m = await me(req), fid = m.family_id;
  const [[family]] = await pool.query('SELECT id,name,invite_code,pct_essencial,pct_guardar,pct_viver,COALESCE(about,\'\') about,extras FROM families WHERE id=?', [fid]);
  family.extras = parseExtras(family.extras);
  const [members] = await pool.query('SELECT id,name,emoji,color,style FROM members WHERE family_id=? ORDER BY id', [fid]);
  const accounts = await accountsOf(fid);
  const [categories] = await pool.query('SELECT id,name,emoji,kind,box FROM categories WHERE family_id=? AND active=1 ORDER BY sort,id', [fid]);
  // quantas perguntas do briefing a pessoa já respondeu (só o número; o conteúdo fica em /api/brief)
  const [[br]] = await pool.query('SELECT answers FROM briefs WHERE member_id=?', [m.id]);
  res.json({ me: { id: m.id, name: m.name, emoji: m.emoji, color: m.color, style: m.style, about: m.about || '', email: m.email,
    brief: Object.keys(parseJSON(br?.answers)).length },
    family, members, accounts, categories, ai: ai.enabled(), vapid: await getSetting('vapid_public') });
}));
app.put('/api/me', auth, wrap(async (req, res) => {
  const b = req.body, m = await me(req);
  await pool.query('UPDATE members SET name=?,emoji=?,color=?,style=?,about=? WHERE id=?', [
    String(b.name || m.name).trim().slice(0, 40) || m.name, String(b.emoji || m.emoji).slice(0, 8),
    /^#[0-9a-f]{6}$/i.test(b.color || '') ? b.color : m.color, STYLES.includes(b.style) ? b.style : m.style,
    b.about === undefined ? m.about : String(b.about).slice(0, 500), m.id]);
  res.json({ ok: true });
}));
app.put('/api/family', auth, wrap(async (req, res) => {
  if (req.body.about !== undefined) {
    await pool.query('UPDATE families SET about=? WHERE id=?', [String(req.body.about).slice(0, 1500), req.session.fid]);
    if (req.body.pct_essencial === undefined) return res.json({ ok: true });
  }
  const fid = req.session.fid, pct = (v) => Math.max(0, Math.min(100, Math.round(+v || 0)));
  const p = ['pct_essencial', 'pct_guardar', 'pct_viver'].map(k => pct(req.body[k]));
  const [[f]] = await pool.query('SELECT extras FROM families WHERE id=?', [fid]);
  const old = parseExtras(f.extras);
  // caixinhas incluídas pela família (dízimo, doação...)
  const ex = (Array.isArray(req.body.extras) ? req.body.extras : old).slice(0, 6)
    .map((x) => { const was = old.find(o => o.k === x.k);
      return { k: was ? x.k : 'x' + crypto.randomBytes(3).toString('hex'),
        n: (String(x.n || '').trim() || was?.n || '').slice(0, 30), e: String(x.e || '').trim().slice(0, 40) || 'h:Favourite', pct: pct(x.pct) }; })
    .filter(x => x.n);
  if (p[0] + p[1] + p[2] + ex.reduce((a, x) => a + x.pct, 0) !== 100) throw bad('As caixinhas precisam somar 100%');
  for (const x of ex) if (!old.some(o => o.k === x.k)) // caixinha nova já ganha sua categoria
    await pool.query('INSERT INTO categories (family_id,name,emoji,kind,box,sort) VALUES (?,?,?,?,?,50)', [fid, x.n, x.e, 'out', x.k]);
  for (const x of ex) { const o = old.find(y => y.k === x.k); // renomeou ou trocou o emoji: a categoria-irmã acompanha
    if (o && (o.n !== x.n || o.e !== x.e)) await pool.query('UPDATE categories SET name=?,emoji=? WHERE family_id=? AND box=? AND name=?', [x.n, x.e, fid, x.k, o.n]); }
  for (const o of old) if (!ex.some(x => x.k === o.k))
    await pool.query("UPDATE categories SET box='essencial' WHERE family_id=? AND box=?", [fid, o.k]);
  await pool.query('UPDATE families SET pct_essencial=?,pct_guardar=?,pct_viver=?,extras=? WHERE id=?', [...p, JSON.stringify(ex), fid]);
  res.json({ ok: true, extras: ex });
}));
function parseExtras(s) { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } }
app.post('/api/categories', auth, wrap(async (req, res) => {
  const { name, emoji, kind, box } = req.body;
  if (!String(name || '').trim()) throw bad('Dê um nome');
  const [[f]] = await pool.query('SELECT extras FROM families WHERE id=?', [req.session.fid]);
  const keys = ['essencial', 'guardar', 'viver', ...parseExtras(f.extras).map(x => x.k)];
  const [r] = await pool.query('INSERT INTO categories (family_id,name,emoji,kind,box,sort) VALUES (?,?,?,?,?,99)', [req.session.fid,
    String(name).trim().slice(0, 40), String(emoji || '🏷️').slice(0, 40), kind === 'in' ? 'in' : 'out',
    kind === 'in' ? null : (keys.includes(box) ? box : 'essencial')]);
  res.json({ id: r.insertId });
}));
app.post('/api/accounts', auth, wrap(async (req, res) => {
  if (!String(req.body.name || '').trim()) throw bad('Dê um nome');
  const [r] = await pool.query('INSERT INTO accounts (family_id,name,emoji,initial,sort) VALUES (?,?,?,?,99)', [req.session.fid, String(req.body.name).trim().slice(0, 40), String(req.body.emoji || '💳').slice(0, 40), money(req.body.initial)]);
  res.json({ id: r.insertId });
}));
// "Quanto vocês têm hoje?": define o saldo inicial de várias contas de uma vez
app.put('/api/accounts/initial', auth, wrap(async (req, res) => {
  for (const a of (Array.isArray(req.body.accounts) ? req.body.accounts : []).slice(0, 50))
    // "balance" = quanto tem hoje: o saldo inicial vira o que falta para chegar nesse valor
    if (a.balance != null) await pool.query(`UPDATE accounts SET initial=? - COALESCE((SELECT SUM(IF(t.type='in',t.amount,-t.amount)) FROM txs t WHERE t.account_id=accounts.id AND t.paid=1),0)
      WHERE id=? AND family_id=?`, [money(a.balance), +a.id, req.session.fid]);
    else await pool.query('UPDATE accounts SET initial=? WHERE id=? AND family_id=?', [money(a.initial), +a.id, req.session.fid]);
  res.json({ ok: true });
}));
app.put('/api/:kind(categories|accounts)/:id', auth, wrap(async (req, res) => {
  const fid = req.session.fid, name = String(req.body.name || '').trim().slice(0, 40), emoji = String(req.body.emoji || '').trim().slice(0, 40);
  if (!name) throw bad('Dê um nome');
  if (req.params.kind === 'accounts') {
    await pool.query('UPDATE accounts SET name=?,emoji=?,initial=IF(? IS NULL,initial,?) WHERE id=? AND family_id=?',
      [name, emoji || '💳', req.body.initial ?? null, money(req.body.initial), req.params.id, fid]);
  } else {
    const [[f]] = await pool.query('SELECT extras FROM families WHERE id=?', [fid]);
    const keys = ['essencial', 'guardar', 'viver', ...parseExtras(f.extras).map(x => x.k)];
    // box só muda em categoria de saída e se for uma caixinha que existe
    const box = keys.includes(req.body.box) ? req.body.box : null;
    await pool.query("UPDATE categories SET name=?,emoji=?,box=IF(kind='out' AND ? IS NOT NULL,?,box) WHERE id=? AND family_id=?",
      [name, emoji || '🏷️', box, box, req.params.id, fid]);
  }
  res.json({ ok: true });
}));
app.delete('/api/:kind(categories|accounts)/:id', auth, wrap(async (req, res) => {
  await pool.query(`UPDATE ${req.params.kind} SET active=0 WHERE id=? AND family_id=?`, [req.params.id, req.session.fid]);
  res.json({ ok: true });
}));

// ---- Importar extrato do banco ----
// O arquivo (OFX ou CSV) é lido no próprio aparelho; aqui chegam só as linhas. Nada do arquivo é guardado.
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const GUESS_OUT = [
  ['mercado', /mercado|supermerc|atacad|atacarejo|tenda|assai|carrefour|padaria|\bpa(o|es)\b|hortifr|acougue|sacolao|feira/],
  ['lanche e delivery', /ifood|lanche|hot ?dog|pizza|sorvete|burger|restaurante|refeitorio|acai|delivery|lanchonete|cafeteria|churras/],
  ['transporte', /combust|gasolina|etanol|posto|uber|\b99\b|pedagio|estacionamento|\btag\b|sem parar|onibus|metro/],
  ['contas', /claro|vivo|\btim\b|internet|cemig|copel|enel|energia|\bluz\b|\bagua\b|sabesp|copasa|recarga|condomin/],
  ['saude', /farmacia|drogaria|drogasil|medic|dentista|hospital|exame|clinica|laborat/],
  ['cuidados', /cabelo|salao|manicure|barbearia|estetica|perfum|boticario|rocalle/],
  ['presentes', /presente|aniversario|\bbolo\b/],
  ['compras', /americanas|shopping|loja|roupa|calcado|chuteira|vestido|amazon|mercado ?livre|shein|magalu|utilidade/],
  ['casa', /aluguel|shopee|moveis|armario|ventilador|construcao|eletro/],
  ['educacao', /escola|faculdade|curso|livraria|material escolar/],
  ['guardar', /poupanca|aplicacao|investimento|\bcdb\b|tesouro/],
];
const GUESS_IN = [['salario', /salario|folha|proventos/], ['reembolso', /estorno|reembolso|devolucao/]];

// detail: devolve { category_id, source } e não cai em "Outros" quando não sabe (usado na sugestão ao digitar)
async function guessCategories(fid, rows, { detail = false } = {}) {
  const [cats] = await pool.query('SELECT id,name,kind FROM categories WHERE family_id=? AND active=1', [fid]);
  const [hist] = await pool.query('SELECT description d, category_id c FROM txs WHERE family_id=? AND category_id IS NOT NULL ORDER BY id DESC LIMIT 3000', [fid]);
  const seen = new Map(); for (const h of hist) { const k = norm(h.d); if (!seen.has(k)) seen.set(k, h.c); }
  const byName = (kind, n) => cats.find(c => c.kind === kind && norm(c.name) === n)?.id;
  const okKind = (c, kind) => cats.some(x => x.id === c && x.kind === kind);
  const unsure = [], src = [];
  const out = rows.map((r, i) => {
    const kind = r.amount >= 0 ? 'in' : 'out', d = norm(r.description);
    let c = seen.get(d); // 1) já lançaram algo com esse nome antes
    if (c && !okKind(c, kind)) c = null;
    if (!c && detail && d.length >= 4) // 1b) ao digitar: "pastel da feira" lembra de "pastel"
      for (const [k, v] of seen) if (k.length >= 4 && (d.startsWith(k) || k.startsWith(d)) && okKind(v, kind)) { c = v; break; }
    if (c) src[i] = 'memoria';
    if (!c && (c = cats.find(x => x.kind === kind && norm(x.name).length >= 4 && d.includes(norm(x.name)))?.id)) src[i] = 'nome'; // 2) nome da categoria aparece
    if (!c) for (const [n, re] of kind === 'in' ? GUESS_IN : GUESS_OUT) if (re.test(d) && (c = byName(kind, n))) { src[i] = 'palavra'; break; } // 3) palavras conhecidas
    if (!c) unsure.push({ i, d: r.description, kind });
    return c || (detail ? null : byName(kind, kind === 'in' ? 'extra' : 'outros') || null);
  });
  if (unsure.length && ai.enabled()) { // 4) o GPT ajuda com o que sobrou
    const names = await ai.categorize(unsure.slice(0, 150), cats).catch(() => ({}));
    for (const u of unsure) { const id = names[u.i] && cats.find(c => c.kind === u.kind && norm(c.name) === norm(names[u.i]))?.id; if (id) { out[u.i] = id; src[u.i] = 'ia'; } }
  }
  if (!detail) out.src = src; // de onde veio cada categoria: memoria | nome | palavra | ia (vazio = não soube, foi para Outros)
  return detail ? out.map((c, i) => ({ category_id: c, source: c ? src[i] : null })) : out;
}
// Sugestão de categoria enquanto a pessoa digita "O que foi?": memória da família primeiro, IA por último
app.post('/api/suggest', auth, wrap(async (req, res) => {
  const d = String(req.body.d || '').trim().slice(0, 120), kind = req.body.kind === 'in' ? 'in' : 'out';
  if (d.length < 3) return res.json({ category_id: null });
  const [r] = await guessCategories(req.session.fid, [{ description: d, amount: kind === 'in' ? 1 : -1 }], { detail: true });
  res.json(r);
}));
const cleanRows = (rows) => (Array.isArray(rows) ? rows : []).slice(0, 1500).map(r => ({
  date: /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : null, amount: money(r.amount),
  description: String(r.description || '').trim().slice(0, 120) || 'Sem descrição', ext: String(r.ext || '').slice(0, 200),
  category_id: +r.category_id || null, pending: r.pending === true,
})).filter(r => r.date && r.amount && !/^saldo\b/i.test(r.description)); // linhas de "saldo" do banco não são lançamentos
const extId = (r) => crypto.createHash('sha1').update(r.ext || `${r.date}|${r.amount}|${r.description}`).digest('hex').slice(0, 40);
async function existingExt(fid, ids) {
  if (!ids.length) return new Set();
  const [r] = await pool.query('SELECT ext_id FROM txs WHERE family_id=? AND ext_id IN (?)', [fid, ids]);
  return new Set(r.map(x => x.ext_id));
}
app.post('/api/import/preview', auth, wrap(async (req, res) => {
  const fid = req.session.fid, rows = cleanRows(req.body.rows);
  if (!rows.length) throw bad('Não achei lançamentos nesse arquivo');
  const cats = await guessCategories(fid, rows), ids = rows.map(extId), dup = await existingExt(fid, ids);
  res.json({ rows: rows.map((r, i) => ({ ...r, category_id: cats[i], source: cats.src[i] || null, dup: dup.has(ids[i]) })) });
}));
app.post('/api/import', auth, wrap(async (req, res) => {
  const fid = req.session.fid, m = await me(req), rows = cleanRows(req.body.rows);
  const [[acc]] = await pool.query('SELECT id,name FROM accounts WHERE id=? AND family_id=? AND active=1', [+req.body.account_id || 0, fid]);
  const [cats] = await pool.query('SELECT id FROM categories WHERE family_id=?', [fid]);
  const ok = new Set(cats.map(c => c.id)), ids = rows.map(extId), dup = await existingExt(fid, ids), t = today();
  const values = [];
  rows.forEach((r, i) => {
    if (dup.has(ids[i])) return; dup.add(ids[i]);
    values.push([fid, m.id, r.amount >= 0 ? 'in' : 'out', r.date, Math.abs(r.amount), r.description,
      ok.has(r.category_id) ? r.category_id : null, acc?.id || null, !r.pending && r.date <= t ? 1 : 0, ids[i]]);
  });
  if (values.length) {
    // fatura: cria o "envelope" que agrupa as compras na lista (cada compra segue com a sua categoria e caixinha)
    const b = req.body.bill && typeof req.body.bill === 'object' ? req.body.bill : null;
    if (b) {
      const due = /^\d{4}-\d{2}-\d{2}$/.test(b.due || '') ? b.due : values[0][3];
      const [x] = await pool.query('INSERT INTO bills (family_id,account_id,name,due,total) VALUES (?,?,?,?,?)',
        [fid, acc?.id || null, String(b.name || `Fatura ${acc?.name || 'do cartão'}`).trim().slice(0, 80), due, b.total ? money(b.total) : null]);
      values.forEach(v => v.push(x.insertId));
    } else values.forEach(v => v.push(null));
    await pool.query('INSERT INTO txs (family_id,member_id,type,date,amount,description,category_id,account_id,paid,ext_id,bill_id) VALUES ?', [values]);
    // fatura: o lançamento de valor único ("Cartão R$ 3.000") sai, as compras detalhadas entram no lugar
    const rep = (Array.isArray(req.body.replace_ids) ? req.body.replace_ids : []).map(Number).filter(Boolean).slice(0, 4);
    if (rep.length) {
      await pool.query('DELETE FROM advice WHERE tx_id IN (SELECT id FROM txs WHERE family_id=? AND id IN (?))', [fid, rep]);
      await pool.query('DELETE FROM txs WHERE family_id=? AND id IN (?) AND ext_id IS NULL', [fid, rep]);
    }
    await notifyOthers(fid, m.id, req.body.bill ? `${m.emoji} ${m.name} lançou a fatura${acc ? ' do ' + acc.name : ''}: ${values.length} compras`
      : `${m.emoji} ${m.name} importou ${values.length} lançamentos${acc ? ' de ' + acc.name : ''}`, null);
  }
  res.json({ added: values.length, skipped: rows.length - values.length });
}));

// ---- Mês: resumo, caixinhas e lançamentos ----
const TX_SELECT = `SELECT t.id,t.type,t.date,t.amount,t.description,t.paid,t.category_id,t.account_id,t.member_id,t.receipt_id,
  t.group_id,t.group_idx,t.group_total,c.name cat,c.emoji cat_emoji,c.box,a.name account,t.viver_part,t.open_end,t.bill_id,t.xfer,bl.name bill_name
  FROM txs t LEFT JOIN categories c ON c.id=t.category_id LEFT JOIN accounts a ON a.id=t.account_id LEFT JOIN bills bl ON bl.id=t.bill_id`;

// saldo de cada conta = saldo inicial + o que já foi pago/recebido nela
async function accountsOf(fid) {
  const [rows] = await pool.query(`SELECT a.id,a.name,a.emoji,a.initial,
    a.initial + COALESCE((SELECT SUM(IF(t.type='in',t.amount,-t.amount)) FROM txs t WHERE t.account_id=a.id AND t.paid=1),0) balance
    FROM accounts a WHERE a.family_id=? AND a.active=1 ORDER BY a.sort,a.id`, [fid]);
  return rows.map(r => ({ ...r, initial: +r.initial, balance: money(+r.balance) }));
}
async function monthData(fid, ym) {
  const first = `${ym}-01`, last = ymd(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)));
  const [[s]] = await pool.query(`SELECT
    COALESCE(SUM(CASE WHEN paid=1 THEN IF(type='in',amount,-amount) END),0) saldo,
    COALESCE(SUM(CASE WHEN date<=? THEN IF(type='in',amount,-amount) END),0) previsto,
    COALESCE(SUM(CASE WHEN date BETWEEN ? AND ? AND type='in' AND xfer IS NULL THEN amount END),0) entrou,
    COALESCE(SUM(CASE WHEN date BETWEEN ? AND ? AND type='out' AND xfer IS NULL THEN amount END),0) saiu,
    COALESCE(SUM(CASE WHEN paid=0 AND date<=? THEN 1 END),0) pendentes
    FROM txs WHERE family_id=?`, [last, first, last, first, last, today(), fid]);
  // saldo inicial das contas entra no saldo e no previsto (não conta como "entrou no mês")
  const [[ini]] = await pool.query('SELECT COALESCE(SUM(initial),0) v FROM accounts WHERE family_id=? AND active=1', [fid]);
  s.saldo = money(+s.saldo + +ini.v); s.previsto = money(+s.previsto + +ini.v);
  const [[f]] = await pool.query('SELECT pct_essencial,pct_guardar,pct_viver,extras FROM families WHERE id=?', [fid]);
  // a parte "viver" de uma compra (mimos da nota) sai da caixinha da categoria e entra no Viver
  const [used] = await pool.query(`SELECT c.box, SUM(t.amount - LEAST(COALESCE(t.viver_part,0), t.amount)) v, SUM(LEAST(COALESCE(t.viver_part,0), t.amount)) vv
    FROM txs t JOIN categories c ON c.id=t.category_id
    WHERE t.family_id=? AND t.type='out' AND t.date BETWEEN ? AND ? GROUP BY c.box`, [fid, first, last]);
  const u = Object.fromEntries(used.map(r => [r.box, +r.v]));
  u.viver = Math.round(((u.viver || 0) + used.reduce((a, r) => a + +r.vv, 0)) * 100) / 100;
  const boxes = {};
  for (const b of ['essencial', 'guardar', 'viver']) {
    const goal = Math.round(s.entrou * f['pct_' + b]) / 100;
    boxes[b] = { pct: f['pct_' + b], goal, used: u[b] || 0, left: Math.round((goal - (u[b] || 0)) * 100) / 100 };
  }
  for (const x of parseExtras(f.extras)) {
    const goal = Math.round(s.entrou * x.pct) / 100;
    boxes[x.k] = { name: x.n, emoji: x.e, pct: x.pct, goal, used: u[x.k] || 0, left: Math.round((goal - (u[x.k] || 0)) * 100) / 100 };
  }
  return { first, last, summary: s, boxes };
}

app.get('/api/month', auth, wrap(async (req, res) => {
  const ym = /^\d{4}-\d{2}$/.test(req.query.ym || '') ? req.query.ym : today().slice(0, 7);
  await extendOpen(req.session.fid);
  const d = await monthData(req.session.fid, ym);
  const [txs] = await pool.query(`${TX_SELECT} WHERE t.family_id=? AND t.date BETWEEN ? AND ? ORDER BY t.date DESC, t.id DESC`, [req.session.fid, d.first, d.last]);
  res.json({ ym, summary: d.summary, boxes: d.boxes, txs, accounts: await accountsOf(req.session.fid) });
}));
app.get('/api/pending', auth, wrap(async (req, res) => {
  const [txs] = await pool.query(`${TX_SELECT} WHERE t.family_id=? AND t.paid=0 ORDER BY t.date LIMIT 100`, [req.session.fid]);
  res.json({ txs });
}));
app.get('/api/search', auth, wrap(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ txs: [] });
  const [txs] = await pool.query(`${TX_SELECT} WHERE t.family_id=? AND (t.description LIKE ? OR c.name LIKE ?) ORDER BY t.date DESC LIMIT 60`,
    [req.session.fid, `%${q}%`, `%${q}%`]);
  res.json({ txs });
}));

// ---- Lançamentos ----
async function txInput(fid, b) {
  const amount = money(b.amount);
  if (amount <= 0) throw bad('Qual o valor?');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || '')) throw bad('Data inválida');
  const type = b.type === 'in' ? 'in' : 'out';
  const [[cat]] = await pool.query('SELECT id,name FROM categories WHERE id=? AND family_id=?', [b.category_id || 0, fid]);
  const [[acc]] = await pool.query('SELECT id FROM accounts WHERE id=? AND family_id=?', [b.account_id || 0, fid]);
  const description = String(b.description || '').trim().slice(0, 120) || cat?.name || (type === 'in' ? 'Entrada' : 'Saída');
  return { type, amount, date: b.date, description, category_id: cat?.id || null, account_id: acc?.id || null, paid: b.paid ? 1 : 0 };
}
function addMonths(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return ymd(new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))));
}

app.post('/api/tx', auth, wrap(async (req, res) => {
  const m = await me(req), fid = m.family_id, t = await txInput(fid, req.body);
  const rep = req.body.repeat || {};
  // "todo mês" sem fim: cria 12 meses e o servidor vai acrescentando (extendOpen)
  const open = rep.mode === 'monthly' && rep.open ? 1 : 0;
  const n = open ? 12 : rep.mode === 'monthly' ? Math.min(60, Math.max(2, +rep.n || 12)) : rep.mode === 'install' ? Math.min(60, Math.max(2, +rep.n || 2)) : 1;
  const group = n > 1 ? crypto.randomBytes(6).toString('hex') : null;
  let receiptId = null;
  let viver = null;
  if (req.body.receipt?.items?.length) {
    const r = req.body.receipt, conv = CONV[r.conv] !== undefined ? r.conv : 'meio';
    const [x] = await pool.query('INSERT INTO receipts (family_id,store,cnpj,total,items,conv) VALUES (?,?,?,?,?,?)',
      [fid, String(r.store || '').slice(0, 120), String(r.cnpj || '').replace(/\D/g, '').slice(0, 14) || null, money(r.total), JSON.stringify(r.items.slice(0, 200).map(({ fixed, ...i }) => i)), conv]);
    receiptId = x.insertId;
    viver = viverPart(r.items, conv, t.amount);
    // itens que a pessoa corrigiu na tela de conferência: o app aprende para as próximas notas
    for (const it of r.items.slice(0, 200).filter(i => i && i.fixed && ['essencial', 'conveniencia', 'mimo'].includes(i.kind)))
      await pool.query('INSERT INTO item_kinds (family_id,k,kind) VALUES (?,?,?) ON DUPLICATE KEY UPDATE kind=VALUES(kind)', [fid, ai.itemKey(it), it.kind]);
  }
  // parcelado divide o valor; mensal repete o mesmo valor
  const each = rep.mode === 'install' ? Math.round(t.amount / n * 100) / 100 : t.amount;
  let firstId;
  for (let i = 0; i < n; i++) {
    const amount = rep.mode === 'install' && i === n - 1 ? Math.round((t.amount - each * (n - 1)) * 100) / 100 : each;
    const [r] = await pool.query(`INSERT INTO txs (family_id,member_id,type,date,amount,description,category_id,account_id,paid,group_id,group_idx,group_total,receipt_id,viver_part,open_end)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [fid, m.id, t.type, addMonths(t.date, i), amount, t.description, t.category_id, t.account_id,
      i === 0 ? t.paid : 0, group, group ? i + 1 : null, group && !open ? n : null, i === 0 ? receiptId : null, i === 0 ? viver : null, open]);
    if (i === 0) firstId = r.insertId;
  }
  const [[cat]] = await pool.query('SELECT emoji FROM categories WHERE id=?', [t.category_id || 0]);
  const catEmoji = /^[hi]:/.test(cat?.emoji || '') ? '' : (cat?.emoji || ''); // ícone de linha não vai no texto do aviso
  notifyOthers(fid, m.id, `${m.emoji} ${m.name} lançou ${t.type === 'in' ? 'uma entrada' : ''} ${catEmoji} ${t.description} · ${brl(t.amount)}`.replace(/\s+/g, ' '), firstId)
    .catch(console.error);
  // diz em qual conta caiu e quanto ela tem agora (ou que ficou sem conta)
  const acc = t.account_id && t.paid ? (await accountsOf(fid)).find(a => a.id === t.account_id) : null;
  res.json({ id: firstId, account: acc ? { name: acc.name, balance: acc.balance } : null, noAccount: !t.account_id, unpaid: !t.paid });
}));

// Repetições sem fim: mantém sempre ~12 meses à frente, copiando o último da série
async function extendOpen(fid) {
  const horizon = addMonths(today(), 11);
  const [groups] = await pool.query(`SELECT t.* FROM txs t JOIN (SELECT group_id, MAX(group_idx) mx FROM txs
    WHERE family_id=? AND open_end=1 GROUP BY group_id) g ON g.group_id=t.group_id AND g.mx=t.group_idx WHERE t.date < ?`, [fid, horizon]);
  for (const last of groups) {
    const start = ymd(new Date(last.date));
    for (let i = 1, d = addMonths(start, 1); d <= addMonths(horizon, 1) && i <= 24; d = addMonths(start, ++i))
      await pool.query(`INSERT INTO txs (family_id,member_id,type,date,amount,description,category_id,account_id,paid,group_id,group_idx,open_end)
        VALUES (?,?,?,?,?,?,?,?,0,?,?,1)`, [fid, last.member_id, last.type, d, last.amount, last.description, last.category_id, last.account_id, last.group_id, last.group_idx + i]);
  }
}
// parar a série (apagou "esta e as próximas" ou apagou o último)
const stopOpen = (groupIds) => groupIds.length ? pool.query('UPDATE txs SET open_end=0 WHERE group_id IN (?)', [groupIds]) : null;

// Nota de mercado: mimos contam sempre no Viver; a conveniência conta conforme a escolha (nada, metade ou tudo)
const CONV = { essencial: 0, meio: 0.5, viver: 1 };
function viverPart(items, conv, amount) {
  let mimo = 0, conven = 0;
  for (const i of items || []) { const p = +i.price || 0; if (i.kind === 'mimo') mimo += p; else if (i.kind === 'conveniencia') conven += p; }
  const v = Math.round((mimo + conven * (CONV[conv] ?? 0.5)) * 100) / 100;
  return v > 0 ? Math.min(v, +amount || v) : null;
}
// trocar depois como a conveniência dessa nota conta
app.patch('/api/tx/:id/split', auth, wrap(async (req, res) => {
  const t = await ownTx(req);
  if (!t.receipt_id) throw bad('Esse lançamento não tem nota');
  const conv = CONV[req.body.conv] !== undefined ? req.body.conv : 'meio';
  const [[r]] = await pool.query('SELECT items FROM receipts WHERE id=?', [t.receipt_id]);
  const v = viverPart(JSON.parse(r.items), conv, t.amount);
  await pool.query('UPDATE receipts SET conv=? WHERE id=?', [conv, t.receipt_id]);
  await pool.query('UPDATE txs SET viver_part=? WHERE id=?', [v, t.id]);
  res.json({ viver_part: v, conv });
}));
// corrigir a classificação de um item da nota (essencial | conveniencia | mimo)
app.patch('/api/tx/:id/item', auth, wrap(async (req, res) => {
  const t = await ownTx(req);
  if (!t.receipt_id) throw bad('Esse lançamento não tem nota');
  const { k, kind } = req.body;
  if (!['essencial', 'conveniencia', 'mimo'].includes(kind)) throw bad('Classificação inválida');
  const [[r]] = await pool.query('SELECT items,conv FROM receipts WHERE id=?', [t.receipt_id]);
  const items = JSON.parse(r.items);
  if (!items[k]) throw bad('Item não encontrado');
  items[k].kind = kind;
  // a família ensinou: o mesmo produto (código de barras ou nome) já vem assim nas próximas notas
  await pool.query('INSERT INTO item_kinds (family_id,k,kind) VALUES (?,?,?) ON DUPLICATE KEY UPDATE kind=VALUES(kind)', [t.family_id ?? req.session.fid, ai.itemKey(items[k]), kind]);
  const v = viverPart(items, r.conv || 'meio', t.amount);
  await pool.query('UPDATE receipts SET items=? WHERE id=?', [JSON.stringify(items), t.receipt_id]);
  await pool.query('UPDATE txs SET viver_part=? WHERE id=?', [v, t.id]);
  res.json({ viver_part: v });
}));
async function ownTx(req) {
  const [[t]] = await pool.query(`${TX_SELECT} WHERE t.id=? AND t.family_id=?`, [req.params.id, req.session.fid]);
  if (!t) throw bad('Lançamento não encontrado', 404);
  return t;
}
app.get('/api/tx/:id', auth, wrap(async (req, res) => {
  const t = await ownTx(req);
  if (t.receipt_id) {
    const [[r]] = await pool.query('SELECT store,total,items,conv FROM receipts WHERE id=?', [t.receipt_id]);
    if (r) t.receipt = { store: r.store, total: r.total, items: JSON.parse(r.items), conv: r.conv || 'essencial' };
  }
  if (t.xfer) { // transferência: as duas contas (de onde saiu e para onde foi)
    const [px] = await pool.query('SELECT type,account_id FROM txs WHERE family_id=? AND xfer=?', [req.session.fid, t.xfer]);
    t.xfer_from = px.find(p => p.type === 'out')?.account_id || null;
    t.xfer_to = px.find(p => p.type === 'in')?.account_id || null;
  }
  const [[a]] = await pool.query('SELECT body FROM advice WHERE tx_id=? AND member_id=?', [t.id, req.session.mid]);
  t.advice = a ? JSON.parse(a.body) : null;
  if (t.advice) t.advice.rating = await myRating(t.id, req.session.mid);
  res.json(t);
}));
app.put('/api/tx/:id', auth, wrap(async (req, res) => {
  const old = await ownTx(req);
  if (old.xfer) throw bad('Transferência se edita pela tela de transferência');
  const t = await txInput(req.session.fid, req.body);
  const sql = 'UPDATE txs SET type=?,amount=?,description=?,category_id=?,account_id=? WHERE ';
  const vals = [t.type, t.amount, t.description, t.category_id, t.account_id];
  if (req.body.scope === 'next' && old.group_id) await pool.query(sql + 'group_id=? AND group_idx>?', [...vals, old.group_id, old.group_idx]);
  await pool.query('UPDATE txs SET type=?,amount=?,description=?,category_id=?,account_id=?,date=?,paid=? WHERE id=?', [...vals, t.date, t.paid, old.id]);
  await pool.query('DELETE FROM advice WHERE tx_id=?', [old.id]); // mudou: conselho novo
  res.json({ ok: true });
}));
// Transferência entre contas: duas pontas (sai de uma, entra na outra). Não conta como gasto nem como renda.
async function xferInput(fid, b) {
  const amount = Math.round(+b.amount * 100) / 100;
  if (!(amount > 0)) throw bad('Coloque o valor');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.date))) throw bad('Data inválida');
  const [accs] = await pool.query('SELECT id,name FROM accounts WHERE family_id=? AND active=1 AND id IN (?)', [fid, [+b.from || 0, +b.to || 0]]);
  const from = accs.find(a => a.id === +b.from), to = accs.find(a => a.id === +b.to);
  if (!from || !to) throw bad('Escolha as duas contas');
  if (from.id === to.id) throw bad('Escolha contas diferentes');
  return { amount, date: b.date, from, to, paid: b.date <= today() ? 1 : 0 };
}
app.post('/api/transfer', auth, wrap(async (req, res) => {
  const m = await me(req), fid = m.family_id, x = await xferInput(fid, req.body);
  const code = crypto.randomBytes(6).toString('hex');
  // guardar: a ponta que sai leva a categoria da caixinha Guardar (conta na meta); a que entra é o dinheiro guardado
  const [[g]] = await pool.query("SELECT id FROM categories WHERE id=? AND family_id=? AND box='guardar'", [+req.body.category_id || 0, fid]);
  const q = 'INSERT INTO txs (family_id,member_id,type,date,amount,description,account_id,paid,xfer,category_id) VALUES (?,?,?,?,?,?,?,?,?,?)';
  await pool.query(q, [fid, m.id, 'out', x.date, x.amount, `Transferência para ${x.to.name}`.slice(0, 120), x.from.id, x.paid, code, g?.id || null]);
  await pool.query(q, [fid, m.id, 'in', x.date, x.amount, `Transferência de ${x.from.name}`.slice(0, 120), x.to.id, x.paid, code, null]);
  res.json({ ok: true });
}));
// Editar a transferência: muda as duas pontas juntas (valor, data e as contas)
app.put('/api/transfer/:id', auth, wrap(async (req, res) => {
  const t = await ownTx(req), fid = req.session.fid;
  if (!t.xfer) throw bad('Esse lançamento não é uma transferência');
  const x = await xferInput(fid, req.body);
  const q = 'UPDATE txs SET date=?,amount=?,description=?,account_id=?,paid=? WHERE family_id=? AND xfer=? AND type=?';
  await pool.query(q, [x.date, x.amount, `Transferência para ${x.to.name}`.slice(0, 120), x.from.id, x.paid, fid, t.xfer, 'out']);
  await pool.query(q, [x.date, x.amount, `Transferência de ${x.from.name}`.slice(0, 120), x.to.id, x.paid, fid, t.xfer, 'in']);
  res.json({ ok: true });
}));
app.patch('/api/tx/:id/paid', auth, wrap(async (req, res) => {
  const t = await ownTx(req);
  if (t.xfer) await pool.query('UPDATE txs SET paid=? WHERE family_id=? AND xfer=?', [t.paid ? 0 : 1, req.session.fid, t.xfer]);
  else await pool.query('UPDATE txs SET paid=? WHERE id=?', [t.paid ? 0 : 1, t.id]);
  res.json({ paid: !t.paid });
}));
// Ajustes em massa: mudar data, conta, categoria, situação ou apagar vários de uma vez
app.post('/api/tx/bulk', auth, wrap(async (req, res) => {
  const fid = req.session.fid, { action, value } = req.body;
  const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).map(Number).filter(Boolean).slice(0, 1000);
  if (!ids.length) throw bad('Escolha pelo menos um lançamento');
  const [rows] = await pool.query('SELECT id,receipt_id,group_id,group_idx FROM txs WHERE family_id=? AND id IN (?)', [fid, ids]);
  let own = rows.map(r => r.id);
  if (!own.length) throw bad('Lançamentos não encontrados');
  if (action === 'delete') { // transferência: apaga as duas pontas
    const [px] = await pool.query('SELECT id FROM txs WHERE family_id=? AND xfer IN (SELECT xfer FROM (SELECT xfer FROM txs WHERE id IN (?) AND xfer IS NOT NULL) q)', [fid, own]);
    own = [...new Set([...own, ...px.map(r => r.id)])];
  }
  let n = own.length;
  if (action === 'delete') {
    // apagou o último de uma série "sem fim": a série para (senão o servidor recriaria)
    const gids = [...new Set(rows.map(r => r.group_id).filter(Boolean))];
    const [mx] = gids.length ? await pool.query('SELECT group_id, MAX(group_idx) mx FROM txs WHERE group_id IN (?) GROUP BY group_id', [gids]) : [[]];
    await stopOpen(mx.filter(g => rows.some(r => r.group_id === g.group_id && r.group_idx === g.mx)).map(g => g.group_id));
    await pool.query('DELETE FROM txs WHERE id IN (?)', [own]);
    await pool.query('DELETE FROM advice WHERE tx_id IN (?)', [own]);
    const rec = rows.map(r => r.receipt_id).filter(Boolean);
    if (rec.length) await pool.query('DELETE FROM receipts WHERE id IN (?) AND id NOT IN (SELECT receipt_id FROM txs WHERE receipt_id IS NOT NULL)', [rec]);
  } else if (action === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) throw bad('Data inválida');
    await pool.query('UPDATE txs SET date=? WHERE id IN (?)', [value, own]);
  } else if (action === 'account') {
    const [[a]] = await pool.query('SELECT id FROM accounts WHERE id=? AND family_id=?', [+value || 0, fid]);
    if (!a) throw bad('Conta não encontrada');
    await pool.query('UPDATE txs SET account_id=? WHERE id IN (?) AND xfer IS NULL', [a.id, own]);
  } else if (action === 'category') {
    const [[c]] = await pool.query('SELECT id,kind FROM categories WHERE id=? AND family_id=?', [+value || 0, fid]);
    if (!c) throw bad('Categoria não encontrada');
    // categoria de saída só vale para saídas (e de entrada só para entradas)
    const [r] = await pool.query('UPDATE txs SET category_id=? WHERE id IN (?) AND type=? AND xfer IS NULL', [c.id, own, c.kind]);
    n = r.affectedRows;
    await pool.query('DELETE FROM advice WHERE tx_id IN (?)', [own]);
  } else if (action === 'paid') {
    await pool.query('UPDATE txs SET paid=? WHERE id IN (?)', [value ? 1 : 0, own]);
  } else throw bad('Ação desconhecida');
  res.json({ ok: true, n, total: own.length });
}));
app.delete('/api/tx/:id', auth, wrap(async (req, res) => {
  const t = await ownTx(req);
  if (t.xfer) { // transferência: apaga as duas pontas
    const [px] = await pool.query('SELECT id FROM txs WHERE family_id=? AND xfer=?', [req.session.fid, t.xfer]);
    await pool.query('DELETE FROM txs WHERE id IN (?)', [px.map(r => r.id)]);
    return res.json({ ok: true, removed: px.length });
  }
  const ids = req.query.scope === 'next' && t.group_id
    ? (await pool.query('SELECT id FROM txs WHERE group_id=? AND group_idx>=?', [t.group_id, t.group_idx]))[0].map(r => r.id) : [t.id];
  if (t.group_id && (ids.length > 1 || t.open_end)) { // "esta e as próximas" (ou o último): série sem fim para
    const [[g]] = await pool.query('SELECT MAX(group_idx) mx FROM txs WHERE group_id=?', [t.group_id]);
    if (ids.length > 1 || g.mx === t.group_idx) await stopOpen([t.group_id]);
  }
  await pool.query('DELETE FROM txs WHERE id IN (?)', [ids]);
  await pool.query('DELETE FROM advice WHERE tx_id IN (?)', [ids]);
  if (t.receipt_id) await pool.query('DELETE FROM receipts WHERE id=?', [t.receipt_id]);
  res.json({ ok: true, removed: ids.length });
}));

// ---- Conselho (privado: só de quem pede) ----
app.post('/api/tx/:id/advice', auth, wrap(async (req, res) => {
  const t = await ownTx(req), m = await me(req);
  const [[a]] = await pool.query('SELECT body FROM advice WHERE tx_id=? AND member_id=?', [t.id, m.id]);
  if (a && !req.body?.again) return res.json({ ...JSON.parse(a.body), rating: await myRating(t.id, m.id) });
  const d = await monthData(m.family_id, t.date.slice(0, 7));
  const [[fam]] = await pool.query('SELECT about FROM families WHERE id=?', [m.family_id]);
  // o que a pessoa já aprovou ou reprovou: a IA ajusta o jeito de falar
  const [fb] = await pool.query('SELECT rating,reason,advice_title FROM feedback WHERE member_id=? ORDER BY id DESC LIMIT 8', [m.id]);
  let receipt = null;
  if (t.receipt_id) {
    const [[r]] = await pool.query('SELECT store,total,items FROM receipts WHERE id=?', [t.receipt_id]);
    if (r) receipt = { store: r.store, total: r.total, items: JSON.parse(r.items) };
  }
  const ctx = {
    person: { name: m.name, style: m.style, about: m.about, profile: (await profileNote(m.id)).note },
    registered_by: t.member_id === m.id ? 'a própria pessoa' : 'o parceiro(a)',
    tx: { id: t.id, type: t.type === 'in' ? 'entrada' : 'saída', amount: t.amount, description: t.description, category: t.cat, box: t.box, date: t.date },
    month: { entrou: d.summary.entrou, saiu: d.summary.saiu, saldo_atual: d.summary.saldo, previsto_fim_do_mes: d.summary.previsto },
    boxes: d.boxes, receipt,
    momento: await momentBrief(m.family_id),
    home: fam?.about || null,
    feedback: fb.map(f => ({ gostou: f.rating > 0, conselho: f.advice_title, motivo: f.reason || undefined })),
  };
  let body;
  try { body = await ai.advice(ctx); }
  catch (e) { console.error('ai', e.message); throw bad('A IA não respondeu agora. Tente de novo em instantes.', 502); }
  await pool.query('INSERT INTO advice (tx_id,member_id,body) VALUES (?,?,?) ON DUPLICATE KEY UPDATE body=VALUES(body)', [t.id, m.id, JSON.stringify(body)]);
  res.json(body);
}));
// avaliação do conselho que está na tela agora (se pediu outro, o novo começa sem nota)
const myRating = async (txId, mid) => {
  const [[f]] = await pool.query(`SELECT f.rating FROM feedback f JOIN advice a ON a.tx_id=f.tx_id AND a.member_id=f.member_id
    AND JSON_UNQUOTE(JSON_EXTRACT(a.body,'$.title'))=f.advice_title WHERE f.tx_id=? AND f.member_id=? ORDER BY f.id DESC LIMIT 1`, [txId, mid]);
  return f ? f.rating : 0;
};
// 👍 / 👎 (com o motivo, se quiser contar)
app.post('/api/tx/:id/feedback', auth, wrap(async (req, res) => {
  const t = await ownTx(req), mid = req.session.mid;
  const rating = +req.body.rating > 0 ? 1 : -1;
  const [[a]] = await pool.query('SELECT body FROM advice WHERE tx_id=? AND member_id=?', [t.id, mid]);
  const body = a ? JSON.parse(a.body) : {};
  const title = String(body.title || '').slice(0, 80);
  await pool.query('DELETE FROM feedback WHERE member_id=? AND tx_id=? AND advice_title=?', [mid, t.id, title]);
  await pool.query('INSERT INTO feedback (member_id,tx_id,rating,reason,advice_title,advice_text) VALUES (?,?,?,?,?,?)',
    [mid, t.id, rating, String(req.body.reason || '').trim().slice(0, 300) || null, title, String(body.text || '').slice(0, 500)]);
  res.json({ ok: true });
}));
app.get('/api/advice', auth, wrap(async (req, res) => {
  const [rows] = await pool.query(`SELECT a.body,a.created_at,t.id tx_id,t.description,t.amount,t.type,c.emoji cat_emoji
    FROM advice a JOIN txs t ON t.id=a.tx_id LEFT JOIN categories c ON c.id=t.category_id
    WHERE a.member_id=? ORDER BY a.id DESC LIMIT 50`, [req.session.mid]);
  res.json({ items: rows.map(r => ({ ...r, body: JSON.parse(r.body) })) });
}));

// ---- Nota fiscal pela câmera ----
app.post('/api/receipt/read', auth, wrap(async (req, res) => {
  // aceita `images` (nota longa, várias fotos em ordem) ou `image` (uma foto, como antes)
  const list = Array.isArray(req.body.images) ? req.body.images : [req.body.image];
  const images = list.slice(0, 6).map(String).filter(i => /^data:image\/(jpeg|png|webp);base64,/.test(i));
  if (!images.length) throw bad('Envie uma foto');
  const [kinds] = await pool.query('SELECT k,kind FROM item_kinds WHERE family_id=?', [req.session.fid]);
  res.json(await ai.readReceipt(images, Object.fromEntries(kinds.map(r => [r.k, r.kind])), await learnedNames(req.session.fid)));
}));

// ---- Abastecimento ----
// Consumo entre dois tanques cheios: litros abastecidos desde o último cheio ÷ km rodados. Parcial só soma litros.
function fuelStats(logs) {
  const byCar = {};
  for (const l of logs) (byCar[l.car_id] ||= []).push(l);
  for (const list of Object.values(byCar)) {
    list.sort((a, b) => a.km - b.km || a.id - b.id);
    let lastKm = null, lit = 0, cost = 0;
    for (const l of list) {
      lit += +l.liters; cost += +l.total;
      if (!l.is_full) continue;
      if (lastKm !== null && l.km > lastKm && lit > 0) { l.kmpl = Math.round((l.km - lastKm) / lit * 100) / 100; l.cost_km = Math.round(cost / (l.km - lastKm) * 100) / 100; }
      lastKm = l.km; lit = 0; cost = 0;
    }
  }
  return logs;
}
app.get('/api/fuel', auth, wrap(async (req, res) => {
  const fid = req.session.fid;
  const [cars] = await pool.query('SELECT id,name FROM cars WHERE family_id=? AND active=1 ORDER BY id', [fid]);
  const [stations] = await pool.query('SELECT id,name,lat,lng FROM stations WHERE family_id=? AND active=1 ORDER BY name', [fid]);
  const [rows] = await pool.query('SELECT id,car_id,station_id,tx_id,date,fuel,liters,price,total,km,is_full FROM fuel_logs WHERE family_id=?', [fid]);
  const logs = fuelStats(rows.map(r => ({ ...r, liters: +r.liters, price: +r.price, total: +r.total, date: r.date })));
  logs.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  res.json({ cars, stations, logs: logs.slice(0, 300), last: logs[0] ? { car_id: logs[0].car_id, fuel: logs[0].fuel, station_id: logs[0].station_id, km: Math.max(...logs.filter(l => l.car_id === logs[0].car_id).map(l => l.km)) } : null });
}));
app.post('/api/fuel/read', auth, wrap(async (req, res) => {
  const ok = (i) => /^data:image\/(jpeg|png|webp);base64,/.test(String(i || '')) ? String(i) : null;
  const pump = ok(req.body.pump), dash = ok(req.body.dash);
  if (!pump && !dash) throw bad('Envie pelo menos uma foto');
  res.json(await ai.readFuel({ pump, dash }));
}));
app.post('/api/fuel', auth, wrap(async (req, res) => {
  const m = await me(req), fid = m.family_id, b = req.body;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || '')) throw bad('Data inválida');
  const fuel = ['gasolina', 'etanol', 'diesel', 'gnv'].includes(b.fuel) ? b.fuel : 'gasolina';
  let liters = Math.round(+b.liters * 1000) / 1000, price = Math.round(+b.price * 1000) / 1000, total = money(b.total);
  if (!(total > 0) && liters > 0 && price > 0) total = money(liters * price);
  if (!(liters > 0) && total > 0 && price > 0) liters = Math.round(total / price * 1000) / 1000;
  if (!(price > 0) && total > 0 && liters > 0) price = Math.round(total / liters * 1000) / 1000;
  if (!(total > 0 && liters > 0 && price > 0)) throw bad('Preciso de pelo menos dois: litros, preço do litro e valor total');
  const km = Math.round(+b.km);
  if (!(km > 0)) throw bad('Qual a quilometragem do painel?');
  // carro e posto novos nascem aqui mesmo (só o nome; o posto guarda a localização de agora)
  let carId = +b.car_id || 0;
  if (carId) { const [[c]] = await pool.query('SELECT id FROM cars WHERE id=? AND family_id=? AND active=1', [carId, fid]); carId = c?.id || 0; }
  if (!carId) { const [r] = await pool.query('INSERT INTO cars (family_id,name) VALUES (?,?)', [fid, String(b.car_name || 'Meu carro').trim().slice(0, 40) || 'Meu carro']); carId = r.insertId; }
  let st = null, stId = +b.station_id || 0;
  if (stId) [[st]] = await pool.query('SELECT id,name FROM stations WHERE id=? AND family_id=? AND active=1', [stId, fid]);
  if (!st && String(b.station_name || '').trim()) {
    const lat = Number.isFinite(+b.lat) && b.lat !== null && b.lat !== '' ? +b.lat : null, lng = Number.isFinite(+b.lng) && b.lng !== null && b.lng !== '' ? +b.lng : null;
    const name = String(b.station_name).trim().slice(0, 60);
    const [r] = await pool.query('INSERT INTO stations (family_id,name,lat,lng) VALUES (?,?,?,?)', [fid, name, lat, lng]);
    st = { id: r.insertId, name };
  }
  const [[acc]] = await pool.query('SELECT id FROM accounts WHERE id=? AND family_id=?', [+b.account_id || 0, fid]);
  let [[cat]] = await pool.query("SELECT id FROM categories WHERE family_id=? AND active=1 AND kind='out' AND name='Combustível' LIMIT 1", [fid]);
  if (!cat) { const [r] = await pool.query("INSERT INTO categories (family_id,name,emoji,kind,box,sort) VALUES (?,'Combustível','h:FuelStation','out','essencial',50)", [fid]); cat = { id: r.insertId }; }
  const [tx] = await pool.query('INSERT INTO txs (family_id,member_id,type,date,amount,description,category_id,account_id,paid) VALUES (?,?,?,?,?,?,?,?,?)',
    [fid, m.id, 'out', b.date, total, `Combustível${st ? ' · ' + st.name : ''}`.slice(0, 120), cat.id, acc?.id || null, b.date <= today() ? 1 : 0]);
  const [r] = await pool.query('INSERT INTO fuel_logs (family_id,car_id,station_id,tx_id,date,fuel,liters,price,total,km,is_full) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    [fid, carId, st?.id || null, tx.insertId, b.date, fuel, liters, price, total, km, b.full === false ? 0 : 1]);
  res.json({ id: r.insertId });
}));
app.delete('/api/fuel/:id', auth, wrap(async (req, res) => {
  const [[l]] = await pool.query('SELECT id,tx_id FROM fuel_logs WHERE id=? AND family_id=?', [req.params.id, req.session.fid]);
  if (!l) throw bad('Não encontrei esse abastecimento');
  if (l.tx_id) await pool.query('DELETE FROM txs WHERE id=? AND family_id=?', [l.tx_id, req.session.fid]);
  await pool.query('DELETE FROM fuel_logs WHERE id=?', [l.id]);
  res.json({ ok: true });
}));
// QR Code da NFC-e: itens exatos da página da Fazenda; a IA só classifica (essencial, conveniência, mimo)
app.post('/api/receipt/qr', auth, wrap(async (req, res) => {
  const r = await nfce.readQr(req.body.url);
  const [kinds] = await pool.query('SELECT k,kind FROM item_kinds WHERE family_id=?', [req.session.fid]);
  r.items.forEach(i => { i.kind = 'essencial'; });
  await ai.classifyItems(r.items, r.store, Object.fromEntries(kinds.map(x => [x.k, x.kind])), await learnedNames(req.session.fid));
  res.json({ ...r, category: 'Mercado', items: r.items.map(({ n, ...i }) => i), check: { ok: true, read: r.items.length, printed: r.items.length, missing: [], diff: 0 }, source: 'qr' });
}));

// ---- Base de preços (montada das notas guardadas) e lista de compras ----
async function learnedNames(fid) {
  const [r] = await pool.query('SELECT k,product,brand FROM product_names WHERE family_id=?', [fid]);
  return Object.fromEntries(r.map(x => [x.k, { p: x.product, b: x.brand }]));
}
const normStore = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(ltda|s\/?a|me|epp|com(ercio)?|de|do|da|e|prod(utos)?|alim(entos|enticios)?)\b|[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
// Cada item de cada nota vira uma observação de preço: produto, mercado, data, preço do rótulo e o que foi pago por unidade
app.get('/api/prices', auth, wrap(async (req, res) => {
  const fid = req.session.fid, names = await learnedNames(fid);
  const [rs] = await pool.query(`SELECT r.id, r.store, r.cnpj, r.items, MIN(t.date) date FROM receipts r JOIN txs t ON t.receipt_id=r.id
    WHERE r.family_id=? GROUP BY r.id ORDER BY date DESC LIMIT 500`, [fid]);
  const obs = [];
  for (const r of rs) {
    let items; try { items = JSON.parse(r.items); } catch { continue; }
    for (const i of Array.isArray(items) ? items : []) {
      if (!i?.name || !(+i.price > 0)) continue;
      const k = ai.itemKey(i), n = names[k] || (i.code ? names['c' + i.code] : null), qty = +i.qty > 0 ? +i.qty : 1;
      const unit = +i.unit_price > 0 ? +i.unit_price : money(i.price / qty);
      // desconto do clube/promoção: o que saiu de fato por unidade (rótulo × proporção paga)
      const paid = money(unit * Math.min(1, Math.max(0.3, i.price / (unit * qty || i.price))));
      obs.push({ k, name: i.name, product: n?.p || i.product || null, brand: n ? n.b : i.brand || null, code: i.code || null,
        store: r.store, sk: r.cnpj || normStore(r.store), date: r.date, unit: i.unit || 'UN', unit_price: unit, paid });
    }
  }
  res.json({ obs });
}));
// Corrigir o nome de um produto (ou ligar um código de barras a um nome): vale para todas as notas com aquele item
app.put('/api/products/name', auth, wrap(async (req, res) => {
  const k = String(req.body.k || '').slice(0, 80), product = String(req.body.product || '').trim().slice(0, 60);
  if (!k || !product) throw bad('Dê um nome ao produto');
  const brand = String(req.body.brand || '').trim().slice(0, 40) || null;
  await pool.query('INSERT INTO product_names (family_id,k,product,brand) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE product=VALUES(product),brand=VALUES(brand)', [req.session.fid, k, product, brand]);
  res.json({ ok: true });
}));
app.get('/api/shop', auth, wrap(async (req, res) => {
  const [open] = await pool.query('SELECT id,name,code,done FROM shop_items WHERE family_id=? AND done=0 ORDER BY id', [req.session.fid]);
  const [done] = await pool.query('SELECT id,name,code,done FROM shop_items WHERE family_id=? AND done=1 ORDER BY done_at DESC LIMIT 80', [req.session.fid]);
  res.json({ items: [...open, ...done] });
}));
app.post('/api/shop', auth, wrap(async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 80);
  if (!name) throw bad('Escreva o item');
  // já comprado antes com o mesmo nome: volta para a lista em vez de duplicar
  const [[old]] = await pool.query('SELECT id FROM shop_items WHERE family_id=? AND LOWER(name)=LOWER(?) ORDER BY done LIMIT 1', [req.session.fid, name]);
  if (old) { await pool.query('UPDATE shop_items SET done=0,done_at=NULL WHERE id=?', [old.id]); return res.json({ id: old.id }); }
  const [r] = await pool.query('INSERT INTO shop_items (family_id,name) VALUES (?,?)', [req.session.fid, name]);
  res.json({ id: r.insertId });
}));
app.put('/api/shop/:id', auth, wrap(async (req, res) => {
  const fid = req.session.fid, b = req.body;
  const [[it]] = await pool.query('SELECT id,name FROM shop_items WHERE id=? AND family_id=?', [+req.params.id, fid]);
  if (!it) throw bad('Item não encontrado');
  if (b.done !== undefined) await pool.query('UPDATE shop_items SET done=?,done_at=IF(?,NOW(),NULL) WHERE id=?', [b.done ? 1 : 0, b.done ? 1 : 0, it.id]);
  if (b.code !== undefined) {
    const code = String(b.code || '').replace(/\D/g, '').slice(0, 20) || null;
    await pool.query('UPDATE shop_items SET code=? WHERE id=?', [code, it.id]);
    // código lido no mercado: as próximas notas com esse código já chegam com o nome deste item
    if (code && code.length >= 8) await pool.query('INSERT IGNORE INTO product_names (family_id,k,product) VALUES (?,?,?)', [fid, 'c' + code, it.name.slice(0, 60)]);
  }
  res.json({ ok: true });
}));
app.delete('/api/shop/:id', auth, wrap(async (req, res) => {
  if (req.params.id === 'done') await pool.query('DELETE FROM shop_items WHERE family_id=? AND done=1', [req.session.fid]);
  else await pool.query('DELETE FROM shop_items WHERE id=? AND family_id=?', [+req.params.id, req.session.fid]);
  res.json({ ok: true });
}));

// ---- Fatura do cartão ----
app.post('/api/bill/read', auth, wrap(async (req, res) => {
  const images = (Array.isArray(req.body.images) ? req.body.images : []).slice(0, 8).map(String)
    .filter(i => /^data:image\/(jpeg|png|webp);base64,/.test(i));
  const text = String(req.body.text || '').slice(0, 30000);
  if (!images.length && !text) throw bad('Envie o PDF ou os prints da fatura');
  res.json(await ai.readBill({ images, text }));
}));
// Abrir uma fatura: o envelope + as compras de dentro
app.get('/api/bill/:id(\\d+)', auth, wrap(async (req, res) => {
  const [[b]] = await pool.query('SELECT b.*, a.name account FROM bills b LEFT JOIN accounts a ON a.id=b.account_id WHERE b.id=? AND b.family_id=?', [req.params.id, req.session.fid]);
  if (!b) throw bad('Fatura não encontrada', 404);
  const [items] = await pool.query(`${TX_SELECT} WHERE t.bill_id=? AND t.family_id=? ORDER BY t.amount DESC`, [b.id, req.session.fid]);
  res.json({ ...b, items });
}));
// Renomear a fatura ("Fatura Shopee")
app.put('/api/bill/:id(\\d+)', auth, wrap(async (req, res) => {
  const fid = req.session.fid, due = req.body.due;
  if (due !== undefined) { // mudar a data do pagamento: todas as compras da fatura vão para o novo dia
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(due))) throw bad('Data inválida');
    const [[b]] = await pool.query('SELECT id FROM bills WHERE id=? AND family_id=?', [req.params.id, fid]);
    if (!b) throw bad('Fatura não encontrada', 404);
    await pool.query('UPDATE bills SET due=? WHERE id=?', [due, b.id]);
    await pool.query('UPDATE txs SET date=? WHERE bill_id=? AND family_id=?', [due, b.id, fid]);
    return res.json({ ok: true });
  }
  const name = String(req.body.name || '').trim().slice(0, 80);
  if (!name) throw bad('Dê um nome');
  await pool.query('UPDATE bills SET name=? WHERE id=? AND family_id=?', [name, req.params.id, fid]);
  res.json({ ok: true });
}));
// Pagou a fatura: todas as compras de dentro ficam pagas (ou voltam para "a pagar")
app.patch('/api/bill/:id(\\d+)/paid', auth, wrap(async (req, res) => {
  const paid = req.body.paid ? 1 : 0;
  const [r] = await pool.query('UPDATE txs SET paid=? WHERE bill_id=? AND family_id=?', [paid, req.params.id, req.session.fid]);
  res.json({ paid: !!paid, n: r.affectedRows });
}));
// Apagar a fatura inteira (todas as compras dela)
app.delete('/api/bill/:id(\\d+)', auth, wrap(async (req, res) => {
  const fid = req.session.fid;
  const [ids] = await pool.query('SELECT id FROM txs WHERE bill_id=? AND family_id=?', [req.params.id, fid]);
  if (ids.length) {
    await pool.query('DELETE FROM advice WHERE tx_id IN (?)', [ids.map(r => r.id)]);
    await pool.query('DELETE FROM txs WHERE id IN (?)', [ids.map(r => r.id)]);
  }
  await pool.query('DELETE FROM bills WHERE id=? AND family_id=?', [req.params.id, fid]);
  res.json({ ok: true, removed: ids.length });
}));
// Já lançaram a fatura como um valor só ("Cartão R$ 3.000")? Acha para oferecer a troca pelas compras detalhadas
app.get('/api/bill/match', auth, wrap(async (req, res) => {
  const due = /^\d{4}-\d{2}-\d{2}$/.test(req.query.due || '') ? req.query.due : today(), total = money(req.query.total);
  const [rows] = await pool.query(`SELECT t.id,t.date,t.amount,t.description,a.name account FROM txs t LEFT JOIN accounts a ON a.id=t.account_id
    WHERE t.family_id=? AND t.type='out' AND t.date BETWEEN DATE_SUB(?, INTERVAL 25 DAY) AND DATE_ADD(?, INTERVAL 10 DAY) AND t.ext_id IS NULL
    AND (ABS(t.amount-?)<0.02 OR t.description REGEXP 'fatura|cart[aã]o|cr[eé]dito' OR a.name REGEXP 'fatura|cart[aã]o|cr[eé]dito')
    ORDER BY ABS(t.amount-?) LIMIT 4`, [req.session.fid, due, due, total, total]);
  res.json({ rows: rows.map(r => ({ ...r, same: Math.abs(r.amount - total) < 0.02 })) });
}));

// ---- Gráficos: para onde foi o dinheiro no mês + entrou/saiu dos últimos 6 meses ----
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
app.get('/api/stats', auth, wrap(async (req, res) => {
  const fid = req.session.fid, ym = /^\d{4}-\d{2}$/.test(req.query.ym || '') ? req.query.ym : today().slice(0, 7);
  const first = `${ym}-01`, last = ymd(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0))), start = addMonths(first, -5);
  const [cats] = await pool.query(`SELECT c.id, COALESCE(c.name,'Sem categoria') name, c.emoji, c.box, SUM(t.amount) v, COUNT(*) n
    FROM txs t LEFT JOIN categories c ON c.id=t.category_id WHERE t.family_id=? AND t.type='out' AND t.date BETWEEN ? AND ?
    GROUP BY c.id, c.name, c.emoji, c.box ORDER BY v DESC`, [fid, first, last]);
  const [months] = await pool.query(`SELECT DATE_FORMAT(date,'%Y-%m') ym, SUM(IF(type='in',amount,0)) entrou, SUM(IF(type='out',amount,0)) saiu
    FROM txs WHERE family_id=? AND xfer IS NULL AND date BETWEEN ? AND ? GROUP BY ym ORDER BY ym`, [fid, start, last]);
  const all = Array.from({ length: 6 }, (_, i) => addMonths(start, i).slice(0, 7))
    .map(k => { const r = months.find(x => x.ym === k); return { ym: k, entrou: money(r?.entrou || 0), saiu: money(r?.saiu || 0) }; });
  res.json({ ym, cats: cats.map(c => ({ ...c, v: money(c.v) })), months: all });
}));

// ---- Briefing: quem é cada pessoa (privado) e como o casal se organiza (os dois veem) ----
const parseJSON = (s, d = {}) => { try { const v = JSON.parse(s || ''); return v && typeof v === 'object' ? v : d; } catch { return d; } };
const cleanAnswers = (a) => Object.fromEntries(Object.entries(a && typeof a === 'object' ? a : {}).slice(0, 80)
  .filter(([k]) => /^[a-z0-9_]{1,24}$/i.test(k))
  .map(([k, v]) => [k, Array.isArray(v) ? v.slice(0, 12).map(x => String(x).slice(0, 40)) : typeof v === 'number' ? v : String(v ?? '').slice(0, 1000)]));
app.get('/api/brief', auth, wrap(async (req, res) => {
  const [[b]] = await pool.query('SELECT answers FROM briefs WHERE member_id=?', [req.session.mid]);
  const [[f]] = await pool.query('SELECT couple FROM families WHERE id=?', [req.session.fid]);
  const [[c]] = await pool.query('SELECT mode,last_start,cycle_len,pms,share_sensitive FROM cycles WHERE member_id=?', [req.session.mid]);
  res.json({ answers: parseJSON(b?.answers), couple: parseJSON(f?.couple), cycle: c || null });
}));
app.put('/api/brief', auth, wrap(async (req, res) => {
  const [[b]] = await pool.query('SELECT answers FROM briefs WHERE member_id=?', [req.session.mid]);
  const answers = { ...parseJSON(b?.answers), ...cleanAnswers(req.body.answers) }; // vai salvando aos poucos
  await pool.query('INSERT INTO briefs (member_id,answers) VALUES (?,?) ON DUPLICATE KEY UPDATE answers=VALUES(answers)', [req.session.mid, JSON.stringify(answers)]);
  if (STYLES.includes(answers.style)) await pool.query('UPDATE members SET style=? WHERE id=?', [answers.style, req.session.mid]);
  res.json({ ok: true, n: Object.keys(answers).length });
}));
app.put('/api/couple', auth, wrap(async (req, res) => {
  const [[f]] = await pool.query('SELECT couple FROM families WHERE id=?', [req.session.fid]);
  const couple = { ...parseJSON(f?.couple), ...cleanAnswers(req.body.couple) };
  await pool.query('UPDATE families SET couple=? WHERE id=?', [JSON.stringify(couple), req.session.fid]);
  res.json({ ok: true });
}));
// Ciclo: só com consentimento explícito; só a própria pessoa lê; apagar remove tudo
app.put('/api/cycle', auth, wrap(async (req, res) => {
  const b = req.body || {};
  if (b.consent !== true) throw bad('Precisamos do seu consentimento para guardar esse dado');
  const mode = ['ciclo', 'menopausa'].includes(b.mode) ? b.mode : 'ciclo';
  const last = /^\d{4}-\d{2}-\d{2}$/.test(b.last_start || '') && b.last_start <= today() ? b.last_start : null;
  const len = Math.min(45, Math.max(21, +b.cycle_len || 28));
  await pool.query(`INSERT INTO cycles (member_id,mode,last_start,cycle_len,pms,share_sensitive,consent_at) VALUES (?,?,?,?,?,?,NOW())
    ON DUPLICATE KEY UPDATE mode=VALUES(mode),last_start=VALUES(last_start),cycle_len=VALUES(cycle_len),pms=VALUES(pms),share_sensitive=VALUES(share_sensitive)`,
    [req.session.mid, mode, last, len, b.pms ? 1 : 0, b.share_sensitive ? 1 : 0]);
  res.json({ ok: true });
}));
app.delete('/api/cycle', auth, wrap(async (req, res) => {
  await pool.query('DELETE FROM cycles WHERE member_id=?', [req.session.mid]);
  res.json({ ok: true });
}));

// Fase do ciclo (estimada pela data e duração). Só "semana pré-menstrual" importa: os últimos 5 dias do ciclo.
function lateLuteal(c) {
  if (!c || c.mode !== 'ciclo' || !c.last_start) return false;
  const len = c.cycle_len || 28, days = Math.floor((Date.parse(today()) - Date.parse(c.last_start)) / 864e5);
  if (days < 0) return false;
  return days % len >= len - 5;
}
// Respostas do briefing → instruções curtas para a IA (nunca o questionário cru, nunca a palavra "ciclo")
const BR = {
  voz: { direto: 'prefere que vá direto ao ponto', carinho: 'prefere ouvir com carinho e acolhimento antes do assunto' },
  forma: { numeros: 'entende melhor com números concretos', sentimentos: 'entende melhor falando do que sente e do que importa', ambos: 'gosta de números com um toque de sentimento' },
  ritmo: { agora: 'gosta de resolver na hora', tempo: 'precisa de um tempo para pensar antes de decidir; proponha, não pressione' },
  cuidado: { palavras: 'se sente cuidado(a) com palavras de reconhecimento', tempo: 'valoriza tempo junto', pratica: 'valoriza ajuda prática', presentes: 'valoriza pequenos gestos e presentes', toque: 'valoriza carinho e proximidade' },
  divida: { pesa: 'há uma dívida que pesa: seja gentil e mostre caminhos, nunca culpa' },
  estresse: { alto: 'está num momento de estresse alto: mensagens curtas e leves' },
  ajuda_impulso: { lembrete: 'pediu para ser lembrado(a) com leveza quando houver compra por impulso', resumo: 'prefere falar de impulsos só no resumo, não na hora', nao: 'não quer comentários sobre impulsos' },
  cerbasi: { poupador: 'se vê como poupador(a)', gastador: 'se vê como gastador(a)', descontrolado: 'sente que às vezes perde o controle dos gastos', desligado: 'costuma se desligar do assunto dinheiro', financista: 'gosta de planejar e acompanhar números' },
};
const SCRIPT = { av: 'tende a evitar o assunto dinheiro (medo/culpa): comece pelo que já está seguro, nada de alarme',
  wo: 'tende a ver o dinheiro como solução de tudo e a comprar para aliviar: ofereça trocas, não proibições',
  st: 'liga dinheiro a valor pessoal: nunca compare com outras pessoas',
  vi: 'é vigilante com dinheiro: reconheça o cuidado e lembre que aproveitar o combinado também faz parte' };
async function profileNote(memberId) {
  const [[b]] = await pool.query('SELECT answers FROM briefs WHERE member_id=?', [memberId]);
  const [[c]] = await pool.query('SELECT * FROM cycles WHERE member_id=?', [memberId]);
  const a = parseJSON(b?.answers), out = [];
  // padrões de crença: média das 2 afirmações (1 a 5); 4+ conta como forte
  for (const k of ['av', 'wo', 'st', 'vi']) { const v = ((+a[k + '1'] || 0) + (+a[k + '2'] || 0)) / 2; if (v >= 4) out.push(SCRIPT[k]); }
  for (const [k, map] of Object.entries(BR)) if (map[a[k]]) out.push(map[a[k]]);
  const list = (k) => (Array.isArray(a[k]) ? a[k] : []).join(', ');
  if (list('machuca')) out.push(`evite: ${list('machuca')}`);
  if (list('ajuda')) out.push(`ajuda: ${list('ajuda')}`);
  if (list('gatilhos')) out.push(`compra mais por impulso quando: ${list('gatilhos')}`);
  if (list('escorrega')) out.push(`onde mais escorrega: ${list('escorrega')}`);
  if (a.casa) out.push(`na infância, o dinheiro em casa: ${a.casa}`);
  if (a.sonho) out.push(`sonho principal: "${String(a.sonho).slice(0, 120)}"`);
  if (a.medo) out.push(`maior medo com dinheiro: "${String(a.medo).slice(0, 120)}"`);
  if (list('momento') && !list('momento').includes('nada')) out.push(`momento de vida: ${list('momento')}`);
  if (a.momento_txt) out.push(`sobre o momento, contou: "${String(a.momento_txt).slice(0, 400)}"`);
  if (a.idade) out.push(`faixa de idade: ${a.idade}`);
  if (a.hora || a.dia) out.push(`melhor momento para falar de dinheiro: ${[a.hora, a.dia].filter(Boolean).join(', ')}`);
  if (a.rotina) out.push(`rotina ${a.rotina}`);
  if (a.arrepende === 'muitas vezes') out.push('costuma se arrepender de compras por impulso');
  if (list('segura')) out.push(`o que ajuda a segurar a vontade: ${list('segura')}`);
  const sensitive = lateLuteal(c);
  if (sensitive) out.push('ESTA SEMANA: use tom ainda mais acolhedor, sem cobrança nem prazo; sugira deixar decisões grandes para outro dia. Nunca diga o motivo.');
  return { note: out.join('; '), sensitive, share: !!c?.share_sensitive };
}

// ---- "Meu perfil Tindin": o briefing em linguagem de gente (sem nada de ciclo/saúde) ----
const PATTERNS = {
  av: ['Evita o assunto', 'Falar de dinheiro pesa um pouco. Por isso o Tindin começa sempre pelo que já está seguro, sem alarme.'],
  wo: ['Dinheiro como solução', 'Você tende a ver o dinheiro como resposta para muita coisa e a comprar para aliviar. O Tindin sugere trocas, nunca proibições.'],
  st: ['Dinheiro e imagem', 'O que você tem pesa na forma como se sente. O Tindin nunca compara vocês com outras pessoas.'],
  vi: ['Guardião', 'Você cuida e acompanha o dinheiro. O Tindin reconhece esse cuidado e lembra que aproveitar o combinado também faz parte.'],
};
const L = {
  voz: { direto: 'Ir direto ao ponto', carinho: 'Começar com carinho, depois o assunto' },
  forma: { numeros: 'Com números concretos', sentimentos: 'Falando do que sentimos e do que importa', ambos: 'Números com um toque de sentimento' },
  ritmo: { agora: 'Resolver na hora', tempo: 'Ter um tempo para pensar antes de decidir' },
  cuidado: { palavras: 'palavras de carinho', tempo: 'tempo junto', pratica: 'ajuda prática', presentes: 'pequenos presentes', toque: 'abraço e carinho' },
  style: { poupador: 'Gosta de guardar', equilibrado: 'Busca equilíbrio', vivedor: 'Gosta de aproveitar' },
  cerbasi: { poupador: 'Poupador(a)', gastador: 'Gastador(a)', descontrolado: 'Às vezes perde o controle', desligado: 'Desligado(a)', financista: 'Planejador(a)' },
  ajuda_impulso: { lembrete: 'Quer um lembrete leve na hora', resumo: 'Prefere ver isso só no resumo da semana', nao: 'Prefere sem comentários sobre impulsos' },
};
function buildProfile(a, name) {
  const list = (k) => (Array.isArray(a[k]) ? a[k] : []);
  const score = (k) => ((+a[k + '1'] || 0) + (+a[k + '2'] || 0)) / 2;
  const patterns = Object.entries(PATTERNS).map(([k, [t, d]]) => ({ k, title: t, text: d, score: score(k) }))
    .filter(p => p.score > 0).sort((x, y) => y.score - x.score);
  const strong = patterns.filter(p => p.score >= 4);
  const talk = [ // a parte que dá para mostrar ao par
    L.voz[a.voz] && ['Como começar', L.voz[a.voz]],
    L.forma[a.forma] && ['Como explicar', L.forma[a.forma]],
    L.ritmo[a.ritmo] && ['Para decidir', L.ritmo[a.ritmo]],
    list('machuca').length && ['Evite', list('machuca').join(', ')],
    list('ajuda').length && ['Ajuda muito', list('ajuda').join(', ')],
    L.cuidado[a.cuidado] && ['Se sente cuidado(a) com', L.cuidado[a.cuidado]],
    (a.hora || a.dia) && ['Melhor momento', [a.hora, a.dia].filter(Boolean).join(', ')],
  ].filter(Boolean);
  const habits = [
    L.style[a.style] && ['No dia a dia', L.style[a.style]],
    L.cerbasi[a.cerbasi] && ['Se identifica como', L.cerbasi[a.cerbasi]],
    list('gatilhos').length && ['A vontade de comprar aparece com', list('gatilhos').join(', ')],
    list('escorrega').length && ['Onde mais escorrega', list('escorrega').join(', ')],
    list('segura').length && ['O que ajuda a segurar', list('segura').join(', ')],
    L.ajuda_impulso[a.ajuda_impulso] && ['Ajuda com impulsos', L.ajuda_impulso[a.ajuda_impulso]],
  ].filter(Boolean);
  const story = [
    a.casa && ['Na infância, o dinheiro', a.casa],
    a.medo && ['Maior medo', a.medo],
    a.sonho && ['Maior sonho', a.sonho],
  ].filter(Boolean);
  // frase-resumo
  const head = strong.length ? `${name}: ${strong.map(p => p.title.toLowerCase()).join(' e ')}` : patterns[0] ? `O jeito mais forte de ${name}: ${patterns[0].title.toLowerCase()}` : '';
  const summary = [head, L.voz[a.voz] && `prefere ${L.voz[a.voz].toLowerCase()}`, a.ritmo === 'tempo' && 'precisa de um tempinho para decidir'].filter(Boolean).join(', ');
  return { summary: summary ? summary + '.' : '', patterns, talk, habits, story, answered: Object.keys(a).length };
}
app.get('/api/brief/profile', auth, wrap(async (req, res) => {
  const m = await me(req), [[b]] = await pool.query('SELECT answers FROM briefs WHERE member_id=?', [m.id]);
  const a = parseJSON(b?.answers);
  res.json({ ...buildProfile(a, m.name), shared: a.share_talk === 'sim' });
}));
// mostrar ao par só o "como falar comigo" (escolha da própria pessoa)
app.put('/api/brief/share', auth, wrap(async (req, res) => {
  const [[b]] = await pool.query('SELECT answers FROM briefs WHERE member_id=?', [req.session.mid]);
  const a = { ...parseJSON(b?.answers), share_talk: req.body.share ? 'sim' : 'nao' };
  await pool.query('INSERT INTO briefs (member_id,answers) VALUES (?,?) ON DUPLICATE KEY UPDATE answers=VALUES(answers)', [req.session.mid, JSON.stringify(a)]);
  res.json({ ok: true });
}));
app.get('/api/brief/partner', auth, wrap(async (req, res) => {
  const m = await me(req), p = await partnerOf(m);
  if (!p) return res.json({ shared: false });
  const [[b]] = await pool.query('SELECT answers FROM briefs WHERE member_id=?', [p.id]);
  const a = parseJSON(b?.answers);
  if (a.share_talk !== 'sim') return res.json({ shared: false, name: p.name });
  res.json({ shared: true, name: p.name, talk: buildProfile(a, p.name).talk }); // só a parte de conversa
}));

// ---- Nosso momento: em que etapa da jornada a família está (regras fixas, sem IA) ----
// 0 começo · 1 Respirar · 2 Colchão · 3 Construindo · 4 Sonhos · 5 Fazer o dinheiro trabalhar
const STAGES = ['Conhecendo vocês', 'Respirar', 'Colchão', 'Construindo', 'Sonhos', 'Fazer o dinheiro trabalhar'];
const RESERVE_STEPS = [0.25, 1, 3, 6]; // meses de custo de vida para entrar nas etapas 2, 3, 4 e 5
async function momentOf(fid) {
  const ym = today().slice(0, 7), d = await monthData(fid, ym), s = d.summary;
  const start6 = addMonths(`${ym}-01`, -6), endPrev = ymd(new Date(Date.parse(`${ym}-01`) - 864e5));
  // meses completos anteriores: entradas, saídas e saídas da caixinha Essencial (só pagos)
  const [months] = await pool.query(`SELECT DATE_FORMAT(t.date,'%Y-%m') ym, SUM(IF(t.type='in',t.amount,0)) entrou,
    SUM(IF(t.type='out',t.amount,0)) saiu, SUM(IF(t.type='out' AND c.box='essencial',t.amount,0)) essencial
    FROM txs t LEFT JOIN categories c ON c.id=t.category_id
    WHERE t.family_id=? AND t.paid=1 AND t.xfer IS NULL AND t.date BETWEEN ? AND ? GROUP BY ym ORDER BY ym`, [fid, start6, endPrev]);
  const [[first]] = await pool.query('SELECT MIN(date) d, COUNT(*) n FROM txs WHERE family_id=?', [fid]);
  const last3 = months.slice(-3), avg = (arr, k) => arr.length ? arr.reduce((a, m) => a + +m[k], 0) / arr.length : 0;
  // custo de vida = média do Essencial; se ainda não houver, média de tudo que saiu; senão, o que saiu este mês
  const custo = avg(last3.filter(m => +m.essencial > 0), 'essencial') || avg(last3.filter(m => +m.saiu > 0), 'saiu') || +s.saiu || 0;
  const saldo = +s.saldo, reserve = custo ? saldo / custo : 0;
  // renda: fixa ou variável (briefing de alguém da família ou entradas que variam mais de 25%)
  const ins = months.map(m => +m.entrou).filter(v => v > 0);
  const [briefs] = await pool.query('SELECT b.answers FROM briefs b JOIN members m ON m.id=b.member_id WHERE m.family_id=?', [fid]);
  const saidVar = briefs.some(b => ['varia', 'mista'].includes(parseJSON(b.answers).renda));
  const spread = ins.length >= 3 ? (Math.max(...ins) - Math.min(...ins)) / (avg(ins.map(v => ({ v })), 'v') || 1) : 0;
  const variable = saidVar || spread > 0.25;
  const refIncome = ins.length ? (variable ? Math.min(...ins) : avg(ins.map(v => ({ v })), 'v')) : +s.entrou;
  const sobra = avg(last3, 'entrou') - avg(last3, 'saiu');
  const twoBad = last3.length >= 2 && last3.slice(-2).every(m => +m.saiu > +m.entrou);
  const days = first.d ? Math.floor((Date.parse(today()) - Date.parse(first.d)) / 864e5) : 0;

  let stage, reason;
  if (!first.n || days < 30 || !custo) { stage = 0; reason = 'Com mais algumas semanas de lançamentos o Tindin entende o momento de vocês.'; }
  else if (s.previsto < 0) { stage = 1; reason = 'O previsto para o fim do mês está negativo.'; }
  else if (saldo < custo / 4) { stage = 1; reason = `O saldo cobre ${Math.max(0, Math.round(reserve * 30))} dias dos gastos essenciais.`; }
  else if (twoBad) { stage = 1; reason = 'Nos últimos 2 meses saiu mais do que entrou.'; }
  else if (reserve < 1) { stage = 2; reason = `A reserva cobre ${Math.round(reserve * 30)} dias dos gastos essenciais.`; }
  else if (reserve < 3) { stage = 3; reason = `A reserva cobre ${reserve.toFixed(1).replace('.', ',')} meses do essencial.`; }
  else if (reserve < 6 || sobra <= 0) { stage = 4; reason = `${reserve.toFixed(1).replace('.', ',')} meses de reserva. Hora de planejar os sonhos.`; }
  else { stage = 5; reason = `${Math.floor(reserve)} meses de reserva e sobra todo mês.`; }
  // quanto falta para a próxima etapa (pela reserva)
  const nextAt = stage >= 1 && stage <= 4 ? RESERVE_STEPS[stage - 1] * custo : null;
  const next = nextAt && nextAt > saldo ? { stage: stage + 1, label: STAGES[stage + 1], missing: money(nextAt - saldo) } : null;
  // posição na barra da jornada (0 a 5, com a fração dentro da etapa)
  const lo = [0, 0, 0.25, 1, 3, 6][stage] || 0, hi = [0, 0.25, 1, 3, 6, 12][stage] || 1;
  const pos = stage === 0 ? 0 : Math.min(5, stage - 1 + Math.max(0, Math.min(1, (reserve - lo) / (hi - lo || 1))));
  const reserveTarget = custo * (variable ? 12 : 6);
  const goals = [
    { k: 'reserva', name: 'Reserva de emergência', target: money(reserveTarget), current: money(Math.max(0, saldo)),
      why: `${variable ? '12' : '6'} meses do custo de vida essencial (${brl(custo)} por mês)${variable ? ', porque a renda varia' : ''}. Não é o salário: é quanto vocês precisam para viver.` },
    { k: 'guardar', name: 'Guardar deste mês', target: money(d.boxes.guardar?.goal || 0), current: money(d.boxes.guardar?.used || 0),
      why: 'A caixinha Guardar do acordo do mês (o "20" da regra 50/30/20).' },
    { k: 'liberdade', name: 'Liberdade financeira', target: money(custo * 300), current: money(Math.max(0, saldo)),
      why: 'Custo de vida × 300: o valor que, rendendo 4% ao ano acima da inflação, paga o mês sem trabalhar. A conta "salário × 93" é a versão otimista, que só fecha com juros altos e sem descontar inflação nem imposto.' },
  ].map(g => ({ ...g, pct: g.target ? Math.min(100, Math.round(g.current / g.target * 1000) / 10) : 0 }));
  return { stage, label: STAGES[stage], reason, reserveDays: Math.round(reserve * 30), custo: money(custo), saldo: money(saldo),
    next, pos: Math.round(pos * 100) / 100, variable, refIncome: money(refIncome), goals, sobra: money(sobra) };
}
// resumo curto da etapa para os prompts da IA (conselhos e conversa)
const momentBrief = async (fid) => { const mo = await momentOf(fid);
  return { etapa: mo.stage, nome: mo.label, motivo: mo.reason, dias_de_reserva: mo.reserveDays, custo_de_vida_mensal: mo.custo, renda_variavel: mo.variable }; };
const TIPS = require('./tips');
const weekKey = () => { const d = new Date(Date.parse(today())); const j = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); return `${d.getUTCFullYear()}-${String(Math.ceil(((d - j) / 864e5 + j.getUTCDay() + 1) / 7)).padStart(2, '0')}`; };
async function tipsFor(fid, mid, mo) {
  const [marks] = await pool.query('SELECT tip_id FROM tip_marks WHERE family_id=?', [fid]);
  const done = new Set(marks.map(m => m.tip_id));
  const [subs] = await pool.query(`SELECT DISTINCT description FROM txs WHERE family_id=? AND type='out' AND (open_end=1 OR (group_id IS NOT NULL AND group_total IS NULL)) LIMIT 12`, [fid]);
  const ym = today().slice(0, 7);
  const [[leak]] = await pool.query(`SELECT c.name, SUM(t.amount) v FROM txs t JOIN categories c ON c.id=t.category_id
    WHERE t.family_id=? AND t.type='out' AND c.box<>'guardar' AND t.date >= ? AND t.date < ? GROUP BY c.id,c.name ORDER BY v DESC LIMIT 1`, [fid, `${ym}-01`, addMonths(`${ym}-01`, 1)]);
  const [[mine]] = await pool.query('SELECT answers FROM briefs WHERE member_id=?', [mid]);
  const a = parseJSON(mine?.answers), [[inc]] = await pool.query("SELECT COUNT(*) n FROM txs WHERE family_id=? AND type='in' AND xfer IS NULL", [fid]);
  const accs = await accountsOf(fid);
  const data = { stage: mo.stage, subs: subs.map(x => x.description), leak: leak ? { name: leak.name, v: +leak.v } : null,
    variable: mo.variable, refIncome: mo.refIncome, hasIncome: +inc.n > 0, noBalance: !accs.some(x => +x.initial), briefDone: Object.keys(a).length >= 10, dream: a.sonho ? String(a.sonho).slice(0, 60) : '' };
  const val = (v) => typeof v === 'function' ? v(data) : v;
  // alterna as categorias (uma de cada antes de repetir), para a faixa não ficar só com um assunto
  const ok = TIPS.filter(t => t.stages.includes(mo.stage) && !done.has(t.id) && (!t.when || t.when(data)));
  const byCat = {}; ok.forEach(t => (byCat[t.cat] ||= []).push(t));
  const mixed = []; for (let i = 0; mixed.length < ok.length; i++) Object.values(byCat).forEach(l => l[i] && mixed.push(l[i]));
  return mixed.slice(0, 6).map(t => ({ id: t.id, cat: t.cat, title: val(t.title), text: val(t.text), steps: t.steps, link: t.link || null, action: t.action || null }));
}
app.get('/api/moment', auth, wrap(async (req, res) => {
  const fid = req.session.fid, m = await me(req), mo = await momentOf(fid);
  const tips = await tipsFor(fid, m.id, mo);
  // recado semanal da IA (só com chave): um por pessoa por semana
  let note = null;
  if (ai.enabled()) {
    const wk = weekKey(), [[n]] = await pool.query('SELECT text FROM weekly_notes WHERE member_id=? AND week=?', [m.id, wk]);
    if (n) note = n.text;
    else {
      try {
        note = await ai.weeklyNote({ person: { name: m.name, style: m.style, about: m.about, profile: (await profileNote(m.id)).note }, moment: mo, tips: tips.map(t => t.title) });
        await pool.query('INSERT IGNORE INTO weekly_notes (member_id,week,text) VALUES (?,?,?)', [m.id, wk, note]);
      } catch (e) { console.error(e.message); }
    }
  }
  // recado do par ainda não lido
  const [[msg]] = await pool.query(`SELECT g.text, mm.name FROM messages g JOIN members mm ON mm.id=g.from_member
    WHERE g.to_member=? AND g.seen=0 ORDER BY g.id DESC LIMIT 1`, [m.id]);
  res.json({ ...mo, tips, note, recado: msg ? { from: msg.name, text: msg.text } : null });
}));
// Sininho: junta o que pede atenção (recados, contas vencidas, caixinha estourada, alerta da etapa, recado da semana)
app.get('/api/inbox', auth, wrap(async (req, res) => {
  const fid = req.session.fid, mid = req.session.mid, ym = today().slice(0, 7);
  const [[msg]] = await pool.query(`SELECT COUNT(*) n, MAX(mm.name) name FROM messages g JOIN members mm ON mm.id=g.from_member WHERE g.to_member=? AND g.seen=0`, [mid]);
  const d = await monthData(fid, ym), mo = await momentOf(fid);
  const over = Object.entries(d.boxes).filter(([k, b]) => k !== 'guardar' && b.goal > 0 && b.left < 0).map(([k, b]) => ({ k, name: b.name || null, left: b.left }));
  const [[note]] = await pool.query('SELECT text FROM weekly_notes WHERE member_id=? AND week=?', [mid, weekKey()]);
  const [news] = await pool.query(`SELECT n.id,n.text,n.tx_id,n.created_at,m.emoji,m.color FROM notices n JOIN members m ON m.id=n.from_member
    WHERE n.to_member=? AND n.created_at >= NOW() - INTERVAL 3 DAY ORDER BY n.id DESC LIMIT 6`, [mid]);
  res.json({ recados: { n: +msg.n, from: msg.name }, pendentes: +d.summary.pendentes, over, stage: mo.stage, reason: mo.reason,
    note: note?.text || null, week: weekKey(), news });
}));
app.post('/api/tips/:id', auth, wrap(async (req, res) => {
  const id = String(req.params.id).slice(0, 40), status = req.body.status === 'nao' ? 'nao' : 'feito';
  if (!TIPS.some(t => t.id === id)) throw bad('Dica não encontrada', 404);
  await pool.query('INSERT INTO tip_marks (family_id,tip_id,member_id,status) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status),member_id=VALUES(member_id)',
    [req.session.fid, id, req.session.mid, status]);
  res.json({ ok: true });
}));

// ---- Pergunte ao Tindin (IA) ----
async function askContext(m) {
  const ym = today().slice(0, 7), d = await monthData(m.family_id, ym);
  const [[fam]] = await pool.query('SELECT about FROM families WHERE id=?', [m.family_id]);
  const [[cnt]] = await pool.query('SELECT COUNT(*) n FROM txs WHERE family_id=?', [m.family_id]);
  const [cats] = await pool.query(`SELECT c.name, SUM(t.amount) v FROM txs t JOIN categories c ON c.id=t.category_id
    WHERE t.family_id=? AND t.type='out' AND t.date BETWEEN ? AND ? GROUP BY c.name ORDER BY v DESC LIMIT 12`, [m.family_id, d.first, d.last]);
  const [recent] = await pool.query(`SELECT t.date, t.type, t.amount, t.description, c.name cat FROM txs t LEFT JOIN categories c ON c.id=t.category_id
    WHERE t.family_id=? AND t.date<=? ORDER BY t.date DESC, t.id DESC LIMIT 40`, [m.family_id, today()]);
  const [accs] = await pool.query('SELECT name FROM accounts WHERE family_id=? AND active=1', [m.family_id]);
  const bal = await accountsOf(m.family_id);
  return {
    person: { name: m.name, style: m.style, about: m.about, profile: (await profileNote(m.id)).note }, home: fam?.about || null, txCount: +cnt.n,
    data: { hoje: today(), momento: await momentBrief(m.family_id), mes: { nome: MES[+ym.slice(5) - 1], ...d.summary }, caixinhas: d.boxes, gastos_por_categoria: cats.map(c => ({ ...c, v: money(c.v) })),
      contas: bal.map(a => ({ nome: a.name, saldo: a.balance })), ultimos_lancamentos: recent, total_contas: accs.length },
  };
}
app.post('/api/ask', auth, wrap(async (req, res) => {
  const q = String(req.body.q || '').trim();
  if (!q) throw bad('Escreva sua pergunta');
  const m = await me(req), history = Array.isArray(req.body.history) ? req.body.history : [];
  res.json(await ai.ask(await askContext(m), q, history));
}));

// ---- Recados do casal: a IA reescreve no jeito de quem vai ler ----
const partnerOf = async (m, name) => {
  const [others] = await pool.query('SELECT * FROM members WHERE family_id=? AND id<>?', [m.family_id, m.id]);
  return others.find(o => norm(o.name) === norm(name || '')) || others[0];
};
app.post('/api/messages/preview', auth, wrap(async (req, res) => {
  const m = await me(req), to = await partnerOf(m, req.body.to), text = String(req.body.text || '').trim().slice(0, 1000);
  if (!to) throw bad('Convide seu par para a família primeiro (Eu → Nossa família)');
  if (!text) throw bad('Escreva o recado');
  // o recado é escrito no jeito de quem vai LER; "semana sensível" só aparece se a própria pessoa ligou o aviso
  const p = await profileNote(to.id);
  const r = await ai.mediate({ from: m, to: { ...to, profile: p.note }, text });
  res.json({ to: { id: to.id, name: to.name }, ...r, sensitive: p.sensitive && p.share });
}));
app.post('/api/messages', auth, wrap(async (req, res) => {
  const m = await me(req), to = await partnerOf(m, req.body.to);
  const original = String(req.body.original || '').trim().slice(0, 1000), text = String(req.body.text || original).trim().slice(0, 1000);
  if (!to || !text) throw bad('Recado vazio');
  const [x] = await pool.query('INSERT INTO messages (family_id,from_member,to_member,original,text) VALUES (?,?,?,?,?)', [m.family_id, m.id, to.id, original || text, text]);
  await notifyMember(m.family_id, m.id, to.id, `💌 ${m.name}: ${text}`, null, '/#chat');
  res.json({ id: x.insertId });
}));
// quem escreveu vê o original e o que foi entregue; quem recebeu vê só o que chegou
app.get('/api/messages', auth, wrap(async (req, res) => {
  const mid = req.session.mid;
  const [rows] = await pool.query(`SELECT id,from_member,to_member,original,text,seen,created_at FROM messages
    WHERE family_id=? AND (from_member=? OR to_member=?) ORDER BY id DESC LIMIT 40`, [req.session.fid, mid, mid]);
  await pool.query('UPDATE messages SET seen=1 WHERE to_member=? AND seen=0', [mid]);
  res.json({ items: rows.reverse().map(r => ({ id: r.id, mine: r.from_member === mid, from: r.from_member, text: r.text,
    original: r.from_member === mid && r.original !== r.text ? r.original : null, seen: !!r.seen, at: r.created_at })) });
}));
app.get('/api/messages/unread', auth, wrap(async (req, res) => {
  const [[r]] = await pool.query('SELECT COUNT(*) n FROM messages WHERE to_member=? AND seen=0', [req.session.mid]);
  res.json({ n: +r.n });
}));

// ---- Avisos entre o casal ----
async function notifyMember(fid, fromId, toId, text, txId, url) {
  await pool.query('INSERT INTO notices (family_id,to_member,from_member,tx_id,text) VALUES (?,?,?,?,?)', [fid, toId, fromId, txId, text.slice(0, 200)]);
  if (!pushReady) return;
  const [subs] = await pool.query('SELECT * FROM push_subs WHERE member_id=?', [toId]);
  await Promise.all(subs.map(s => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
    JSON.stringify({ title: 'Tindin', body: text.slice(0, 240), url: url || (txId ? `/#tx/${txId}` : '/') }), { TTL: 3600, urgency: 'high' })
    .catch(e => (e.statusCode === 404 || e.statusCode === 410) && pool.query('DELETE FROM push_subs WHERE id=?', [s.id]))));
}
async function notifyOthers(fid, fromId, text, txId) {
  const [others] = await pool.query('SELECT id FROM members WHERE family_id=? AND id<>?', [fid, fromId]);
  for (const o of others) await notifyMember(fid, fromId, o.id, text, txId);
}
app.get('/api/notices', auth, wrap(async (req, res) => {
  const [rows] = await pool.query(`SELECT n.id,n.text,n.tx_id,n.created_at,m.emoji,m.color FROM notices n JOIN members m ON m.id=n.from_member
    WHERE n.to_member=? AND n.seen=0 ORDER BY n.id LIMIT 20`, [req.session.mid]);
  res.json({ items: rows });
}));
app.post('/api/notices/seen', auth, wrap(async (req, res) => {
  const ids = (req.body.ids || []).map(Number).filter(Boolean);
  if (ids.length) await pool.query('UPDATE notices SET seen=1 WHERE to_member=? AND id IN (?)', [req.session.mid, ids]);
  res.json({ ok: true });
}));
app.post('/api/push/subscribe', auth, wrap(async (req, res) => {
  const s = req.body || {};
  if (!s.endpoint || !s.keys?.p256dh || !s.keys?.auth) throw bad('Inscrição inválida');
  await pool.query(`INSERT INTO push_subs (member_id,endpoint,p256dh,auth) VALUES (?,?,?,?)
    ON DUPLICATE KEY UPDATE member_id=VALUES(member_id),p256dh=VALUES(p256dh),auth=VALUES(auth)`, [req.session.mid, s.endpoint, s.keys.p256dh, s.keys.auth]);
  res.json({ ok: true });
}));

// ---- Arquivos do app ----
// A cada deploy a página pede os arquivos com um número novo (?v=...), então o celular nunca fica com a versão velha
const BUILD = Date.now().toString(36);
const INDEX = require('fs').readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8')
  .replace(/(src|href)="(\/(?:js|css)\/[^"?]+)"/g, `$1="$2?v=${BUILD}"`);
app.get('/api/version', (req, res) => res.set('Cache-Control', 'no-store').json({ v: BUILD }));
const sendIndex = (req, res) => res.set('Cache-Control', 'no-cache, no-store, must-revalidate').type('html').send(INDEX);
app.get(['/', '/index.html'], sendIndex);
app.use(express.static(path.join(__dirname, 'public'), { index: false,
  setHeaders: (res, p) => { if (p.endsWith('sw.js') || p.endsWith('manifest.json')) res.set('Cache-Control', 'no-cache'); } }));
app.get(/^\/(?!api\/).*/, sendIndex);

let pushReady = false;
(async () => {
  await ensureDatabase();
  await migrate();
  if (!(await getSetting('vapid_public'))) {
    const k = webpush.generateVAPIDKeys();
    await setSetting('vapid_public', k.publicKey); await setSetting('vapid_private', k.privateKey);
  }
  webpush.setVapidDetails(process.env.APP_URL || 'https://meiotermo.app', await getSetting('vapid_public'), await getSetting('vapid_private'));
  pushReady = true;
  const port = +(process.env.PORT || 3100);
  app.listen(port).on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `A porta ${port} já está em uso (o Tindin já está aberto?)` : e.message); process.exit(1); })
    .on('listening', () => console.log(`Tindin rodando em http://localhost:${port}  (IA: ${ai.enabled() ? 'ligada' : 'sem chave, usando dicas prontas'})`));
})().catch(e => { console.error('Falha ao iniciar:', e.message); process.exit(1); });
