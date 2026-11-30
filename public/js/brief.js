// Tindin · briefing: conhecer cada pessoa para a IA falar do jeito certo, na hora certa.
// Base: crenças sobre dinheiro (Klontz), perfis do casal (Cerbasi), como conversar sem brigar (Gottman).
// Cada resposta é salva na hora (dá para parar e continuar depois). Só a própria pessoa vê; a IA recebe um resumo.

// Escala para frases: quanto a frase combina com a pessoa
const SCALE = [[1, 'Nada a ver comigo'], [2, 'Pouco'], [3, 'Às vezes'], [4, 'Bastante'], [5, 'Sou eu!']];
// Perguntas mais claras + uma explicação/exemplo em letra miúda. As chaves (k) e os valores salvos não mudam.
const HELP = {
  av1: { q: 'Falar de dinheiro me deixa nervoso(a) ou com culpa.', ex: 'Ex.: quando alguém pergunta "quanto você gastou?", dá um aperto no peito ou vontade de mudar de assunto.' },
  wo1: { q: 'Acho que, se a gente ganhasse mais, quase todos os nossos problemas iam acabar.', ex: 'Ex.: pensar "com mais R$ 2 mil por mês a gente não brigaria por nada".' },
  st1: { q: 'O que eu tenho (celular, roupa, carro) mostra um pouco quem eu sou.', ex: 'Ex.: você se sente melhor consigo quando está com algo novo ou de marca, ou fica sem graça com algo mais simples.' },
  vi1: { q: 'Fico em paz quando sei que tem dinheiro guardado.', ex: 'Ex.: ver a reserva crescendo te deixa mais tranquilo(a) do que comprar algo novo.' },
  av2: { q: 'Quando o dinheiro aperta, prefiro nem olhar o saldo.', ex: 'Ex.: evitar abrir o app do banco no fim do mês para não ver o número.' },
  wo2: { q: 'Comprar algo me dá um alívio rápido quando estou mal.', ex: 'Ex.: depois de um dia ruim, pedir um lanche ou comprar algo online "para se dar um presente".' },
  st2: { q: 'Me incomoda parecer que a gente tem menos que os outros.', ex: 'Ex.: ficar chateado(a) por não poder ir no mesmo lugar ou ter o mesmo que amigos e família.' },
  vi2: { q: 'Gosto de saber para onde vai cada real.', ex: 'Ex.: você anota os gastos ou confere o extrato com frequência.' },
  style: { ex: 'Pense em como você age na maior parte do tempo, não no ideal.' },
  cerbasi: { ex: 'Esses jeitos vêm do livro "Casais Inteligentes Enriquecem Juntos". Escolha o que mais parece com você hoje.' },
  casa: { ex: 'Pense em como era na sua infância, na casa onde você cresceu.' },
  quem_cuidava: { ex: 'Quem pagava as contas e decidia as compras.' },
  lembranca: { ex: 'Pode ser boa ou ruim. Ex.: ganhar o primeiro dinheiro, ver os pais preocupados com conta, juntar para um brinquedo.' },
  divida: { ex: 'Ex.: parcelas que tiram o sono, cartão atrasado, empréstimo ou nome sujo.' },
  medo: { ex: 'Escolha o que mais te preocupa quando pensa em dinheiro.' },
  sonho: { ex: 'Ex.: casa própria, carro, viagem, estudar, abrir um negócio.' },
  gatilhos: { ex: 'Em que situações você costuma comprar sem ter planejado.' },
  escorrega: { ex: 'Onde o dinheiro costuma ir embora sem você perceber.' },
  arrepende: { ex: 'Ex.: comprar algo e depois pensar "não precisava".' },
  segura: { ex: 'O que já funcionou para você não comprar na hora.' },
  ajuda_impulso: { ex: 'O Tindin pode te lembrar com carinho, sem bronca.' },
  voz: { ex: 'Ex.: "Gastamos R$ 300 a mais, vamos ajustar?" (direto) ou "Sei que a semana foi puxada… olha, passamos um pouco do combinado" (com carinho).' },
  forma: { ex: 'Ex.: "Sobraram R$ 200" (números) ou "Estamos mais perto da viagem" (sentimento).' },
  machuca: { ex: 'O que te deixa magoado(a) ou na defensiva numa conversa sobre dinheiro.' },
  ajuda: { ex: 'O que deixa a conversa mais leve para você.' },
  cuidado: { ex: 'O que faz você sentir que a outra pessoa se importa.' },
  hora: { ex: 'Quando você está mais calmo(a) e com cabeça para conversar.' },
  dia: { ex: 'Ex.: domingo de manhã com um café, ou uma noite de semana.' },
  ritmo: { ex: 'Ex.: decidir na mesma conversa, ou pensar um dia e responder depois.' },
  idade: { ex: 'Ajuda a IA a falar de objetivos que fazem sentido para a sua fase.' },
  renda: { ex: 'Fixa: o mesmo valor todo mês. Varia: comissão, autônomo, bicos.' },
  rotina: { ex: 'Ajuda a escolher o melhor momento para lembretes.' },
  estresse: { ex: 'Como você tem se sentido nas últimas semanas, em geral.' },
  momento: { ex: 'Coisas que mudam os gastos ou a cabeça agora.' },
  c_juntam: { ex: 'Ex.: uma conta só para tudo, cada um paga suas coisas, ou uma parte vai para uma conta da casa.' },
  c_contas: { ex: 'Quem paga e confere as contas de luz, água, aluguel…' },
  c_encontro: { ex: 'Um momento curtinho para olhar o mês juntos, sem cobrança.' },
};
const BLOCKS = {
  dinheiro: ['Você e o dinheiro', 'Cada pessoa aprendeu a lidar com dinheiro de um jeito. Não tem certo nem errado.'],
  historia: ['Sua história', 'O jeito que a gente viu o dinheiro em casa costuma aparecer hoje.'],
  gatilhos: ['Gatilhos de compra', 'Saber quando a vontade aparece ajuda a cuidar dela sem culpa.'],
  ouvir: ['Como você gosta de ouvir', 'Conversas sobre dinheiro terminam do jeito que começam. Vamos começar do seu jeito.'],
  momento: ['Seu momento', 'A fase da vida muda o que faz sentido agora.'],
  ciclo: ['Ciclo (opcional)', 'Só se você quiser. Fica só com você e a IA.'],
  casal: ['Do casal', 'Essas respostas valem para os dois e os dois veem.'],
};
const Q = [
  // Você e o dinheiro: quanto cada frase combina com você (inspirado nos 4 padrões de crença de Klontz)
  { b: 'dinheiro', k: 'av1', t: 'scale', q: 'Falar de dinheiro me deixa ansioso(a) ou com culpa.' },
  { b: 'dinheiro', k: 'wo1', t: 'scale', q: 'Se a gente ganhasse mais, quase todos os nossos problemas sumiriam.' },
  { b: 'dinheiro', k: 'st1', t: 'scale', q: 'O que eu tenho mostra um pouco de quem eu sou.' },
  { b: 'dinheiro', k: 'vi1', t: 'scale', q: 'Me sinto em paz quando sobra dinheiro guardado.' },
  { b: 'dinheiro', k: 'av2', t: 'scale', q: 'Quando aperta, prefiro nem olhar o saldo.' },
  { b: 'dinheiro', k: 'wo2', t: 'scale', q: 'Comprar algo me dá um alívio rápido quando estou mal.' },
  { b: 'dinheiro', k: 'st2', t: 'scale', q: 'Me incomoda parecer que temos menos que os outros.' },
  { b: 'dinheiro', k: 'vi2', t: 'scale', q: 'Gosto de saber para onde vai cada real.' },
  { b: 'dinheiro', k: 'style', t: 'one', q: 'No dia a dia, qual é o seu jeito?', o: [['poupador', 'Gosto de guardar', 'Fico tranquilo(a) quando sobra'], ['equilibrado', 'Busco equilíbrio', 'Um pouco de cada'], ['vivedor', 'Gosto de aproveitar', 'A vida é para ser vivida hoje']] },
  { b: 'dinheiro', k: 'cerbasi', t: 'one', q: 'Com qual destes você mais se identifica?', o: [['poupador', 'Poupador(a)', 'Guardo antes de pensar em gastar'], ['gastador', 'Gastador(a)', 'Gosto de usar o que ganho'], ['descontrolado', 'Às vezes perco o controle', 'Quando vejo, já foi'], ['desligado', 'Desligado(a)', 'Prefiro não pensar muito nisso'], ['financista', 'Planejador(a)', 'Gosto de planilha e de acompanhar']] },
  // Sua história
  { b: 'historia', k: 'casa', t: 'one', q: 'Na casa em que você cresceu, o dinheiro…', o: [['faltava', 'Faltava'], ['dava certinho', 'Dava certinho'], ['sobrava', 'Sobrava'], ['era motivo de briga', 'Era motivo de briga'], ['ninguém falava dele', 'Ninguém falava dele']] },
  { b: 'historia', k: 'quem_cuidava', t: 'one', q: 'Quem cuidava do dinheiro em casa?', o: [['mãe', 'Minha mãe'], ['pai', 'Meu pai'], ['os dois', 'Os dois'], ['outra pessoa', 'Outra pessoa'], ['ninguém', 'Ninguém, de verdade']] },
  { b: 'historia', k: 'lembranca', t: 'text', q: 'Uma lembrança forte com dinheiro da sua infância (se quiser contar).', ph: 'Ex.: lembro de juntar moedas para comprar…' },
  { b: 'historia', k: 'divida', t: 'one', q: 'Hoje existe alguma dívida que pesa?', o: [['nao', 'Não'], ['pouco', 'Um pouco'], ['pesa', 'Pesa bastante']] },
  { b: 'historia', k: 'medo', t: 'one', q: 'Qual é o seu maior medo com dinheiro?', o: [['faltar no fim do mês', 'Faltar no fim do mês'], ['me endividar', 'Me endividar'], ['não ter reserva', 'Não ter uma reserva'], ['brigar por dinheiro', 'Brigar por dinheiro'], ['não realizar nossos sonhos', 'Não realizar nossos sonhos'], ['não ter uma velhice tranquila', 'Não ter uma velhice tranquila']] },
  { b: 'historia', k: 'sonho', t: 'text', q: 'Qual é o seu maior sonho que depende de dinheiro?', ph: 'Ex.: casa própria, viajar com as crianças…' },
  // Gatilhos de compra
  { b: 'gatilhos', k: 'gatilhos', t: 'many', q: 'Quando bate mais vontade de comprar?', o: ['cansaço', 'tristeza', 'ansiedade', 'comemoração', 'tédio', 'redes sociais', 'promoção'] },
  { b: 'gatilhos', k: 'escorrega', t: 'many', q: 'Onde você mais escorrega?', o: ['delivery', 'roupa e beleza', 'apps e assinaturas', 'mercado', 'eletrônicos', 'presentes', 'saídas e passeios'] },
  { b: 'gatilhos', k: 'arrepende', t: 'one', q: 'Depois de comprar por impulso, você se arrepende…', o: [['raramente', 'Raramente'], ['às vezes', 'Às vezes'], ['muitas vezes', 'Muitas vezes']] },
  { b: 'gatilhos', k: 'segura', t: 'many', q: 'O que te ajuda a segurar a vontade?', o: ['esperar um dia', 'conversar com meu par', 'olhar o saldo', 'lembrar do sonho', 'nada segura'] },
  { b: 'gatilhos', k: 'ajuda_impulso', t: 'one', q: 'Quer que o Tindin te ajude com isso?', o: [['lembrete', 'Sim, com um lembrete leve', 'Na hora em que eu lançar'], ['resumo', 'Só no resumo da semana', 'Sem comentário na hora'], ['nao', 'Não precisa', 'Prefiro sem comentários']] },
  // Como você gosta de ouvir (Gottman: começo suave)
  { b: 'ouvir', k: 'voz', t: 'one', q: 'Para falar de dinheiro com você, é melhor…', o: [['direto', 'Ir direto ao ponto'], ['carinho', 'Começar com carinho']] },
  { b: 'ouvir', k: 'forma', t: 'one', q: 'Você entende melhor com…', o: [['numeros', 'Números concretos'], ['sentimentos', 'O que sentimos e o que importa'], ['ambos', 'Os dois']] },
  { b: 'ouvir', k: 'machuca', t: 'many', q: 'O que machuca numa conversa sobre dinheiro?', o: ['cobrança', 'ironia', 'comparação', '"você sempre/nunca"', 'tom de bronca', 'falar na frente dos outros'] },
  { b: 'ouvir', k: 'ajuda', t: 'many', q: 'E o que ajuda?', o: ['elogio', 'um plano claro', 'humor', 'ser ouvido(a) antes', 'um abraço'] },
  { b: 'ouvir', k: 'cuidado', t: 'one', q: 'Você se sente mais cuidado(a) com…', o: [['palavras', 'Palavras de carinho'], ['tempo', 'Tempo junto'], ['pratica', 'Ajuda prática'], ['presentes', 'Pequenos presentes'], ['toque', 'Abraço e carinho']] },
  { b: 'ouvir', k: 'hora', t: 'one', q: 'Melhor hora para conversar sobre dinheiro?', o: [['manhã', 'De manhã'], ['almoço', 'No almoço'], ['fim de tarde', 'Fim de tarde'], ['noite', 'À noite']] },
  { b: 'ouvir', k: 'dia', t: 'one', q: 'E o melhor dia?', o: [['fim de semana', 'Fim de semana'], ['durante a semana', 'Durante a semana'], ['tanto faz', 'Tanto faz']] },
  { b: 'ouvir', k: 'ritmo', t: 'one', q: 'Quando surge um assunto de dinheiro, você prefere…', o: [['agora', 'Resolver na hora'], ['tempo', 'Ter um tempo para pensar']] },
  // Seu momento
  { b: 'momento', k: 'idade', t: 'one', q: 'Sua faixa de idade', o: [['18 a 24', '18 a 24'], ['25 a 34', '25 a 34'], ['35 a 44', '35 a 44'], ['45 a 54', '45 a 54'], ['55 ou mais', '55 ou mais']] },
  { b: 'momento', k: 'rotina', t: 'one', q: 'Como é a sua rotina?', o: [['tranquila', 'Tranquila'], ['corrida', 'Corrida'], ['turno ou escala', 'Turno ou escala'], ['home office', 'Home office']] },
  { b: 'momento', k: 'renda', t: 'one', q: 'Sua renda é…', o: [['fixa', 'Fixa', 'Salário igual todo mês'], ['varia', 'Varia', 'Autônomo, comissão, bicos'], ['mista', 'Uma parte fixa, outra varia']] },
  { b: 'momento', k: 'estresse', t: 'one', q: 'Como está o estresse agora?', o: [['baixo', 'Baixo'], ['medio', 'Médio'], ['alto', 'Alto']] },
  { b: 'momento', k: 'momento', t: 'many', free: 'momento_txt', q: 'Está passando por alguma fase especial?', o: ['nada especial', 'bebê a caminho ou pequeno', 'mudança de casa', 'desemprego', 'estudando', 'doença na família', 'casamento'] },
  { b: 'momento', k: 'sexo', t: 'one', q: 'Você é…', ex: 'Só para o app saber quais perguntas fazem sentido para você (a próxima parte é sobre ciclo menstrual).', o: [['mulher', 'Mulher'], ['homem', 'Homem'], ['outro', 'Prefiro não dizer']] },
  // Ciclo: tela própria, com consentimento
  { b: 'ciclo', k: 'ciclo', t: 'cycle', q: 'Quer que a IA leve em conta o seu ciclo menstrual?' },
  // Do casal (salva na família)
  { b: 'casal', k: 'c_juntam', t: 'one', couple: true, q: 'Como vocês juntam o dinheiro?', o: [['tudo junto', 'Tudo junto'], ['parte junto', 'Uma parte junto'], ['separado', 'Cada um o seu']] },
  { b: 'casal', k: 'c_contas', t: 'one', couple: true, q: 'Quem cuida das contas da casa?', o: [['os dois', 'Os dois'], ['revezamos', 'Revezamos'], ['um de nós', 'Um de nós']] },
  { b: 'casal', k: 'c_encontro', t: 'one', couple: true, q: 'Que tal um "encontro financeiro" curtinho para olhar o mês juntos?', o: [['semanal', 'Toda semana', '15 minutos, com um café'], ['mensal', 'Uma vez por mês'], ['nao', 'Agora não']] },
];

Q.forEach(s => Object.assign(s, HELP[s.k] || {}));

// ---------- Meu perfil Tindin: o que o briefing diz sobre você e como a IA usa ----------
const kv = (rows) => rows.map(([k, v]) => `<div class="pf-kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
async function profileSheet() {
  let p; try { p = await api('/api/brief/profile'); } catch (e) { return oops(e); }
  if (!p.patterns.length && !p.talk.length) { toast('Responda o briefing primeiro: Eu → Meu jeito e preferências.'); return briefSheet(); }
  const pname = partner()?.name || 'seu par';
  const { el, close } = sheet(`<div class="pf"><h2><span>${ic('sparkle')} Meu perfil Tindin</span>${closeBtn}</h2>
    ${p.summary ? `<p class="pf-sum">${esc(p.summary)}</p>` : ''}
    ${p.patterns.length ? `<div class="card pf-card"><h4>Seu jeito com dinheiro</h4>${p.patterns.map(x => `<div class="pf-pat ${x.score >= 4 ? 'strong' : ''}">
      <div class="pf-pat-h"><b>${esc(x.title)}</b><span>${x.score >= 4 ? 'forte' : x.score >= 3 ? 'às vezes' : 'pouco'}</span></div>
      <div class="bar"><i style="width:${x.score / 5 * 100}%"></i></div>${x.score >= 3 ? `<small>${esc(x.text)}</small>` : ''}</div>`).join('')}</div>` : ''}
    ${p.talk.length ? `<div class="card pf-card"><h4>Como falar com você</h4>${kv(p.talk)}
      <button class="switch sm ${p.shared ? 'on' : ''}" id="pfShare"><div>Mostrar isto para ${esc(pname)}<small>${esc(pname)} vê só esta parte, para saber o melhor jeito de conversar com você</small></div><i></i></button></div>` : ''}
    ${p.habits.length ? `<div class="card pf-card"><h4>Seus hábitos</h4>${kv(p.habits)}</div>` : ''}
    ${p.story.length ? `<div class="card pf-card"><h4>Sua história e sonhos</h4>${kv(p.story)}</div>` : ''}
    <div class="card pf-card pf-use"><h4>${ic('ai')} O que o Tindin faz com isso</h4>
      <ul><li>Escreve os <b>conselhos</b> de cada lançamento do seu jeito.</li>
      <li>Quando ${esc(pname)} te manda um <b>recado</b>, a IA reescreve no jeito que você recebe melhor.</li>
      <li>Responde a <b>conversa</b> e o <b>recado da semana</b> pensando no seu perfil.</li>
      <li>Escolhe as <b>dicas</b> pelos seus gatilhos e sonhos.</li></ul>
      <small>Suas respostas são só suas. ${esc(pname)} só vê "como falar com você" se você ligar a opção acima.</small></div>
    <button class="btn ghost" id="pfEdit">${ic('edit')} Revisar respostas</button></div>`);
  $('#pfShare', el)?.addEventListener('click', async (e) => {
    const on = !e.currentTarget.classList.contains('on');
    try { await api('/api/brief/share', { method: 'PUT', body: { share: on } }); e.currentTarget.classList.toggle('on', on); Sound.play('tap');
      toast(on ? `${ic('heart')} ${esc(pname)} já pode ver como falar com você` : 'Pronto, só você vê'); } catch (err) { oops(err); }
  });
  $('#pfEdit', el).onclick = () => { close(); setTimeout(() => briefSheet(-1), 250); };
}
// O que o par compartilhou: "como falar com a Carol"
async function partnerTalkSheet() {
  let p; try { p = await api('/api/brief/partner'); } catch (e) { return oops(e); }
  if (!p.shared) return toast(`${esc(p.name || 'Seu par')} ainda não compartilhou isso. Cada um escolhe no próprio perfil.`);
  sheet(`<div class="pf"><h2><span>${ic('heart')} Como falar com ${esc(p.name)}</span>${closeBtn}</h2>
    <p class="pf-sum">${esc(p.name)} contou no briefing o jeito que prefere conversar sobre dinheiro.</p>
    <div class="card pf-card">${kv(p.talk)}</div></div>`);
}
async function briefSheet(startAt) {
  let data; try { data = await api('/api/brief'); } catch (e) { return oops(e); }
  const ans = data.answers || {}, couple = data.couple || {};
  const val = (s) => s.couple ? couple[s.k] : s.t === 'cycle' ? (data.cycle ? 'sim' : ans.ciclo) : ans[s.k];
  const answered = () => Q.filter(s => val(s) !== undefined && val(s) !== '').length;
  let i = startAt ?? Q.findIndex(s => val(s) === undefined);
  if (i < 0) i = -1; // tudo respondido: abre o resumo
  const { el, close } = sheet(`<div class="brief"><h2><span>${ic('sparkle')} Me conta sobre você</span>${closeBtn}</h2><div id="bfBody"></div></div>`);
  const body = $('#bfBody', el);
  const save = async (s, v) => {
    if (s.couple) { couple[s.k] = v; await api('/api/couple', { method: 'PUT', body: { couple: { [s.k]: v } } }); }
    else { ans[s.k] = v; await api('/api/brief', { method: 'PUT', body: { answers: { [s.k]: v } } }); }
    if (s.k === 'style' && S.me) S.me.style = v;
    S.me.brief = Object.keys(ans).length;
  };
  // homem não vê a parte do ciclo menstrual
  const skip = (s) => s && s.t === 'cycle' && ans.sexo === 'homem';
  const next = () => { do { i = i + 1 < Q.length ? i + 1 : -2; } while (i >= 0 && skip(Q[i])); paint(); };
  const prev = () => { do { i = Math.max(0, i - 1); } while (i > 0 && skip(Q[i])); paint(); };

  function paint() {
    if (i === -2) return done();
    if (i === -1) return summary();
    const s = Q[i], [bt, bi] = BLOCKS[s.b], cur = val(s), first = i === 0 || Q[i - 1].b !== s.b;
    const pct = Math.round(i / Q.length * 100);
    let ui = '';
    if (s.t === 'scale') ui = `<div class="bf-scale">${SCALE.map(([v, l]) => `<button class="${+cur === v ? 'on' : ''}" data-v="${v}"><b>${v}</b><span>${l}</span></button>`).join('')}</div>`;
    if (s.t === 'one') ui = `<div class="bf-opts">${s.o.map(([v, l, d]) => `<button class="bf-opt ${cur === v ? 'on' : ''}" data-v="${esc(v)}"><b>${esc(l)}</b>${d ? `<small>${esc(d)}</small>` : ''}</button>`).join('')}</div>`;
    if (s.t === 'many') ui = `<div class="chips bf-many">${s.o.map(v => `<button class="chip ${[].concat(cur || []).includes(v) ? 'on' : ''}" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div>
      ${s.free ? `<textarea id="bfFree" class="bf-free" rows="3" maxlength="1000" placeholder="Quer contar mais? Escreva à vontade.">${esc(ans[s.free] || '')}</textarea>` : ''}
      <button class="btn" id="bfOk" style="margin-top:14px">Continuar</button>`;
    if (s.t === 'text') ui = `<textarea id="bfTxt" rows="4" maxlength="1000" placeholder="${esc(s.ph || '')}">${esc(cur || '')}</textarea><button class="btn" id="bfOk" style="margin-top:12px">Continuar</button>`;
    if (s.t === 'cycle') ui = cycleUI();
    body.innerHTML = `<div class="bf-top"><span>${esc(bt)}</span><span>${i + 1} de ${Q.length}</span></div><div class="prog"><i style="width:${pct}%"></i></div>
      ${first ? `<p class="bf-intro">${esc(bi)}</p>` : ''}
      ${s.t === 'scale' ? '<p class="bf-ask">Quanto essa frase combina com você?</p>' : ''}
      <h3 class="bf-q">${esc(s.q)}</h3>${s.ex ? `<p class="bf-ex">${esc(s.ex)}</p>` : ''}${s.t === 'many' ? '<p class="bf-hint">Pode marcar mais de um</p>' : ''}${ui}
      <div class="bf-nav"><button id="bfBack" ${i === 0 ? 'disabled' : ''}>${ic('left')} Voltar</button><button id="bfSkip">Pular ${ic('right')}</button></div>
      <button class="bf-later" id="bfLater">Continuar depois</button>`;
    $$('.bf-scale [data-v], .bf-opts [data-v]', body).forEach(b => b.onclick = async () => {
      const v = s.t === 'scale' ? +b.dataset.v : b.dataset.v;
      $$('[data-v]', body).forEach(x => x.classList.toggle('on', x === b)); Sound.play('tap'); vibrate(6);
      try { await save(s, v); setTimeout(next, 180); } catch (e) { oops(e); }
    });
    $$('.bf-many [data-v]', body).forEach(b => b.onclick = () => { b.classList.toggle('on'); Sound.play('tap'); });
    $('#bfOk', body)?.addEventListener('click', async () => {
      const v = s.t === 'many' ? $$('.bf-many .on', body).map(x => x.dataset.v) : $('#bfTxt', body).value.trim();
      try {
        if (v.length) await save(s, v);
        const free = $('#bfFree', body)?.value.trim();
        if (s.free && free !== undefined && free !== (ans[s.free] || '')) await save({ k: s.free }, free);
        next();
      } catch (e) { oops(e); }
    });
    $('#bfBack', body).onclick = () => { Sound.play('tap'); prev(); };
    $('#bfSkip', body).onclick = () => { Sound.play('tap'); next(); };
    $('#bfLater', body).onclick = () => { close(); toast(`${ic('check')} Guardei o que você respondeu. Continue quando quiser em Eu.`); };
    if (s.t === 'cycle') bindCycle();
  }

  // Ciclo: explica, pede consentimento e deixa a pessoa decidir se avisa o par na "semana sensível"
  function cycleUI() {
    const c = data.cycle;
    return `<p class="bf-intro" style="margin-top:0">Algumas pessoas ficam mais sensíveis ou com mais vontade de comprar nos dias antes da menstruação. Se quiser, a IA usa isso só para deixar o tom mais leve nesses dias. <b>Seu par nunca vê datas nem a fase.</b></p>
      <div class="seg2" id="cyMode"><button data-m="ciclo" class="${c?.mode !== 'menopausa' ? 'on' : ''}">Tenho ciclo</button><button data-m="menopausa" class="${c?.mode === 'menopausa' ? 'on' : ''}">Perimenopausa ou menopausa</button></div>
      <div id="cyFields" class="cy-fields">
        <label>Início da última menstruação<input type="date" id="cyLast" value="${c?.last_start || ''}" max="${todayStr()}"></label>
        <label>Duração do ciclo (dias)<input type="number" id="cyLen" min="21" max="45" value="${c?.cycle_len || 28}"></label>
        <button class="switch sm ${c?.pms ? 'on' : ''}" id="cyPms"><div>A TPM costuma pesar<small>A IA fica ainda mais cuidadosa nesses dias</small></div><i></i></button>
      </div>
      <button class="switch sm ${c?.share_sensitive ? 'on' : ''}" id="cyShare"><div>Avisar meu par na semana mais sensível<small>Ao mandar um recado, ${esc(partner()?.name || 'seu par')} vê só "${esc(S.me.name)} marcou esta semana como mais sensível". Nunca a fase nem as datas.</small></div><i></i></button>
      <label class="cy-consent"><input type="checkbox" id="cyOk" ${c ? 'checked' : ''}> Autorizo o Tindin a guardar esse dado de saúde só para ajustar o tom da IA comigo. Posso apagar quando quiser.</label>
      <div class="btns" style="margin-top:12px"><button class="btn" id="cyGo">${c ? 'Salvar' : 'Quero usar'}</button><button class="btn ghost" id="cyNo">${c ? 'Apagar meus dados do ciclo' : 'Prefiro não'}</button></div>`;
  }
  function bindCycle() {
    let mode = data.cycle?.mode || 'ciclo';
    const paintMode = () => { $$('#cyMode button', body).forEach(b => b.classList.toggle('on', b.dataset.m === mode)); $('#cyFields', body).classList.toggle('hide', mode !== 'ciclo'); $('#cyShare', body).classList.toggle('hide', mode !== 'ciclo'); };
    $$('#cyMode button', body).forEach(b => b.onclick = () => { mode = b.dataset.m; Sound.play('tap'); paintMode(); });
    ['#cyPms', '#cyShare'].forEach(sel => $(sel, body).onclick = (e) => { e.currentTarget.classList.toggle('on'); Sound.play('tap'); });
    paintMode();
    $('#cyGo', body).onclick = async () => {
      if (!$('#cyOk', body).checked) return toast('Marque a autorização para eu poder guardar esse dado.', { err: true });
      const c = { mode, last_start: $('#cyLast', body).value || null, cycle_len: +$('#cyLen', body).value || 28,
        pms: $('#cyPms', body).classList.contains('on'), share_sensitive: mode === 'ciclo' && $('#cyShare', body).classList.contains('on'), consent: true };
      if (mode === 'ciclo' && !c.last_start) return toast('Coloque a data de início da última menstruação.', { err: true });
      try { await api('/api/cycle', { method: 'PUT', body: c }); data.cycle = c; Sound.play('save'); next(); } catch (e) { oops(e); }
    };
    $('#cyNo', body).onclick = async () => {
      try {
        if (data.cycle) { await api('/api/cycle', { method: 'DELETE' }); data.cycle = null; toast(`${ic('trash')} Dados do ciclo apagados`); }
        await save({ k: 'ciclo' }, 'nao'); next();
      } catch (e) { oops(e); }
    };
  }

  // Resumo: dá para voltar a qualquer bloco
  function summary() {
    body.innerHTML = `<p class="bf-intro" style="margin-top:0">${answered()} de ${Q.length} respondidas. Toque num bloco para revisar.</p>
      <div class="bf-blocks">${Object.entries(BLOCKS).map(([k, [t]]) => {
        const qs = Q.filter(s => s.b === k), n = qs.filter(s => val(s) !== undefined).length;
        return `<button class="line" data-b="${k}">${esc(t)} <span>${n} de ${qs.length}</span></button>`;
      }).join('')}</div>`;
    $$('[data-b]', body).forEach(b => b.onclick = () => { i = Q.findIndex(s => s.b === b.dataset.b); Sound.play('tap'); paint(); });
  }
  function done() {
    body.innerHTML = `<div class="bf-done"><span class="big-ic">${ic('heart')}</span><b>Obrigado por contar!</b>
      <p>A partir de agora o Tindin fala do seu jeito: nos conselhos, na conversa e nos recados que ${esc(partner()?.name || 'seu par')} te manda.</p>
      <p class="bf-hint">Suas respostas são só suas. A IA recebe um resumo para saber como falar com você.</p>
      <button class="btn" id="bfProf">${ic('sparkle')} Ver meu perfil</button><button class="btn ghost" id="bfEnd" style="margin-top:8px">Pronto</button><button class="bf-later" id="bfRev">Revisar respostas</button></div>`;
    Sound.play('piggy');
    $('#bfProf', body).onclick = () => { close(); setTimeout(profileSheet, 250); };
    $('#bfEnd', body).onclick = () => { close(); if (S.tab === 'home') renderHome(); else if (S.tab === 'me') renderMe(); };
    $('#bfRev', body).onclick = () => { i = -1; paint(); };
  }
  paint();
}
