// Tindin · começar do zero (saldo de cada conta) e importar extrato do banco.
// O arquivo do banco é lido aqui no aparelho. Para o servidor vão só as linhas (data, valor, descrição).

// ---------- Ler o arquivo ----------
function parseStatement(text) {
  text = String(text).replace(/^﻿/, '');
  return /<STMTTRN>/i.test(text) ? parseOFX(text) : parseCSV(text);
}

// OFX: o formato "oficial" que quase todo banco exporta (Nubank, Inter, Itaú, Bradesco, PagBank, Caixa…)
function parseOFX(t) {
  const ent = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  const tag = (b, n) => ent((b.match(new RegExp(`<${n}>([^<\\r\\n]*)`, 'i')) || [])[1] || '').trim();
  return t.split(/<STMTTRN>/i).slice(1).map(b => {
    const d = tag(b, 'DTPOSTED'), id = tag(b, 'FITID');
    return { date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, amount: +tag(b, 'TRNAMT').replace(',', '.'),
      description: tag(b, 'MEMO') || tag(b, 'NAME') || 'Sem descrição', ext: id ? `ofx:${id}:${d.slice(0, 8)}` : '' };
  }).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.amount);
}

// CSV: planilha. Acha sozinho as colunas de data, descrição e valor (ou crédito/débito).
function splitCSV(line, sep) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur); return out.map(s => s.trim());
}
function brNum(s) { // "-R$ 1.234,56", "1234.56", "(9,90)", "9,90-"
  s = String(s || '').replace(/[R$\s]/g, '');
  if (!s) return NaN;
  const neg = /^-|^\(|-$/.test(s); s = s.replace(/[()-]/g, '');
  s = /,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  return (neg ? -1 : 1) * parseFloat(s);
}
function brDate(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (!m) return null;
  const y = m[3].length === 2 ? '20' + m[3] : m[3];
  return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}
function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const sep = [';', ',', '\t'].sort((a, b) => lines[0].split(b).length - lines[0].split(a).length)[0];
  // a linha de cabeçalho é a primeira (entre as 15 primeiras) que fala de data e de valor
  let h = lines.slice(0, 15).findIndex(l => /data|date/i.test(l) && /valor|amount|value|cr[eé]dito|d[eé]bito/i.test(l));
  if (h < 0) h = 0;
  const head = splitCSV(lines[h], sep).map(x => x.toLowerCase());
  const col = (re) => head.findIndex(x => re.test(x));
  const c = { date: col(/^data|date|^dt/), desc: col(/descri|hist[oó]rico|lan[cç]amento|title|memo|estabelecimento|detalhe/),
    val: col(/^valor|amount|^value|quantia/), cr: col(/cr[eé]dito/), db: col(/d[eé]bito/), id: col(/^id$|identificador|fitid|documento/), st: col(/status|situa/) };
  if (c.date < 0 || (c.val < 0 && c.cr < 0 && c.db < 0)) return [];
  const seen = {};
  return lines.slice(h + 1).map(l => {
    const v = splitCSV(l, sep), date = brDate(v[c.date]);
    let amount = c.val >= 0 ? brNum(v[c.val]) : NaN;
    if (isNaN(amount)) amount = (Math.abs(brNum(v[c.cr])) || 0) - (Math.abs(brNum(v[c.db])) || 0);
    const description = (c.desc >= 0 ? v[c.desc] : '') || 'Sem descrição';
    const key = `${date}|${amount}|${description}`; seen[key] = (seen[key] || 0) + 1; // duas compras iguais no mesmo dia
    return { date, amount, description, pending: c.st >= 0 && /pendente|agendad|a pagar|futur/i.test(v[c.st] || ''),
      ext: c.id >= 0 && v[c.id] ? `id:${v[c.id]}:${date}` : `${key}|${seen[key]}` };
  }).filter(r => r.date && r.amount && !isNaN(r.amount));
}

// ---------- Importar ----------
function importSheet() {
  let rows = [], flip = false;
  // a conta vem primeiro, bem à vista; lembra a última usada
  let acc = +localStorage.getItem('mt-imp-acc') || 0;
  if (!S.accounts.some(a => a.id === acc)) acc = S.accounts[0]?.id;
  const accName = () => S.accounts.find(a => a.id === acc)?.name || '';
  const accChips = () => `<div class="acc-pick">${S.accounts.map(a => `<button class="${a.id === acc ? 'on' : ''}" data-acc="${a.id}"><span class="ti tn-conta">${emo(a.emoji)}</span>${esc(a.name)}</button>`).join('')}</div>`;
  const bindAcc = (after) => $$('[data-acc]', el).forEach(b => b.onclick = () => {
    acc = +b.dataset.acc; localStorage.setItem('mt-imp-acc', acc); Sound.play('tap');
    $$('[data-acc]', el).forEach(x => x.classList.toggle('on', x === b)); after?.();
  });
  const { el, close } = sheet(`<h2>Importar extrato${closeBtn}</h2>
    <div id="imp">
      <p class="step"><i>1</i> De qual conta é esse extrato?</p>
      ${accChips()}
      <p class="step"><i>2</i> Escolha o arquivo do banco</p>
      <p class="hint" style="text-align:left;margin:0 0 8px">No app do banco: <b>Extrato → Exportar</b>, em <b>OFX</b> (o melhor) ou <b>CSV</b>. Funciona com Nubank, Inter, PagBank, Itaú, Bradesco, Caixa e planilhas.</p>
      <label class="btn">${ic('download')} Escolher arquivo<input type="file" id="impF" accept=".ofx,.csv,.txt,text/csv,application/x-ofx" hidden></label>
      <p class="hint">O arquivo é lido aqui no seu aparelho e não fica guardado. Lançamentos repetidos são pulados sozinhos.</p>
    </div>`);
  bindAcc();
  $('#impF', el).onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    let text = await file.text();
    if (text.includes('�')) text = new TextDecoder('windows-1252').decode(await file.arrayBuffer()); // bancos antigos
    const parsed = parseStatement(text);
    if (!parsed.length) return toast('😅 Não reconheci esse arquivo. Tente exportar em OFX ou CSV.', { err: true });
    $('#imp', el).innerHTML = thinking.replace('O Tindin está pensando em você…', 'Organizando as categorias…');
    try { rows = (await api('/api/import/preview', { body: { rows: parsed } })).rows.map(r => ({ ...r, on: !r.dup })); }
    catch (err) { oops(err); close(); return; }
    draw();
  };
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const opts = (kind, sel) => catGroups(kind).map(g => `<optgroup label="${esc(g.name || 'Entradas')}">${g.cats.map(c =>
    `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(emoT(c.emoji))} ${esc(c.name)}</option>`).join('')}</optgroup>`).join('');
  const sign = (r) => flip ? -r.amount : r.amount;
  const draw = () => {
    const dups = rows.filter(r => r.dup).length;
    $('#imp', el).innerHTML = `
      <p class="step"><i>1</i> Conta do extrato</p>
      ${accChips()}
      <p class="hint" style="text-align:left;margin:10px 0 4px">${rows.length} lançamentos${dups ? ` · ${dups} já estavam no Tindin (desmarcados)` : ''}. Toque no ícone para trocar a categoria.</p>
      <button class="line" id="flip" style="padding:6px 0">Entradas e saídas vieram trocadas? <span>inverter</span></button>
      <div class="imp-list" id="impL"></div>
      <button class="btn" id="impGo" style="margin-top:12px"></button>`;
    const list = () => {
      $('#impL', el).innerHTML = rows.map((r, i) => {
        const v = sign(r), kind = v >= 0 ? 'in' : 'out', cat = S.categories.find(c => c.id === r.category_id && c.kind === kind);
        return `<div class="imp-row ${r.on ? '' : 'off'}">
          <label class="ti tn-${tone(cat?.box, kind)}">${emo(cat?.emoji || 'h:Tag01')}<select data-c="${i}" aria-label="Categoria">${opts(kind, cat?.id)}</select></label>
          <div class="mid"><b>${esc(r.description)}</b><small>${dayLabel(r.date)}${cat ? ' · ' + esc(cat.name) : ''}${r.dup ? ' · já importado' : ''}</small></div>
          <span class="num ${kind}">${v >= 0 ? '+' : '-'} ${brl(Math.abs(v))}</span>
          <input type="checkbox" data-on="${i}" ${r.on ? 'checked' : ''} aria-label="Importar esta linha"></div>`;
      }).join('');
      const n = rows.filter(r => r.on).length;
      $('#impGo', el).textContent = n ? `Importar ${n} lançamento${n > 1 ? 's' : ''} em ${accName()}` : 'Nada marcado';
      $('#impGo', el).disabled = !n;
      $$('[data-c]', el).forEach(s => s.onchange = () => { rows[+s.dataset.c].category_id = +s.value; Sound.play('tap'); list(); });
      $$('[data-on]', el).forEach(c => c.onchange = () => { rows[+c.dataset.on].on = c.checked; list(); });
    };
    bindAcc(list); // trocar a conta atualiza o botão
    $('#flip', el).onclick = () => { flip = !flip; Sound.play('tap'); list(); };
    $('#impGo', el).onclick = async () => {
      $('#impGo', el).disabled = true;
      const body = { account_id: acc, rows: rows.filter(r => r.on).map(r => ({ ...r, amount: sign(r) })) };
      try {
        const r = await api('/api/import', { body });
        Sound.play('in'); close(); toast(`${r.added} lançamentos importados em ${esc(accName())}${r.skipped ? ` · ${r.skipped} repetidos pulados` : ''}`);
        Object.assign(S, await api('/api/me')); if ($('#boxes')) loadMonth(); else renderMe();
      } catch (e) { oops(e); $('#impGo', el).disabled = false; }
    };
    list();
  };
}

// ---------- Quanto tem em cada conta hoje (começar do zero ou acertar o saldo) ----------
// Digita só números, igual ao valor do lançamento: 1 → 0,01 · 150000 → 1.500,00. O botão "−" deixa negativo (cartão devendo).
function initialSheet() {
  const cents = {}, neg = {}; // valor sem sinal + se está negativo
  S.accounts.forEach(a => { const c = Math.round((+a.balance || 0) * 100); cents[a.id] = Math.abs(c); neg[a.id] = c < 0; });
  const show = (id) => (neg[id] ? '-' : '') + brl(cents[id] / 100).replace(/^R\$\s?/, '');
  const { el, close } = sheet(`<h2>Quanto tem em cada conta?${closeBtn}</h2>
    <p class="page-s" style="margin-top:-6px">Coloque quanto tem <b>hoje</b> em cada conta (olhe no app do banco). O Tindin acerta o saldo sem mexer nos lançamentos. Cartão com fatura em aberto? Toque no <b>−</b> para ficar negativo.</p>
    ${S.accounts.map(a => `<div class="init-row"><span class="ti tn-conta">${emo(a.emoji)}</span><b>${esc(a.name)}</b>
      <div class="init-v ${neg[a.id] ? 'neg' : ''}"><button type="button" class="sign" data-s="${a.id}" aria-label="Negativo">−</button><span>R$</span><input inputmode="numeric" autocomplete="off" data-a="${a.id}" value="${show(a.id)}"></div></div>`).join('')}
    <p class="hint" style="text-align:left">Faltou alguma conta? Crie em <b>Eu → Contas</b>.</p>
    <button class="btn" id="iniGo" style="margin-top:8px">Salvar saldos</button>`);
  $$('[data-a]', el).forEach(i => {
    const id = +i.dataset.a;
    i.oninput = () => { if (!neg[id] && i.value.includes('-')) neg[id] = true; // teclado com "-" também deixa negativo
      cents[id] = Math.min(+i.value.replace(/\D/g, '') || 0, 99999999999); i.value = show(id); i.parentElement.classList.toggle('neg', neg[id]); };
    i.onfocus = () => setTimeout(() => i.setSelectionRange(i.value.length, i.value.length), 0);
  });
  $$('[data-s]', el).forEach(b => b.onclick = () => {
    const id = +b.dataset.s; neg[id] = !neg[id]; Sound.play('tap');
    b.parentElement.classList.toggle('neg', neg[id]); $(`[data-a="${id}"]`, el).value = show(id);
  });
  $('#iniGo', el).onclick = async () => {
    const accounts = S.accounts.map(a => ({ id: a.id, balance: (neg[a.id] ? -cents[a.id] : cents[a.id]) / 100 }));
    try {
      await api('/api/accounts/initial', { method: 'PUT', body: { accounts } });
      Object.assign(S, await api('/api/me'));
      Sound.play('piggy'); close(); toast('🌱 Tudo pronto! Saldo atualizado.');
      if ($('#boxes')) loadMonth(); else renderMe();
    } catch (e) { oops(e); }
  };
}
