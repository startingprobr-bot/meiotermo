// ---------- Lista de compras (estilo bloco de notas) com o preço que já pagamos em cada mercado ----------
const nrm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const daysAgo = (d) => Math.round((Date.parse(todayStr()) - Date.parse(d)) / 864e5);
const agoTxt = (d) => { const n = daysAgo(d); return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`; };
const unitTxt = (u) => ({ KG: '/kg', L: '/L', LT: '/L' }[u] || ' un');
const storeName = (s) => String(s || '').split(/\s+/).slice(0, 2).map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
// preços que valem para o item: código de barras > nome exato do produto > todas as palavras do item no nome
function matchObs(it, obs) {
  if (it.code) { const c = obs.filter(o => o.code === it.code); if (c.length) return c; }
  const n = nrm(it.name); if (!n) return [];
  const exact = obs.filter(o => nrm(o.product) === n || nrm(`${o.product} ${o.brand || ''}`) === n);
  if (exact.length) return exact;
  const words = n.split(' ').filter(w => w.length > 1);
  return obs.filter(o => { const h = nrm(`${o.product || ''} ${o.brand || ''} ${o.name}`); return words.every(w => h.includes(w)); });
}
// por mercado, o preço mais recente (até 120 dias), do mais barato para o mais caro
function byStore(list) {
  const m = {};
  for (const o of list) { if (daysAgo(o.date) > 120) continue; const c = m[o.sk]; if (!c || o.date > c.date) m[o.sk] = o; }
  return Object.values(m).sort((a, b) => a.paid - b.paid);
}

async function shopSheet() {
  let items, obs;
  try { [{ items }, { obs }] = await Promise.all([api('/api/shop'), api('/api/prices')]); } catch (e) { return oops(e); }
  const canScan = 'BarcodeDetector' in window;
  const { el } = sheet(`<h2>Lista de compras${closeBtn}</h2>
    <form class="shop-add" id="shAdd"><input class="desc" id="shIn" list="shDl" placeholder="Adicionar item…" autocomplete="off" maxlength="80" aria-label="Item"><button class="btn sm" aria-label="Adicionar">${ic('plus')}</button></form>
    <datalist id="shDl"></datalist>
    <div id="shTot"></div><div id="shList"></div>
    <button class="btn ghost sm" id="shPr" style="margin-top:12px">${ic('receipt')} Preços que já pagamos</button>`);
  // autocomplete: produtos já comprados (genérico e com marca) e itens de listas antigas
  const sug = new Set(items.map(i => i.name));
  obs.forEach(o => { if (o.product) { sug.add(o.product); if (o.brand) sug.add(`${o.product} ${o.brand}`); } });
  $('#shDl', el).innerHTML = [...sug].sort().map(s => `<option value="${esc(s)}">`).join('');
  const run = async (fn) => { try { await fn(); } catch (e) { oops(e); } };
  const paint = () => {
    const open = items.filter(i => !i.done), done = items.filter(i => i.done);
    const row = (i) => {
      const st = byStore(matchObs(i, obs)), b = st[0];
      return `<div class="shop-it ${i.done ? 'done' : ''}"><button class="shop-ck" data-ck="${i.id}" aria-label="${i.done ? 'Voltar para a lista' : 'Já peguei'}">${i.done ? ic('check') : ''}</button>
        <div class="mid"><b>${esc(i.name)}</b>${b ? `<small><b class="num">${brl(b.paid)}</b>${unitTxt(b.unit)} · ${esc(storeName(b.store))} · ${agoTxt(b.date)}${st.length > 1 ? ` · até ${brl(st.at(-1).paid)}` : ''}</small>` : ''}</div>
        ${!i.done && canScan ? `<button class="icon-btn sm${i.code ? ' on' : ''}" data-sc="${i.id}" aria-label="Ler código de barras">${ic('barcode')}</button>` : ''}
        <button class="xdel" data-rm="${i.id}" aria-label="Apagar">${ic('x')}</button></div>`;
    };
    $('#shList', el).innerHTML = (open.length ? `<div class="card list">${open.map(row).join('')}</div>` : '<div class="empty" style="padding:20px">Lista vazia. Escreva acima o que falta em casa.</div>')
      + (done.length ? `<details class="shop-done"><summary>Já pegos (${done.length})</summary><div class="card list">${done.map(row).join('')}</div><button class="btn ghost sm" id="shClr">Limpar os pegos</button></details>` : '');
    // quanto a lista sairia em cada mercado (com quantos itens dela já temos preço lá)
    const tot = {};
    open.forEach(i => byStore(matchObs(i, obs)).forEach(o => { const t = tot[o.sk] ||= { name: storeName(o.store), v: 0, n: 0 }; t.v += o.paid; t.n++; }));
    const ts = Object.values(tot).sort((a, b) => b.n - a.n || a.v - b.v).slice(0, 4);
    $('#shTot', el).innerHTML = ts.length ? `<div class="card shop-tot">${ts.map(t => `<div><b>${esc(t.name)}</b><span class="num">~${brl(t.v)}</span><small>${t.n} de ${open.length} ${open.length === 1 ? 'item' : 'itens'}</small></div>`).join('')}</div>` : '';
    $$('[data-ck]', el).forEach(b => b.onclick = () => run(async () => {
      const it = items.find(x => x.id === +b.dataset.ck); it.done = it.done ? 0 : 1;
      Sound.play(it.done ? 'pop' : 'tap'); vibrate(10); paint();
      await api('/api/shop/' + it.id, { method: 'PUT', body: { done: !!it.done } });
    }));
    $$('[data-rm]', el).forEach(b => b.onclick = () => run(async () => {
      await api('/api/shop/' + b.dataset.rm, { method: 'DELETE' }); items = items.filter(x => x.id !== +b.dataset.rm); Sound.play('del'); paint();
    }));
    // código de barras lido no mercado: liga o item ao produto exato (marca e tamanho) e às próximas notas
    $$('[data-sc]', el).forEach(b => b.onclick = () => run(async () => {
      const code = await scanCode(['ean_13', 'ean_8', 'upc_a', 'upc_e'], 'Aponte para o código de barras');
      if (!code) return;
      const it = items.find(x => x.id === +b.dataset.sc); it.code = code.replace(/\D/g, '');
      await api('/api/shop/' + it.id, { method: 'PUT', body: { code: it.code } });
      toast(`${ic('check')} Código guardado: as próximas notas reconhecem <b>${esc(it.name)}</b>`, { ms: 4000 }); paint();
    }));
    $('#shClr', el)?.addEventListener('click', () => run(async () => { await api('/api/shop/done', { method: 'DELETE' }); items = items.filter(i => !i.done); Sound.play('del'); paint(); }));
  };
  $('#shAdd', el).onsubmit = (e) => {
    e.preventDefault();
    const v = $('#shIn', el).value.trim(); if (!v) return;
    $('#shIn', el).value = '';
    run(async () => { await api('/api/shop', { body: { name: v } }); Sound.play('tap'); ({ items } = await api('/api/shop')); paint(); });
  };
  $('#shPr', el).onclick = () => pricesSheet(obs);
  paint();
}

// Todos os produtos com o preço mais recente em cada mercado. Tocar corrige nome e marca (vale para as próximas notas).
function pricesSheet(obs) {
  const groups = {};
  obs.forEach(o => { (groups[nrm(`${o.product || o.name} ${o.brand || ''}`)] ||= { p: o.product || o.name, b: o.brand, list: [] }).list.push(o); });
  const all = Object.values(groups).sort((a, b) => a.p.localeCompare(b.p));
  const { el, close } = sheet(`<h2>Preços que já pagamos${closeBtn}</h2>
    <input class="desc" id="prQ" placeholder="Buscar produto…" aria-label="Buscar produto"><p class="hint">Toque num produto para corrigir o nome ou a marca.</p><div id="prL"></div>`);
  const paint = () => {
    const q = nrm($('#prQ', el).value), vis = all.filter(g => !q || nrm(`${g.p} ${g.b || ''} ${g.list[0].name}`).includes(q)).slice(0, 150);
    $('#prL', el).innerHTML = vis.length ? `<div class="card list">${vis.map(g => {
      const st = byStore(g.list);
      return `<button class="fuel-row pr-g" data-g="${all.indexOf(g)}"><div class="mid"><b>${esc(g.p)}${g.b ? ` <span class="tag">${esc(g.b)}</span>` : ''}</b>
        <small>${st.map(o => `${esc(storeName(o.store))} <b class="num">${brl(o.paid)}</b>${unitTxt(o.unit)}`).join(' · ') || 'sem preço nos últimos 4 meses'}</small></div></button>`;
    }).join('')}</div>` : '<div class="empty">Nada ainda. Os preços chegam com as notas que vocês lançam.</div>';
    $$('[data-g]', el).forEach(b => b.onclick = () => editName(all[+b.dataset.g]));
  };
  const editName = (g) => {
    const { el: e2, close: c2 } = sheet(`<h2>Nome do produto${closeBtn}</h2>
      <p class="hint" style="text-align:left">Na nota: ${esc([...new Set(g.list.map(o => o.name))].join(', '))}</p>
      <input class="desc" id="pP" value="${esc(g.p)}" placeholder="Produto (ex.: Leite condensado)" maxlength="60">
      <input class="desc" id="pB" value="${esc(g.b || '')}" placeholder="Marca (ex.: Moça), se importa" maxlength="40" style="margin-top:8px">
      <button class="btn" id="pOk" style="margin-top:10px">Salvar</button>`);
    $('#pOk', e2).onclick = async () => {
      const product = $('#pP', e2).value.trim(), brand = $('#pB', e2).value.trim();
      try {
        for (const k of new Set(g.list.map(o => o.k))) await api('/api/products/name', { method: 'PUT', body: { k, product, brand } });
        g.list.forEach(o => { o.product = product; o.brand = brand || null; });
        Sound.play('save'); c2(); close(); setTimeout(() => pricesSheet(obs), 250);
      } catch (e) { oops(e); }
    };
  };
  $('#prQ', el).oninput = paint;
  paint();
}
