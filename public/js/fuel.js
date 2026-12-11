// ---------- Abastecimento: bomba + painel (foto ou digitado), consumo e postos ----------
const FUELS = [['gasolina', 'Gasolina'], ['etanol', 'Etanol'], ['diesel', 'Diesel'], ['gnv', 'GNV']];
const fnum = (v) => +String(v ?? '').replace(',', '.') || 0;
const f3 = (n) => 'R$ ' + Number(n).toFixed(3).replace('.', ',');
const f1 = (n) => Number(n).toFixed(1).replace('.', ',');
const fuelName = (k) => FUELS.find(x => x[0] === k)?.[1] || k;
// distância em metros entre dois pontos (fórmula de haversine)
const meters = (a, b, c, d) => {
  const R = 6371000, r = Math.PI / 180, dLa = (c - a) * r, dLo = (d - b) * r;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};

async function fuelSheet() {
  let d; try { d = await api('/api/fuel'); } catch (e) { return oops(e); }
  const carName = (id) => d.cars.find(c => c.id === id)?.name || '';
  const stName = (id) => d.stations.find(s => s.id === id)?.name || '';
  // resumo por carro: médias de consumo e custo por km (só onde deu para calcular)
  const sums = d.cars.map(c => {
    const l = d.logs.filter(x => x.car_id === c.id && x.kmpl);
    if (!l.length) return '';
    const kmpl = l.reduce((a, x) => a + x.kmpl, 0) / l.length, ckm = l.reduce((a, x) => a + x.cost_km, 0) / l.length;
    return `<div class="card fuel-sum"><b>${esc(c.name)}</b><span><big class="num">${f1(kmpl)}</big> km/l</span><span><big class="num">${brl(ckm)}</big> por km</span></div>`;
  }).join('');
  // ranking de postos: preço médio do litro por combustível e consumo médio de quem abasteceu lá
  const rank = {};
  d.logs.forEach(l => { if (!l.station_id) return; const r = rank[l.station_id + l.fuel] ||= { st: l.station_id, fuel: l.fuel, p: 0, n: 0, k: [] }; r.p += l.price; r.n++; if (l.kmpl) r.k.push(l.kmpl); });
  const rows = Object.values(rank).sort((a, b) => a.fuel.localeCompare(b.fuel) || a.p / a.n - b.p / b.n);
  const { el, close } = sheet(`<h2>Abastecimento${closeBtn}</h2>
    <button class="btn out" id="fNew">${ic('plus')} Novo abastecimento</button>
    ${sums}
    ${rows.length ? `<h3 class="fuel-h">Postos (do mais barato)</h3><div class="card list">${rows.map(r => `<div class="fuel-row"><div class="mid"><b>${esc(stName(r.st))}</b><small>${fuelName(r.fuel)} · ${r.n} ${r.n === 1 ? 'vez' : 'vezes'}${r.k.length ? ` · ${f1(r.k.reduce((a, x) => a + x, 0) / r.k.length)} km/l` : ''}</small></div><b class="num">${f3(r.p / r.n)}</b></div>`).join('')}</div>` : ''}
    <h3 class="fuel-h">Histórico</h3>
    ${d.logs.length ? `<div class="card list">${d.logs.map(l => `<div class="fuel-row"><div class="mid"><b>${shortDate(l.date)} · ${brl(l.total)}</b>
      <small>${esc(stName(l.station_id) || 'Sem posto')} · ${esc(carName(l.car_id))} · ${fuelName(l.fuel)} · ${f1(l.liters)} L a ${f3(l.price)} · ${l.km.toLocaleString('pt-BR')} km${l.is_full ? '' : ' · parcial'}${l.kmpl ? ` · <b>${f1(l.kmpl)} km/l</b>` : ''}</small></div>
      <button class="xdel" data-del="${l.id}" aria-label="Apagar abastecimento">${ic('x')}</button></div>`).join('')}</div>`
      : '<div class="empty"><span class="big-ic">' + ic('fuel') + '</span>Nenhum abastecimento ainda.<br>O consumo aparece a partir do segundo, com o tanque cheio.</div>'}`);
  $('#fNew', el).onclick = () => { Sound.play('pop'); close(); setTimeout(() => fuelForm(d), 230); };
  $$('[data-del]', el).forEach(b => b.onclick = async () => {
    if (!confirm('Apagar este abastecimento? O lançamento dele também some.')) return;
    try { await api('/api/fuel/' + b.dataset.del, { method: 'DELETE' }); Sound.play('del'); close(); refresh(); fuelSheet(); } catch (e) { oops(e); }
  });
}

function fuelForm(d) {
  const last = d.last || {};
  const f = { car_id: last.car_id && d.cars.some(c => c.id === last.car_id) ? last.car_id : d.cars[0]?.id || 0, fuel: last.fuel || 'gasolina',
    date: todayStr(), account_id: defaultAccount(), img: {}, pos: null };
  const opt = (v, t, sel) => `<option value="${v}" ${sel ? 'selected' : ''}>${esc(t)}</option>`;
  const { el, close } = sheet(`<h2>Novo abastecimento${closeBtn}</h2>
    <div class="fuel-photos"><button class="btn ghost" id="fPump">${ic('cam')} <span>Foto da bomba</span></button><button class="btn ghost" id="fDash">${ic('cam')} <span>Foto do painel</span></button></div>
    <button class="btn ghost hide" id="fRead" style="margin-top:8px">${ic('spark')} Ler as fotos</button>
    <p class="hint" style="margin-top:4px">Ou preencha à mão. Confira sempre os números lidos.</p>
    <div class="frow-t"><span>Combustível</span></div>
    <div class="chips" id="fFuel">${FUELS.map(([k, n]) => `<button class="chip ${f.fuel === k ? 'on' : ''}" data-fu="${k}">${n}</button>`).join('')}</div>
    <div class="fuel-grid">
      <label>Preço do litro<input class="desc" id="fPrice" inputmode="decimal" placeholder="5,89"></label>
      <label>Litros<input class="desc" id="fLit" inputmode="decimal" placeholder="35,2"></label>
      <label>Valor total<input class="desc" id="fTot" inputmode="decimal" placeholder="207,00"></label>
      <label>Km do painel<input class="desc" id="fKm" inputmode="numeric" placeholder="45200"></label></div>
    <label class="fuel-chk"><input type="checkbox" id="fFull" checked> Encheu o tanque <small>(precisa para calcular o consumo)</small></label>
    <div class="frow-t"><span>Carro</span></div>
    <select class="desc" id="fCar">${d.cars.map(c => opt(c.id, c.name, c.id === f.car_id)).join('')}${opt(0, d.cars.length ? '+ Outro carro' : 'Cadastrar o carro', !d.cars.length)}</select>
    <input class="desc ${d.cars.length ? 'hide' : ''}" id="fCarN" maxlength="40" placeholder="Apelido do carro (ex.: Uno da Maria)" style="margin-top:6px">
    <div class="frow-t"><span>Posto</span><small id="fLoc"></small></div>
    <select class="desc" id="fSt">${opt('', 'Escolher o posto', true)}${d.stations.map(s => opt(s.id, s.name)).join('')}${opt(-1, '+ Novo posto')}</select>
    <input class="desc hide" id="fStN" maxlength="60" placeholder="Nome do posto" style="margin-top:6px">
    <div class="frow-t"><span>Data e conta</span></div>
    <div class="fuel-grid"><input class="desc" type="date" id="fDate" value="${f.date}" aria-label="Data"><select class="desc" id="fAcc" aria-label="Conta">${opt(0, 'Sem conta', !f.account_id)}${S.accounts.map(a => opt(a.id, a.name, a.id === f.account_id)).join('')}</select></div>
    <div class="save-bar"><button class="btn out" id="fSave">${ic('check')} Salvar abastecimento</button></div>`);
  const $i = (s) => $(s, el);
  // preencher o que falta quando já há dois dos três (preço, litros, total)
  const calc = () => {
    const p = fnum($i('#fPrice').value), l = fnum($i('#fLit').value), t = fnum($i('#fTot').value);
    const put = (s, v, dec) => { $i(s).value = String(+v.toFixed(dec)).replace('.', ','); };
    if (p && l && !t) put('#fTot', p * l, 2); else if (p && t && !l) put('#fLit', t / p, 2); else if (l && t && !p) put('#fPrice', t / l, 3);
  };
  ['#fPrice', '#fLit', '#fTot'].forEach(s => $i(s).onchange = calc);
  $$('[data-fu]', el).forEach(b => b.onclick = () => { f.fuel = b.dataset.fu; Sound.play('tap'); $$('[data-fu]', el).forEach(x => x.classList.toggle('on', x === b)); });
  $i('#fCar').onchange = (e) => $i('#fCarN').classList.toggle('hide', e.target.value !== '0');
  $i('#fSt').onchange = (e) => $i('#fStN').classList.toggle('hide', e.target.value !== '-1');
  // fotos: o app só lê e descarta
  const shot = (key, btn) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
    inp.onchange = async () => {
      if (!inp.files[0]) return;
      try { f.img[key] = await shrink(inp.files[0], 1600); } catch (e) { return oops(e); }
      btn.classList.add('on'); btn.querySelector('span').textContent = key === 'pump' ? 'Bomba ✓' : 'Painel ✓'; $i('#fRead').classList.remove('hide');
    };
    inp.click();
  };
  $i('#fPump').onclick = (e) => shot('pump', e.currentTarget); $i('#fDash').onclick = (e) => shot('dash', e.currentTarget);
  $i('#fRead').onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true; b.innerHTML = '<span class="dots"><i></i><i></i><i></i></span> Lendo…';
    try {
      const r = await api('/api/fuel/read', { body: { pump: f.img.pump, dash: f.img.dash } });
      const set = (s, v) => { if (v) $i(s).value = String(v).replace('.', ','); };
      set('#fPrice', r.price); set('#fLit', r.liters); set('#fTot', r.total); set('#fKm', r.km);
      if (r.fuel) { f.fuel = r.fuel; $$('[data-fu]', el).forEach(x => x.classList.toggle('on', x.dataset.fu === r.fuel)); }
      calc(); Sound.play('advice'); toast('Li as fotos. Confira os números antes de salvar.', { ms: 4500 });
    } catch (err) { oops(err); }
    b.disabled = false; b.innerHTML = `${ic('spark')} Ler as fotos de novo`;
  };
  // posto pela localização: se já estamos a menos de 150 m de um posto cadastrado, ele vem escolhido
  navigator.geolocation?.getCurrentPosition(p => {
    f.pos = { lat: p.coords.latitude, lng: p.coords.longitude };
    const near = d.stations.filter(s => s.lat != null).map(s => ({ s, m: meters(f.pos.lat, f.pos.lng, s.lat, s.lng) })).filter(x => x.m < 150).sort((a, b) => a.m - b.m)[0];
    if (near && !$i('#fSt').value) { $i('#fSt').value = near.s.id; $i('#fLoc').innerHTML = `${ic('spark')} reconhecido pela localização`; }
  }, () => {}, { timeout: 6000, maximumAge: 60000 });
  $i('#fSave').onclick = async (e) => {
    const btn = e.currentTarget, st = $i('#fSt').value, carSel = +$i('#fCar').value, date = $i('#fDate').value;
    if (!st) return toast('Escolha o posto');
    const isNew = st === '-1', here = isNew && date === todayStr() ? f.pos : null; // localização só de posto novo lançado na hora
    const body = { car_id: carSel, car_name: $i('#fCarN').value, fuel: f.fuel, station_id: isNew ? 0 : +st, station_name: isNew ? $i('#fStN').value : '',
      lat: here?.lat ?? null, lng: here?.lng ?? null, date, price: fnum($i('#fPrice').value), liters: fnum($i('#fLit').value), total: fnum($i('#fTot').value),
      km: fnum($i('#fKm').value), full: $i('#fFull').checked, account_id: +$i('#fAcc').value || null };
    if (isNew && !body.station_name.trim()) return toast('Dê um nome ao posto');
    btn.disabled = true;
    try {
      await api('/api/fuel', { body });
      Sound.play('save'); close(); refresh(); toast(`${ic('fuel')} Abastecimento salvo`);
      setTimeout(fuelSheet, 300);
    } catch (err) { oops(err); btn.disabled = false; }
  };
}
