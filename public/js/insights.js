// Tindin · "Pergunte ao Tindin" (conversa com a IA + recados para o par) e os gráficos de gastos.

// ---------- Conversa ----------
// O histórico da conversa com a IA fica só neste aparelho, durante o uso. Os recados ficam guardados no servidor.
const CHAT = { history: [] };
const foldName = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const timeOf = (d) => new Date(String(d).replace(' ', 'T') + (String(d).endsWith('Z') ? '' : 'Z')).getTime() || Date.now();

async function chatSheet() {
  const p = partner();
  const { el } = sheet(`<div class="chat"><h2><span class="chat-t">${ic('ai')} Pergunte ao Tindin</span>${closeBtn}</h2>
    <div class="chat-l" id="chL"><div class="thinking"><span class="dots"><i></i><i></i><i></i></span></div></div>
    <div class="chat-at hide" id="chAt"></div>
    <div class="chat-in"><textarea id="chQ" rows="1" maxlength="800" placeholder="Pergunte qualquer coisa${p ? ` ou @${esc(p.name)} para mandar um recado` : ''}"></textarea>
      <button class="chat-go" id="chGo" aria-label="Enviar">${ic('right')}</button></div></div>`);
  const list = $('#chL', el), q = $('#chQ', el);
  let recados = [];
  const bubble = (b) => {
    if (b.kind === 'ai') return `<div class="bub ai"><span class="who">${ic('ai')}</span><p>${esc(b.text).replace(/\n/g, '<br>')}</p></div>`;
    if (b.kind === 'me') return `<div class="bub me"><p>${esc(b.text)}</p></div>`;
    if (b.kind === 'msg') { // recado do casal
      const who = memberOf(b.from), to = b.mine ? S.members.find(m => m.id !== b.from) : S.me;
      return `<div class="bub ${b.mine ? 'me' : 'them'} msg">${b.mine ? '' : `<span class="who av" style="background:${who.color}">${esc(who.emoji)}</span>`}
        <div><small class="tag-msg">${ic('heart')} ${b.mine ? `recado para ${esc(to?.name || '')}` : `recado de ${esc(who.name)}`}</small><p>${esc(b.text)}</p>
        ${b.original ? `<small class="orig">Você escreveu: "${esc(b.original)}"</small>` : ''}</div></div>`;
    }
    return '';
  };
  const paint = () => {
    const items = [...recados.map(r => ({ kind: 'msg', ...r, t: timeOf(r.at) })), ...CHAT.history.map(h => ({ ...h, kind: h.me ? 'me' : 'ai' }))].sort((a, b) => a.t - b.t);
    list.innerHTML = items.length ? items.map(bubble).join('') : `<div class="chat-empty"><span class="big-ic">${ic('ai')}</span>
      <b>Oi, ${esc(S.me.name)}! Pergunte o que quiser sobre o dinheiro de vocês.</b>
      <div class="chips">${['Para onde foi nosso dinheiro este mês?', 'Quanto ainda dá para gastar no Viver?', 'O que é reserva de emergência?']
        .map(s => `<button class="chip" data-s="${esc(s)}">${esc(s)}</button>`).join('')}${p ? `<button class="chip at" data-s="@${esc(p.name)} ">${ic('heart')} Recado para ${esc(p.name)}</button>` : ''}</div></div>`;
    $$('[data-s]', list).forEach(c => c.onclick = () => { q.value = c.dataset.s; q.focus(); grow(); atHint(); if (!c.dataset.s.startsWith('@')) send(); });
    list.scrollTop = list.scrollHeight;
  };
  const grow = () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 120) + 'px'; };
  // digitou "@": sugere o nome do par
  const atHint = () => {
    const m = q.value.match(/^@(\S*)$/), box = $('#chAt', el);
    box.classList.toggle('hide', !(m && p && foldName(p.name).startsWith(foldName(m[1]))));
    if (!p) return;
    box.innerHTML = `<button class="chip at">${ic('heart')} @${esc(p.name)} <small>mandar recado</small></button>`;
    $('button', box).onclick = () => { q.value = `@${p.name} `; q.focus(); box.classList.add('hide'); };
  };
  q.oninput = () => { grow(); atHint(); };
  q.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  $('#chGo', el).onclick = () => send();

  async function send() {
    const text = q.value.trim(); if (!text) return;
    const at = text.match(/^@(\S+)\s+([\s\S]+)/);
    if (at) return recado(at[1], at[2].trim());
    if (/^@/.test(text)) return toast(`Escreva o recado depois do nome. Ex.: @${esc(p?.name || 'Carol')} vamos combinar o mercado?`);
    q.value = ''; grow(); Sound.play('tap');
    CHAT.history.push({ me: true, text, t: Date.now() }); paint();
    list.insertAdjacentHTML('beforeend', `<div class="bub ai"><span class="who">${ic('ai')}</span><p><span class="dots"><i></i><i></i><i></i></span></p></div>`);
    list.scrollTop = list.scrollHeight;
    try {
      const r = await api('/api/ask', { body: { q: text, history: CHAT.history.slice(-9, -1) } });
      CHAT.history.push({ me: false, text: r.text, t: Date.now() }); Sound.play('advice');
    } catch (e) { CHAT.history.push({ me: false, text: 'Não consegui responder agora. Tente de novo em instantes.', t: Date.now() }); }
    paint();
  }
  // Recado: a IA reescreve no jeito de quem vai ler; a pessoa confere antes de enviar
  async function recado(name, text) {
    q.value = ''; grow();
    const card = document.createElement('div'); card.className = 'bub me msg pending';
    card.innerHTML = `<div><small class="tag-msg">${ic('heart')} preparando o recado…</small><p><span class="dots"><i></i><i></i><i></i></span></p></div>`;
    list.append(card); list.scrollTop = list.scrollHeight;
    let pv;
    try { pv = await api('/api/messages/preview', { body: { to: name, text } }); } catch (e) { card.remove(); q.value = `@${name} ${text}`; return oops(e); }
    card.innerHTML = `<div>${pv.sensitive ? `<small class="sens">${ic('heart')} ${esc(pv.to.name)} marcou esta semana como mais sensível. Se der, deixe assuntos pesados para outro dia.</small>` : ''}
      <small class="tag-msg">${ic('heart')} ${pv.ai ? `vai chegar assim para ${esc(pv.to.name)}` : `recado para ${esc(pv.to.name)}`}</small><p>${esc(pv.text)}</p>
      ${pv.ai ? `<small class="orig">Você escreveu: "${esc(text)}"</small>` : '<small class="orig">A IA está sem chave, então o recado vai do seu jeito.</small>'}
      <div class="msg-btns"><button class="btn sm" data-go="ai">Enviar</button>${pv.ai ? '<button class="btn ghost sm" data-go="mine">Do meu jeito</button>' : ''}<button class="btn ghost sm" data-go="no">Cancelar</button></div></div>`;
    list.scrollTop = list.scrollHeight;
    $$('[data-go]', card).forEach(b => b.onclick = async () => {
      if (b.dataset.go === 'no') { card.remove(); q.value = `@${name} ${text}`; return; }
      b.disabled = true;
      try {
        await api('/api/messages', { body: { to: name, original: text, text: b.dataset.go === 'ai' ? pv.text : text } });
        Sound.play('save'); toast(`${ic('heart')} Recado enviado para ${esc(pv.to.name)}`);
        card.remove(); await loadRecados();
      } catch (e) { oops(e); b.disabled = false; }
    });
  }
  async function loadRecados() {
    try { recados = (await api('/api/messages')).items; } catch { recados = []; }
    $('#aiBadge')?.classList.add('hide');
    paint();
  }
  await loadRecados();
  if (matchMedia('(min-width: 700px)').matches) q.focus();
}
// bolinha no ícone da IA quando chegou recado
async function checkRecados() {
  try { const { n } = await api('/api/messages/unread'); $('#aiBadge')?.classList.toggle('hide', !n); } catch { /* sem bolinha */ }
}

// ---------- Sininho: tudo o que pede atenção num lugar só ----------
// "Lembrar depois" esconde um item por 3 dias (fica só neste aparelho).
const snoozed = () => { try { return JSON.parse(localStorage.getItem('mt-bell-snooze') || '{}'); } catch { return {}; } };
const snooze = (id, days = 3) => { const s = snoozed(); s[id] = Date.now() + days * 864e5; localStorage.setItem('mt-bell-snooze', JSON.stringify(s)); };
async function inboxItems() {
  const [ib, br] = await Promise.all([api('/api/inbox'), api('/api/brief').catch(() => ({ answers: {} }))]);
  const ans = br.answers || {}, man = ans.sexo === 'homem';
  const qs = Q.filter(s => !s.couple && !(s.t === 'cycle' && man));
  const done = qs.filter(s => s.t === 'cycle' ? (br.cycle || ans.ciclo) : ans[s.k] !== undefined).length;
  const sn = snoozed(), live = (id) => !(sn[id] > Date.now());
  const items = [];
  if (ib.recados.n) items.push({ id: 'recado', ic: 'heart', tone: 'pink', n: ib.recados.n, title: ib.recados.n === 1 ? `Recado de ${ib.recados.from}` : `${ib.recados.n} recados de ${ib.recados.from}`, text: 'Toque para ler e responder', go: () => chatSheet() });
  if (ib.stage === 1) items.push({ id: 'alerta', ic: 'bell', tone: 'peach', title: 'Momento de respirar', text: ib.reason, go: () => { const t = $('#hcTrack'); if (t) t.scrollTo({ left: t.clientWidth, behavior: 'smooth' }); } });
  if (ib.pendentes) items.push({ id: 'pend', ic: 'clock', tone: 'butter', title: ib.pendentes === 1 ? '1 conta esperando ser paga' : `${ib.pendentes} contas esperando ser pagas`, text: 'Já venceram ou vencem hoje', go: () => pendingSheet() });
  ib.over.forEach(o => items.push({ id: 'over-' + o.k, ic: 'wallet', tone: 'peach', title: `${o.name || (BOXES[o.k]?.n || 'Uma caixinha')} passou do combinado`, text: `Passou ${brl(-o.left)} este mês. Dá para compensar no próximo.`, go: () => boxesSheet() }));
  if (done < qs.length && live('brief')) items.push({ id: 'brief', ic: 'sparkle', tone: 'lav', title: done ? `Termine o seu briefing (${done} de ${qs.length})` : 'Me conta sobre você (8 min)', text: 'Continue de onde parou. Assim a IA fala do seu jeito.', go: () => briefSheet(), snooze: true });
  if (ib.note && live('note-' + ib.week)) items.push({ id: 'note-' + ib.week, ic: 'ai', tone: 'lav', title: 'Recado da semana do Tindin', text: ib.note, go: () => sheet(`<h2><span>${ic('ai')} Recado do Tindin</span>${closeBtn}</h2><p class="note-full">${esc(ib.note)}</p>`), snooze: 7 });
  if (window.PushManager && !pushOn() && live('push')) items.push({ id: 'push', ic: 'phone', tone: 'sky', title: 'Ligue os avisos no celular', text: 'Para saber na hora quando chegar recado ou lançamento', go: () => go('me'), snooze: 14 });
  return { items, news: ib.news };
}
// número na bolinha + balanço quando aparece algo novo desde a última vez que abriu o sininho
async function refreshBell() {
  const b = $('#bellB'); if (!b) return;
  let r; try { r = await inboxItems(); } catch { return; }
  const n = r.items.reduce((a, i) => a + (i.n || 1), 0), sig = r.items.map(i => i.id + (i.n || '')).join('|');
  $('#bellN').textContent = n > 9 ? '9+' : n; $('#bellN').classList.toggle('hide', !n);
  b.classList.toggle('ring', !!n && sig !== localStorage.getItem('mt-bell-seen'));
  b._sig = sig;
}
async function bellSheet() {
  const b = $('#bellB'); if (b) { localStorage.setItem('mt-bell-seen', b._sig || ''); b.classList.remove('ring'); }
  const { el, close } = sheet(`<h2><span>${ic('bell')} Avisos</span>${closeBtn}</h2><div id="bellL">${thinking}</div>`);
  let r; try { r = await inboxItems(); } catch (e) { return oops(e); }
  const box = $('#bellL', el);
  box.innerHTML = (r.items.length ? `<div class="card bell-list">${r.items.map((it, i) => `<div class="bell-it"><button class="bell-go" data-i="${i}">
      <span class="tr-ic t-${it.tone}">${ic(it.ic)}${it.n > 1 ? `<i>${it.n}</i>` : ''}</span><span class="grow"><b>${esc(it.title)}</b><small>${esc(it.text)}</small></span>${ic('right')}</button>
      ${it.snooze ? `<button class="bell-later" data-s="${i}">lembrar depois</button>` : ''}</div>`).join('')}</div>`
    : `<div class="card empty" style="padding:22px"><span class="big-ic">${ic('check')}</span><b>Tudo em dia!</b><p>Nada pedindo atenção agora.</p></div>`)
    + (r.news.length ? `<div class="section-t" style="margin-top:16px"><h3>Novidades</h3></div><div class="card bell-list">${r.news.map(n => `<button class="bell-news" data-tx="${n.tx_id || ''}">
      <div class="avatar sm" style="background:${n.color}">${esc(n.emoji)}</div><span class="grow">${esc(n.text.replace(/^\S+\s/, ''))}</span></button>`).join('')}</div>` : '');
  $$('[data-i]', box).forEach(x => x.onclick = () => { const it = r.items[+x.dataset.i]; Sound.play('tap'); close(); setTimeout(() => it.go(), 230); });
  $$('[data-s]', box).forEach(x => x.onclick = () => { const it = r.items[+x.dataset.s]; snooze(it.id, it.snooze === true ? 3 : it.snooze); Sound.play('tap'); x.closest('.bell-it').remove(); refreshBell(); });
  $$('[data-tx]', box).forEach(x => x.onclick = () => { if (!x.dataset.tx) return; Sound.play('tap'); close(); setTimeout(() => openTx(+x.dataset.tx), 230); });
}

// ---------- Nosso momento (tela inicial) ----------
// Etapa da jornada com barra de progresso, metas e uma faixa de dicas para a realidade de agora.
const STAGE_SHORT = ['Respirar', 'Colchão', 'Construindo', 'Sonhos', 'Investir'];
const STAGE_IC = ['leaf', 'leaf', 'piggy', 'piggy', 'sparkle', 'spark'];
async function renderMoment(host) {
  if (!host) return;
  let mo; try { mo = await api('/api/moment'); } catch { host.innerHTML = ''; return; }
  const bar = `<div class="journey" aria-label="Jornada: etapa ${mo.stage} de 5">
      <div class="jr-track">${STAGE_SHORT.map((_, i) => `<i class="${mo.stage && i < mo.stage ? 'done' : ''} ${i === mo.stage - 1 ? 'cur' : ''}"></i>`).join('')}
        ${mo.stage ? `<b class="jr-dot" style="left:${Math.min(100, mo.pos / 5 * 100)}%"></b>` : ''}</div>
      <div class="jr-lbl">${STAGE_SHORT.map((n, i) => `<span class="${i === mo.stage - 1 ? 'on' : ''}">${n}</span>`).join('')}</div></div>`;
  // página 2 do carrossel: só a etapa e a jornada (toque abre as metas)
  host.innerHTML = `<button class="card moment st${mo.stage}" id="moB">
      <div class="mo-h"><span class="mo-badge">${ic(STAGE_IC[mo.stage])} ${mo.stage ? `Etapa ${mo.stage} · ` : ''}${esc(mo.label)}</span><span class="mo-more">metas ${ic('right')}</span></div>
      <p class="mo-r">${esc(mo.reason)}</p>${bar}
      ${mo.next ? `<p class="mo-next">Faltam <b class="num">${brl(mo.next.missing)}</b> para chegar em <b>${esc(mo.next.label)}</b></p>` : ''}</button>`;
  $('#moB', host).onclick = () => { Sound.play('tap'); goalsSheet(mo); };
  renderTipsSlide($('#tipsSlide'), mo, () => renderMoment(host));
}
// Página 3 do carrossel: recados e dicas em lista curta (no máximo 4 linhas). Tocar abre o passo a passo.
function renderTipsSlide(box, mo, again) {
  if (!box) return;
  const rows = [];
  if (mo.recado) rows.push(`<button class="tr-row recado" data-go="chat"><span class="tr-ic">${ic('heart')}</span><span class="grow"><small>recado de ${esc(mo.recado.from)}</small><b>${esc(mo.recado.text)}</b></span></button>`);
  if (mo.note) rows.push(`<button class="tr-row note" data-go="note"><span class="tr-ic">${ic('ai')}</span><span class="grow"><small>recado do Tindin</small><b>${esc(mo.note)}</b></span></button>`);
  const tipRow = (t, i) => `<button class="tr-row" data-see="${i}"><span class="tr-ic">${ic('bulb')}</span><span class="grow"><small>${esc(t.cat)}</small><b>${esc(t.title)}</b></span>${ic('right')}</button>`;
  mo.tips.slice(0, Math.max(0, 3 - rows.length)).forEach((t, i) => rows.push(tipRow(t, i)));
  box.innerHTML = `<div class="card tips-card"><div class="tc-h"><b>Recados e dicas</b>${mo.tips.length ? `<button id="tcAll">ver ${mo.tips.length > 1 ? `as ${mo.tips.length}` : ''} dicas</button>` : ''}</div>
    ${rows.join('') || '<p class="tc-empty">Tudo em dia por aqui. Novas dicas aparecem conforme vocês lançam.</p>'}</div>`;
  $('#tcAll', box)?.addEventListener('click', () => {
    Sound.play('tap');
    const { el, close } = sheet(`<h2><span>Dicas para agora</span>${closeBtn}</h2><div class="card tips-card">${mo.tips.map(tipRow).join('')}</div>`);
    $$('[data-see]', el).forEach(b => b.onclick = () => { close(); setTimeout(() => tipSheet(mo.tips[+b.dataset.see], again), 250); });
  });
  $('#hcBadge')?.classList.toggle('hide', !mo.recado);
  $$('[data-go=chat]', box).forEach(b => b.onclick = () => { Sound.play('tap'); chatSheet(); });
  $$('[data-go=note]', box).forEach(b => b.onclick = () => { Sound.play('tap'); sheet(`<h2><span>${ic('ai')} Recado do Tindin</span>${closeBtn}</h2><p class="note-full">${esc(mo.note)}</p>`); });
  $$('[data-see]', box).forEach(b => b.onclick = () => { Sound.play('tap'); tipSheet(mo.tips[+b.dataset.see], again); });
}
// Passo a passo de uma dica, com "Já fiz" e "Não serve" (some da lista e entra outra)
function tipSheet(t, after) {
  const { el, close } = sheet(`<h2><span>${esc(t.title)}</span>${closeBtn}</h2><p class="page-s" style="margin-top:-6px">${esc(t.text)}</p>
    <ol class="tip-steps">${t.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    ${t.link ? `<a class="btn" href="${esc(t.link)}" target="_blank" rel="noopener">${ic('right')} Abrir o site oficial</a>` : ''}
    ${t.action === 'brief' ? `<button class="btn" id="tsBrief">${ic('sparkle')} Responder agora</button>` : ''}
    <div class="btns" style="margin-top:10px"><button class="btn ghost sm" data-mark="feito">${ic('check')} Já fiz</button><button class="btn ghost sm" data-mark="nao">Não serve para nós</button></div>`);
  $('#tsBrief', el)?.addEventListener('click', () => { close(); setTimeout(() => briefSheet(), 250); });
  $$('[data-mark]', el).forEach(b => b.onclick = async () => {
    try {
      await api(`/api/tips/${t.id}`, { body: { status: b.dataset.mark } });
      Sound.play(b.dataset.mark === 'feito' ? 'save' : 'tap'); vibrate(8); close();
      toast(b.dataset.mark === 'feito' ? `${ic('check')} Boa! Uma a menos` : 'Tudo bem, vou trazer outra');
      after?.();
    } catch (e) { oops(e); }
  });
}
// Metas com barras de progresso e o "por que esse número?"
function goalsSheet(mo) {
  sheet(`<h2><span>Nossas metas</span>${closeBtn}</h2>
    <p class="page-s" style="margin-top:-6px">Custo de vida essencial: <b class="num">${brl(mo.custo)}</b> por mês${mo.variable ? ` · renda variável (base: <b class="num">${brl(mo.refIncome)}</b>)` : ''}.</p>
    ${mo.goals.map(g => `<div class="card goal"><div class="goal-h"><b>${esc(g.name)}</b><span>${g.pct.toLocaleString('pt-BR')}%</span></div>
      <div class="bar"><i style="width:${Math.max(1, g.pct)}%"></i></div>
      <div class="goal-v"><span class="num">${brl(g.current)}</span><span>de <b class="num">${brl(g.target)}</b></span></div>
      ${g.target > g.current ? `<small class="goal-f">Falta <b class="num">${brl(g.target - g.current)}</b></small>` : `<small class="goal-f ok">${ic('check')} Meta alcançada</small>`}
      <details class="goal-why"><summary>Por que esse número?</summary><p>${esc(g.why)}</p></details></div>`).join('')}
    <p class="hint" style="text-align:left">A regra 50/30/20 é o acordo do mês: Essencial, Viver e Guardar. Dá para ajustar em "Nosso acordo do mês".</p>`);
}

// ---------- Gráficos ----------
// Cores das caixinhas (validadas para daltonismo e contraste): Essencial azul, Guardar verde, Viver mostarda, extras lilás.
const BOX_COLOR = { essencial: '#3B82C4', guardar: '#2F9C77', viver: '#B8862A' };
const boxColor = (box) => BOX_COLOR[box] || ((S.family.extras || []).some(x => x.k === box) ? '#7B68D9' : BOX_COLOR.essencial);
const boxName = (box) => boxList().find(b => b[0] === box)?.[1].n || 'Essencial';
const kfmt = (v) => v >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : Math.round(v).toLocaleString('pt-BR');

function tipLayer() {
  let t = $('#chartTip');
  if (!t) { t = document.createElement('div'); t.id = 'chartTip'; t.className = 'chart-tip hide'; document.body.append(t); }
  return t;
}
// mostra a dica perto do dedo/mouse; some ao sair
function bindTip(root, sel, html) {
  const tip = tipLayer();
  const show = (el, x, y) => {
    tip.innerHTML = html(el); tip.classList.remove('hide');
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; tip.style.top = Math.max(8, y - h - 14) + 'px';
  };
  $$(sel, root).forEach(el => {
    el.onpointerenter = el.onpointermove = (e) => { if (e.pointerType === 'mouse') show(el, e.clientX, e.clientY); };
    el.onpointerleave = () => tip.classList.add('hide');
    el.onclick = (e) => { show(el, e.clientX, e.clientY); clearTimeout(tip._t); tip._t = setTimeout(() => tip.classList.add('hide'), 2500); };
  });
}

async function renderCharts(host) {
  host.innerHTML = `<div class="card chart"><div class="thinking"><span class="dots"><i></i><i></i><i></i></span> Montando os gráficos…</div></div>`;
  let d; try { d = await api('/api/stats?ym=' + S.ym); } catch (e) { host.innerHTML = ''; return; }
  const mName = MONTHS_L[+d.ym.slice(5) - 1], total = d.cats.reduce((a, c) => a + c.v, 0);
  const prev = d.months[d.months.length - 2], cur = d.months[d.months.length - 1];
  const diff = prev?.saiu ? Math.round((cur.saiu - prev.saiu) / prev.saiu * 100) : null;


  // 1) Para onde foi o dinheiro: barras deitadas, da maior para a menor, cor = caixinha
  const cats = d.cats.slice(0, 8), rest = d.cats.slice(8);
  if (rest.length) cats.push({ id: 0, name: `Outras ${rest.length}`, emoji: 'h:Tag01', box: null, v: rest.reduce((a, c) => a + c.v, 0), n: rest.reduce((a, c) => a + c.n, 0), other: true });
  const max = Math.max(...cats.map(c => c.v), 1), boxes = [...new Set(cats.filter(c => !c.other).map(c => c.box || 'essencial'))];
  const where = !d.cats.length ? `<div class="empty" style="padding:18px 0"><b>Nada saiu em ${mName} ainda</b></div>` : `
    <div class="legend">${boxes.map(b => `<span><i style="background:${boxColor(b)}"></i>${esc(boxName(b))}</span>`).join('')}</div>
    <div class="hbars">${cats.map((c, i) => `<div class="hbar" data-i="${i}">
      <span class="ti tn-${c.other ? 'conta' : tone(c.box, 'out')}">${emo(c.emoji || 'h:Tag01')}</span>
      <div class="hb-m"><div class="hb-t"><b>${esc(c.name)}</b><span class="num">${brl(c.v)}</span></div>
        <div class="hb-track"><i style="width:${Math.max(2, c.v / max * 100)}%;background:${c.other ? '#A19BB5' : boxColor(c.box || 'essencial')}"></i></div></div></div>`).join('')}</div>`;

  // 2) Entrou e saiu nos últimos 6 meses: colunas lado a lado (Saiu com listras, além da cor)
  const W = 320, H = 150, top = 12, bot = 22, mx = Math.max(...d.months.flatMap(m => [m.entrou, m.saiu]), 1);
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(mx))); return Math.ceil(mx / p) * p; })();
  const y = (v) => top + (H - top - bot) * (1 - v / nice), gw = W / 6, bw = Math.min(16, gw / 2 - 6);
  const grid = [0, .5, 1].map(f => `<line x1="0" x2="${W}" y1="${y(nice * f)}" y2="${y(nice * f)}" class="gl"/>${f ? `<text x="0" y="${y(nice * f) - 3}" class="gt">${kfmt(nice * f)}</text>` : ''}`).join('');
  const bar = (x, v, fill) => {
    const h = Math.max(0, y(0) - y(v)); if (h < .5) return ''; const r = Math.min(4, h, bw / 2);
    return `<path d="M${x},${y(0)} v${-(h - r)} q0,${-r} ${r},${-r} h${bw - 2 * r} q${r},0 ${r},${r} v${h - r} z" fill="${fill}"/>`;
  };
  const cols = d.months.map((m, i) => {
    const cx = gw * i + gw / 2, on = m.ym === d.ym;
    return `<g class="col ${on ? 'on' : ''}" data-i="${i}"><rect x="${gw * i}" y="0" width="${gw}" height="${H}" fill="transparent"/>
      ${bar(cx - bw - 1, m.entrou, '#2F9C77')}${bar(cx + 1, m.saiu, 'url(#hatch)')}
      <text x="${cx}" y="${H - 6}" class="mt">${MONTHS[+m.ym.slice(5) - 1]}</text></g>`;
  }).join('');
  const flow = `<div class="legend"><span><i style="background:#2F9C77"></i>Entrou</span><span><i class="hatch"></i>Saiu</span></div>
    <svg viewBox="0 0 ${W} ${H}" class="cols" role="img" aria-label="Entrou e saiu por mês, últimos 6 meses">
      <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#D2654F"/><line x1="0" y1="0" x2="0" y2="6" stroke="#fff" stroke-width="1.6" stroke-opacity=".45"/></pattern></defs>
      ${grid}${cols}</svg>
    <details class="tbl"><summary>ver em tabela</summary><table><tr><th>Mês</th><th>Entrou</th><th>Saiu</th><th>Sobrou</th></tr>
      ${d.months.map(m => `<tr><td>${MONTHS[+m.ym.slice(5) - 1]}/${m.ym.slice(2, 4)}</td><td>${brl(m.entrou)}</td><td>${brl(m.saiu)}</td><td>${brl(m.entrou - m.saiu)}</td></tr>`).join('')}</table></details>`;

  host.innerHTML = `
    <div class="card chart"><h3>Para onde foi o dinheiro em ${mName}</h3>
      <p class="chart-s">Saiu <b>${brl(total)}</b>${diff !== null && isFinite(diff) && diff ? ` · ${diff > 0 ? `${diff}% a mais` : `${-diff}% a menos`} que em ${MONTHS_L[+prev.ym.slice(5) - 1]}` : ''}</p>
      ${where}</div>
    <div class="card chart"><h3>Entrou e saiu nos últimos 6 meses</h3>${flow}</div>`;
  bindTip(host, '.hbar', (el) => { const c = cats[+el.dataset.i]; return `<b>${esc(c.name)}</b>${brl(c.v)} · ${Math.round(c.v / total * 100)}% do que saiu<br><small>${c.n} ${c.n === 1 ? 'lançamento' : 'lançamentos'}${c.box ? ' · caixinha ' + esc(boxName(c.box)) : ''}</small>`; });
  // toque numa barra: mostra logo abaixo os lançamentos daquela categoria no mês
  let box = null;
  $$('.hbar', host).forEach(el => el.addEventListener('click', async () => {
    const c = cats[+el.dataset.i], on = el.classList.contains('on');
    $$('.hbar.on', host).forEach(x => x.classList.remove('on')); box?.remove();
    if (on) return;
    el.classList.add('on');
    const ids = c.other ? rest.map(r => r.id) : [c.id];
    let txs; try { ({ txs } = await api('/api/month?ym=' + d.ym)); } catch (e) { return oops(e); }
    const list = txs.filter(t => t.type === 'out' && !t.xfer && ids.some(i => i ? t.category_id === i : !t.category_id));
    box = document.createElement('div'); box.className = 'card chart';
    box.innerHTML = `<h3>${esc(c.name)} · ${brl(list.reduce((a, t) => a + +t.amount, 0))}</h3><div class="list">${list.map((t, i) => txRow(t, i)).join('') || '<div class="empty"><b>Nada aqui</b></div>'}</div>`;
    host.querySelector('.card.chart').after(box); bindRows(box);
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }));
  bindTip(host, '.col', (el) => { const m = d.months[+el.dataset.i]; return `<b>${MONTHS_L[+m.ym.slice(5) - 1]} de ${m.ym.slice(0, 4)}</b>Entrou ${brl(m.entrou)}<br>Saiu ${brl(m.saiu)}<br><small>Sobrou ${brl(m.entrou - m.saiu)}</small>`; });
}
