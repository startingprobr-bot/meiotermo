// Tindin · lançar a fatura do cartão de crédito.
// Aceita o PDF do banco (lido aqui no aparelho, com senha se tiver), prints do app (lidos pela IA) ou arquivo CSV/OFX.
// Cada compra vira um lançamento na conta do cartão, com a data do vencimento (é quando o dinheiro sai de verdade).

// ---------- PDF → linhas de texto ----------
let pdfReady = null;
function loadPdfJs() {
  return pdfReady ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = '/vendor/pdfjs/pdf.min.js';
    s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.js'; ok(); };
    s.onerror = () => { pdfReady = null; no(new Error('Não consegui abrir o leitor de PDF')); };
    document.head.append(s);
  });
}
// Junta os pedaços de texto que estão na mesma altura da página: vira uma linha "26/09 LOJA 5,25"
async function pdfLines(buf, password) {
  await loadPdfJs();
  const doc = await pdfjsLib.getDocument({ data: buf, password }).promise;
  const lines = [];
  for (let p = 1; p <= Math.min(doc.numPages, 30); p++) {
    const items = (await (await doc.getPage(p)).getTextContent()).items.filter(i => i.str.trim());
    const rows = [];
    for (const it of items) {
      const y = it.transform[5], x = it.transform[4];
      let r = rows.find(r => Math.abs(r.y - y) < 3);
      if (!r) rows.push(r = { y, parts: [] });
      r.parts.push({ x, s: it.str.trim() });
    }
    rows.sort((a, b) => b.y - a.y).forEach(r => lines.push(r.parts.sort((a, b) => a.x - b.x).map(p => p.s).join(' ').replace(/\s+/g, ' ')));
  }
  return lines;
}

// ---------- Texto da fatura → compras ----------
const SKIP = /subtotal|total|pagamento (recebido|efetuado|da fatura)|fatura anterior|saldo|limite|encargo|juros|iof|cet\b|m[ií]nimo/i;
function parseBillText(lines) {
  const all = lines.join('\n');
  const dm = all.match(/vencimento:?\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  const due = dm ? `${dm[3]}-${dm[2]}-${dm[1]}` : null;
  const tm = all.match(/total (?:da (?:sua )?fatura|a pagar)\s*:?\s*R?\$?\s*([\d.]+,\d{2})/i);
  const total = tm ? brNum(tm[1]) : null;
  const items = [];
  for (const l of lines) {
    // "26/09 LOJA X 5,25" · "05/10 LOJA PARC 03/10 120,00" · "07/10 ESTORNO LOJA -15,90"
    const m = l.match(/^(\d{2})\/(\d{2})(?:\/\d{2,4})?\s+(.+?)\s+(-\s?)?R?\$?\s?(\d{1,3}(?:\.\d{3})*,\d{2})(\s?-)?$/);
    if (!m || SKIP.test(m[3])) continue;
    let desc = m[3].trim(), installment = null;
    const pm = desc.match(/\s*(?:parc(?:ela)?\.?\s*)?(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})$/i);
    if (pm && +pm[1] >= 1 && +pm[1] <= +pm[2] && +pm[2] <= 48) { installment = `${+pm[1]}/${+pm[2]}`; desc = desc.slice(0, pm.index).trim(); }
    let year = due ? +due.slice(0, 4) : new Date().getFullYear();
    if (due && +m[2] > +due.slice(5, 7)) year--; // compra de dezembro numa fatura de janeiro
    const neg = !!(m[4] || m[6]) || /estorno|cr[eé]dito|reembolso|devolu/i.test(desc);
    items.push({ date: `${year}-${m[2]}-${m[1]}`, description: desc, amount: (neg ? -1 : 1) * brNum(m[5]), installment, refunded: false });
  }
  return { due, total, items };
}

// ---------- A tela ----------
function billSheet() {
  let acc = +localStorage.getItem('mt-bill-acc') || S.accounts.find(a => /cart|card|cr[eé]dito/i.test(a.name))?.id || S.accounts[0]?.id;
  if (!S.accounts.some(a => a.id === acc)) acc = S.accounts[0]?.id;
  const accName = () => S.accounts.find(a => a.id === acc)?.name || '';
  const accChips = () => `<div class="acc-pick">${S.accounts.map(a => `<button class="${a.id === acc ? 'on' : ''}" data-acc="${a.id}"><span class="ti tn-conta">${emo(a.emoji)}</span>${esc(a.name)}</button>`).join('')}</div>`;
  const { el, close } = sheet(`<h2>Lançar fatura${closeBtn}</h2>
    <div id="bill">
      <p class="step"><i>1</i> De qual cartão é a fatura?</p>
      ${accChips()}
      <p class="step"><i>2</i> Mande a fatura</p>
      <div class="bill-opts">
        <label class="bill-opt">${ic('receipt')}<b>PDF da fatura</b><small>o que o banco manda por e-mail ou no app</small><input type="file" id="bPdf" accept="application/pdf,.pdf" hidden></label>
        <label class="bill-opt">${ic('gallery')}<b>Prints do app</b><small>pode escolher várias imagens</small><input type="file" id="bImg" accept="image/*" multiple hidden></label>
        <label class="bill-opt">${ic('download')}<b>Arquivo CSV ou OFX</b><small>Nubank, Inter e outros exportam</small><input type="file" id="bCsv" accept=".ofx,.csv,.txt,text/csv,application/x-ofx" hidden></label>
      </div>
      <p class="hint">O PDF é lido aqui no seu aparelho. Cada compra vira um lançamento no cartão, na data do vencimento.</p>
    </div>`);
  const bindAcc = (after) => $$('[data-acc]', el).forEach(b => b.onclick = () => {
    acc = +b.dataset.acc; localStorage.setItem('mt-bill-acc', acc); Sound.play('tap');
    $$('[data-acc]', el).forEach(x => x.classList.toggle('on', x === b)); after?.();
  });
  bindAcc();
  const busy = (txt) => { $('#bill', el).innerHTML = thinking.replace('O Tindin está pensando em você…', txt); };

  // PDF: tenta ler sozinho; se o banco protegeu com senha, pergunta; se as regras não entenderem, a IA ajuda
  $('#bPdf', el).onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const buf = await file.arrayBuffer();
    const tryRead = async (password) => {
      busy('Lendo o PDF…');
      let lines;
      try { lines = await pdfLines(buf.slice(0), password); }
      catch (err) {
        if (err?.name === 'PasswordException') return askPassword(err.code === 2);
        toast('😅 Não consegui abrir esse PDF.', { err: true }); return billSheetReset();
      }
      let bill = parseBillText(lines);
      if (!bill.items.length) {
        busy('A IA está lendo a fatura…');
        try { bill = await api('/api/bill/read', { body: { text: lines.join('\n') } }); } catch (err) { oops(err); return billSheetReset(); }
      }
      review(bill);
    };
    const askPassword = (wrong) => {
      $('#bill', el).innerHTML = `<div class="card" style="padding:16px"><b>${ic('lock')} Essa fatura tem senha</b>
        <p class="page-s" style="margin:6px 0 12px">${wrong ? 'Senha não confere. ' : ''}Muitos bancos usam os primeiros números do CPF do titular. A senha não é guardada.</p>
        <input id="bPw" type="password" inputmode="numeric" autocomplete="off" placeholder="Senha do PDF"><button class="btn" id="bPwGo" style="margin-top:12px">Abrir</button></div>`;
      $('#bPw', el).focus();
      $('#bPwGo', el).onclick = () => tryRead($('#bPw', el).value);
      $('#bPw', el).onkeydown = (ev) => { if (ev.key === 'Enter') tryRead(ev.target.value); };
    };
    tryRead();
  };
  // Prints: diminui cada imagem e manda para a IA ler junto
  $('#bImg', el).onchange = async (e) => {
    const files = [...e.target.files].slice(0, 8); if (!files.length) return;
    busy(`A IA está lendo ${files.length > 1 ? `os ${files.length} prints` : 'o print'}…`);
    try { review(await api('/api/bill/read', { body: { images: await Promise.all(files.map(f => shrink(f, 1400))) } })); }
    catch (err) { oops(err); billSheetReset(); }
  };
  // CSV/OFX: mesmo leitor do extrato; compras vêm negativas ou positivas conforme o banco
  $('#bCsv', el).onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    let text = await file.text();
    if (text.includes('�')) text = new TextDecoder('windows-1252').decode(await file.arrayBuffer());
    const rows = parseStatement(text);
    if (!rows.length) return toast('😅 Não reconheci esse arquivo.', { err: true });
    // fatura em CSV costuma trazer compra como valor positivo: se a maioria for positiva, inverte
    const flip = rows.filter(r => r.amount > 0).length > rows.length / 2;
    review({ due: null, total: null, items: rows.map(r => ({ date: r.date, description: r.description, amount: flip ? r.amount : -r.amount, installment: null, refunded: false })) });
  };
  function billSheetReset() { close(); setTimeout(billSheet, 250); }

  // ---------- Conferir e lançar ----------
  let rows = [], due = null, total = null, matches = [], replace = new Set(), billName = '';
  const SRC = { memoria: 'memória', nome: 'pelo nome', palavra: 'pelo nome', ia: 'IA' };
  async function review(bill) {
    due = bill.due; total = bill.total;
    if (!bill.items.length) { toast('😅 Não achei compras nessa fatura.', { err: true }); return billSheetReset(); }
    busy('Organizando as categorias…');
    const seen = {};
    const pre = bill.items.map(i => {
      const desc = `${i.description}${i.installment ? ` (${i.installment})` : ''}`;
      const key = `${i.date}|${i.amount}|${desc}`; seen[key] = (seen[key] || 0) + 1;
      return { date: due || i.date || todayStr(), amount: -i.amount, description: desc, buy: i.date, refunded: i.refunded,
        ext: `fatura:${due || ''}:${key}:${seen[key]}` };
    });
    try {
      rows = (await api('/api/import/preview', { body: { rows: pre } })).rows.map((r, i) => ({ ...r, buy: pre[i].buy, refunded: pre[i].refunded, on: !r.dup && !pre[i].refunded }));
    } catch (err) { oops(err); return billSheetReset(); }
    try { // achar o "Cartão R$ X" já lançado é só uma ajuda: se falhar, segue sem
      const sum = rows.filter(r => r.on).reduce((a, r) => a - r.amount, 0);
      matches = (await api(`/api/bill/match?due=${due || rows[0].date}&total=${total || sum}`)).rows || [];
      replace = new Set(matches.filter(m => m.same).map(m => m.id));
    } catch { matches = []; }
    draw();
  }
  const opts = (kind, sel) => catGroups(kind).map(g => `<optgroup label="${esc(g.name || 'Entradas')}">${g.cats.map(c =>
    `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(emoT(c.emoji))} ${esc(c.name)}</option>`).join('')}</optgroup>`).join('');
  function draw() {
    const sum = rows.filter(r => r.on).reduce((a, r) => a - r.amount, 0);
    const diff = total ? Math.round((total - sum) * 100) / 100 : 0;
    $('#bill', el).innerHTML = `
      ${accChips()}
      <label class="bill-name"><small>Nome na lista</small><input id="bName" maxlength="80" value="${esc(billName || `Fatura ${accName()}`)}"></label>
      <div class="bill-head card">
        <label><small>Data do pagamento</small><input type="date" id="bDue" value="${due || rows[0]?.date || todayStr()}"></label>
        <div><small>Total da fatura</small><b class="num">${total ? brl(total) : '—'}</b></div>
        <div><small>Marcado</small><b class="num ${diff ? 'warn' : 'ok'}">${brl(sum)}</b></div>
      </div>
      ${diff ? `<p class="hint bill-diff">${ic('bulb')} A soma das compras marcadas dá ${brl(Math.abs(diff))} ${diff > 0 ? 'a menos' : 'a mais'} que o total. Pode ser juros, anuidade, crédito ou uma linha desmarcada.</p>` : ''}
      ${matches.length ? `<div class="bill-rep"><b>Já lançaram essa fatura como um valor só?</b><small>Marque para trocar pelas compras detalhadas (não conta duas vezes)</small>
        ${matches.map(m => `<label><input type="checkbox" data-rep="${m.id}" ${replace.has(m.id) ? 'checked' : ''}><span class="grow">${esc(m.description)} · ${shortDate(m.date)}${m.account ? ' · ' + esc(m.account) : ''}</span><b class="num">${brl(m.amount)}</b></label>`).join('')}</div>` : ''}
      <p class="hint" style="text-align:left;margin:10px 0 4px">${rows.length} compras. Toque no ícone para trocar a categoria.</p>
      <div class="imp-list" id="bL"></div>
      <button class="btn" id="bGo" style="margin-top:12px"></button>`;
    $('#bL', el).innerHTML = rows.map((r, i) => {
      const kind = r.amount >= 0 ? 'in' : 'out', cat = S.categories.find(c => c.id === r.category_id && c.kind === kind);
      return `<div class="imp-row ${r.on ? '' : 'off'}">
        <label class="ti tn-${tone(cat?.box, kind)}">${emo(cat?.emoji || 'h:Tag01')}<select data-c="${i}" aria-label="Categoria">${opts(kind, cat?.id)}</select></label>
        <div class="mid"><b>${esc(r.description)}</b><small>${r.buy ? 'compra ' + shortDate(r.buy) : ''}${cat ? ' · ' + esc(cat.name) : ''}${r.source ? ` <span class="tag src">${SRC[r.source]}</span>` : r.picked ? '' : ' <span class="tag wait">confira</span>'}${r.refunded ? ' · <span class="tag wait">reembolsado</span>' : ''}${r.dup ? ' · já lançado' : ''}</small></div>
        <span class="num ${kind}">${kind === 'in' ? '+' : '-'} ${brl(Math.abs(r.amount))}</span>
        <input type="checkbox" data-on="${i}" ${r.on ? 'checked' : ''} aria-label="Lançar esta compra"></div>`;
    }).join('');
    const n = rows.filter(r => r.on).length;
    $('#bGo', el).textContent = n ? `Lançar ${n} compra${n > 1 ? 's' : ''} no ${accName()}` : 'Nada marcado';
    $('#bGo', el).disabled = !n;
    bindAcc(() => { billName = ''; draw(); });
    $('#bName', el).oninput = (e) => { billName = e.target.value; };
    // pagou antes (ou depois) do vencimento: muda o dia de todas as compras de uma vez
    $('#bDue', el).onchange = (e) => { if (!e.target.value) return; due = e.target.value; rows.forEach(r => { r.date = due; }); Sound.play('tap'); draw(); };
    $$('[data-c]', el).forEach(s => s.onchange = () => { const r = rows[+s.dataset.c]; r.category_id = +s.value; r.source = null; r.picked = true; Sound.play('tap'); draw(); });
    $$('[data-on]', el).forEach(c => c.onchange = () => { rows[+c.dataset.on].on = c.checked; draw(); });
    $$('[data-rep]', el).forEach(c => c.onchange = () => { c.checked ? replace.add(+c.dataset.rep) : replace.delete(+c.dataset.rep); Sound.play('tap'); });
    $('#bGo', el).onclick = async () => {
      $('#bGo', el).disabled = true;
      try {
        const name = ($('#bName', el).value || '').trim() || `Fatura ${accName()}`;
        const r = await api('/api/import', { body: { account_id: acc, bill: { name, due, total }, replace_ids: [...replace], rows: rows.filter(x => x.on) } });
        Sound.play('out'); close();
        toast(`${ic('check')} ${r.added} compras lançadas no ${esc(accName())}${replace.size ? ' · o valor único foi trocado' : ''}`);
        localStorage.setItem('mt-bill-acc', acc);
        if (due && due.slice(0, 7) !== S.ym && S.tab === 'home') { S.ym = due.slice(0, 7); renderHome(); } else refresh();
      } catch (err) { oops(err); $('#bGo', el).disabled = false; }
    };
  }
}
