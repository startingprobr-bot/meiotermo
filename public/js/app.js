// Tindin · app (celular e computador)
const S = { tab: 'home', ym: null, data: null, filter: { acc: null, type: 'all', cat: null } };
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (n) => (n < 0 ? '-' : '') + 'R$ ' + Math.abs(+n || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTHS_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const shiftDay = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dayLabel = (s) => {
  if (s === todayStr()) return 'Hoje';
  if (s === shiftDay(todayStr(), -1)) return 'Ontem';
  if (s === shiftDay(todayStr(), 1)) return 'Amanhã';
  const d = new Date(s + 'T12:00');
  const w = WEEK[d.getDay()];
  return `${w[0].toUpperCase() + w.slice(1)}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
};
const brl0 = (n) => 'R$ ' + Math.round(+n || 0).toLocaleString('pt-BR');
const shortDate = (s) => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };

const ICONS = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  tips: '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  cart: '<path d="M3 4h2l2.2 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  barcode: '<path d="M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12"/>',
  fuel: '<path d="M4 20V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v15"/><path d="M3 20h12"/><path d="M6.5 8h5"/><path d="M14 10h2.5a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  filter: '<path d="M4 5h16l-6 8v5l-4 2v-7z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
  in: '<path d="M12 4v13"/><path d="M6 11l6 6 6-6"/><path d="M5 20h14"/>',
  out: '<path d="M12 20V7"/><path d="M6 13l6-6 6 6"/><path d="M5 4h14"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 11l7.6-4M8.2 13l7.6 4"/>',
  spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
};
const ic = (n) => { const k = HUGE_UI[n];
  return `<svg class="i ${k ? 'huge' : ''}" viewBox="0 0 24 24" aria-hidden="true">${k ? HUGE[k] : ICONS[n]}</svg>`; };
// menu de baixo: contorno normal e, na aba ativa, o mesmo ícone em duas cores
const icNav = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`; // menu de baixo: desenhos próprios do app
// Ícone de categoria/conta/caixinha: "i:Nome" é um ícone Iconsax; qualquer outra coisa é emoji
const emo = (v) => /^[hi]:/.test(String(v || '')) ? `<svg class="ix" viewBox="0 0 24 24" aria-hidden="true">${HUGE[v.slice(2)] || HUGE.Tag01}</svg>` : esc(v || '');
const emoT = (v) => /^[hi]:/.test(String(v || '')) ? '' : (v || ''); // para listas de opção, onde desenho não cabe

async function api(url, opts = {}) {
  const r = await fetch(url, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers: opts.body ? { 'Content-Type': 'application/json' } : {}, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !url.startsWith('/api/auth')) { renderAuth(); throw new Error('login'); }
  if (!r.ok) throw new Error(j.error || `Não deu certo (erro ${r.status}). Tente de novo.`);
  return j;
}

// ---------- Efeitos ----------
function toast(html, opts = {}) {
  const t = document.createElement('div');
  t.className = 'toast' + (opts.err ? ' err' : '');
  t.innerHTML = html;
  $('#toasts').append(t);
  const bye = () => { t.classList.add('bye'); setTimeout(() => t.remove(), 300); };
  t.onclick = () => { bye(); opts.onClick?.(); };
  setTimeout(bye, opts.ms || 3800);
}
const oops = (e) => { if (e.message !== 'login') toast(`😅 ${esc(e.message)}`, { err: true }); };
function coins(fromEl, kind) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = fromEl?.getBoundingClientRect() || { left: innerWidth / 2, top: innerHeight - 100, width: 0 };
  const set = kind === 'in' ? ['🪙', '💰', '🪙', '✨', '🪙', '💚'] : kind === 'guardar' ? ['🐷', '🪙', '✨', '🪙', '💚'] : ['🪙', '💸', '🪙', '🪙'];
  set.forEach((e, i) => {
    const c = document.createElement('div');
    c.className = 'coin-fx' + (kind === 'out' ? ' down' : '');
    c.textContent = e;
    c.style.left = r.left + r.width / 2 - 13 + (Math.random() * 60 - 30) + 'px';
    c.style.top = r.top + 'px';
    c.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
    c.style.setProperty('--rot', (Math.random() * 360 - 180) + 'deg');
    c.style.animationDelay = i * 60 + 'ms';
    document.body.append(c);
    setTimeout(() => c.remove(), 1400 + i * 60);
  });
}
function countUp(el, to) {
  const from = +el.dataset.v || 0; el.dataset.v = to;
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = brl(to); return; }
  const t0 = performance.now(), dur = 700;
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = brl(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const vibrate = (p) => navigator.vibrate?.(p);

// ---------- Folhas ----------
function sheet(html, { onClose } = {}) {
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog"><div class="grab"></div>${html}</div>`;
  $('#sheets').append(bg);
  document.body.style.overflow = 'hidden';
  const close = () => {
    if (bg.classList.contains('closing')) return;
    bg.classList.add('closing');
    setTimeout(() => { bg.remove(); if (!$('#sheets').children.length) document.body.style.overflow = ''; onClose?.(); }, 220);
  };
  bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
  bg._close = close; guardBack(); // o "voltar" do celular fecha esta janela
  // arrastar para baixo fecha
  const sh = $('.sheet', bg); let y0 = null;
  sh.addEventListener('touchstart', (e) => { y0 = sh.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  sh.addEventListener('touchmove', (e) => { if (y0 !== null && e.touches[0].clientY - y0 > 0) sh.style.transform = `translateY(${(e.touches[0].clientY - y0) * .6}px)`; }, { passive: true });
  sh.addEventListener('touchend', (e) => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 110) close(); else sh.style.transform = ''; y0 = null; });
  return { el: sh, close };
}
// Teclado aberto: as janelas passam a usar só a parte visível da tela (o botão de lançar fica acima do teclado)
if (window.visualViewport) {
  const vv = window.visualViewport, fit = () => {
    const kb = window.innerHeight - vv.height - vv.offsetTop > 80 || vv.height < window.innerHeight - 80;
    document.documentElement.style.setProperty('--vvh', kb ? vv.height + 'px' : '100dvh');
    document.documentElement.style.setProperty('--vvt', kb ? vv.offsetTop + 'px' : '0px');
    if (kb) setTimeout(() => document.activeElement?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 80);
  };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
}
const closeBtn = `<button class="icon-btn" data-close aria-label="Fechar">${ic('x')}</button>`;

// ---------- Entrada ----------
const EMOJIS = ['🙂', '😎', '🌸', '🦊', '🐻', '🦋', '🌻', '🍀', '⭐', '🐱', '🌙', '💜'];
const STYLE_OPTS = [
  ['poupador', 'h:PiggyBank', 'Gosto de guardar', 'Fico tranquilo(a) quando sobra dinheiro'],
  ['equilibrado', 'h:Yoga01', 'Busco equilíbrio', 'Um pouco de cada'],
  ['vivedor', 'h:Flower', 'Gosto de aproveitar', 'A vida é para ser vivida hoje'],
];
function renderAuth(mode = 'login') {
  const f = { style: 'equilibrado', emoji: '🙂' };
  const code = new URLSearchParams(location.search).get('convite');
  if (code && mode === 'login') mode = 'join';
  $('#app').innerHTML = `<div class="auth"><div class="auth-card">
    <div class="logo"><img src="/icons/icon.svg" alt=""><h1>Tindin</h1><p>Dinheiro a dois. Deu match nas finanças.</p></div>
    <div class="tabs">${[['login', 'Entrar'], ['register', 'Criar família'], ['join', 'Tenho código']].map(([k, t]) => `<button data-mode="${k}" class="${k === mode ? 'on' : ''}">${t}</button>`).join('')}</div>
    <form id="af" autocomplete="on">
      ${mode === 'join' ? `<div class="field"><label>Código da família</label><input name="code" value="${esc(code || '')}" placeholder="Ex.: 3FA9C1" maxlength="6" style="text-transform:uppercase;letter-spacing:.2em;font-weight:900;text-align:center"></div>` : ''}
      ${mode !== 'login' ? `<div class="field"><label>Seu nome</label><input name="name" placeholder="Como quer ser chamado(a)?" maxlength="40" autocomplete="given-name"></div>
        <div class="field"><label>Seu emoji</label><div class="emojis">${EMOJIS.map(e => `<button type="button" data-emoji="${e}" class="${e === f.emoji ? 'on' : ''}">${e}</button>`).join('')}</div></div>
        <div class="field"><label>Seu jeito com dinheiro</label><div class="styles">${STYLE_OPTS.map(([k, e, t, s]) => `<button type="button" class="style-opt ${k === f.style ? 'on' : ''}" data-style="${k}"><span>${emo(e)}</span><div><b>${t}</b><small>${s}</small></div></button>`).join('')}</div></div>` : ''}
      <div class="field"><label>E-mail</label><input name="email" type="email" autocomplete="email" placeholder="voce@email.com"></div>
      ${mode === 'reset' ? `<div class="field"><label>Código que você recebeu</label><input name="code" inputmode="numeric" maxlength="6" placeholder="6 números" style="letter-spacing:.2em;font-weight:900;text-align:center"></div>` : ''}
      ${pwField('password', mode === 'reset' ? 'Nova senha' : 'Senha', mode === 'login' ? 'Sua senha' : 'Pelo menos 6 caracteres', mode === 'login' ? 'current-password' : 'new-password')}
      <button class="btn" type="submit">${{ login: 'Entrar', register: 'Criar nossa família', join: 'Entrar na família', reset: 'Salvar nova senha e entrar' }[mode]}</button>
      <p class="err-msg" id="aerr"></p>
      ${mode === 'login' ? '<button type="button" class="mini-link" id="forgot" style="display:block;margin:4px auto 0">Esqueci minha senha</button>' : ''}
      ${mode === 'reset' ? `<p class="hint" style="text-align:left">Peça para alguém da família abrir o Tindin em <b>Eu → Nossa família</b> e tocar em <b>“esqueceu a senha?”</b> ao lado do seu nome. Vai aparecer um código de 6 números.<br><br>Está logado no celular? Lá mesmo dá para trocar em <b>Eu → Configurações do app → Mudar minha senha</b>.</p>
        <button type="button" class="mini-link" id="back" style="display:block;margin:8px auto 0">Voltar para entrar</button>` : ''}
    </form></div></div>`;
  bindEyes();
  $('#forgot')?.addEventListener('click', () => { Sound.play('tap'); renderAuth('reset'); });
  $('#back')?.addEventListener('click', () => { Sound.play('tap'); renderAuth('login'); });
  $$('.tabs button').forEach(b => b.onclick = () => { Sound.play('tap'); renderAuth(b.dataset.mode); });
  $$('[data-emoji]').forEach(b => b.onclick = () => { f.emoji = b.dataset.emoji; $$('[data-emoji]').forEach(x => x.classList.toggle('on', x === b)); Sound.play('tap'); });
  $$('[data-style]').forEach(b => b.onclick = () => { f.style = b.dataset.style; $$('[data-style]').forEach(x => x.classList.toggle('on', x === b)); Sound.play('tap'); });
  $('#af').onsubmit = async (e) => {
    e.preventDefault(); Sound.unlock();
    const body = { ...Object.fromEntries(new FormData(e.target)), ...f };
    const btn = $('button[type=submit]', e.target); btn.disabled = true;
    try {
      await api('/api/auth/' + mode, { body });
      history.replaceState(null, '', '/');
      Sound.play('in'); boot();
    } catch (err) { $('#aerr').textContent = err.message; btn.disabled = false; }
  };
}

// ---------- App ----------
async function boot() {
  try { Object.assign(S, await api('/api/me')); } catch (e) { if (e.message === 'login') return; return renderAuth(); }
  S.ym = S.ym || todayStr().slice(0, 7);
  renderShell();
  go(S.tab);
  pollNotices(); setInterval(pollNotices, 15000);
  // Versão nova depois do deploy: ao voltar para o app, confere e recarrega sozinho (sem janela aberta, para não perder o que digitou)
  const myV = (document.querySelector('script[src*="app.js"]')?.src.match(/[?&]v=([^&]+)/) || [])[1];
  const checkVersion = async () => {
    if (!myV || $('#sheets').children.length) return;
    try { const r = await fetch('/api/version', { cache: 'no-store' }).then(x => x.json()); if (r.v && r.v !== myV) location.reload(); } catch { /* sem sinal, tudo bem */ }
  };
  setTimeout(checkVersion, 3000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkVersion(); pollNotices(); if (S.tab === 'home') loadMonth(); } });
  if ('serviceWorker' in navigator) {
    // versão nova publicada: o service worker novo assume e a tela recarrega sozinha uma vez
    const hadSW = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(r => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
    }).catch(() => {});
  }
  route();
  setTimeout(dueSheet, 900);
}
// Ao abrir o app: se há conta para hoje (ou atrasada), uma janela chama a atenção. Uma vez por dia.
async function dueSheet() {
  const day = todayStr();
  if (localStorage.getItem('mt-due-day') === day || $('#sheets').children.length) return;
  let txs; try { ({ txs } = await api('/api/pending')); } catch { return; }
  const now = txs.filter(t => dueOf(t) === 'now'), soon = txs.filter(t => dueOf(t) === 'soon');
  if (!now.length) return;
  localStorage.setItem('mt-due-day', day);
  const sum = now.reduce((a, t) => a + t.amount, 0);
  const { el, close } = sheet(`<div class="due-hero"><span class="due-bell">${ic('bell')}</span><h2>${now.length === 1 ? 'Tem 1 conta para pagar' : `Tem ${now.length} contas para pagar`}</h2>
    <p>Hoje ou já vencidas · <b>${brl(sum)}</b></p></div>
    <div class="card list">${now.map((t, i) => txRow(t, i)).join('')}</div>
    ${soon.length ? `<p class="due-sub">Amanhã vence</p><div class="card list">${soon.map((t, i) => txRow(t, i)).join('')}</div>` : ''}
    <button class="btn" id="dueOk" style="margin-top:12px">Entendi</button>`);
  $('#dueOk', el).onclick = close; bindRows(el);
  Sound.play('pop'); vibrate([20, 60, 20]);
}
function route() {
  const m = location.hash.match(/^#tx\/(\d+)/);
  if (m) { history.replaceState(null, '', '/'); openTx(+m[1]); }
  else if (location.hash === '#chat') { history.replaceState(null, '', '/'); chatSheet(); } // aviso de recado do par
}
addEventListener('hashchange', route);

function renderShell() {
  $('#app').innerHTML = `<main class="wrap" id="main"></main>
  <nav class="nav">
    <button data-tab="home" aria-label="Início">${icNav('home')}</button>
    <button data-tab="tips" aria-label="Análise e conselhos">${icNav('tips')}<i class="badge hide" id="tipBadge"></i></button>
    <button class="plus" id="plus" aria-label="Novo lançamento">${ic('plus')}</button>
    <button class="cam" id="cam" aria-label="Abastecimento">${icNav('fuel')}</button>
    <button data-tab="me" aria-label="Eu">${icNav('user')}</button>
  </nav>
  <input type="file" accept="image/*" capture="environment" id="camInput" hidden>
  <input type="file" accept="image/*" id="galInput" multiple hidden>`;
  $$('.nav [data-tab]').forEach(b => b.onclick = () => { Sound.play('tap'); go(b.dataset.tab); });
  $('#plus').onclick = () => { Sound.play('pop'); txForm(); };
  // o botão da barra agora é o abastecimento; a nota (foto ou galeria) fica dentro do "+"
  $('#cam').onclick = () => { Sound.play('tap'); fuelSheet(); };
  ['#camInput', '#galInput'].forEach(s => $(s).onchange = (e) => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) addShots(fs); });
}
// ---------- Botão "voltar" do celular ----------
// Deixamos sempre uma "página extra" no histórico enquanto houver algo para voltar. Ao apertar voltar:
// fecha a janela de cima → sai da seleção → volta para o Início → só então sai do app.
let guarded = false;
function guardBack() { if (!guarded) { history.pushState({ tindin: 1 }, ''); guarded = true; } }
addEventListener('popstate', () => {
  guarded = false;
  const open = () => $$('#sheets .sheet-bg:not(.closing)');
  if (open().length) open().at(-1)._close();
  else if (S.sel) endSelect();
  else if (S.tab && S.tab !== 'home') go('home');
  else return history.back(); // nada para voltar: sai do app
  if (open().length || S.sel || S.tab !== 'home') guardBack();
});

function go(tab) {
  S.tab = tab; if (S.sel) endSelect();
  if (tab !== 'home') guardBack();
  $$('.nav [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  scrollTo({ top: 0 });
  if (tab === 'home') renderHome(); else if (tab === 'tips') renderTips(); else renderMe();
}
const memberOf = (id) => S.members.find(m => m.id === id) || { emoji: '🙂', color: '#ddd', name: '' };
const partner = () => S.members.find(m => m.id !== S.me.id);

// ---------- Início ----------
// Barra de meses contínua: rola de lado e depois de dezembro vem janeiro (o ano aparece pequeno em janeiro)
const addYm = (ym, n) => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`; };
function monthChips() {
  const nowYm = todayStr().slice(0, 7);
  return Array.from({ length: 49 }, (_, i) => addYm(S.ym, i - 24)).map((k, i) => {
    const mo = +k.slice(5), yr = k.slice(0, 4), showYr = mo === 1 || i === 0 || yr !== nowYm.slice(0, 4) && k === S.ym;
    return `<button class="mchip ${k === S.ym ? 'on' : ''} ${k === nowYm ? 'now' : ''}" data-ym="${k}">${MONTHS[mo - 1]}${showYr ? `<small>${yr}</small>` : ''}</button>`;
  }).join('');
}
// Trocar de mês sem refazer a tela: a rolagem e o carrossel ficam onde estão
function centerMonth(smooth = true) {
  const box = $('#months'), on = $('#months .mchip.on'); if (!box || !on) return;
  box.scrollTo({ left: on.offsetLeft - box.clientWidth / 2 + on.offsetWidth / 2, behavior: smooth ? 'smooth' : 'auto' });
}
function bindMonths() { $$('#months .mchip').forEach(b => b.onclick = () => { Sound.play('tap'); vibrate(8); setMonth(b.dataset.ym); }); }
function setMonth(ym, swiped = false) {
  if (ym === S.ym || S.tab !== 'home' || !$('#months')) return;
  S.slide = ym > S.ym ? 1 : -1; // de que lado a lista nova entra
  S.ym = ym;
  if (!$(`#months [data-ym="${ym}"]`)) { $('#months').innerHTML = monthChips(); bindMonths(); }
  $$('#months .mchip').forEach(b => b.classList.toggle('on', b.dataset.ym === ym));
  centerMonth();
  $('#prevL').textContent = `${ym < todayStr().slice(0, 7) ? 'Saldo final em' : 'Previsto em'} ${MONTHS_L[+ym.slice(5) - 1]}`;
  if (!swiped) $('#feed')?.classList.add('loading'); // no arraste a lista velha já saiu da tela
  loadMonth();
}
// Arrastar a lista de lançamentos para a direita volta um mês; para a esquerda avança
function swipeMonths(el) {
  let x0 = null, y0 = 0, lock = null; // lock: 'x' quando o dedo está mesmo arrastando de lado
  el.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; lock = null; el.style.transition = 'none'; }, { passive: true });
  // a lista acompanha o dedo (com um pouco de resistência)
  el.addEventListener('touchmove', (e) => {
    if (x0 === null) return;
    const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
    if (!lock && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) lock = Math.abs(dx) > Math.abs(dy) * 1.4 ? 'x' : 'y';
    if (lock === 'x') { el.style.transform = `translateX(${dx * .55}px)`; el.style.opacity = String(Math.max(.35, 1 - Math.abs(dx) / 420)); }
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (lock === 'x' && Math.abs(dx) > 70) { // passou do ponto: a lista sai de lado e a do outro mês entra do lado oposto
      vibrate(8);
      el.style.transition = 'transform .16s ease-in, opacity .16s ease-in';
      el.style.transform = `translateX(${dx > 0 ? 70 : -70}px)`; el.style.opacity = '0';
      setTimeout(() => setMonth(addYm(S.ym, dx > 0 ? -1 : 1), true), 130);
    } else { // largou antes: volta para o lugar
      el.style.transition = 'transform .25s var(--ease-out), opacity .25s'; el.style.transform = ''; el.style.opacity = '';
    }
    lock = null;
  });
}
function renderHome() {
  const [y, m] = S.ym.split('-').map(Number), nowYm = todayStr().slice(0, 7);
  const greet = new Date().getHours() < 12 ? 'Bom dia' : new Date().getHours() < 18 ? 'Boa tarde' : 'Boa noite';
  $('#main').innerHTML = `
  <header class="top">
    <button class="me-chip" id="meChip" aria-label="Meu perfil"><div class="avatar" style="background:${S.me.color}">${esc(S.me.emoji)}</div><small>${esc(S.family.name)}</small></button>
    <span class="grow"></span>
    <button class="icon-btn bell" id="bellB" aria-label="Avisos">${ic('bell')}<i class="bell-n hide" id="bellN"></i></button>
    <button class="icon-btn ai-btn" id="aiB" aria-label="Pergunte ao Tindin">${ic('ai')}<i class="badge hide" id="aiBadge"></i></button>
    <button class="icon-btn" id="snd" aria-label="Som">${ic(Sound.on() ? 'sound' : 'mute')}</button>
    <button class="icon-btn" id="shopB" aria-label="Lista de compras">${ic('cart')}</button>
    <button class="icon-btn" id="srch" aria-label="Buscar">${ic('search')}</button>
  </header>
  <div class="months" id="months">${monthChips()}</div>
  <div class="grid">
    <section class="side">
      <button class="install hide" id="inst"><span class="ie">${ic('phone')}</span><span class="grow"><b>Instale no seu celular</b><small>Vira um ícone na tela, abre como app</small></span><span class="inst-x" id="instX" aria-label="Agora não">${ic('x')}</span></button>
      <!-- Carrossel do topo: arraste para o lado. 1) resumo  2) nosso momento  3) recados e dicas -->
      <div class="hero-car">
        <div class="hc-track" id="hcTrack">
          <div class="hero hc-slide">
            <div class="lbl hero-lbl">Saldo atual<button class="eye" id="eyeB" aria-label="Esconder valores">${ic(localStorage.getItem('mt-hide-money') === '1' ? 'eyeOff' : 'eye')}</button></div>
            <div class="big num" id="saldo">R$ 0,00</div>
            <div class="acc-bal" id="accBal"></div>
            <div class="mini-flow"><span class="in">${ic('in')} Entrou <b class="num" id="entrou">R$ 0,00</b></span><span class="out">${ic('out')} Saiu <b class="num" id="saiu">R$ 0,00</b></span></div>
            <div class="row"><div><div class="lbl" id="prevL">${y + '-' + pad(m) < nowYm ? 'Saldo final em' : 'Previsto em'} ${MONTHS_L[m - 1]}</div><b class="num" id="prev">R$ 0,00</b></div><span class="pill" id="mood"></span></div>
          </div>
          <div class="hc-slide" id="moment"><div class="card moment"><div class="thinking"><span class="dots"><i></i><i></i><i></i></span></div></div></div>
          <div class="hc-slide" id="tipsSlide"><div class="card tips-card"><div class="thinking"><span class="dots"><i></i><i></i><i></i></span></div></div></div>
        </div>
        <div class="hc-dots" id="hcDots"><button class="on" aria-label="Resumo"></button><button aria-label="Nosso momento"></button><button aria-label="Recados e dicas"><i class="badge hide" id="hcBadge"></i></button></div>
      </div>
      <button class="pending hide" id="pend">${ic('clock')}<span class="grow" id="pendT"></span>${ic('right')}</button>
      <div class="section-t"><h3>Nosso acordo do mês</h3><button id="editBoxes">ajustar</button></div>
      <div class="boxes" id="boxes"></div>
    </section>
    <section>
      <div class="section-t"><h3>Lançamentos</h3><span class="grow"></span><span id="count" style="white-space:nowrap;color:var(--muted);font-weight:800;font-size:13px"></span>
        <button class="sel-btn" id="filtB" aria-label="Filtrar lançamentos">${ic('filter')}</button>
        <button class="sel-btn" id="selB" aria-label="Selecionar vários">${ic('check')}</button></div>
      <div id="fbar" class="hide"></div>
      <div id="feed"><div class="card list"><div class="empty"><span class="dots"><i></i><i></i><i></i></span></div></div></div>
    </section>
  </div>`;
  bindMonths(); centerMonth(false);
  swipeMonths($('#feed'));
  $('#snd').onclick = (e) => { const on = Sound.toggle(); e.currentTarget.innerHTML = ic(on ? 'sound' : 'mute'); };
  $('#srch').onclick = () => { Sound.play('tap'); searchSheet(); };
  $('#aiB').onclick = () => { Sound.play('pop'); chatSheet(); };
  $('#meChip').onclick = () => { Sound.play('tap'); go('me'); };
  $('#bellB').onclick = () => { Sound.play('tap'); bellSheet(); };
  $('#shopB').onclick = () => { Sound.play('tap'); shopSheet(); };
  // carrossel do topo: bolinhas acompanham o arraste e levam à página tocada
  { const tr = $('#hcTrack'), dots = $$('#hcDots button');
    const cur = () => Math.round(tr.scrollLeft / tr.clientWidth);
    tr.addEventListener('scroll', () => { const i = cur(); dots.forEach((d, k) => d.classList.toggle('on', k === i)); }, { passive: true });
    dots.forEach((d, k) => d.onclick = () => { Sound.play('tap'); tr.scrollTo({ left: k * tr.clientWidth, behavior: 'smooth' }); }); }
  // olhinho: esconde saldo, contas e entrou/saiu (o app lembra a escolha)
  $('#eyeB').onclick = (e) => {
    const hide = !document.body.classList.contains('hide-money');
    document.body.classList.toggle('hide-money', hide); localStorage.setItem('mt-hide-money', hide ? '1' : '0');
    e.currentTarget.innerHTML = ic(hide ? 'eyeOff' : 'eye'); e.currentTarget.setAttribute('aria-label', hide ? 'Mostrar valores' : 'Esconder valores');
    Sound.play('tap'); vibrate(6);
  };
  document.body.classList.toggle('hide-money', localStorage.getItem('mt-hide-money') === '1');
  checkRecados();
  $('#pend').onclick = () => { Sound.play('tap'); pendingSheet(); };
  $('#editBoxes').onclick = () => { Sound.play('tap'); boxesSheet(); };
  $('#selB').onclick = () => { Sound.play('tap'); S.sel ? endSelect() : startSelect(); };
  $('#filtB').onclick = () => { Sound.play('tap'); S.filterOpen = !S.filterOpen; paintFilter(); };
  S.sel = null; $('.bulk')?.remove(); $('.nav')?.classList.remove('hide');
  $('#inst').classList.toggle('hide', installed() || localStorage.getItem('mt-install') === 'later');
  $('#inst').onclick = (e) => { if (e.target.closest('#instX')) { localStorage.setItem('mt-install', 'later'); $('#inst').remove(); return; } installApp(); };
  loadMonth();
}

async function loadMonth() {
  if (S.tab !== 'home' || !$('#feed')) return;
  const ym = S.ym;
  let d; try { d = await api('/api/month?ym=' + ym); } catch (e) { const f = $('#feed'); if (f) { f.classList.remove('loading'); f.style.transform = ''; f.style.opacity = ''; f.style.transition = ''; } return oops(e); }
  if (ym !== S.ym || !$('#feed')) return;
  const feedEl = $('#feed'); feedEl.classList.remove('loading');
  S.data = d;
  const s = d.summary;
  countUp($('#saldo'), s.saldo); $('#saldo').classList.toggle('neg', s.saldo < 0);
  countUp($('#prev'), s.previsto); countUp($('#entrou'), s.entrou); countUp($('#saiu'), s.saiu);
  const past = ym < todayStr().slice(0, 7); // mês que já fechou: o "previsto" é o saldo final
  $('#mood').innerHTML = past ? `${ic('check')} mês fechado` : s.previsto >= s.saldo && s.previsto > 0 ? `${ic('leaf')} no azul` : s.previsto < 0 ? `${ic('heart')} bora ajustar` : `${ic('sparkle')} seguindo`;
  $('#pend').classList.toggle('hide', !s.pendentes);
  $('#pendT').textContent = s.pendentes === 1 ? '1 conta esperando ser paga' : `${s.pendentes} contas esperando ser pagas`;
  if (d.accounts) S.accounts = d.accounts.map(a => ({ ...(S.accounts.find(x => x.id === a.id) || {}), ...a }));
  renderAccBal(s.saldo);
  renderBoxes(d.boxes, s.entrou);
  paintFilter(); // filtro por conta/tipo: desenha a barra e a lista já filtrada
  // a lista do mês novo entra deslizando do lado de onde veio (o próximo mês vem da direita, o anterior da esquerda)
  feedEl.style.transition = ''; feedEl.style.transform = ''; feedEl.style.opacity = '';
  if (S.slide) { feedEl.classList.remove('in-r', 'in-l'); void feedEl.offsetWidth; feedEl.classList.add(S.slide > 0 ? 'in-r' : 'in-l'); S.slide = 0; }
  renderMoment($('#moment')); // etapa da jornada + dicas (atualiza depois de cada lançamento)
  refreshBell(); // sininho: recados, contas vencidas, alertas
}

// Em letras pequenas, quanto tem em cada conta. Tocar abre "Quanto tem em cada conta?"
function renderAccBal(total) {
  const box = $('#accBal'); if (!box) return;
  // lançamentos sem conta entram no total; mostra a diferença para a soma bater
  const rest = Math.round((total - S.accounts.reduce((s, a) => s + (+a.balance || 0), 0)) * 100) / 100;
  const line = (e, n, v) => `<span>${emo(e)} ${esc(n)} <b class="num ${v < 0 ? 'neg' : ''}">${brl(v || 0)}</b></span>`;
  // começa recolhido; tocar em "ver contas" abre (e o app lembra a escolha)
  const open = localStorage.getItem('mt-acc-open') === '1', n = S.accounts.length + (rest ? 1 : 0);
  box.innerHTML = `<button class="acc-tog ${open ? 'on' : ''}" id="accTog">${ic('wallet')} ${open ? 'esconder contas' : `ver ${n} ${n === 1 ? 'conta' : 'contas'}`}<span class="dd-chev">${ic('right')}</span></button>
    <div class="acc-list ${open ? '' : 'hide'}">${S.accounts.map(a => line(a.emoji, a.name, a.balance)).join('')}
    ${rest ? line('h:Tag01', 'Sem conta', rest) : ''}<button class="ed" id="accEd">${ic('edit')} ajustar</button></div>`;
  $('#accTog').onclick = () => { Sound.play('tap'); localStorage.setItem('mt-acc-open', open ? '0' : '1'); renderAccBal(total); };
  $('#accEd').onclick = () => { Sound.play('tap'); initialSheet(); };
}

const BOXES = {
  essencial: { e: 'h:Home01', n: 'Essencial', msg: (b) => b.left >= 0 ? `Cabem mais ${brl(b.left)} nas contas da vida` : `Passou ${brl(-b.left)} do combinado. Tudo bem, dá para ajustar.` },
  guardar: { e: 'h:PiggyBank', n: 'Guardar', msg: (b) => b.used >= b.goal ? `Meta batida! Vocês guardaram ${brl(b.used)}` : b.used > 0 ? `Já guardaram ${brl(b.used)}. Faltam ${brl(b.goal - b.used)}` : `Meta: guardar ${brl(b.goal)} este mês` },
  viver: { e: 'h:Sparkles', n: 'Viver', msg: (b) => b.left > 0 ? `Ainda tem ${brl(b.left)} para curtir sem culpa` : b.left === 0 ? 'Curtiram tudo o que foi combinado' : `Passou ${brl(-b.left)}. Que tal compensar no mês que vem?` },
};
// Caixinhas fixas + as que a família incluiu (dízimo, doação...). Viver fica por último: é o que sobra.
const xmsg = (b) => b.used >= b.goal ? `Combinado cumprido: ${brl(b.used)}` : b.used > 0 ? `Já foram ${brl(b.used)}. Faltam ${brl(b.goal - b.used)}` : `Combinado: ${brl(b.goal)} este mês`;
const boxEmoji = (k) => emo((boxList().find(b => b[0] === k) || [0, BOXES.essencial])[1].e);
function boxList() {
  const ex = (S.family.extras || []).map((x, i) => [x.k, { e: x.e, n: x.n, msg: xmsg, extra: true }, 'x' + (i % 3)]);
  return [['essencial', BOXES.essencial, 'essencial'], ['guardar', BOXES.guardar, 'guardar'], ...ex, ['viver', BOXES.viver, 'viver']];
}
// Identidade: o quadradinho do ícone sempre tem a cor da caixinha da categoria (entradas = verde)
const tone = (box, type) => type === 'in' ? 'entrada' : (boxList().find(b => b[0] === box)?.[2] || 'essencial');
function catGroups(kind) {
  const cats = S.categories.filter(c => c.kind === kind);
  if (kind === 'in') return [{ cls: 'entrada', label: '', cats }];
  const keys = boxList().map(b => b[0]);
  return boxList().map(([k, B, cls]) => ({ k, cls, label: `${emo(B.e)} ${esc(B.n)}`, name: B.n,
    cats: cats.filter(c => (keys.includes(c.box) ? c.box : 'essencial') === k) })).filter(g => g.cats.length);
}
const boxOptions = (sel) => boxList().map(([k, B]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(emoT(B.e))} ${esc(B.n)}</option>`).join('');
function renderBoxes(boxes, income) {
  if (!income) { $('#boxes').innerHTML = `<div class="card boxes-empty">Lance as <b>entradas</b> do mês (salário, extras) e o Tindin divide em <b>Essencial</b>, <b>Guardar</b> e <b>Viver</b> ✨</div>`; return; }
  $('#boxes').innerHTML = boxList().map(([k, B, cls]) => {
    const b = boxes[k]; if (!b) return '';
    const p = b.goal ? Math.min(100, b.used / b.goal * 100) : 0, over = k !== 'guardar' && !B.extra && b.left < 0;
    return `<div class="card box ${cls} ${over ? 'over' : ''}"><div class="emo">${emo(B.e)}</div>
      <div class="t"><b>${esc(B.n)} <small style="color:var(--muted);font-weight:700">${b.pct}%</small></b><span class="num">${brl0(b.used)} / ${brl0(b.goal)}</span></div>
      <div class="bar"><i data-w="${p}"></i></div><div class="msg">${B.msg(b)}</div></div>`;
  }).join('');
  requestAnimationFrame(() => requestAnimationFrame(() => $$('#boxes .bar i').forEach(i => i.style.width = i.dataset.w + '%')));
}

// vencimento: 'now' = vence hoje ou já passou, 'soon' = vence amanhã (só saída ainda não paga)
const dueOf = (t) => t.paid || t.type !== 'out' || t.xfer ? '' : t.date <= todayStr() ? 'now' : t.date === shiftDay(todayStr(), 1) ? 'soon' : '';
const DUE_TAG = { now: (t) => `<span class="tag due">${ic('bell')} ${t.date < todayStr() ? 'atrasado' : 'vence hoje'}</span>`, soon: () => '<span class="tag soon">vence amanhã</span>' };
function txRow(t, i = 0) {
  const who = memberOf(t.member_id), due = dueOf(t);
  return `<button class="tx ${t.type} ${t.paid ? '' : 'unpaid'} ${due ? 'due-' + due : ''}" data-id="${t.id}" style="animation-delay:${Math.min(i, 12) * 35}ms">
    <span class="tick">${ic('check')}</span><div class="emo tn-${tone(t.box, t.type)}">${emo(t.cat_emoji || (t.type === 'in' ? 'h:MoneyReceive01' : 'h:MoneySend01'))}<div class="avatar sm" style="background:${who.color}">${esc(who.emoji)}</div></div>
    <div class="mid"><b>${esc(t.description)}</b><small>${esc(t.cat || 'Sem categoria')}${t.account ? ' · ' + esc(t.account) : ''}
      ${t.group_total ? `<span class="tag">${t.group_idx}/${t.group_total}</span>` : t.open_end ? `<span class="tag">${ic('repeat')} todo mês</span>` : ''}${t.paid ? '' : due ? DUE_TAG[due](t) : '<span class="tag wait">a pagar</span>'}${t.receipt_id ? `<span class="tag nota">${ic('receipt')} nota</span>` : ''}</small></div>
    <div class="val num">${t.type === 'in' ? '+' : '-'} ${brl(t.amount)}</div></button>`;
}
// Transferência na lista: uma linha só (as duas pontas juntas), sem mexer em gasto nem renda
function xferRow(g, i = 0) {
  const o = g.items.find(t => t.type === 'out') || g.items[0], n = g.items.find(t => t.type === 'in');
  return `<button class="tx xfer ${o.paid ? '' : 'unpaid'}" data-id="${o.id}" style="animation-delay:${Math.min(i, 12) * 35}ms">
    <span class="tick">${ic('check')}</span><div class="emo">${ic('repeat')}</div>
    <div class="mid"><b>${esc(o.account || '—')} → ${esc(n?.account || '—')}</b><small>Transferência${o.paid ? '' : '<span class="tag wait">agendada</span>'}</small></div>
    <div class="val num">${brl(o.amount)}</div></button>`;
}
// Fatura do cartão na lista: uma linha com os ícones das categorias de dentro
function billRow(g, i = 0) {
  const total = g.items.reduce((a, t) => a + (t.type === 'in' ? -t.amount : t.amount), 0);
  const cats = [...new Map(g.items.map(t => [t.category_id, t])).values()].slice(0, 3), unpaid = g.items.some(t => !t.paid);
  return `<button class="tx out bill-row ${unpaid ? 'unpaid' : ''}" data-bill="${g.bill}" data-ids="${g.items.map(t => t.id).join(',')}" style="animation-delay:${Math.min(i, 12) * 35}ms">
    <span class="tick">${ic('check')}</span><div class="emo stack">${cats.map(t => `<span class="tn-${tone(t.box, t.type)}">${emo(t.cat_emoji || 'h:Tag01')}</span>`).join('')}</div>
    <div class="mid"><b>${esc(g.name || 'Fatura do cartão')}</b><small>${g.items.length} ${g.items.length === 1 ? 'compra' : 'compras'}${g.items[0].account ? ' · ' + esc(g.items[0].account) : ''}
      ${unpaid ? '<span class="tag wait">a pagar</span>' : ''}<span class="tag nota">${ic('receipt')} fatura</span></small></div>
    <div class="val num">- ${brl(total)}</div></button>`;
}
// Abrir a fatura: as compras separadas por categoria, cada uma com o seu total
async function openBill(id) {
  let b; try { b = await api('/api/bill/' + id); } catch (e) { return oops(e); }
  const total = b.items.reduce((a, t) => a + (t.type === 'in' ? -t.amount : t.amount), 0);
  const groups = {};
  b.items.forEach(t => { const g = groups[t.category_id || 0] ||= { t, sum: 0, items: [] }; g.sum += t.type === 'in' ? -t.amount : t.amount; g.items.push(t); });
  const list = Object.values(groups).sort((x, y) => y.sum - x.sum);
  const { el, close } = sheet(`<h2><span id="bTitle">${esc(b.name)}</span>${closeBtn}</h2>
    <div class="det-head out"><div class="emo">${ic('receipt')}</div><div class="val num">- ${brl(total)}</div>
      <p>${b.items.length} compras${b.account ? ' · ' + esc(b.account) : ''}${b.due ? ' · vence ' + shortDate(b.due) : ''}</p></div>
    <button class="switch bill-paid ${b.items.every(t => t.paid) ? 'on' : ''}" id="bPaid"><div>Fatura paga<small id="bPaidT"></small></div><i></i></button>
    <p style="text-align:center;margin:6px 0;font-size:12px;opacity:.7">Toque numa compra para trocar a categoria</p>
    <label class="bill-date"><span>Data do pagamento</span><input type="date" id="bDate" value="${b.items[0]?.date || ''}"></label>
    <div class="bill-groups">${list.map(g => `<div class="card list bill-g">
      <div class="bill-gh"><span class="ti tn-${tone(g.t.box, g.t.type)}">${emo(g.t.cat_emoji || 'h:Tag01')}</span><b>${esc(g.t.cat || 'Sem categoria')}</b><span class="num">${brl(g.sum)}</span></div>
      ${g.items.map((t, i) => txRow(t, i)).join('')}</div>`).join('')}</div>
    <div class="btns" id="bBtns"><button class="btn ghost" id="bRen">${ic('edit')} Renomear</button><button class="btn danger" id="bDel">${ic('trash')} Apagar fatura</button></div>`);
  bindRows(el);
  // tocar numa compra abre direto a edição (trocar categoria, nome, valor); ao salvar, a fatura se refaz
  $$('.tx', el).forEach(r => r.onclick = () => { const t = b.items.find(x => x.id === +r.dataset.id); if (t) { Sound.play('tap'); txForm(t); } });
  S.bill = { el, re: () => { S.bill = null; close(); openBill(id); } };
  // um toque marca todas as compras da fatura como pagas (ou volta para "a pagar")
  const paidT = () => {
    const n = b.items.filter(t => !t.paid).length;
    $('#bPaidT', el).textContent = !n ? 'Todas as compras pagas' : n === b.items.length ? 'Toque quando pagar a fatura' : `${n} de ${b.items.length} compras ainda a pagar`;
  };
  paidT();
  $('#bDate', el).onchange = async (e) => {
    if (!e.target.value) return;
    try { await api('/api/bill/' + id, { method: 'PUT', body: { due: e.target.value } }); Sound.play('save'); S.bill = null; close(); refresh(); openBill(id); toast(`${ic('calendar')} Pagamento em ${shortDate(e.target.value)}`); } catch (err) { oops(err); }
  };
  $('#bPaid', el).onclick = async (e) => {
    const btn = e.currentTarget, paid = !btn.classList.contains('on');
    try {
      await api(`/api/bill/${id}/paid`, { method: 'PATCH', body: { paid } });
      b.items.forEach(t => { t.paid = paid ? 1 : 0; }); btn.classList.toggle('on', paid); paidT();
      $$('.tx', el).forEach(r => r.classList.toggle('unpaid', !paid));
      $$('.tx .tag.wait', el).forEach(t => t.classList.toggle('hide', paid));
      Sound.play(paid ? 'out' : 'tap'); vibrate(10); refresh();
    } catch (err) { oops(err); }
  };
  $('#bRen', el).onclick = () => {
    $('#bBtns', el).innerHTML = `<input id="bNm" maxlength="80" value="${esc(b.name)}"><button class="btn" id="bNmGo" style="flex:none;width:auto;padding:12px 18px">Salvar</button>`;
    $('#bNm', el).focus();
    $('#bNmGo', el).onclick = async () => {
      const name = $('#bNm', el).value.trim(); if (!name) return;
      try { await api('/api/bill/' + id, { method: 'PUT', body: { name } }); Sound.play('save'); close(); refresh(); } catch (e) { oops(e); }
    };
  };
  // apagar a fatura inteira: o primeiro toque arma, o segundo apaga (sem janela de pergunta)
  $('#bDel', el).onclick = async (e) => {
    const btn = e.currentTarget;
    if (!btn.classList.contains('sure')) { btn.classList.add('sure'); btn.innerHTML = `${ic('trash')} Apagar as ${b.items.length} compras?`; vibrate(12); return; }
    try { await api('/api/bill/' + id, { method: 'DELETE' }); Sound.play('del'); close(); refresh(); toast(`${ic('trash')} Fatura apagada`); } catch (err) { oops(err); }
  };
}

function bindRows(root) {
  $$('.tx', root).forEach(b => b.onclick = () => {
    Sound.play('tap');
    if (b.dataset.bill) { // linha de fatura: abre, ou no modo seleção marca todas as compras dela
      if (!S.sel || !b.closest('#feed')) return openBill(+b.dataset.bill);
      const ids = b.dataset.ids.split(',').map(Number), all = ids.every(id => S.sel.has(id));
      ids.forEach(id => (all ? S.sel.delete(id) : S.sel.add(id))); vibrate(6); return paintSelect();
    }
    if (!S.sel || !b.closest('#feed')) return openTx(+b.dataset.id);
    const id = +b.dataset.id; S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); vibrate(6); paintSelect();
  });
}

// ---------- Ajustes em massa ----------
// O ícone "Selecionar" liga o modo; aí cada toque marca/desmarca e a barra de baixo mostra as opções.
function startSelect() {
  S.sel = new Set(); guardBack();
  $('.nav')?.classList.add('hide');
  const bar = document.createElement('div');
  bar.className = 'bulk';
  bar.innerHTML = `<div class="bulk-h"><b id="selN"></b><button id="selAll">Marcar todos</button><button class="icon-btn" id="selX" aria-label="Sair da seleção">${ic('x')}</button></div>
    <div class="bulk-a">
      <button data-a="date">${ic('calendar')}<span>Data</span></button><button data-a="account">${ic('wallet')}<span>Conta</span></button>
      <button data-a="category">${emo("h:Tag01")}<span>Categoria</span></button><button data-a="paid">${ic('check')}<span>Pago</span></button>
      <button data-a="delete" class="del">${ic('trash')}<span>Apagar</span></button></div>`;
  document.body.append(bar);
  $('#selX', bar).onclick = () => { Sound.play('tap'); endSelect(); };
  $('#selAll', bar).onclick = () => {
    const all = (S.view || S.data?.txs || []).map(t => t.id);
    S.sel = new Set(S.sel.size === all.length ? [] : all); Sound.play('tap'); paintSelect();
  };
  $$('.bulk-a button', bar).forEach(b => b.onclick = () => bulkAction(b.dataset.a, b));
  paintSelect();
}
function endSelect() {
  S.sel = null; $('.bulk')?.remove(); $('.nav')?.classList.remove('hide');
  $('#feed')?.classList.remove('selecting'); $$('#feed .tx.sel').forEach(x => x.classList.remove('sel'));
  $('#selB')?.classList.remove('on');
}
function paintSelect() {
  if (!S.sel) return;
  $('#feed')?.classList.add('selecting'); $('#selB')?.classList.add('on');
  $$('#feed .tx').forEach(x => x.classList.toggle('sel', (x.dataset.ids ? x.dataset.ids.split(',').map(Number) : [+x.dataset.id]).every(id => S.sel.has(id))));
  const n = S.sel.size, all = (S.view || S.data?.txs || []).length;
  $('#selN').textContent = n ? `${n} ${n === 1 ? 'selecionado' : 'selecionados'}` : 'Toque nos lançamentos';
  $('#selAll').textContent = n && n === all ? 'Desmarcar' : 'Marcar todos';
  $$('.bulk-a button').forEach(b => { b.disabled = !n; });
  const d = $('.bulk-a .del'); if (d) { d.classList.remove('sure'); d.querySelector('span').textContent = 'Apagar'; }
}
async function bulkSend(action, value) {
  const ids = [...S.sel];
  try {
    const r = await api('/api/tx/bulk', { body: { ids, action, value } });
    Sound.play(action === 'delete' ? 'del' : 'save'); vibrate(10);
    const msg = { delete: 'apagados', date: 'com a data nova', account: 'com a conta nova', category: 'com a categoria nova', paid: 'atualizados' }[action];
    toast(`${ic('check')} ${r.n} ${r.n === 1 ? 'lançamento' : 'lançamentos'} ${msg}` + (r.n < r.total ? ` (${r.total - r.n} de outro tipo ficaram como estavam)` : ''));
    endSelect(); loadMonth();
    return true;
  } catch (e) { oops(e); return false; }
}
function bulkAction(a, btn) {
  if (!S.sel?.size) return;
  Sound.play('tap');
  const n = S.sel.size, txs = (S.data?.txs || []).filter(t => S.sel.has(t.id));
  if (a === 'delete') { // sem janela de pergunta: o primeiro toque arma, o segundo apaga
    if (!btn.classList.contains('sure')) { btn.classList.add('sure'); btn.querySelector('span').textContent = `Apagar ${n}?`; vibrate(12); return; }
    return bulkSend('delete');
  }
  const head = `<h2>${{ date: 'Mudar a data', account: 'Mudar a conta', category: 'Mudar a categoria', paid: 'Situação' }[a]}${closeBtn}</h2><p class="page-s" style="margin-top:-8px">${n} ${n === 1 ? 'lançamento selecionado' : 'lançamentos selecionados'}</p>`;
  if (a === 'date') {
    const hoje = todayStr();
    const { el, close } = sheet(`${head}<div class="chips" style="margin-bottom:12px"><button class="chip" data-d="${hoje}">Hoje</button><button class="chip" data-d="${shiftDay(hoje, -1)}">Ontem</button></div>
      <input type="date" id="bd" value="${txs[0]?.date || hoje}"><button class="btn" id="bgo" style="margin-top:14px">Mudar a data</button>`);
    $$('[data-d]', el).forEach(b => b.onclick = () => { $('#bd', el).value = b.dataset.d; Sound.play('tap'); });
    $('#bgo', el).onclick = async () => { if (await bulkSend('date', $('#bd', el).value)) close(); };
  } else if (a === 'account' || a === 'category') {
    const kinds = [...new Set(txs.map(t => t.type))];
    const { el, close } = sheet(`${head}${a === 'category' && kinds.length > 1 ? '<p class="hint" style="text-align:left;margin-top:0">Tem entradas e saídas juntas: a categoria vale só para as do mesmo tipo.</p>' : ''}<div id="bdd"></div>`);
    dropSel($('#bdd', el), { items: a === 'account' ? accItems() : catItems(kinds.sort().reverse()), open: true,
      placeholder: a === 'account' ? 'Escolha a conta' : 'Escolha a categoria', onChange: async (id) => { if (await bulkSend(a, id)) close(); } });
  } else if (a === 'paid') {
    const { el, close } = sheet(`${head}<div class="btns"><button class="btn ghost" data-p="1">${ic('check')} Pago</button><button class="btn ghost" data-p="0">${ic('clock')} A pagar</button></div>`);
    $$('[data-p]', el).forEach(b => b.onclick = async () => { if (await bulkSend('paid', b.dataset.p === '1')) close(); });
  }
}
// ---------- Filtro da lista: por conta e por tipo (saídas, entradas, transferências) ----------
const filterOn = () => !!(S.filter.acc || S.filter.cat || S.filter.type !== 'all');
function filterTxs(txs) {
  const { acc, type, cat } = S.filter;
  // transferência: entra se qualquer uma das pontas for da conta (as duas pontas ficam juntas numa linha)
  const xs = acc ? new Set(txs.filter(t => t.xfer && t.account_id === acc).map(t => t.xfer)) : null;
  return txs.filter(t => {
    if (acc && (t.xfer ? !xs.has(t.xfer) : t.account_id !== acc)) return false;
    if (cat && (t.xfer || (cat === -1 ? t.category_id : t.category_id !== cat))) return false; // -1 = sem categoria
    if (type === 'xfer') return !!t.xfer;
    if (type !== 'all') return !t.xfer && t.type === type;
    return true;
  });
}
function paintFilter() {
  const bar = $('#fbar'); if (!bar) return;
  const F = S.filter, on = filterOn(), open = S.filterOpen || on;
  if (F.acc && !S.accounts.some(a => a.id === F.acc)) F.acc = null;
  $('#filtB')?.classList.toggle('on', on);
  bar.classList.toggle('hide', !open);
  const txs = S.data?.txs || [], view = filterTxs(txs);
  S.view = view;
  if (open) {
    // totais do que está na tela (transferência não conta como gasto nem como renda)
    const sum = (k) => view.filter(t => !t.xfer && t.type === k).reduce((a, t) => a + +t.amount, 0);
    const accName = F.acc ? S.accounts.find(a => a.id === F.acc)?.name : null;
    bar.innerHTML = `<div class="card fbar">
      <div class="fb-sel"><select data-f="acc" aria-label="Conta"><option value="">Todas as contas</option>${S.accounts.map(a => `<option value="${a.id}" ${F.acc === a.id ? 'selected' : ''}>${esc(emoT(a.emoji))} ${esc(a.name)}</option>`).join('')}</select>
        <select data-f="type" aria-label="Tipo">${[['all', 'Tudo'], ['out', 'Saídas'], ['in', 'Entradas'], ['xfer', 'Transferências']].map(([k, n]) => `<option value="${k}" ${F.type === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <select data-f="cat" aria-label="Categoria"><option value="">Todas as categorias</option><option value="-1" ${F.cat === -1 ? 'selected' : ''}>Sem categoria</option>${S.categories.map(c => `<option value="${c.id}" ${F.cat === c.id ? 'selected' : ''}>${esc(emoT(c.emoji))} ${esc(c.name)}</option>`).join('')}</select></div>
      ${on ? `<div class="fb-sum"><span>${accName ? 'Em <b>' + esc(accName) + '</b>' : 'No filtro'}:</span>
        <span class="out">${ic('out')} saiu <b class="num">${brl(sum('out'))}</b></span><span class="in">${ic('in')} entrou <b class="num">${brl(sum('in'))}</b></span>
        <button class="fb-clear" id="fbX">${ic('x')} limpar</button></div>` : ''}</div>`;
    $$('[data-f]', bar).forEach(x => x.onchange = () => { F[x.dataset.f] = x.dataset.f === 'type' ? x.value : +x.value || null; Sound.play('tap'); paintFilter(); });
    $('#fbX', bar)?.addEventListener('click', () => { S.filter = { acc: null, type: 'all', cat: null }; S.filterOpen = false; Sound.play('tap'); paintFilter(); });
  }
  if (S.data) renderFeed(view);
}
function renderFeed(txs) {
  $('#count').textContent = txs.length ? `${txs.length} ${txs.length === 1 ? 'item' : 'itens'}` : '';
  if (!txs.length && filterOn() && S.data?.txs?.length) {
    $('#feed').innerHTML = `<div class="card"><div class="empty"><span class="big-ic">${ic('filter')}</span><b>Nada com esse filtro em ${MONTHS_L[+S.ym.slice(5) - 1]}</b></div></div>`;
    return;
  }
  if (!txs.length) {
    $('#feed').innerHTML = `<div class="card"><div class="empty"><span class="big-ic">${ic('leaf')}</span><b>Nada lançado em ${MONTHS_L[+S.ym.slice(5) - 1]} ainda</b><p style="margin:6px 0 16px">Toque no <b>+</b> para lançar ou na <b>câmera</b> para ler uma nota.</p>
      <div class="btns"><button class="btn ghost sm" id="startIni">${ic('wallet')} Quanto temos hoje</button><button class="btn ghost sm" id="startImp">${ic('download')} Importar extrato</button><button class="btn ghost sm" id="startBill">${ic('receipt')} Lançar fatura</button></div></div></div>`;
    $('#startIni').onclick = initialSheet; $('#startImp').onclick = importSheet; $('#startBill').onclick = billSheet;
    return;
  }
  // O que ainda vai cair (data depois de hoje) fica numa faixa recolhida no topo; embaixo, o que já aconteceu, do mais novo para o mais antigo.
  const hoje = todayStr(), fut = txs.filter(t => t.date > hoje), now = txs.filter(t => t.date <= hoje);
  const split = fut.length && now.length;
  const days = {};
  (split ? now : txs).forEach(t => (days[t.date] ||= []).push(t));
  let i = 0;
  // compras de uma mesma fatura de cartão viram uma linha só ("Fatura Shopee")
  const grouped = (list) => {
    const out = [], seen = {};
    for (const t of list) {
      if (t.xfer) { // as duas pontas da transferência viram uma linha
        const k = 'x' + t.xfer;
        if (!seen[k]) out.push(seen[k] = { xfer: t.xfer, items: [] });
        seen[k].items.push(t); continue;
      }
      if (!t.bill_id) { out.push(t); continue; }
      if (!seen[t.bill_id]) out.push(seen[t.bill_id] = { bill: t.bill_id, name: t.bill_name, items: [] });
      seen[t.bill_id].items.push(t);
    }
    return out;
  };
  const one = (x) => x.bill ? billRow(x, i++) : x.xfer ? xferRow(x, i++) : txRow(x, i++);
  const dayNet = (list) => list.filter(t => !t.xfer).reduce((a, t) => a + (t.type === 'in' ? t.amount : -t.amount), 0);
  const dayHtml = (entries) => entries.map(([d, list]) => {
    const net = dayNet(list);
    return `<div class="day"><span>${dayLabel(d)}</span><span class="num">${net >= 0 ? '+' : ''}${brl(net)}</span></div>${grouped(list).map(one).join('')}`;
  }).join('');
  let futHtml = '';
  if (split) {
    const fd = {}; [...fut].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id).forEach(t => (fd[t.date] ||= []).push(t));
    const net = dayNet(fut), open = !!S.futOpen;
    futHtml = `<div class="card list fut"><button class="fut-h" id="futH">${ic('clock')}<span class="grow"><b>Ainda vão cair</b><small>${fut.filter(t => !t.xfer).length} lançamentos · ${net >= 0 ? '+' : ''}${brl(net)}</small></span><i class="chev ${open ? 'open' : ''}">›</i></button>
      <div class="fut-b ${open ? '' : 'hide'}">${dayHtml(Object.entries(fd))}</div></div>`;
  }
  $('#feed').innerHTML = `${futHtml}<div class="card list">${dayHtml(Object.entries(days))}</div>`;
  $('#futH')?.addEventListener('click', () => { S.futOpen = !S.futOpen; Sound.play('tap'); $('.fut-b', $('#feed')).classList.toggle('hide', !S.futOpen); $('.chev', $('#feed')).classList.toggle('open', S.futOpen); });
  bindRows($('#feed'));
  if (S.sel) { S.sel = new Set([...S.sel].filter(id => txs.some(t => t.id === id))); paintSelect(); }
}

// ---------- Lista suspensa com busca (categoria, conta) ----------
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const catItems = (kinds) => kinds.flatMap(k => catGroups(k).flatMap(g => g.cats.map(c => ({ id: c.id, label: c.name, icon: emo(c.emoji), tone: g.cls,
  group: k === 'in' ? 'Entradas' : g.name, hint: k === 'in' ? 'entrada' : `caixinha ${g.name}` }))));
const accItems = () => S.accounts.map(a => ({ id: a.id, label: a.name, icon: emo(a.emoji), tone: 'conta', hint: `saldo ${brl(a.balance || 0)}` }));
// Abre dentro da própria folha (sem janela por cima). open: já começa aberta (usado nos ajustes em massa).
function dropSel(host, { items, value = null, placeholder = 'Escolher', onChange, open = false }) {
  let cur = value;
  host.classList.add('dd');
  host.innerHTML = `<button type="button" class="dd-btn"></button><div class="dd-pop hide"><label class="dd-q">${ic('search')}<input placeholder="Buscar…" aria-label="Buscar"></label><div class="dd-list"></div></div>`;
  const btn = $('.dd-btn', host), pop = $('.dd-pop', host), list = $('.dd-list', host), q = $('.dd-q input', host);
  const paintBtn = () => {
    const it = items.find(i => i.id === cur);
    btn.innerHTML = (it ? `<span class="dd-ic tn-${it.tone}">${it.icon}</span><span class="dd-t"><b>${esc(it.label)}</b>${it.hint ? `<small>${esc(it.hint)}</small>` : ''}</span>`
      : `<span class="dd-t"><b class="ph">${esc(placeholder)}</b></span>`) + `<span class="dd-chev">${ic('right')}</span>`;
  };
  const paintList = () => {
    const k = fold(q.value); let lastG = null;
    const its = items.filter(i => !k || fold(i.label).includes(k) || fold(i.group).includes(k));
    list.innerHTML = its.map(i => {
      const h = i.group && i.group !== lastG ? `<div class="dd-g">${esc(i.group)}</div>` : ''; lastG = i.group;
      return `${h}<button type="button" class="dd-it ${i.id === cur ? 'on' : ''}" data-id="${i.id}"><span class="dd-ic tn-${i.tone}">${i.icon}</span><span class="grow">${esc(i.label)}</span>${i.id === cur ? ic('check') : ''}</button>`;
    }).join('') || '<div class="dd-none">Nada encontrado</div>';
    $$('.dd-it', list).forEach(b => b.onclick = () => { cur = +b.dataset.id; Sound.play('tap'); vibrate(6); paintBtn(); toggle(open); onChange?.(cur); });
  };
  const toggle = (on) => { pop.classList.toggle('hide', !on); host.classList.toggle('open', on); if (on) { q.value = ''; paintList(); } };
  btn.onclick = () => { Sound.play('tap'); toggle(pop.classList.contains('hide')); };
  q.oninput = paintList;
  paintBtn(); if (open) toggle(true);
  return { get: () => cur, set(id) { cur = id; paintBtn(); if (!pop.classList.contains('hide')) paintList(); }, setItems(its) { items = its; if (!items.some(i => i.id === cur)) cur = null; paintBtn(); } };
}

// ---------- Lançar / editar ----------
// Conta que já vem marcada: a do último lançamento registrado; senão a última usada neste aparelho; senão a mais usada
function defaultAccount() {
  const ok = (id) => S.accounts.some(a => a.id === id);
  const txs = (S.data?.txs || []).filter(x => x.account_id);
  const last = txs.reduce((a, x) => (!a || x.id > a.id ? x : a), null)?.account_id;
  const cnt = {}; txs.forEach(x => { cnt[x.account_id] = (cnt[x.account_id] || 0) + 1; });
  const most = +Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0];
  return [last, +localStorage.getItem('mt-last-acc'), most].find(ok) || S.accounts[0]?.id || null;
}
// Rascunho: se fechar sem querer, o que já foi preenchido volta na próxima vez (vale por 12 horas)
const DRAFT = 'mt-draft';
const readDraft = () => { try { const d = JSON.parse(localStorage.getItem(DRAFT)); return d && Date.now() - d.at < 12 * 3600e3 ? d : null; } catch { return null; } };

// Transferência: de uma conta para outra, valor e data. Não conta como gasto nem como renda.
// ed: transferência que já existe ({ id, from, to, amount, date }) para editar
function transferSheet(ed = null) {
  if (S.accounts.length < 2) return toast('Para transferir, cadastre pelo menos 2 contas');
  const def = defaultAccount(), other = S.accounts.find(a => a.id !== def);
  const f = ed ? { from: ed.from, to: ed.to, cents: Math.round(ed.amount * 100), date: ed.date } : { from: def, to: other.id, cents: 0, date: todayStr() };
  const { el, close } = sheet(`<div class="txf"><h2>${ed ? 'Editar transferência' : 'Transferir entre contas'}${closeBtn}</h2>
    <div class="seg three xfer ${ed ? 'hide' : ''}" id="seg"><button data-t="out">${ic('out')} Saiu</button><button data-t="in">${ic('in')} Entrou</button><button data-t="xfer" class="on">${ic('repeat')} Transf.</button></div>
    <div class="amount out" id="amt"><input id="val" inputmode="numeric" autocomplete="off" aria-label="Valor"></div>
    <div class="frow-t"><span>Sai de</span></div><div id="fromD"></div>
    <div class="frow-t"><span>Vai para</span></div><div id="toD"></div>
    <div class="chips dates-c" id="dates"></div>
    <div class="save-bar"><button class="btn out" id="save">${ic(ed ? 'check' : 'repeat')} ${ed ? 'Salvar' : 'Transferir'}</button></div></div>`);
  $$('#seg [data-t="out"], #seg [data-t="in"]', el).forEach(b => b.onclick = () => { Sound.play('pop'); close(); setTimeout(() => txForm(null, { type: b.dataset.t }), 230); });
  const val = $('#val', el), fmt = () => { val.value = brl(f.cents / 100); }; fmt();
  val.oninput = () => { f.cents = Math.min(+val.value.replace(/\D/g, '') || 0, 99999999999); fmt(); };
  val.onfocus = () => setTimeout(() => val.setSelectionRange(val.value.length, val.value.length), 0);
  dropSel($('#fromD', el), { items: accItems(), value: f.from, onChange: (id) => { f.from = id; } });
  dropSel($('#toD', el), { items: accItems(), value: f.to, onChange: (id) => { f.to = id; } });
  const paintDates = () => {
    const hoje = todayStr(), ontem = shiftDay(hoje, -1), other = f.date !== hoje && f.date !== ontem;
    $('#dates', el).innerHTML = `<button class="chip ${f.date === hoje ? 'on' : ''}" data-d="${hoje}">Hoje</button><button class="chip ${f.date === ontem ? 'on' : ''}" data-d="${ontem}">Ontem</button>
      <label class="chip ${other ? 'on' : ''}">${ic('calendar')} <input type="date" id="dpick" value="${f.date}"></label>`;
    $$('#dates [data-d]', el).forEach(b => b.onclick = () => { f.date = b.dataset.d; Sound.play('tap'); paintDates(); });
    $('#dpick', el).onchange = (e) => { if (e.target.value) { f.date = e.target.value; paintDates(); } };
  };
  paintDates();
  $('#save', el).onclick = async () => {
    if (!f.cents) return toast('Coloque o valor');
    if (f.from === f.to) return toast('Escolha contas diferentes');
    const body = { from: f.from, to: f.to, amount: f.cents / 100, date: f.date };
    try {
      if (ed) await api('/api/transfer/' + ed.id, { method: 'PUT', body }); else await api('/api/transfer', { body });
      Sound.play('save'); close(); refresh(); toast(ed ? `${ic('check')} Transferência atualizada` : `${ic('repeat')} Transferido ${brl(f.cents / 100)}`);
    }
    catch (e) { oops(e); }
  };
}
function txForm(t = null, preset = {}) {
  const receipt = preset.receipt || null;
  const isNew = !t && !Object.keys(preset).length, draft = isNew ? readDraft() : null;
  const f = Object.assign({
    type: t?.type || preset.type || 'out', cents: Math.round((t?.amount || preset.amount || 0) * 100),
    date: t?.date || preset.date || todayStr(), category_id: t?.category_id || preset.category_id || null,
    account_id: t?.account_id || defaultAccount(), paid: t ? !!t.paid : true,
    description: t?.description || preset.description || '', repeat: 'once', n: 12, per: 'parcela', open: false,
  }, draft?.f || {});
  if (!S.accounts.some(a => a.id === f.account_id)) f.account_id = defaultAccount();
  // Formulário compacto: valor, o que foi (sugere a categoria), categoria e conta em listas com busca.
  let saved = false;
  const snap = () => ({ ...f, description: $('#desc', el)?.value ?? f.description, n: +$('#n', el)?.value || f.n });
  const { el, close } = sheet(`<div class="txf"><h2>${t ? 'Editar lançamento' : receipt ? 'Lançar a nota' : 'Novo lançamento'}${closeBtn}</h2>
    ${draft ? `<div class="draft-note">${ic('clock')} <span class="grow">Continuando de onde parou</span><button id="drX">Começar do zero</button></div>` : ''}
    <div class="seg${t ? '' : ' three'} ${f.type}" id="seg"><button data-t="out">${ic('out')} Saiu</button><button data-t="in">${ic('in')} Entrou</button>${t ? '' : `<button data-t="xfer">${ic('repeat')} Transf.</button>`}</div>
    <div class="amount ${f.type}" id="amt"><small id="amtT" class="hide">valor de cada parcela</small><input id="val" inputmode="numeric" autocomplete="off" aria-label="Valor"></div>
    <input id="desc" class="desc" maxlength="120" placeholder="O que foi? Ex.: Feira do sábado" aria-label="O que foi?" value="${esc(f.description)}">
    <div class="frow-t"><span>Categoria <button type="button" id="catAdd" class="chip" aria-label="Nova categoria" style="padding:0 8px;margin-left:4px">+</button></span><small id="sugT"></small></div>
    <div id="newCat" class="hide addrow" style="grid-template-columns:1fr auto;margin:0 0 8px"></div>
    <div id="cats"></div>
    <div id="saveTo" class="hide"><div class="frow-t"><span>Guardar em qual conta?</span><small>assim o dinheiro não some</small></div><div id="saveToD"></div></div>
    <div class="chips dates-c" id="dates"></div>
    <div id="accs"></div>
    ${t ? '' : `<div class="chips frow-c" id="rep">
      <button class="chip" data-r="once">Uma vez</button><button class="chip" data-r="monthly">${ic('repeat')} Todo mês</button><button class="chip" data-r="install">${ic('calendar')} Parcelado</button></div>
      <div id="repN" class="rep-box hide"><div class="rep-line"><input id="n" type="number" min="0" max="60" value="${f.n}" aria-label="Quantidade"><span id="repT"></span></div>
        <div class="rep-opt" id="repO"></div></div>`}
    <button class="switch sm ${f.paid ? 'on' : ''}" id="paid"><div>Já está pago<small id="paidT"></small></div><i></i></button>
    ${t?.group_id ? `<button class="switch sm" id="scope"><div>Mudar também os próximos<small>Vale para as próximas parcelas/repetições</small></div><i></i></button>` : ''}
    <div class="save-bar"><button class="btn ${f.type}" id="save"></button>
    ${t || receipt ? '' : `<div class="from-links"><button id="gal">${ic('gallery')} Nota</button><button id="billX">${ic('receipt')} Fatura do cartão</button><button id="impX">${ic('download')} Extrato</button></div>`}</div></div>`,
  { onClose: () => { // fechou sem lançar: guarda o que já tinha preenchido
    if (!isNew || saved) return;
    const s = snap();
    if (s.cents || s.description.trim()) localStorage.setItem(DRAFT, JSON.stringify({ at: Date.now(), f: s, manual }));
    else localStorage.removeItem(DRAFT);
  } });
  $('#drX', el)?.addEventListener('click', () => { localStorage.removeItem(DRAFT); saved = true; close(); setTimeout(() => txForm(), 260); });
  const val = $('#val', el), fmt = () => { val.value = brl(f.cents / 100); };
  const paint = () => {
    $('#seg', el).className = `seg${t ? '' : ' three'} ${f.type}`; $('#amt', el).className = `amount ${f.type}`;
    $$('#seg button', el).forEach(b => b.classList.toggle('on', b.dataset.t === f.type));
    catDD.setItems(catItems([f.type])); f.category_id = catDD.get(); paintSave?.();
    $('#paidT', el).textContent = f.paid ? (f.type === 'in' ? 'O dinheiro já caiu' : 'Já saiu da conta') : (f.type === 'in' ? 'Ainda vai entrar' : 'Fica em "a pagar"');
    $('#save', el).className = `btn ${f.type}`;
    $('#save', el).innerHTML = t ? 'Salvar alterações' : f.type === 'in' ? `${ic('in')} Lançar entrada` : `${ic('out')} Lançar saída`;
  };
  const paintDates = () => {
    const hoje = todayStr(), ontem = shiftDay(hoje, -1), other = f.date !== hoje && f.date !== ontem;
    $('#dates', el).innerHTML = `<button class="chip ${f.date === hoje ? 'on' : ''}" data-d="${hoje}">Hoje</button><button class="chip ${f.date === ontem ? 'on' : ''}" data-d="${ontem}">Ontem</button>
      <label class="chip ${other ? 'on' : ''}">${ic('calendar')} <input type="date" id="dpick" value="${f.date}"></label>`;
    $$('#dates [data-d]', el).forEach(b => b.onclick = () => { f.date = b.dataset.d; Sound.play('tap'); paintDates(); });
    $('#dpick', el).onchange = (e) => { if (e.target.value) { f.date = e.target.value; paintDates(); } };
  };
  // categoria escolhida à mão não é trocada pela sugestão
  let manual = draft ? !!draft.manual : !!f.category_id, sugTimer;
  const sugT = (txt) => { $('#sugT', el).innerHTML = txt ? `${ic('spark')} ${txt}` : ''; };
  const catDD = dropSel($('#cats', el), { items: catItems([f.type]), value: f.category_id, placeholder: 'Escolher categoria',
    onChange: (id) => { f.category_id = id; manual = true; sugT(''); paintSave(); } });
  dropSel($('#accs', el), { items: accItems(), value: f.account_id, placeholder: 'Escolher conta', onChange: (id) => { f.account_id = id; } });
  // guardar: pergunta em qual conta o dinheiro fica (vira transferência, então não some do total)
  const isSave = () => !t && f.type === 'out' && S.categories.find(c => c.id === f.category_id)?.box === 'guardar' && S.accounts.length > 1;
  const saveDD = dropSel($('#saveToD', el), { items: accItems(), placeholder: 'Escolher conta (ex.: Poupança)' });
  const paintSave = () => $('#saveTo', el).classList.toggle('hide', !isSave());
  $('#catAdd', el).onclick = () => {
    const nc = $('#newCat', el); Sound.play('tap');
    nc.innerHTML = `<input id="ncN" maxlength="40" placeholder="Nome da nova categoria" aria-label="Nome da categoria"><button type="button" class="btn sm" id="ncOk">Criar</button>` +
      (f.type === 'out' ? `<select id="ncB" style="grid-column:1/-1">${boxOptions('essencial')}</select>` : '');
    nc.classList.remove('hide'); $('#ncN', el).focus();
    $('#ncOk', el).onclick = async () => {
      try {
        const r = await api('/api/categories', { body: { name: $('#ncN', el).value, kind: f.type, box: $('#ncB', el)?.value } });
        Object.assign(S, await api('/api/me')); nc.classList.add('hide');
        catDD.setItems(catItems([f.type])); catDD.set(r.id); f.category_id = r.id; manual = true; sugT(''); paintSave(); Sound.play('save');
      } catch (e) { oops(e); }
    };
  };
  const SRC = { memoria: 'sugerida pela memória', nome: 'sugerida pelo nome', palavra: 'sugerida pelo nome', ia: 'sugerida pela IA' };
  $('#desc', el).oninput = (e) => {
    clearTimeout(sugTimer); if (manual) return;
    const d = e.target.value.trim(); if (d.length < 3) return;
    sugTimer = setTimeout(async () => {
      try {
        const r = await api('/api/suggest', { body: { d, kind: f.type } });
        if (manual || !r.category_id || $('#desc', el).value.trim() !== d) return;
        f.category_id = r.category_id; catDD.set(r.category_id); sugT(SRC[r.source] || 'sugerida'); paintSave();
      } catch { /* sem sugestão, tudo bem */ }
    }, 450);
  };
  $$('#seg button', el).forEach(b => b.onclick = () => {
    if (b.dataset.t === 'xfer') { Sound.play('pop'); close(); setTimeout(transferSheet, 230); return; } // 3º botão: tela de transferência
    if (f.type === b.dataset.t) return; f.type = b.dataset.t; Sound.play('pop'); vibrate(8); if (!manual) sugT(''); paint(); });
  val.oninput = () => { f.cents = Math.min(+val.value.replace(/\D/g, '') || 0, 99999999999); fmt(); repT(); };
  val.onfocus = () => setTimeout(() => val.setSelectionRange(val.value.length, val.value.length), 0);
  $('#paid', el).onclick = (e) => { f.paid = !f.paid; e.currentTarget.classList.toggle('on', f.paid); Sound.play('tap'); paint(); };
  $('#gal', el)?.addEventListener('click', () => { Sound.play('tap'); close(); setTimeout(() => {
    const { el: pick, close: c2 } = sheet(`<h2>Ler uma nota${closeBtn}</h2><button class="btn out" id="pQr">${ic('receipt')} Ler o QR Code</button>
      <p class="hint">O mais certinho: os valores vêm direto da Fazenda.</p>
      <div class="btns"><button class="btn ghost" id="pCam">${ic('cam')} Tirar foto</button><button class="btn ghost" id="pGal">${ic('gallery')} Da galeria</button></div>
      <p class="hint">Nota sem QR Code (mercadinho)? Tire a foto que eu leio.</p>`);
    $('#pQr', pick).onclick = () => { c2(); setTimeout(qrReceipt, 230); };
    $('#pCam', pick).onclick = () => { c2(); $('#camInput').click(); }; $('#pGal', pick).onclick = () => { c2(); $('#galInput').click(); };
  }, 230); });
  $('#impX', el)?.addEventListener('click', () => { Sound.play('tap'); close(); importSheet(); });
  $('#billX', el)?.addEventListener('click', () => { Sound.play('tap'); close(); billSheet(); });
  let scope = 'one';
  $('#scope', el)?.addEventListener('click', (e) => { scope = scope === 'one' ? 'next' : 'one'; e.currentTarget.classList.toggle('on', scope === 'next'); Sound.play('tap'); });
  // Parcelado: por padrão o valor digitado é o de CADA parcela; o Tindin faz a conta do total.
  // Todo mês: escolhe quantos meses, ou "sem data para acabar" (0 também vale como sem fim).
  const nVal = () => Math.max(2, +$('#n', el)?.value || 2);
  const total = () => f.repeat === 'install' && f.per === 'parcela' ? f.cents * nVal() : f.cents;
  function repT() {
    if (!$('#repT', el)) return;
    const inst = f.repeat === 'install', n = nVal(), m0 = +f.date.slice(5, 7) - 1;
    $$('#rep .chip', el).forEach(x => x.classList.toggle('on', x.dataset.r === f.repeat));
    $('#repN', el).classList.toggle('hide', f.repeat === 'once');
    $('#amtT', el).classList.toggle('hide', !(inst && f.per === 'parcela'));
    $('#n', el).classList.toggle('hide', !inst && f.open);
    if (inst) {
      $('#repT', el).innerHTML = f.per === 'parcela'
        ? `x de ${brl(f.cents / 100)} = <b>${brl(total() / 100)}</b>` : `x de <b>${brl(f.cents / 100 / n)}</b> · total ${brl(f.cents / 100)}`;
      $('#repO', el).innerHTML = `<button id="perB">${f.per === 'parcela' ? 'Digitei o valor total' : 'Digitei o valor de cada parcela'}</button>`;
      $('#perB', el).onclick = () => { f.per = f.per === 'parcela' ? 'total' : 'parcela'; Sound.play('tap'); repT(); };
    } else {
      $('#repT', el).innerHTML = f.open ? `<b>Todo mês, sem data para acabar</b>` : `meses · ${MONTHS[m0]} até ${MONTHS[(m0 + n - 1) % 12]}`;
      $('#repO', el).innerHTML = `<button id="openB">${f.open ? 'Escolher quantos meses' : 'Sem data para acabar'}</button>`;
      $('#openB', el).onclick = () => { f.open = !f.open; if (!f.open && !(+$('#n', el).value)) $('#n', el).value = 12; Sound.play('tap'); repT(); };
    }
  }
  $$('#rep .chip', el).forEach(b => b.onclick = () => {
    if (f.repeat === b.dataset.r) return;
    f.repeat = b.dataset.r; f.open = false; Sound.play('tap');
    $('#n', el).value = f.repeat === 'install' ? 3 : 12; repT();
  });
  $('#n', el)?.addEventListener('input', (e) => { if (f.repeat === 'monthly' && e.target.value === '0') f.open = true; repT(); });
  fmt(); paint(); paintDates(); repT();
  if (draft && f.category_id && !manual) sugT('sugerida');
  if (!t && !preset.amount && !f.cents) setTimeout(() => val.focus(), 350);

  $('#save', el).onclick = async (e) => {
    if (!f.cents) { val.focus(); toast('💭 Qual foi o valor?'); return; }
    const btn = e.currentTarget; btn.disabled = true;
    const body = { type: f.type, amount: total() / 100, date: f.date, category_id: f.category_id, account_id: f.account_id, paid: f.paid,
      description: $('#desc', el).value, repeat: { mode: f.repeat, n: nVal(), open: f.repeat === 'monthly' && f.open }, receipt, scope };
    try {
      const dest = isSave() ? saveDD.get() : null;
      if (isSave() && !dest) { btn.disabled = false; return toast('Escolha em qual conta o dinheiro fica guardado'); }
      if (dest && (dest === f.account_id || !f.account_id)) { btn.disabled = false; return toast('Escolha a conta de onde sai e outra para guardar'); }
      const r = dest ? await api('/api/transfer', { body: { from: f.account_id, to: dest, amount: total() / 100, date: f.date, category_id: f.category_id } })
        : await api(t ? `/api/tx/${t.id}` : '/api/tx', { method: t ? 'PUT' : 'POST', body });
      saved = true; if (isNew) localStorage.removeItem(DRAFT);
      if (f.account_id) localStorage.setItem('mt-last-acc', f.account_id);
      const isPiggy = S.categories.find(c => c.id === f.category_id)?.box === 'guardar';
      Sound.play(isPiggy ? 'piggy' : f.type); vibrate(f.type === 'in' ? [10, 40, 10] : 14);
      coins(btn, isPiggy ? 'guardar' : f.type);
      close();
      if (f.date.slice(0, 7) !== S.ym && !t) { S.ym = f.date.slice(0, 7); if (S.tab === 'home') renderHome(); else go('home'); }
      else if (S.tab === 'home') loadMonth(); else go('home');
      if (!t) {
        // mostra onde o lançamento caiu: o saldo do banco só muda se ele foi para a conta certa e está pago
        if (r.account) toast(`${ic('wallet')} ${esc(r.account.name)} agora tem <b>${brl(r.account.balance)}</b>`, { ms: 4500 });
        else if (r.noAccount) toast('⚠️ Ficou <b>sem conta</b>: nenhum banco mudou. Toque no lançamento para escolher a conta.', { ms: 6000 });
        else if (r.unpaid) toast('Ficou em “a pagar”: o saldo do banco só muda quando marcar como pago.', { ms: 5500 });
        if (r.id) setTimeout(() => tipCard(r.id), 700);
      }
    } catch (err) { oops(err); btn.disabled = false; }
  };
}

// ---------- Conselho ----------
function adviceHtml(a) {
  return `<div class="h"><span class="e">${esc(a.emoji)}</span><b>${esc(a.title)}</b></div><p>${esc(a.text)}</p>
    ${a.swaps?.length ? `<div class="swaps">${a.swaps.map(s => `<div class="swap"><b>${esc(s.item)}</b><em>${esc(s.save)}</em><span>${esc(s.idea)}</span></div>`).join('')}</div>` : ''}
    <div class="priv">${ic('lock')} Só você vê este conselho</div>`;
}
const thinking = `<div class="thinking"><span class="dots"><i></i><i></i><i></i></span> O Tindin está pensando em você…</div>`;

// Conselho + 👍/👎. No 👎 a pessoa pode contar o porquê (opcional) e pedir outro.
const REASONS = ['Não é a nossa realidade', 'Soou como cobrança', 'Já sei disso', 'Não faz sentido aqui'];
function mountAdvice(box, txId, a, { openDislike = false } = {}) {
  const fbRow = (r) => `<div class="fb">${r > 0 ? `<span class="fb-ok">${ic('heart')} Que bom que ajudou!</span>` : r < 0 ? `<span class="fb-ok">${ic('check')} Anotado, vou melhorar</span>` :
    `<span>Esse conselho ajudou?</span><button data-r="1" aria-label="Gostei">${ic('like')}</button><button data-r="-1" aria-label="Não gostei">${ic('dislike')}</button>`}</div>`;
  const paint = () => {
    box.innerHTML = `<div class="advice">${adviceHtml(a)}${fbRow(a.rating || 0)}<div class="fb-form"></div></div>`;
    $$('.fb button', box).forEach(b => b.onclick = (e) => { e.stopPropagation(); +b.dataset.r > 0 ? rate(1) : dislike(); });
  };
  const rate = async (r, reason = '', again = false) => {
    try {
      await api(`/api/tx/${txId}/feedback`, { body: { rating: r, reason } });
      a.rating = r; Sound.play(r > 0 ? 'save' : 'tap'); vibrate(10);
      if (!again) return paint();
      box.innerHTML = `<div class="advice">${thinking}</div>`;
      a = await api(`/api/tx/${txId}/advice`, { body: { again: true } });
      Sound.play('advice'); paint();
    } catch (e) { oops(e); paint(); }
  };
  const dislike = () => {
    const f = $('.fb-form', box); let reason = '';
    $('.fb', box).classList.add('hide');
    f.innerHTML = `<p class="fb-q">O que não combinou com você? <small>(opcional, a IA aprende com isso)</small></p>
      <div class="chips">${REASONS.map(r => `<button class="chip">${r}</button>`).join('')}</div>
      <input class="fb-txt" maxlength="300" placeholder="Ou escreva com suas palavras…">
      <div class="btns"><button class="btn ghost sm" data-go="send">Só enviar</button><button class="btn sm" data-go="again">${ic('sparkle')} Me dá outro</button></div>`;
    f.onclick = (e) => e.stopPropagation();
    $$('.chip', f).forEach(c => c.onclick = () => { reason = c.textContent; $$('.chip', f).forEach(x => x.classList.toggle('on', x === c)); Sound.play('tap'); });
    $$('[data-go]', f).forEach(b => b.onclick = () => {
      const txt = $('.fb-txt', f).value.trim();
      rate(-1, [reason, txt].filter(Boolean).join(' · '), b.dataset.go === 'again');
    });
  };
  paint();
  if (openDislike && !a.rating) dislike();
}
async function tipCard(txId) {
  $('.tipcard')?.remove();
  const c = document.createElement('div');
  c.className = 'advice tipcard';
  c.innerHTML = `<button class="x" aria-label="Fechar">${ic('x')}</button>${thinking}`;
  document.body.append(c);
  let timer;
  const bye = () => { clearTimeout(timer); c.classList.add('bye'); setTimeout(() => c.remove(), 300); };
  $('.x', c).onclick = (e) => { e.stopPropagation(); bye(); };
  c.onclick = () => { bye(); openTx(txId); };
  try {
    const a = await api(`/api/tx/${txId}/advice`, { method: 'POST' });
    if (!c.isConnected) return;
    c.innerHTML = `<button class="x" aria-label="Fechar">${ic('x')}</button>${adviceHtml(a)}
      <div class="fb"><span>Ajudou?</span><button data-r="1" aria-label="Gostei">${ic('like')}</button><button data-r="-1" aria-label="Não gostei">${ic('dislike')}</button></div>`;
    $('.x', c).onclick = (e) => { e.stopPropagation(); bye(); };
    // 👍 fica aqui mesmo; 👎 abre o lançamento para contar o porquê com calma
    $$('.fb button', c).forEach(b => b.onclick = async (e) => {
      e.stopPropagation(); bye();
      if (+b.dataset.r < 0) return openTx(txId, { dislike: true });
      try { await api(`/api/tx/${txId}/feedback`, { body: { rating: 1 } }); Sound.play('save'); toast('💜 Que bom que ajudou!'); } catch (err) { oops(err); }
    });
    Sound.play('advice');
    $('#tipBadge')?.classList.remove('hide');
    timer = setTimeout(bye, 14000);
  } catch (e) { bye(); }
}

// ---------- Detalhe ----------
const KIND = { essencial: 'Essencial', conveniencia: 'Conveniência', mimo: 'Mimos' };
function receiptHtml(r, edit) {
  const tot = { essencial: 0, conveniencia: 0, mimo: 0 };
  r.items.forEach(i => tot[i.kind] = (tot[i.kind] || 0) + i.price);
  const all = Object.values(tot).reduce((a, b) => a + b, 0) || 1;
  return `<div class="section-t" style="margin-bottom:8px"><h3>${ic('receipt')} ${esc(r.store || 'Nota')}</h3><span style="color:var(--muted);font-weight:800;font-size:13px">${r.items.length} itens</span></div>
    <div class="card receipt"><div class="mix">${Object.keys(KIND).map(k => `<i class="${k}" style="width:${tot[k] / all * 100}%"></i>`).join('')}</div>
    <div class="legend">${Object.entries(KIND).map(([k, n]) => `<span><i class="kdot ${k}"></i>${n} ${brl(tot[k])}</span>`).join('')}</div>
    ${edit ? '<p class="hint" style="margin:8px 0 0;font-size:12px;opacity:.7">Toque num item para trocar: Essencial, Conveniência ou Mimo</p>' : ''}
    <div style="margin-top:8px">${r.items.map((i, k) => `<${edit ? 'button' : 'div'} class="it" data-k="${k}"><div class="n"><i class="kdot ${i.kind}"></i><b>${i.qty > 1 ? i.qty + '× ' : ''}${esc(i.name)}</b>${edit ? `<small class="kpill">${KIND[i.kind] || ''}</small>` : ''}</div><span class="p num">${brl(i.price)}</span></${edit ? 'button' : 'div'}>`).join('')}</div></div>`;
}
// Toque num item da nota: passa para a próxima classificação (Essencial → Conveniência → Mimo)
function bindItems(root, r, onChange) {
  $$('.receipt .it[data-k]', root).forEach(b => b.onclick = async () => {
    const i = r.items[+b.dataset.k], ks = Object.keys(KIND);
    const old = i.kind; i.kind = ks[(ks.indexOf(i.kind) + 1) % ks.length]; i.fixed = true; Sound.play('tap'); vibrate(6);
    try { await onChange(+b.dataset.k, i.kind); } catch (e) { i.kind = old; oops(e); }
  });
}
// Quanto de uma nota de mercado conta no Viver: mimos sempre; conveniência nada, metade ou tudo (mesma conta do servidor)
const CONV = { essencial: 0, meio: 0.5, viver: 1 };
const convTotals = (items) => items.reduce((a, i) => { if (i.kind === 'mimo') a.mimo += +i.price || 0; if (i.kind === 'conveniencia') a.conv += +i.price || 0; return a; }, { mimo: 0, conv: 0 });
const viverOf = (items, conv) => { const t = convTotals(items); return Math.round((t.mimo + t.conv * (CONV[conv] ?? 0.5)) * 100) / 100; };
function splitHtml(items, conv) {
  const t = convTotals(items);
  if (!t.mimo && !t.conv) return '';
  return `<div class="card split-box">
    <div class="split-t">${emo('h:Sparkles')}<span>Desta compra, <b id="spV">${brl(viverOf(items, conv))}</b> contam na caixinha <b>Viver</b></span></div>
    ${t.mimo ? `<small>Os mimos (${brl(t.mimo)}) contam sempre no Viver.</small>` : ''}
    ${t.conv ? `<label class="mini">A conveniência (${brl(t.conv)}) conta como:</label>
      <div class="seg3">${[['essencial', 'Essencial'], ['meio', 'Meio a meio'], ['viver', 'Viver']].map(([k, n]) => `<button data-conv="${k}" class="${k === conv ? 'on' : ''}">${n}</button>`).join('')}</div>` : ''}
  </div>`;
}
function bindSplit(root, items, onChange) {
  $$('[data-conv]', root).forEach(b => b.onclick = () => {
    $$('[data-conv]', root).forEach(x => x.classList.toggle('on', x === b));
    $('#spV', root).textContent = brl(viverOf(items, b.dataset.conv)); Sound.play('tap'); onChange(b.dataset.conv);
  });
}
async function openTx(id, opts = {}) {
  let t; try { t = await api('/api/tx/' + id); } catch (e) { return oops(e); }
  const who = memberOf(t.member_id);
  const { el, close } = sheet(`<h2><span></span>${closeBtn}</h2>
    <div class="det-head ${t.type}"><div class="emo">${emo(t.cat_emoji || (t.type === 'in' ? 'h:MoneyReceive01' : 'h:MoneySend01'))}</div>
      <div class="val num">${t.type === 'in' ? '+' : '-'} ${brl(t.amount)}</div><p>${esc(t.description)}</p></div>
    <div id="adv"></div>
    ${t.receipt ? `<div id="rcHost">${receiptHtml(t.receipt, true)}</div><div id="spHost">${t.type === 'out' ? splitHtml(t.receipt.items, t.receipt.conv) : ''}</div>` : ''}
    <div class="card kv">
      <div><span>Quem lançou</span><b>${esc(who.emoji)} ${esc(who.name)}</b></div>
      <div><span>Data</span><b>${dayLabel(t.date)} · ${shortDate(t.date)}</b></div>
      <div><span>Categoria</span><b>${esc(t.cat || '—')}</b></div>
      <div><span>Conta</span><b>${esc(t.account || '—')}</b></div>
      ${t.group_total ? `<div><span>Repetição</span><b>${t.group_idx} de ${t.group_total}</b></div>` : t.open_end ? `<div><span>Repetição</span><b>Todo mês, sem data para acabar</b></div>` : ''}
      <div><span>Situação</span><button class="switch ${t.paid ? 'on' : ''}" id="tp" style="width:auto;padding:0;background:none"><b id="tpT">${t.paid ? 'Pago' : 'A pagar'}</b><i></i></button></div>
    </div>
    <div class="btns"><button class="btn ghost" id="ed">${ic('edit')} Editar</button><button class="btn danger" id="dl">${ic('trash')} Apagar</button></div>`);
  if (t.receipt) {
    const onConv = async (conv) => { try { await api(`/api/tx/${id}/split`, { method: 'PATCH', body: { conv } }); t.receipt.conv = conv; refresh(); } catch (e) { oops(e); } };
    const paint = () => {
      $('#rcHost', el).innerHTML = receiptHtml(t.receipt, true);
      if (t.type === 'out') $('#spHost', el).innerHTML = splitHtml(t.receipt.items, t.receipt.conv);
      bindSplit(el, t.receipt.items, onConv); bindItems(el, t.receipt, onItem);
    };
    const onItem = async (k, kind) => { await api(`/api/tx/${id}/item`, { method: 'PATCH', body: { k, kind } }); paint(); refresh(); };
    paint();
  }
  const adv = $('#adv', el);
  const ask = async () => {
    adv.innerHTML = `<div class="advice">${thinking}</div>`;
    try { const a = await api(`/api/tx/${id}/advice`, { method: 'POST' }); mountAdvice(adv, id, a); Sound.play('advice'); }
    catch (e) { adv.innerHTML = `<button class="btn ghost sm" id="ask" style="margin-bottom:14px">${ic('spark')} Tentar o conselho de novo</button>`; $('#ask', el).onclick = ask; }
  };
  if (t.advice) mountAdvice(adv, id, t.advice, { openDislike: opts.dislike });
  else { adv.innerHTML = `<button class="btn ghost sm" id="ask" style="margin-bottom:14px">${ic('spark')} Pedir um conselho para mim</button>`; $('#ask', el).onclick = ask; }
  $('#tp', el).onclick = async (e) => {
    const b = e.currentTarget;
    try { const r = await api(`/api/tx/${id}/paid`, { method: 'PATCH' }); b.classList.toggle('on', r.paid); $('#tpT', el).textContent = r.paid ? 'Pago' : 'A pagar'; Sound.play(r.paid ? (t.type === 'in' ? 'in' : 'out') : 'tap'); refresh(); }
    catch (err) { oops(err); }
  };
  $('#ed', el).onclick = () => { close(); setTimeout(() => t.xfer ? transferSheet({ id: t.id, from: t.xfer_from, to: t.xfer_to, amount: t.amount, date: t.date }) : txForm(t), 230); };
  // Apaga direto, sem pergunta. Se faz parte de parcelas/repetições, os botões viram "só esta" e "esta e as próximas".
  const del = async (scope = '') => {
    try { await api(`/api/tx/${id}${scope}`, { method: 'DELETE' }); Sound.play('del'); close(); refresh(); toast(`${ic('trash')} Apagado`); } catch (err) { oops(err); }
  };
  $('#dl', el).onclick = (e) => {
    if (!t.group_id) return del();
    e.currentTarget.parentElement.innerHTML = `<button class="btn danger" id="dl1">Apagar só esta</button><button class="btn danger" id="dlN">Esta e as próximas</button>`;
    $('#dl1', el).onclick = () => del(); $('#dlN', el).onclick = () => del('?scope=next');
  };
}
const refresh = () => { if (S.tab === 'home') loadMonth(); if (S.bill?.el.isConnected) S.bill.re(); };

// ---------- Nota fiscal ----------
function shrink(file, max = 2000) {
  return new Promise((ok, no) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => no(new Error('Não consegui abrir essa imagem'));
    img.src = url;
  });
}
// Nota longa: junta várias fotos (até 6) antes de ler. A primeira foto abre a janela; as outras entram nela.
const MAX_SHOTS = 6;
async function addShots(files) {
  if (!S.ai) { toast('🔑 Para ler notas, coloque a chave do GPT no servidor (OPENAI_API_KEY).', { ms: 6000 }); return; }
  let added; try { added = await Promise.all(files.map(f => shrink(f))); } catch (e) { return oops(e); }
  if (S.shots?.el.isConnected) { S.shots.add(added); return; }
  const shots = [];
  const { el, close } = sheet(`<h2>Fotos da nota${closeBtn}</h2><div id="shotHost"></div>`);
  const paint = () => {
    $('#shotHost', el).innerHTML = `<div class="shots">${shots.map((d, i) => `<div class="shot"><img src="${d}" alt="Foto ${i + 1}"><button data-rm="${i}" aria-label="Tirar foto ${i + 1}">${ic('x')}</button><span>${i + 1}</span></div>`).join('')}</div>
      <p class="hint">${shots.length === 1 ? 'Nota grande? Tire a foto de cada parte, de cima para baixo, pegando um pedacinho da parte anterior.' : `${shots.length} fotos, na ordem em que vão ser lidas.`}</p>
      <div class="btns"><button class="btn ghost" id="more" ${shots.length >= MAX_SHOTS ? 'disabled' : ''}>${ic('plus')} Outra foto</button><button class="btn out" id="read">${ic('receipt')} Ler a nota</button></div>`;
    $$('[data-rm]', el).forEach(b => b.onclick = () => { shots.splice(+b.dataset.rm, 1); if (!shots.length) close(); else paint(); });
    $('#more', el).onclick = () => { Sound.play('tap'); $('#camInput').click(); };
    $('#read', el).onclick = () => scanReceipt(shots, el, close);
  };
  S.shots = { el, add: (more) => { shots.push(...more.slice(0, MAX_SHOTS - shots.length)); paint(); } };
  S.shots.add(added);
}
// A IA conferiu com o que está impresso na nota (qtd. de itens e valor a pagar). Se não fechou, avisa em vez de calar.
function receiptWarn(c) {
  if (!c || c.ok) return '';
  const bits = [];
  if (c.printed && c.read !== c.printed) bits.push(`li ${c.read} de ${c.printed} itens`);
  if (c.missing?.length) bits.push(`faltam os nº ${c.missing.slice(0, 8).join(', ')}`);
  if (Math.abs(c.diff) > 0.05) bits.push(`${c.diff > 0 ? 'faltam' : 'sobram'} ${brl(Math.abs(c.diff))} na soma`);
  return `<p class="rc-warn">⚠️ Conferi com a nota e não fechou: ${bits.join(' · ') || 'a soma não bate'}. Tire outra foto da parte que faltou ou ajuste o valor antes de lançar.</p>`;
}
async function scanReceipt(shots, el, close) {
  el.innerHTML = `<h2>Lendo a nota…${closeBtn}</h2><div class="scan"><img src="${shots[0]}" alt="Nota"></div>
    <div class="thinking" style="justify-content:center"><span class="dots"><i></i><i></i><i></i></span> Separando os itens para você${shots.length > 1 ? ` (${shots.length} fotos)` : ''}</div>`;
  try {
    const r = await api('/api/receipt/read', { body: { images: shots } });
    if (!el.isConnected) return;
    showReceipt(r, el, close);
  } catch (e) {
    oops(e);
    if (el.isConnected && S.shots?.el === el) { el.innerHTML = `<h2>Fotos da nota${closeBtn}</h2><div id="shotHost"></div>`; S.shots.add([]); } else close();
  }
}
// Nota pelo QR Code: a câmera lê o código e o servidor busca os itens exatos na Fazenda
async function qrReceipt() {
  const url = await scanCode(['qr_code'], 'Aponte para o QR Code da nota');
  if (!url) return;
  const { el, close } = sheet(`<h2>Buscando a nota…${closeBtn}</h2><div class="thinking" style="justify-content:center"><span class="dots"><i></i><i></i><i></i></span> Pegando os itens na Fazenda</div>`);
  try {
    const r = await api('/api/receipt/qr', { body: { url } });
    if (el.isConnected) showReceipt(r, el, close);
  } catch (e) {
    if (!el.isConnected) return;
    // não deu pela Fazenda: mostra o motivo e já oferece a foto (a câmera precisa de um toque, por isso os botões)
    el.innerHTML = `<h2>Não deu pelo QR Code${closeBtn}</h2><p class="hint">${esc(e.message)}</p>
      <div class="btns"><button class="btn out" id="qCam">${ic('cam')} Tirar foto da nota</button><button class="btn ghost" id="qGal">${ic('gallery')} Da galeria</button></div>`;
    $('#qCam', el).onclick = () => { close(); $('#camInput').click(); };
    $('#qGal', el).onclick = () => { close(); $('#galInput').click(); };
  }
}
// Câmera ao vivo lendo um código (QR da nota ou código de barras). Devolve o texto lido, ou null se fechou.
// Usa o leitor do próprio celular (BarcodeDetector); onde não tem (iPhone), o jsQR, só para QR Code.
let jsQrReady = null;
const loadJsQr = () => jsQrReady ||= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = '/vendor/jsQR.js'; s.onload = ok; s.onerror = () => { jsQrReady = null; no(new Error('Não consegui abrir o leitor')); }; document.head.append(s);
});
function scanCode(formats, title) {
  return new Promise(async (done) => {
    let stream = null, finished = false;
    const finish = (v) => { if (finished) return; finished = true; stream?.getTracks().forEach(t => t.stop()); close(); done(v); };
    const { el, close } = sheet(`<h2>${esc(title)}${closeBtn}</h2><div class="scanbox"><video playsinline muted></video><i></i></div><p class="hint" id="scT">Abrindo a câmera…</p>`, { onClose: () => finish(null) });
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
    catch { toast('Não consegui abrir a câmera. Libere o acesso a ela ou use a foto.', { ms: 5000 }); return finish(null); }
    if (finished) { stream.getTracks().forEach(t => t.stop()); return; }
    const v = $('video', el); v.srcObject = stream; await v.play().catch(() => {});
    let detect;
    try {
      const native = 'BarcodeDetector' in window ? await BarcodeDetector.getSupportedFormats().catch(() => []) : [];
      if (formats.some(f => native.includes(f))) { const bd = new BarcodeDetector({ formats: formats.filter(f => native.includes(f)) }); detect = async () => (await bd.detect(v))[0]?.rawValue; }
      else if (formats.includes('qr_code')) {
        await loadJsQr();
        const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
        detect = async () => {
          if (!v.videoWidth) return null;
          const k = Math.min(1, 1280 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; g.drawImage(v, 0, 0, c.width, c.height);
          return jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data;
        };
      } else { toast('Este celular não lê código de barras pela câmera.', { ms: 5000 }); return finish(null); }
    } catch (e) { oops(e); return finish(null); }
    $('#scT', el).textContent = 'Segure firme, com o código inteiro no quadrado';
    while (!finished) {
      try { const x = await detect(); if (x) { vibrate(30); Sound.play('pop'); return finish(x); } } catch { /* quadro ruim, tenta o próximo */ }
      await new Promise(r => setTimeout(r, 180));
    }
  });
}
function showReceipt(r, el, close) {
  try {
    Sound.play('advice');
    const cat = S.categories.find(c => c.kind === 'out' && c.name.toLowerCase() === String(r.category).toLowerCase()) || S.categories.find(c => c.name === 'Mercado');
    el.innerHTML = `<div class="grab"></div><h2>Achei ${r.items.length} itens${closeBtn}</h2>
      <div class="det-head out"><div class="emo">${emo(cat?.emoji || 'h:Invoice01')}</div><div class="val num">- ${brl(r.total)}</div><p>${esc(r.store)}${r.date ? ' · ' + shortDate(r.date) : ''}</p></div>
      ${r.source === 'qr' ? `<p class="rc-ok">${ic('check')} Itens e valores da Fazenda, iguais à nota</p>` : receiptWarn(r.check)}
      <div id="rcHost">${receiptHtml(r, true)}</div>
      <div id="spHost">${splitHtml(r.items, 'meio')}</div>
      <button class="btn out" id="go">${ic('receipt')} Lançar ${brl(r.total)}</button>
      <p class="hint">Vira um lançamento só. Os itens ficam guardados lá dentro, com um conselho só seu.</p>`;
    let conv = 'meio';
    const paint = () => { $('#rcHost', el).innerHTML = receiptHtml(r, true); $('#spHost', el).innerHTML = splitHtml(r.items, conv); bindSplit(el, r.items, (c) => { conv = c; }); bindItems(el, r, () => paint()); };
    paint();
    $('#go', el).onclick = () => {
      close();
      setTimeout(() => txForm(null, { type: 'out', amount: r.total, date: r.date || todayStr(), category_id: cat?.id, description: r.store, receipt: { store: r.store, cnpj: r.cnpj, total: r.total, items: r.items, conv } }), 230);
    };
  } catch (e) { oops(e); close(); }
}

// ---------- Busca e pendências ----------
function searchSheet() {
  const { el } = sheet(`<h2>Buscar${closeBtn}</h2><div class="field"><input id="q" placeholder="Mercado, luz, presente…" autocomplete="off"></div><div id="res"></div>`);
  let timer;
  $('#q', el).oninput = (e) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const q = e.target.value.trim();
      if (q.length < 2) { $('#res', el).innerHTML = ''; return; }
      try {
        const { txs } = await api('/api/search?q=' + encodeURIComponent(q));
        $('#res', el).innerHTML = txs.length ? `<div class="card list">${txs.map((t, i) => txRow(t, i).replace('<small>', `<small>${shortDate(t.date)} · `)).join('')}</div>` : '<div class="empty">Nada encontrado 🔍</div>';
        bindRows($('#res', el));
      } catch (err) { oops(err); }
    }, 250);
  };
  setTimeout(() => $('#q', el).focus(), 300);
}
async function pendingSheet() {
  let txs; try { ({ txs } = await api('/api/pending')); } catch (e) { return oops(e); }
  const { el } = sheet(`<h2>A pagar e a receber${closeBtn}</h2><p class="page-s" style="margin-top:-6px">Toque para ver e marcar como pago.</p>
    ${txs.length ? `<div class="card list">${txs.map((t, i) => txRow(t, i).replace('<small>', `<small>${dayLabel(t.date)} · `)).join('')}</div>` : '<div class="empty"><span class="big-ic">' + ic('party') + '</span>Tudo em dia!</div>'}`);
  bindRows(el);
}
function boxesSheet() {
  const f = { e: S.family.pct_essencial, g: S.family.pct_guardar, x: (S.family.extras || []).map(x => ({ ...x })) };
  const { el, close } = sheet(`<h2>Nosso acordo do mês${closeBtn}</h2>
    <p class="page-s" style="margin-top:-6px">Do que entra, quanto vai para cada caixinha? Combinem juntos.</p>
    <div class="split" id="split"></div>
    <div class="slider-t"><span>${emo('h:Home01')} Essencial</span><span id="pe"></span></div><input type="range" id="re" min="0" max="90" value="${f.e}">
    <div class="slider-t"><span>${emo('h:PiggyBank')} Guardar</span><span id="pg"></span></div><input type="range" id="rg" min="0" max="50" value="${f.g}">
    <div id="xs"></div>
    <div class="slider-t"><span>${emo('h:Sparkles')} Viver (curtir sem culpa)</span><span id="pv"></span></div>
    <p class="hint" style="text-align:left">O Viver é o que sobra. É dinheiro para aproveitar, e usar faz parte do plano.</p>
    <p class="hint" style="text-align:left;margin-top:14px"><b>Incluir uma caixinha</b> (ex.: Dízimo, Doação, Estudos)</p>
    <div class="addrow"><button class="pickb" id="xe" data-v="h:Favourite" aria-label="Escolher ícone">${emo('h:Favourite')}</button><input id="xn" placeholder="Nome da caixinha" maxlength="30"><button class="btn ghost sm" id="xadd">Incluir</button></div>
    <button class="btn" id="sv" style="margin-top:8px">Combinado!</button>`);
  const sum = () => f.e + f.g + f.x.reduce((a, x) => a + x.pct, 0);
  const drawX = () => {
    $('#xs', el).innerHTML = f.x.map((x, i) => `<div class="slider-t"><span class="xname"><button class="pickb sm" data-xe="${i}" data-v="${esc(x.e)}" aria-label="Trocar ícone">${emo(x.e)}</button><input value="${esc(x.n)}" data-xn="${i}" maxlength="30" aria-label="Nome"></span><span style="white-space:nowrap"><b data-p="${i}"></b> <button class="xdel" data-d="${i}" aria-label="Tirar">${ic('x')}</button></span></div>
      <input type="range" min="0" max="40" value="${x.pct}" data-r="${i}">`).join('');
    $$('[data-r]', el).forEach(r => r.oninput = () => { const x = f.x[+r.dataset.r]; x.pct = +r.value; fit(x, 'pct'); paint(); });
    $$('[data-xe]', el).forEach(t => t.onclick = () => pickIcon(t, (v) => { f.x[+t.dataset.xe].e = v; }));
    $$('[data-xn]', el).forEach(t => t.oninput = () => { f.x[+t.dataset.xn].n = t.value; });
    $$('[data-d]', el).forEach(b => b.onclick = () => { Sound.play('del'); f.x.splice(+b.dataset.d, 1); drawX(); paint(); });
  };
  // se passar de 100%, o controle que mexeu volta até caber
  const fit = (o, k) => { const over = sum() - 100; if (over > 0) o[k] -= over; };
  const paint = () => {
    $('#re', el).value = f.e; $('#rg', el).value = f.g;
    f.x.forEach((x, i) => { $(`[data-r="${i}"]`, el).value = x.pct; $(`[data-p="${i}"]`, el).textContent = x.pct + '%'; });
    const v = 100 - sum();
    $('#pe', el).textContent = f.e + '%'; $('#pg', el).textContent = f.g + '%'; $('#pv', el).textContent = v + '%';
    $('#split', el).innerHTML = `<i class="essencial" style="width:${f.e}%"></i><i class="guardar" style="width:${f.g}%"></i>` +
      f.x.map((x, i) => `<i class="x${i % 3}" style="width:${x.pct}%"></i>`).join('') + `<i class="viver" style="width:${v}%"></i>`;
  };
  $('#re', el).oninput = (e) => { f.e = +e.target.value; fit(f, 'e'); paint(); };
  $('#rg', el).oninput = (e) => { f.g = +e.target.value; fit(f, 'g'); paint(); };
  $('#xadd', el).onclick = () => {
    const n = $('#xn', el).value.trim();
    if (!n) return $('#xn', el).focus();
    f.x.push({ n, e: $('#xe', el).dataset.v, pct: Math.min(10, 100 - sum()) });
    $('#xn', el).value = '';
    Sound.play('pop'); drawX(); paint();
  };
  $('#xe', el).onclick = () => pickIcon($('#xe', el));
  drawX(); paint();
  $('#sv', el).onclick = async () => {
    const body = { pct_essencial: f.e, pct_guardar: f.g, pct_viver: 100 - sum(), extras: f.x };
    try {
      await api('/api/family', { method: 'PUT', body });
      Object.assign(S, await api('/api/me')); // traz as categorias novas das caixinhas
      Sound.play('piggy'); close(); loadMonth();
    } catch (e) { oops(e); }
  };
}

// ---------- Conselhos ----------
async function renderTips() {
  $('#tipBadge')?.classList.add('hide');
  // Análise: gráficos do mês escolhido no início + os conselhos que só a pessoa vê
  $('#main').innerHTML = `<h1 class="page-t">Análise</h1><p class="page-s">Como o dinheiro de vocês se movimentou em ${MONTHS_L[+S.ym.slice(5) - 1]}. Toque nas barras para ver detalhes.</p>
    <div class="charts" id="charts"></div>
    <div class="section-t" style="margin-top:18px"><h3>Seus conselhos</h3></div>
    <p class="page-s" style="margin-top:4px">Só você vê. ${partner() ? `${esc(partner().name)} tem os conselhos dele(a), também só para ele(a).` : ''}</p><div class="tips" id="tl">${thinking}</div>`;
  renderCharts($('#charts'));
  try {
    const { items } = await api('/api/advice');
    $('#tl').innerHTML = items.length ? items.map((a, i) => `<div class="advice" data-id="${a.tx_id}" style="animation-delay:${i * 40}ms">
      <span class="from">${emo(a.cat_emoji || '')} ${esc(a.description)} · ${a.type === 'in' ? '+' : '-'}${brl(a.amount)}</span>${adviceHtml(a.body)}</div>`).join('')
      : `<div class="card empty"><span class="big-ic">${ic('bulb')}</span><b>Ainda sem conselhos</b><p>A cada lançamento, o Tindin manda uma ideia só para você.</p></div>`;
    $$('#tl .advice').forEach(c => c.onclick = () => { Sound.play('tap'); openTx(+c.dataset.id); });
  } catch (e) { oops(e); }
}

// ---------- Eu ----------
function renderMe() {
  const p = partner();
  const inviteUrl = `${location.origin}/?convite=${S.family.invite_code}`;
  // etapas de configuração: quando estão todas feitas, o cartão fica recolhido mostrando 100%
  const steps = [['Instalar no celular', installed()], ['Avisos no celular', pushOn()], ['Família completa', !!p]];
  const done = steps.filter(s => s[1]).length, pctDone = Math.round(done / steps.length * 100);
  const style = STYLE_OPTS.find(s => s[0] === S.me.style) || STYLE_OPTS[1];
  const total = S.accounts.reduce((a, x) => a + +x.balance, 0);
  $('#main').innerHTML = `<div class="me-head">
      <button class="me-av" id="meAv" style="background:${S.me.color}" aria-label="Trocar meu emoji">${esc(S.me.emoji)}<i>${ic('edit')}</i></button>
      <div><h1 class="page-t" style="margin:0">${esc(S.me.name)}</h1><p class="page-s" style="margin:0">${esc(S.me.email)}</p></div></div>
  <div class="me-grid"><div>
    <div class="card set"><h4>Meu perfil</h4>
      <div class="field"><label class="lbl2">Nome</label><input id="mn" value="${esc(S.me.name)}" maxlength="40"></div>
      <div class="field"><label class="lbl2">Conte um pouco de você para a IA (só ela lê)</label>
        <textarea id="ma" rows="3" maxlength="500" placeholder="Ex.: Gosto de praticidade, trabalho muito, adoro sair no fim de semana…">${esc(S.me.about)}</textarea></div>
      ${(S.me.brief || 0) >= 10 ? `<button class="line" id="profE">Meu perfil Tindin <span>ver resumo ${ic('right')}</span></button>` : ''}
      <button class="line" id="briefE">Meu jeito e preferências <span>${(S.me.brief || 0) ? `${S.me.brief} respostas · editar` : 'responder (8 min)'}</span></button>
      ${partner() ? `<button class="line" id="ptalkE">Como falar com ${esc(partner().name)} <span>${ic('heart')}</span></button>` : ''}
      <details class="fold"><summary>Meu jeito com dinheiro <span id="styleNow">${emo(style[1])} ${style[2]}</span></summary>
        <div class="styles" style="margin-top:8px">${STYLE_OPTS.map(([k, e, t, s]) => `<button class="style-opt ${k === S.me.style ? 'on' : ''}" data-style="${k}"><span>${emo(e)}</span><div><b>${t}</b><small>${s}</small></div></button>`).join('')}</div></details>
      <button class="btn sm" id="saveMe" style="margin:12px 0">Salvar perfil</button>
    </div>
    <div class="card set"><h4>Nossa casa</h4>
      <p style="color:var(--soft);margin:2px 0 10px;font-size:13.5px">Conte a realidade de vocês. A IA usa isso para saber se vale comprar pouco ou em quantidade.</p>
      <textarea id="fa" rows="4" maxlength="1500" placeholder="Ex.: Somos 2 adultos e 2 crianças (8 e 5 anos). Vamos ao mercado 1 vez por semana, de carro. Temos freezer. As crianças levam lanche para a escola. Gostamos de praticidade nos dias corridos.">${esc(S.family.about)}</textarea>
      <button class="btn ghost sm" id="saveHome" style="margin:10px 0 12px">Salvar</button>
    </div>
    <details class="card set fold"><summary><b>Configurações do app</b><span>${pctDone === 100 ? `tudo pronto ${ic('check')}` : `${done} de ${steps.length}`}</span></summary>
      <div class="prog"><i style="width:${pctDone}%"></i></div>
      <button class="line" id="instT">Instalar no celular <span>${installed() ? 'instalado' : 'toque para ver como'}</span></button>
      <button class="line" id="pushT">Avisos no celular <span id="pushS">${pushState()}</span></button>
      <button class="line" id="sndT">Sons do app <span>${Sound.on() ? 'ligados' : 'desligados'}</span></button>
      <div class="line">Inteligência artificial <span>${S.ai ? 'ligada' : 'sem chave (dicas prontas)'}</span></div>
      <button class="line" id="pwT">Mudar minha senha <span>${ic('lock')}</span></button>
      <button class="line" id="out" style="color:var(--peach-d)">Sair desta conta <span>${ic('right')}</span></button>
    </details>
  </div><div>
    <div class="card set"><h4>Nossa família</h4>
      ${S.members.map(m => `<div class="mgr"><span>${esc(m.emoji)} ${esc(m.name)}${m.id === S.me.id ? ' <small style="color:var(--muted)">(você)</small>' : ''}</span>${m.id === S.me.id
        ? `<span style="color:var(--muted);font-size:13px">${emo((STYLE_OPTS.find(s => s[0] === m.style) || STYLE_OPTS[1])[1])} ${{ poupador: 'guarda', equilibrado: 'equilíbrio', vivedor: 'aproveita' }[m.style]}</span>`
        : `<button class="mini-link" data-reset="${m.id}">esqueceu a senha?</button>`}</div>`).join('')}
      ${!p && localStorage.getItem('mt-invite') !== 'later' ? `
        <p style="color:var(--soft);margin:12px 0 0">Dica: chame quem divide as contas com você. No celular dela(e), toque em <b>“Tenho código”</b>:</p>
        <div class="code">${esc(S.family.invite_code)}</div>
        <div class="btns" style="margin:0 0 12px"><button class="btn ghost sm" id="later">Agora não</button><button class="btn sm" id="share">${ic('share')} Enviar convite</button></div>`
      : `<button class="line" id="share">Convidar alguém <span>código ${esc(S.family.invite_code)}</span></button>`}
    </div>
    <details class="card set fold"><summary><b>Categorias</b><span>${S.categories.length} categorias</span></summary>
      <p class="hint" style="text-align:left;margin:4px 0 4px">Cada categoria mora numa caixinha do acordo, e o ícone ganha a cor dela. Toque numa para mudar.</p>
      <div id="catL"></div>
      <div class="edit-box" style="margin:14px 0 12px"><b class="mini" style="margin-top:0">Nova categoria de saída</b>
        <div class="addrow" style="grid-template-columns:56px 1fr;margin:6px 0 0"><button class="pickb" id="ce" data-v="h:Tag01" aria-label="Escolher ícone">${emo('h:Tag01')}</button><input id="cn" placeholder="Ex.: Pet, Farmácia…" aria-label="Nome"></div>
        <label class="mini">Faz parte da caixinha</label><select id="cb">${boxOptions('essencial')}</select>
        <button class="btn ghost sm" id="addCat" style="margin-top:10px">Adicionar categoria</button></div></details>
    <details class="card set fold"><summary><b>Contas</b><span class="num">${brl(total)}</span></summary>
      <div class="btns" style="margin:10px 0 8px"><button class="btn ghost sm" id="iniB">${ic('wallet')} Saldo de hoje</button><button class="btn ghost sm" id="impB">${ic('download')} Importar extrato</button></div>
      <div id="accL"></div>
      <div class="addrow" style="grid-template-columns:64px 1fr"><button class="pickb" id="ae" data-v="h:CreditCard" aria-label="Escolher ícone">${emo('h:CreditCard')}</button><input id="an" placeholder="Ex.: Nubank, Inter…"></div>
      <p class="hint" style="text-align:left;margin:0 0 8px">Toque numa conta para trocar o emoji ou o nome.</p>
      <button class="btn ghost sm" id="addAcc" style="margin-bottom:12px">Adicionar conta</button></details>
  </div></div>`;
  const f = { emoji: S.me.emoji, style: S.me.style };
  $$('#main [data-style]').forEach(b => b.onclick = () => { f.style = b.dataset.style; $$('#main [data-style]').forEach(x => x.classList.toggle('on', x === b));
    const st = STYLE_OPTS.find(s => s[0] === f.style); $('#styleNow').innerHTML = `${emo(st[1])} ${st[2]}`; Sound.play('tap'); });
  // emoji do perfil: toca no avatar e escolhe; salva na hora
  $('#meAv').onclick = () => emojiSheet(S.me.emoji, S.me.color, async (e, c) => {
    try {
      await api('/api/me', { method: 'PUT', body: { emoji: e, color: c } }); Object.assign(S, await api('/api/me')); Sound.play('save'); renderMe();
      $('#meChip .avatar') && Object.assign($('#meChip .avatar'), { textContent: S.me.emoji }).style.setProperty('background', S.me.color);
    } catch (err) { oops(err); }
  });
  $('#pwT').onclick = passwordSheet;
  $$('[data-reset]').forEach(b => b.onclick = () => resetCodeFor(S.members.find(m => m.id === +b.dataset.reset)));
  $('#saveMe').onclick = async () => {
    try { await api('/api/me', { method: 'PUT', body: { name: $('#mn').value, about: $('#ma').value, ...f } }); Object.assign(S, await api('/api/me')); Sound.play('save'); toast('💜 Perfil salvo'); renderMe(); } catch (e) { oops(e); }
  };
  $('#sndT').onclick = () => { Sound.toggle(); renderMe(); };
  $('#pushT').onclick = enablePush;
  $('#instT').onclick = installApp;
  $('#briefE').onclick = () => { Sound.play('tap'); briefSheet(); };
  $('#profE')?.addEventListener('click', () => { Sound.play('tap'); profileSheet(); });
  $('#ptalkE')?.addEventListener('click', () => { Sound.play('tap'); partnerTalkSheet(); });
  $('#out').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); location.href = '/'; };
  $('#later')?.addEventListener('click', () => { localStorage.setItem('mt-invite', 'later'); Sound.play('tap'); renderMe(); });
  $('#saveHome').onclick = async () => {
    try { await api('/api/family', { method: 'PUT', body: { about: $('#fa').value } }); S.family.about = $('#fa').value; Sound.play('save'); toast('🏡 Pronto! A IA já vai considerar isso.'); } catch (e) { oops(e); }
  };
  $('#share').onclick = async () => {
    const text = `Vem cuidar do nosso dinheiro comigo no Tindin 💜 Código da família: ${S.family.invite_code}`;
    if (navigator.share) navigator.share({ title: 'Tindin', text, url: inviteUrl }).catch(() => {});
    else { await navigator.clipboard?.writeText(`${text}\n${inviteUrl}`); toast('📋 Convite copiado'); }
  };
  const lists = () => {
    const row = (c, cls) => `<div class="mgr"><button class="mgr-e" data-ec="${c.id}"><span class="ti tn-${cls}">${emo(c.emoji)}</span>${esc(c.name)} <i class="pen">${ic('edit')}</i></button><button data-dc="${c.id}" aria-label="Remover">${ic('x')}</button></div>`;
    $('#catL').innerHTML = catGroups('out').map(g => `<div class="cat-h">${g.label}</div>${g.cats.map(c => row(c, g.cls)).join('')}`).join('') +
      `<div class="cat-h">${emo('h:MoneyReceive01')} Entradas</div>${catGroups('in')[0].cats.map(c => row(c, 'entrada')).join('')}`;
    $('#accL').innerHTML = S.accounts.map(a => `<div class="mgr"><button class="mgr-e" data-ea="${a.id}"><span class="ti tn-conta">${emo(a.emoji)}</span>${esc(a.name)} <i class="pen">${ic('edit')}</i><span class="acc-bal num ${a.balance < 0 ? 'neg' : ''}">${brl(a.balance)}</span></button><button data-da="${a.id}" aria-label="Remover">${ic('x')}</button></div>`).join('');
    $$('[data-dc]').forEach(b => b.onclick = () => removeItem('categories', +b.dataset.dc));
    $$('[data-da]').forEach(b => b.onclick = () => removeItem('accounts', +b.dataset.da));
    $$('[data-ec]').forEach(b => b.onclick = () => editItem(b.closest('.mgr'), 'categories', S.categories.find(c => c.id === +b.dataset.ec)));
    $$('[data-ea]').forEach(b => b.onclick = () => editItem(b.closest('.mgr'), 'accounts', S.accounts.find(a => a.id === +b.dataset.ea)));
  };
  // toque no item: vira uma linha para trocar emoji e nome (e caixinha, se for categoria de saída)
  const editItem = (row, kind, it) => {
    Sound.play('tap');
    const withBox = kind === 'categories' && it.kind === 'out';
    row.outerHTML = `<div class="edit-box" id="ed"><div class="addrow" style="grid-template-columns:56px 1fr auto;margin:0">
      <button class="pickb" id="ee" data-v="${esc(it.emoji)}" aria-label="Trocar ícone">${emo(it.emoji)}</button><input id="en" value="${esc(it.name)}" maxlength="40" aria-label="Nome">
      <button class="btn sm" id="eok">Salvar</button></div>
      ${withBox ? `<label class="mini">Faz parte da caixinha</label><select id="eb">${boxOptions(it.box)}</select>` : ''}</div>`;
    $('#ee').onclick = () => pickIcon($('#ee'));
    $('#eok').onclick = async () => {
      const body = { name: $('#en').value, emoji: $('#ee').dataset.v, box: withBox ? $('#eb').value : undefined };
      try { await api(`/api/${kind}/${it.id}`, { method: 'PUT', body }); Object.assign(S, await api('/api/me')); Sound.play('save'); lists(); } catch (e) { oops(e); }
    };
  };
  const removeItem = async (kind, id) => {
    if (!confirm('Remover? Os lançamentos antigos continuam guardados.')) return;
    try { await api(`/api/${kind}/${id}`, { method: 'DELETE' }); S[kind] = S[kind].filter(x => x.id !== id); Sound.play('del'); lists(); } catch (e) { oops(e); }
  };
  $('#addCat').onclick = async () => {
    try { await api('/api/categories', { body: { name: $('#cn').value, emoji: $('#ce').dataset.v, kind: 'out', box: $('#cb').value } }); Object.assign(S, await api('/api/me')); Sound.play('save'); renderMe(); } catch (e) { oops(e); }
  };
  $('#ce').onclick = () => pickIcon($('#ce')); $('#ae').onclick = () => pickIcon($('#ae'));
  $('#iniB').onclick = initialSheet; $('#impB').onclick = importSheet;
  $('#addAcc').onclick = async () => {
    try { await api('/api/accounts', { body: { name: $('#an').value, emoji: $('#ae').dataset.v } }); Object.assign(S, await api('/api/me')); Sound.play('save'); renderMe(); } catch (e) { oops(e); }
  };
  lists();
}

// ---------- Instalar no celular ----------
// Android/Chrome: o próprio navegador oferece "Instalar". iPhone: mostra o passo a passo.
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
addEventListener('appinstalled', () => { $('#inst')?.remove(); Sound.play('piggy'); toast('📲 Instalado! Procure o ícone Tindin na tela do celular.'); });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
async function installApp() {
  Sound.play('tap');
  if (installed()) { toast('📲 Você já está usando o app instalado.'); return; }
  if (installEvt) {
    installEvt.prompt();
    const r = await installEvt.userChoice; installEvt = null;
    if (r.outcome === 'accepted') $('#inst')?.remove();
    return;
  }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const steps = ios ? [
    'Abra este site no <b>Safari</b>',
    'Toque no botão <b>Compartilhar</b> (o quadrado com a setinha para cima)',
    'Escolha <b>Adicionar à Tela de Início</b>',
    'Toque em <b>Adicionar</b>. Pronto!',
  ] : [
    'Abra este site no <b>Chrome</b> do celular',
    'Toque nos <b>três pontinhos ⋮</b> lá em cima, à direita',
    'Escolha <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>)',
    'Confirme. O ícone aparece na sua tela',
  ];
  sheet(`<h2>Instalar no celular${closeBtn}</h2>
    <p class="page-s" style="margin-top:-6px">É grátis e não precisa de loja. O Tindin vira um ícone na tela, igual a um app.</p>
    <div class="card set">${steps.map((t, i) => `<div class="line" style="justify-content:flex-start"><span class="stepn">${i + 1}</span><div style="font-weight:700">${t}</div></div>`).join('')}</div>`);
}

// ---------- Avisos ----------
function pushState() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return 'não disponível aqui';
  return Notification.permission === 'granted' ? 'ligados' : Notification.permission === 'denied' ? 'bloqueados no navegador' : 'toque para ligar';
}
async function enablePush() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('Este navegador não recebe avisos');
    if (await Notification.requestPermission() !== 'granted') throw new Error('Permissão de avisos negada');
    const reg = await navigator.serviceWorker.ready;
    const key = Uint8Array.from(atob(S.vapid.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - S.vapid.length % 4) % 4)), c => c.charCodeAt(0));
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await api('/api/push/subscribe', { body: sub.toJSON() });
    Sound.play('notify'); toast('🔔 Pronto! Você vai saber na hora quando alguém lançar.');
    if ($('#pushS')) $('#pushS').textContent = pushState();
  } catch (e) { oops(e); }
}
let polling = false;
async function pollNotices() {
  if (polling || document.hidden || !S.me) return;
  polling = true;
  try {
    const { items } = await api('/api/notices');
    if (items.length) {
      Sound.play('notify'); vibrate([30, 60, 30]);
      const n = items[items.length - 1], name = n.text.replace(/^\S+\s/, '').split(' ')[0];
      const text = items.length === 1 ? n.text.replace(/^\S+\s/, '') : `${name} fez ${items.length} lançamentos. O último: ${n.text.replace(/^\S+\s\S+\s\S+\s/, '')}`;
      toast(`<div class="avatar sm" style="background:${n.color}">${esc(n.emoji)}</div><span>${esc(text)}</span>`, { ms: 5500, onClick: () => n.tx_id && openTx(n.tx_id) });
      await api('/api/notices/seen', { body: { ids: items.map(n => n.id) } });
      refresh();
    }
  } catch {} finally { polling = false; }
}

document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
boot();

// ---------- Seletor de ícones (Iconsax) ou emoji ----------
function pickIcon(btn, onPick) {
  const cur = btn.dataset.v || '';
  const norm = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const { el, close } = sheet(`<h2>Escolha um ícone${closeBtn}</h2>
    <div class="pw" style="margin-bottom:6px"><input id="isq" placeholder="Buscar: sorvete, igreja, pet, academia…" autocomplete="off"><span class="pw-eye">${ic('search')}</span></div>
    <div id="igl"></div>
    <label class="mini">Prefere um emoji? Digite aqui</label>
    <div class="addrow" style="grid-template-columns:1fr auto;margin-top:0"><input id="pe" maxlength="8" value="${/^[hi]:/.test(cur) ? '' : esc(cur)}" placeholder="😀"><button class="btn sm" id="pok">Usar</button></div>`);
  const done = (v) => { if (!v) return; btn.dataset.v = v; btn.innerHTML = emo(v); onPick?.(v); Sound.play('pop'); close(); };
  const draw = (q = '') => {
    const t = norm(q.trim());
    $('#igl', el).innerHTML = HUGE_PICK.map(([theme, list]) => {
      const l = t ? list.filter(([n, kw]) => norm(kw + ' ' + n).includes(t)) : list;
      return l.length ? `<div class="cat-h">${theme}</div><div class="icon-grid">${l.map(([n, kw]) =>
        `<button data-i="h:${n}" class="${cur === 'h:' + n ? 'on' : ''}" title="${kw}" aria-label="${kw}">${emo('h:' + n)}</button>`).join('')}</div>` : '';
    }).join('') || '<p class="hint">Nada com esse nome. Tente outra palavra ou use um emoji abaixo.</p>';
    $$('[data-i]', el).forEach(b => b.onclick = () => done(b.dataset.i));
  };
  $('#isq', el).oninput = (e) => draw(e.target.value);
  $('#pok', el).onclick = () => done($('#pe', el).value.trim());
  draw();
}

// ---------- Perfil: emoji, senha ----------
function pushOn() { return 'Notification' in window && Notification.permission === 'granted'; }
const AVATARS = ['🙂', '😎', '🥰', '😄', '🤓', '😇', '🌸', '🌻', '🌷', '🍀', '🌙', '⭐', '🦊', '🐻', '🐼', '🐱', '🐶', '🦋', '🐝', '🦄', '🍓', '🍉', '☕', '💜'];
// cores de fundo do avatar: só tons pastel da paleta do Tindin
const AV_COLORS = ['#B9AAF6', '#F7B3C2', '#9FDCC5', '#A9D3F5', '#F8D98B', '#F7B9A9', '#D7C6F2', '#C6E8B0', '#FBD3E0', '#BFE3EC'];
function emojiSheet(cur, curColor, onPick) {
  const f = { e: cur, c: curColor };
  const { el, close } = sheet(`<h2>Seu avatar${closeBtn}</h2>
    <div class="av-prev" id="avp"></div>
    <label class="mini">Cor de fundo</label>
    <div class="swatches">${AV_COLORS.map(c => `<button data-c="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}</div>
    <label class="mini">Emoji</label>
    <div class="icon-grid emo-grid">${AVATARS.map(e => `<button data-e="${e}">${e}</button>`).join('')}</div>
    <label class="mini">Ou digite qualquer emoji</label>
    <input id="ae2" maxlength="8" placeholder="😀">
    <button class="btn" id="aok" style="margin-top:14px">Salvar avatar</button>`);
  const paint = () => {
    $('#avp', el).style.background = f.c; $('#avp', el).textContent = f.e;
    $$('[data-c]', el).forEach(b => b.classList.toggle('on', b.dataset.c === f.c));
    $$('[data-e]', el).forEach(b => b.classList.toggle('on', b.dataset.e === f.e));
  };
  $$('[data-c]', el).forEach(b => b.onclick = () => { f.c = b.dataset.c; Sound.play('tap'); paint(); });
  $$('[data-e]', el).forEach(b => b.onclick = () => { f.e = b.dataset.e; $('#ae2', el).value = ''; Sound.play('tap'); paint(); });
  $('#ae2', el).oninput = (e) => { if (e.target.value.trim()) { f.e = e.target.value.trim(); paint(); } };
  $('#aok', el).onclick = () => { close(); onPick(f.e, f.c); };
  paint();
}
// campo de senha com olhinho para ver o que digitou
function pwField(name, label, ph, ac) {
  return `<div class="field"><label>${label}</label><div class="pw"><input name="${name}" type="password" autocomplete="${ac}" placeholder="${ph}">
  <button type="button" class="pw-eye" aria-label="Mostrar senha">${ic('eye')}</button></div></div>`;
}
function bindEyes(root = document) {
  $$('.pw-eye', root).forEach(b => b.onclick = () => { const i = b.previousElementSibling, show = i.type === 'password';
    i.type = show ? 'text' : 'password'; b.innerHTML = ic(show ? 'eyeOff' : 'eye'); b.setAttribute('aria-label', show ? 'Esconder senha' : 'Mostrar senha'); });
}
function passwordSheet() {
  const { el, close } = sheet(`<h2>Mudar minha senha${closeBtn}</h2>
    <form id="pwf">${pwField('current', 'Senha atual', 'A senha que você usa hoje', 'current-password')}
      ${pwField('next', 'Nova senha', 'Pelo menos 6 caracteres', 'new-password')}
      <button class="btn" type="submit">Salvar nova senha</button><p class="err-msg" id="pwerr"></p></form>`);
  bindEyes(el);
  $('#pwf', el).onsubmit = async (e) => {
    e.preventDefault();
    try { await api('/api/me/password', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); Sound.play('save'); close(); toast('🔒 Senha trocada!'); }
    catch (err) { $('#pwerr', el).textContent = err.message; }
  };
}
// Sem e-mail: quem está logado gera um código para o outro criar uma senha nova na tela de entrar
async function resetCodeFor(m) {
  try {
    const { code } = await api('/api/family/reset-code', { body: { member_id: m.id } });
    sheet(`<h2>Código para ${esc(m.name)}${closeBtn}</h2>
      <p class="page-s" style="margin-top:-6px">Na tela de entrar do Tindin, ${esc(m.name)} toca em <b>“Esqueci minha senha”</b> e digita este código. Ele vale por 30 minutos.</p>
      <div class="code">${code}</div>`);
    Sound.play('pop');
  } catch (e) { oops(e); }
}
