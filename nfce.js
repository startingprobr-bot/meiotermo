// NFC-e pelo QR Code: busca a página oficial da Fazenda (SP, RJ e outros estados usam o mesmo leiaute)
// e devolve os itens exatos (nome, código de barras, quantidade, unidade, preço unitário e total). Sem IA, sem erro de leitura.
const money = (v) => Math.round((+v || 0) * 100) / 100;
const br = (s) => +String(s || '').replace(/\s|&nbsp;/g, '').replace(/\./g, '').replace(',', '.') || 0;
const text = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/\s+/g, ' ').trim();
const pick = (html, re) => (html.match(re) || [])[1];

// só endereços do governo (gov.br): o servidor não busca qualquer URL que chegar
function checkUrl(raw) {
  let u; try { u = new URL(String(raw || '').trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !/(^|\.)[a-z]{2}\.gov\.br$/.test(u.hostname)) return null;
  // SP: o endereço curto do QR (/qrcode) é recusado pelo firewall quando vem de servidor; a página de consulta é a mesma
  const path = /fazenda\.sp\.gov\.br$/.test(u.hostname) && /^\/qrcode\/?$/i.test(u.pathname) ? '/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx' : u.pathname;
  // o "|" do parâmetro p precisa ir codificado, senão o firewall da Fazenda recusa
  return u.origin + path + u.search.replace(/\|/g, '%7C');
}

function parse(html) {
  if (/Request Rejected/i.test(html)) throw Object.assign(new Error('O site da Fazenda recusou a consulta. Tente de novo ou use a foto.'), { status: 424 });
  if (/QR Code inv[aá]lido/i.test(html)) throw Object.assign(new Error('A Fazenda não aceitou esse QR Code. Tente ler de novo ou use a foto.'), { status: 422 });
  const rows = html.split(/<tr[^>]*id="Item\s*\+?\s*\d+"[^>]*>/i).slice(1);
  const items = rows.map((r, k) => {
    const name = text(pick(r, /class="txtTit[^"]*"[^>]*>([\s\S]*?)<\/span>/i));
    const code = (text(pick(r, /class="RCod"[^>]*>([\s\S]*?)<\/span>/i)).match(/\d{4,}/) || [])[0];
    const qty = br(text(pick(r, /class="Rqtd"[^>]*>([\s\S]*?)<\/span>/i)).replace(/[^\d,.]/g, ''));
    const unit = text(pick(r, /class="RUN"[^>]*>([\s\S]*?)<\/span>/i)).replace(/^UN:\s*/i, '').toUpperCase().slice(0, 6) || 'UN';
    const unitPrice = br(text(pick(r, /class="RvlUnit"[^>]*>([\s\S]*?)<\/span>/i)).replace(/[^\d,.]/g, ''));
    const total = br(text(pick(r, /class="valor"[^>]*>([\s\S]*?)<\/span>/i)));
    return name && total ? { n: k + 1, code: code && /[1-9]/.test(code) ? code : undefined, name: name.slice(0, 80), qty: qty || 1, unit, unit_price: unitPrice || total, gross: total } : null;
  }).filter(Boolean);
  if (!items.length) throw Object.assign(new Error(`Não achei os itens na página da Fazenda ("${text(pick(html, /<title[^>]*>([\s\S]*?)<\/title>/i) || html.slice(0, 300)).slice(0, 60)}"). Use a foto.`), { status: 422 });
  const store = text(pick(html, /class="txtTopo"[^>]*>([\s\S]*?)<\/div>/i)) || 'Compra';
  const all = text(html);
  const cnpj = (all.match(/CNPJ:?\s*([\d./-]{14,18})/i) || [])[1]?.replace(/\D/g, '') || null;
  const em = all.match(/Emiss[aã]o:?\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  // "Valor a pagar R$:" fica num span totalNumb logo depois do rótulo
  const pay0 = br(text(pick(html, /Valor a pagar[\s\S]{0,120}?class="totalNumb[^"]*"[^>]*>([\s\S]*?)<\/span>/i)));
  const gross = money(items.reduce((a, i) => a + i.gross, 0)), pay = pay0 || gross;
  // o desconto vem só no total: espalha proporcionalmente para a soma dos itens bater com o que foi pago
  let left = money(gross - pay);
  items.forEach((i, k) => {
    const d = k === items.length - 1 ? left : money((gross - pay) * i.gross / gross);
    i.price = money(i.gross - d); left = money(left - d); delete i.gross;
  });
  return { store: store.slice(0, 120), cnpj, date: em ? `${em[3]}-${em[2]}-${em[1]}` : null, total: pay, items };
}

// http/https puro: o fetch do Node manda cabeçalhos extras (sec-fetch-*) e o firewall da Fazenda responde "Request Rejected"
function get(url, hops = 4, until = Date.now() + 15000, extra = {}) {
  return new Promise((ok, no) => {
    const lib = url.startsWith('https:') ? require('https') : require('http');
    const req = lib.get(url, { timeout: 10000, headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
      Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'pt-BR,pt;q=0.9', ...extra } }, (r) => {
      try {
        if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && hops) {
          r.resume(); clearTimeout(cap);
          const next = checkUrl(new URL(r.headers.location, url).href); // redirecionamento também só para gov.br
          return next ? get(next, hops - 1, until).then(ok, no) : no(new Error('redirect'));
        }
        if (r.statusCode !== 200) { r.resume(); return no(new Error('status ' + r.statusCode)); }
        let b = ''; r.setEncoding('utf8');
        r.on('data', (d) => { b += d; if (b.length > 3e6) req.destroy(new Error('grande demais')); });
        r.on('end', () => { clearTimeout(cap); ok(b); }); r.on('error', no);
      } catch (e) { req.destroy(e); }
    });
    // prazo total (não só tempo parado): o proxy do servidor derruba a chamada se a Fazenda ficar enrolando
    const cap = setTimeout(() => req.destroy(new Error('timeout')), Math.max(1000, until - Date.now()));
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (e) => { clearTimeout(cap); no(e); });
  });
}

async function readQr(url) {
  const u = checkUrl(url);
  if (!u) throw Object.assign(new Error('Esse QR Code não é de uma nota fiscal (NFC-e).'), { status: 400 });
  let html;
  // 424, não 502: o proxy do servidor troca respostas 502 pela página de erro dele e a mensagem se perde. O motivo vai na mensagem para dar para diagnosticar pelo print (timeout, status 403, ECONNRESET…)
  // a Fazenda de SP corta conexões de servidores fora do Brasil: com NFCE_RELAY, a consulta sai pelo repassador (relay.js) numa máquina no Brasil
  const relay = process.env.NFCE_RELAY;
  try { html = relay ? await get(relay.replace(/\/$/, '') + '/?u=' + encodeURIComponent(u), 0, Date.now() + 20000, { 'x-key': process.env.NFCE_RELAY_KEY || '' }) : await get(u); } catch (e) { throw Object.assign(new Error(`O site da Fazenda não respondeu (${e.code || e.message}). Use a foto.`), { status: 424 }); }
  return parse(html);
}

module.exports = { readQr, parse, checkUrl, get };
