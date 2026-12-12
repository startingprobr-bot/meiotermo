// Repassador da consulta de NFC-e: roda numa máquina no Brasil (a Fazenda de SP corta servidores de fora).
// Uso: NFCE_RELAY_KEY=segredo PORT=3200 node relay.js   → no app: NFCE_RELAY=https://essa-maquina  NFCE_RELAY_KEY=segredo
const http = require('http'), crypto = require('crypto');
const { get, checkUrl } = require('./nfce');
const KEY = process.env.NFCE_RELAY_KEY;
if (!KEY || KEY.length < 16) { console.error('Defina NFCE_RELAY_KEY com pelo menos 16 caracteres.'); process.exit(1); }
const same = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(b); return a.length === b.length && crypto.timingSafeEqual(a, b); };
http.createServer(async (req, res) => {
  const end = (code, body) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(body); };
  if (!same(req.headers['x-key'] || '', KEY)) return end(403, 'chave errada');
  const u = checkUrl(new URL(req.url, 'http://x').searchParams.get('u')); // só endereços gov.br: não vira proxy aberto
  if (!u) return end(400, 'endereço inválido');
  try { end(200, await get(u)); } catch (e) { end(504, 'Fazenda: ' + (e.code || e.message)); }
}).listen(+process.env.PORT || 3200, () => console.log('repassador NFC-e no ar'));
