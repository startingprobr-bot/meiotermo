// IA mediadora (GPT). A chave fica só no servidor. Sem chave, o app usa dicas prontas para não travar.
const KEY = () => process.env.OPENAI_API_KEY;
const MODEL = () => process.env.OPENAI_MODEL || 'gpt-4o-mini';
// Ler nota fiscal (texto miúdo, muitas linhas) pede um modelo mais forte que o das conversas
const RECEIPT_MODEL = () => process.env.OPENAI_RECEIPT_MODEL || 'gpt-4o';

async function chat(messages, maxTokens = 600, opt = {}) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY()}` },
    body: JSON.stringify({ model: opt.model || MODEL(), messages, response_format: { type: 'json_object' }, max_completion_tokens: maxTokens }),
    signal: AbortSignal.timeout(opt.timeout || 45000),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return JSON.parse(j.choices[0].message.content);
}

const STYLE = {
  poupador: 'tende a guardar e se preocupa quando o dinheiro diminui. Precisa ouvir que gastar o que foi combinado na caixinha Viver é o plano dando certo, não um fracasso. Mostre o que já está seguro e o progresso de guardar.',
  equilibrado: 'busca equilíbrio entre guardar e aproveitar a vida.',
  vivedor: 'valoriza viver bem, praticidade e não quer uma vida de escassez. Nunca a faça se sentir julgada. Reconheça o valor da praticidade e mostre trocas que mantêm o prazer e sobram mais para curtir na caixinha Viver.',
};

const RULES = `Você é a voz do app "Tindin", que ajuda um casal a cuidar do dinheiro junto, sem brigas.
Você é um meio de campo NEUTRO e carinhoso. Regras que nunca quebra:
- Nunca toma partido, nunca culpa, nunca compara a pessoa com o parceiro(a), nunca cita o que o outro gastou de forma negativa.
- Nunca usa as palavras "preguiça", "supérfluo", "desperdício", "errado", "pobre", "escassez". Diga "itens de conveniência", "dá para render mais", "troca esperta".
- Fala em português do Brasil, simples, caloroso, curto (no máximo 3 frases, até 300 caracteres no "text").
- Celebra conquistas pequenas. Lembra que dinheiro serve para viver bem hoje E ficar tranquilo amanhã.
- Às vezes (não sempre) traz uma dica de bem-estar ligada ao impulso de gastar: caminhar, dormir bem, beber água, oração/meditação, comer antes de ir ao mercado, sol pela manhã. Saúde é só bem-estar geral: nunca receite remédio nem dose; vitamina só como "vale conversar com um médico".
- Caixinhas que a família incluiu no acordo (ex.: dízimo, doação, estudos) são compromissos de valor para ela: respeite, nunca sugira cortar nem questione. Se ajudar, celebre quando cumprirem.
- Use os números do contexto quando ajudar (ex.: "ainda tem R$ 180 para curtir este mês").
- Se houver "Perfil" da pessoa, siga essas preferências de jeito de falar. NUNCA mencione ciclo menstrual, TPM, hormônios, saúde ou idade como explicação de comportamento, mesmo que perguntem.
- Respeite o "momento" da família (etapa da jornada). Etapas 1 (Respirar) e 2 (Colchão): NUNCA fale de investir, de comprar coisas novas ou de "aproveitar"; foque em fôlego, pagar o essencial, renegociar, renda extra, dinheiro esquecido e economia. Etapa 0: ainda conhecendo, seja leve. Só nas etapas 4 e 5 fale de sonhos e investimentos, sempre como educação, sem indicar produto.`;

const KINDS = ['consumo', 'bem-estar', 'inspiração', 'alerta', 'parabéns'];

async function advice(ctx) {
  if (!KEY()) return fallback(ctx);
  const sys = `${RULES}\nA pessoa com quem você fala se chama ${ctx.person.name} e ${STYLE[ctx.person.style] || STYLE.equilibrado}` +
    (ctx.person.about ? `\nO que ${ctx.person.name} contou sobre si: "${ctx.person.about}"` : '') +
    profileLine(ctx.person) +
    (ctx.home ? `\nSobre a casa e o consumo da família (use para dimensionar quantidades): "${ctx.home}"` : '') +
    `\nAo falar de compras, pense como quem faz as contas da casa: quantas pessoas consomem, quanto tempo o produto dura, se comprar maior sai mais barato por unidade E vai ser usado antes de estragar, e se comprar pouco obriga a voltar ao mercado mais vezes (tempo, transporte, compras por impulso). Cada caso é um caso: às vezes vale o pacote grande, às vezes vale o pequeno. Não recomende quantidade maior para perecível que a família não consome a tempo.` +
    feedbackNote(ctx.feedback) +
    `\nResponda só JSON: {"emoji":"um emoji","title":"título curto até 40 caracteres","text":"conselho","kind":"${KINDS.join('|')}"}` +
    (ctx.receipt ? `\nHá uma nota fiscal com itens. Aponte 1 ou 2 trocas espertas concretas (ex.: fruta inteira em vez de salada pronta, marca própria, tamanho família) com estimativa de economia, sem julgar. Inclua também "swaps":[{"item":"...","idea":"...","save":"R$ x"}] (até 3).` : '');
  const { feedback, home, ...data } = ctx; // já foram para as instruções
  const out = await chat([{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify(data) }], ctx.receipt ? 900 : 400);
  return clean(out);
}

// O que a pessoa já disse sobre os conselhos (👍/👎). É o "treino" simples da IA.
function feedbackNote(fb) {
  if (!fb?.length) return '';
  const bad = fb.filter(f => !f.gostou), good = fb.filter(f => f.gostou);
  return '\nComo esta pessoa reagiu a conselhos anteriores (respeite isso, é o mais importante):' +
    (bad.length ? '\n- NÃO gostou de: ' + bad.map(f => `"${f.conselho}"${f.motivo ? ` (motivo: ${f.motivo})` : ''}`).join('; ') : '') +
    (good.length ? '\n- Gostou de: ' + good.map(f => `"${f.conselho}"`).join('; ') : '');
}

function clean(o) {
  const s = (v, n) => String(v || '').slice(0, n);
  return {
    emoji: s(o.emoji, 8) || '🌿', title: s(o.title, 60) || 'Uma ideia para você', text: s(o.text, 500),
    kind: KINDS.includes(o.kind) ? o.kind : 'inspiração',
    swaps: Array.isArray(o.swaps) ? o.swaps.slice(0, 3).map(x => ({ item: s(x.item, 60), idea: s(x.idea, 140), save: s(x.save, 20) })) : undefined,
  };
}

// ---- Nota fiscal ----
// 1) Cada foto é lida separada (menos linhas por vez = menos itens pulados) e o código junta pelo número impresso do item
//    (a IA não decide o que é duplicata: o mesmo número vira um item só).
// 2) Foto única: tenta primeiro o modelo barato; só chama o forte se a conferência com a nota não fechar. Várias fotos já vão direto no forte.
// 3) Conferência com o que está impresso: qtd. de itens, numeração sem buracos, soma = valor a pagar. Se ainda faltar, uma leitura de reforço
//    só preenche os números que faltam (não cria duplicata).
const money = (v) => Math.round((+v || 0) * 100) / 100;
const num = (v) => (v === null || v === undefined || v === '' || !isFinite(+v)) ? null : money(v);
function receiptSystem(part) {
  return `Você transcreve cupons fiscais brasileiros (NFC-e/DANFE) a partir de foto. Responda só JSON:
{"store":"nome do estabelecimento ou null","cnpj":"CNPJ do estabelecimento (só dígitos) ou null","date":"AAAA-MM-DD ou null",
"count_printed":número em "QTD. TOTAL DE ITENS" ou null,"total_bruto":número em "VALOR TOTAL R$" (antes do desconto) ou null,
"discount_total":número em "DESCONTO TOTAL" ou null,"total":número em "VALOR A PAGAR" (final) ou null,
"category":"Mercado|Lanche e delivery|Saúde|Compras|Casa|Transporte|Outros",
"items":[{"n":número do item impresso no começo da linha,"code":"código de barras/PLU impresso na linha (só dígitos) ou null","name":"nome legível do produto","qty":numero,"unit":"UN|KG|L|... unidade impressa","unit_price":valor unitário impresso (VL UNIT, ex.: 52.99 por KG),"price":valor da coluna TOTAL da linha (antes do desconto),"discount":desconto dessa linha como número positivo (0 se não tem)}]}
REGRAS (muito importantes):
- Transcreva TODOS os itens visíveis, linha por linha, sem pular nenhum. O mesmo produto comprado várias vezes aparece em linhas separadas, cada uma com seu número: liste todas, e só as que estão impressas (não repita nem invente linhas).
- Cada item tem um número sequencial impresso (01, 02, 03...). Copie em "n". A numeração não tem buracos entre itens visíveis: se você pulou um número, volte e releia.
- Linha "Desconto (UF: ...) -0,30" pertence ao item logo ACIMA dela: coloque 0.30 em "discount" desse item e deixe "price" com o valor original da linha. Não crie item para linha de desconto.
- Linha "Desconto (VF: 45,80) -8,14": VF é o valor final do item, NÃO o desconto. O desconto é o número negativo (8.14).
- Item por peso ("0,768 KG x 17,99 ... 13,82"): qty = 1, unit = "KG", unit_price = 17.99 e price = 13.82. Item "10 UN x 2,99 ... 29,90": qty = 10 e price = 29.90.
- Copie os números como estão impressos; não some, não estime. Ponto como decimal. Ignore cabeçalho, CNPJ e QR code.
- Se não for uma nota, devolva {"error":"não parece uma nota"}.${part ? `
- Esta imagem é só UM PEDAÇO da nota. Liste só as linhas que aparecem nela; o que não aparece (loja, data, totais) fica null. Linha cortada na borda da imagem: ignore (ela aparece inteira no pedaço vizinho).` : ''}`;
}
async function readOnce(images, model, part, feedback = '') {
  const imgs = images.map(url => ({ type: 'image_url', image_url: { url, detail: 'high' } }));
  const text = feedback ? `Releia a nota com atenção. ${feedback}` : (images.length > 1 ? `Leia esta nota (${images.length} fotos, em ordem).` : 'Leia esta nota.');
  return chat([{ role: 'system', content: receiptSystem(part) }, { role: 'user', content: [{ type: 'text', text }, ...imgs] }], 3500, { model, timeout: 60000 });
}
// junta as leituras de cada pedaço: cabeçalho vem do primeiro que tiver, totais do último que tiver
function mergeReceipt(outs) {
  const ok = outs.filter(o => o && !o.error);
  const first = (k) => { for (const o of ok) if (o[k] !== null && o[k] !== undefined && o[k] !== '') return o[k]; return null; };
  const last = (k) => { for (const o of [...ok].reverse()) if (o[k] !== null && o[k] !== undefined && o[k] !== '') return o[k]; return null; };
  return { store: first('store'), date: first('date'), category: first('category'),
    count_printed: last('count_printed'), total_bruto: last('total_bruto'), discount_total: last('discount_total'), total: last('total'),
    items: ok.flatMap(o => o.items || []) };
}
function tidyReceipt(m) {
  const seen = new Set(), items = [];
  for (const i of (m.items || []).filter(i => i && i.name)) {
    const n = Math.round(+i.n) || null;
    if (n) { if (seen.has(n)) continue; seen.add(n); }          // mesmo número em duas fotos = um item só
    const gross = money(i.price), disc = Math.min(Math.abs(money(i.discount)), gross);
    items.push({ n, code: String(i.code || '').replace(/\D/g, '').slice(0, 20) || undefined, name: String(i.name).slice(0, 80), qty: +i.qty || 1,
      unit: String(i.unit || 'UN').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'UN', unit_price: money(i.unit_price) || undefined,
      price: money(gross - disc), disc, kind: 'essencial' });
  }
  items.sort((a, b) => (a.n ?? 1e9) - (b.n ?? 1e9));
  const printed = Math.round(+m.count_printed) || null, sum = money(items.reduce((a, i) => a + i.price, 0));
  const bruto = num(m.total_bruto), dTot = num(m.discount_total);
  const printedTotal = num(m.total) ?? (bruto !== null && dTot !== null ? money(bruto - dTot) : bruto);
  const top = Math.max(printed || 0, ...items.map(i => i.n || 0));
  const missing = []; for (let n = 1; n <= top; n++) if (!seen.has(n)) missing.push(n);
  const diff = printedTotal !== null ? money(printedTotal - sum) : 0;
  const ok = !missing.length && (!printed || items.length === printed) && Math.abs(diff) <= 0.05;
  return { items, sum, total: printedTotal ?? sum, printed, missing, diff, ok, verified: ok && (!!printed || printedTotal !== null), m };
}
// Chave estável de um produto para "aprender" com as correções: código de barras quando tem, senão o nome sem acento/medidas soltas
const itemKey = (i) => {
  const c = String(i.code || '').replace(/\D/g, '');
  if (c.length >= 8) return 'c' + c;
  return 'n' + String(i.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 70);
};
// Classificar é um passo à parte, só com texto e a lista inteira: mais coerente do que decidir item a item enquanto lê a foto.
const KIND_RULES = `Você classifica itens de uma compra de casa em 3 grupos. Os nomes vêm abreviados do cupom fiscal (ex.: "MAC NISSIN 85G INST GALINH CAIP" = macarrão instantâneo).
- "essencial": comida de base e ingredientes para cozinhar (arroz, feijão, carnes, linguiça, ovos, leite, pão, massa seca, farinha, óleo, café, açúcar, legumes, verduras, frutas inteiras, temperos, conservas, molho de tomate, creme de leite, margarina, queijo, iogurte), higiene e limpeza (esponja, sabão, shampoo, condicionador, papel higiênico, sabonete, pasta de dente), remédios, sacola e embalagem, itens da casa.
- "conveniencia": pronto ou semipronto que costuma sair mais caro do que fazer em casa: refeição pronta ou resfriada (macarrão ao sugo, panqueca, lasanha, strogonoff pronto), massa fresca pronta de pastel/folhada/pizza, macarrão instantâneo, salgado congelado ou pronto (nuggets, empanado, hambúrguer), fruta ou salada cortada/porcionada, água ou suco em garrafinha individual, tempero ou molho pronto de sachê, mistura pronta para bolo.
- "mimo": prazer e besteirinha, o que ninguém precisa para a casa funcionar: doce, chocolate, bala, paçoca, biscoito recheado, sorvete, salgadinho de pacote, refrigerante, energético, bebida alcoólica, petisco, bombom, achocolatado em pó.
Na dúvida entre essencial e outro grupo, escolha "essencial": nunca ponha como mimo algo que serve para cozinhar ou comer no dia a dia. Fruta, verdura e legume sempre são essencial.`;
async function classifyItems(items, store, learned = {}, names = {}) {
  if (!items.length) return;
  try {
    const out = await chat([{ role: 'system', content: `${KIND_RULES}
Além do grupo, dê a cada item o nome do produto em português claro, curto e genérico (sem marca e sem peso) e a marca, se aparecer.
Ex.: "LT COND MOCA 395G" → {"p":"Leite condensado","b":"Moça"}; "FRALDINHA BOV MM CRY PC KG" → {"p":"Fraldinha bovina","b":null}.
Responda só JSON: {"kinds":["essencial|conveniencia|mimo", ...],"names":[{"p":"...","b":"... ou null"}, ...]} com exatamente um valor por item, na mesma ordem da lista.` },
      { role: 'user', content: `Mercado/loja: ${store}\n` + items.map((i, k) => `${k + 1}. ${i.name}`).join('\n') }], 1500 + items.length * 40, { model: RECEIPT_MODEL(), timeout: 45000 });
    if (Array.isArray(out.kinds) && out.kinds.length === items.length)
      out.kinds.forEach((k, i) => { if (['essencial', 'conveniencia', 'mimo'].includes(k)) items[i].kind = k; });
    if (Array.isArray(out.names) && out.names.length === items.length)
      out.names.forEach((x, i) => { if (x?.p) { items[i].product = String(x.p).slice(0, 50); items[i].brand = x.b ? String(x.b).slice(0, 30) : null; } });
  } catch { /* sem classificação da IA: tudo essencial e a pessoa ajusta */ }
  // o que a família já corrigiu antes vale mais do que o palpite da IA
  for (const i of items) {
    const k = learned[itemKey(i)]; if (k) i.kind = k;
    const n = names[itemKey(i)]; if (n) { i.product = n.p; i.brand = n.b; }
  }
}
const badness = (t) => t.missing.length * 10 + (t.printed ? Math.abs(t.items.length - t.printed) * 10 : 0) + Math.abs(t.diff);
async function readReceipt(input, learned = {}, names = {}) {
  if (!KEY()) throw Object.assign(new Error('Configure a chave do GPT (OPENAI_API_KEY) para ler notas.'), { status: 503 });
  const images = (Array.isArray(input) ? input : [input]).filter(Boolean), many = images.length > 1;
  let best = null;
  // foto única: modelo barato primeiro; se a conferência fechar, acabou
  if (!many) {
    try {
      const o = await readOnce(images, MODEL(), false);
      if (!o.error) { const t = tidyReceipt(mergeReceipt([o])); if (t.verified) best = t; }
    } catch { /* vai para o modelo forte */ }
  }
  if (!best) {
    const model = RECEIPT_MODEL();
    const outs = await Promise.all(images.map(img => readOnce([img], model, many)));
    if (outs.every(o => o.error)) throw Object.assign(new Error('Não consegui ler: ' + outs[0].error), { status: 422 });
    best = tidyReceipt(mergeReceipt(outs));
    // ainda não fechou: leitura de reforço com tudo junto, só aproveitada para preencher o que falta
    if (!best.ok && best.items.length) {
      const why = [best.missing.length ? `faltam os itens de número ${best.missing.join(', ')}` : '',
        best.printed && best.items.length < best.printed ? `a nota diz ${best.printed} itens e foram lidos ${best.items.length}` : '',
        Math.abs(best.diff) > 0.05 ? `a soma dos itens (já com descontos) é R$ ${best.sum.toFixed(2)} e o valor a pagar é R$ ${best.total.toFixed(2)}` : ''].filter(Boolean).join('; ');
      try {
        const o2 = await readOnce(images, model, many, `Conferi a leitura anterior e ${why}. Leia linha por linha, principalmente esses números.`);
        if (!o2.error) {
          const have = new Set(best.items.map(i => i.n)), extra = (o2.items || []).filter(i => i && !have.has(Math.round(+i.n) || -1));
          const t2 = tidyReceipt({ ...best.m, count_printed: best.m.count_printed ?? o2.count_printed, total: best.m.total ?? o2.total,
            total_bruto: best.m.total_bruto ?? o2.total_bruto, discount_total: best.m.discount_total ?? o2.discount_total,
            items: [...best.m.items, ...extra] });
          if (badness(t2) < badness(best)) best = t2;
        }
      } catch { /* fica com a leitura anterior */ }
    }
  }
  const m = best.m;
  await classifyItems(best.items, String(m.store || ''), learned, names);
  return { store: String(m.store || 'Compra').slice(0, 120), cnpj: String(m.cnpj || '').replace(/\D/g, '').slice(0, 14) || null, date: /^\d{4}-\d{2}-\d{2}$/.test(m.date || '') ? m.date : null,
    total: best.total, category: m.category || 'Mercado',
    items: best.items.map(({ n, disc, ...i }) => i),
    check: { ok: best.ok, read: best.items.length, printed: best.printed, missing: best.missing, diff: best.diff } };
}

// Conversa livre: a pessoa pergunta qualquer coisa sobre o dinheiro do casal
async function ask(ctx, question, history = []) {
  if (!KEY()) return { text: askFallback(ctx), ai: false };
  const early = ctx.txCount < 15;
  const sys = `${RULES.replace('no máximo 3 frases, até 300 caracteres no "text"', 'até 6 frases curtas')}
A pessoa que pergunta se chama ${ctx.person.name} e ${STYLE[ctx.person.style] || STYLE.equilibrado}` +
    (ctx.person.about ? `\nO que ${ctx.person.name} contou sobre si: "${ctx.person.about}"` : '') +
    profileLine(ctx.person) +
    (ctx.home ? `\nSobre a casa: "${ctx.home}"` : '') +
    (early ? `\nA família começou a usar o app agora (${ctx.txCount} lançamentos). Diga com leveza que ainda está conhecendo vocês e que as análises ficam melhores com mais lançamentos; mesmo assim ajude com o que já dá.` : '') +
    `\nVocê é também um educador financeiro paciente: explique termos simples quando surgirem (reserva de emergência, juros do cartão, Tesouro Selic, CDB), sem recomendar produto específico e sem prometer rendimento. Responda só com base nos dados do contexto; se não souber, diga.
Responda só JSON: {"text":"resposta"}`;
  const msgs = [{ role: 'system', content: sys }, { role: 'system', content: 'Dados da família: ' + JSON.stringify(ctx.data) },
    ...history.slice(-8).map(h => ({ role: h.me ? 'user' : 'assistant', content: String(h.text).slice(0, 800) })), { role: 'user', content: question.slice(0, 800) }];
  const out = await chat(msgs, 700);
  return { text: String(out.text || '').slice(0, 1500), ai: true };
}
function askFallback(ctx) {
  const s = ctx.data.mes;
  return `Ainda não estou conectado à IA (falta a chave da OpenAI no servidor), então não consigo conversar de verdade. Mas já dá para contar: em ${s.nome} entrou ${brl(s.entrou)} e saiu ${brl(s.saiu)}. O saldo de vocês hoje é ${brl(s.saldo)}.`;
}
// Perfil do briefing (já resumido pelo servidor em instruções curtas)
const profileLine = (p, how = 'siga essas preferências') => p?.profile ? `\nPerfil de ${p.name} (do briefing; ${how}): ${String(p.profile).slice(0, 1500)}` : '';
// Recado para o parceiro(a): reescreve no jeito de quem vai ler, sem mudar o pedido
async function mediate({ from, to, text }) {
  if (!KEY()) return { text, ai: false };
  const out = await chat([{ role: 'system', content: `${RULES}
Você vai entregar um recado de ${from.name} para ${to.name}, que é o(a) parceiro(a). ${to.name} ${STYLE[to.style] || STYLE.equilibrado}` +
    (to.about ? `\nO que ${to.name} contou sobre si: "${to.about}"` : '') +
    profileLine(to, 'escreva no jeito que essa pessoa recebe melhor') +
    `\nReescreva o recado em primeira pessoa (como se ${from.name} falasse), no jeito que ${to.name} recebe melhor: carinhoso, sem acusação, sem ironia, sem "você sempre/nunca".
Mantenha o pedido e os números exatamente. Não invente fatos. No máximo 4 frases. Responda só JSON: {"text":"recado reescrito"}` },
  { role: 'user', content: text.slice(0, 1000) }], 400);
  return { text: String(out.text || text).slice(0, 1000), ai: true };
}

// Fatura do cartão: prints do app do banco (várias imagens) ou o texto de um PDF que as regras não entenderam
async function readBill({ images = [], text = '' }) {
  if (!KEY()) throw Object.assign(new Error('Para ler prints da fatura, configure a chave do GPT (OPENAI_API_KEY). PDF e arquivo CSV/OFX funcionam sem ela.'), { status: 503 });
  const content = [{ type: 'text', text: text ? `Texto da fatura:\n${text.slice(0, 30000)}` : 'Leia estas telas da fatura (podem ser várias partes da mesma fatura).' },
    ...images.map(url => ({ type: 'image_url', image_url: { url, detail: 'high' } }))];
  const out = await chat([
    { role: 'system', content: `Você lê faturas de cartão de crédito brasileiras (PDF ou prints do app). Responda só JSON:
{"due":"AAAA-MM-DD vencimento ou null","total":numero total da fatura ou null,
"items":[{"date":"AAAA-MM-DD da compra ou null","description":"estabelecimento/produto","amount":numero,"installment":"5/6 ou null","refunded":true|false}]}
- Uma linha por compra. amount positivo = compra; negativo = crédito/estorno.
- Compras parceladas: amount é o valor DA PARCELA desta fatura e installment é "atual/total".
- refunded=true se a compra aparece como reembolsada/estornada/cancelada.
- NÃO inclua: pagamento da fatura anterior, subtotal, total, saldo, limite, juros simulados, IOF simulado.
- Use ponto como decimal. Se não for fatura, devolva {"error":"não parece uma fatura"}.` },
    { role: 'user', content },
  ], 4000);
  if (out.error) throw Object.assign(new Error('Não consegui ler: ' + out.error), { status: 422 });
  const d = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null;
  return {
    due: d(out.due), total: +out.total || null,
    items: (out.items || []).filter(i => i && i.description && +i.amount).slice(0, 300).map(i => ({
      date: d(i.date), description: String(i.description).slice(0, 100), amount: Math.round(+i.amount * 100) / 100,
      installment: /^\d{1,2}\/\d{1,2}$/.test(i.installment || '') ? i.installment : null, refunded: !!i.refunded,
    })),
  };
}

 // Bomba e painel: lê preço, litros, total, combustível e quilometragem das fotos (qualquer uma pode faltar)
async function readFuel({ pump, dash }) {
  if (!KEY()) throw Object.assign(new Error('Para ler as fotos, configure a chave do GPT (OPENAI_API_KEY). Dá para digitar à mão.'), { status: 503 });
  const imgs = [pump && ['Foto da BOMBA de combustível:', pump], dash && ['Foto do PAINEL do carro (hodômetro):', dash]].filter(Boolean);
  const content = imgs.flatMap(([t, url]) => [{ type: 'text', text: t }, { type: 'image_url', image_url: { url, detail: 'high' } }]);
  const out = await chat([
    { role: 'system', content: `Você lê fotos de abastecimento no Brasil. Responda só JSON:
{"price":preço do litro (R$/L) ou null,"liters":litros abastecidos ou null,"total":valor total em R$ ou null,"fuel":"gasolina"|"etanol"|"diesel"|"gnv"|null,"km":quilometragem TOTAL do hodômetro (inteiro) ou null}
- Bomba: display com "Valor a pagar/Total R$", "Volume/Litros" e "Preço/L". Painel: use o hodômetro total, NÃO o parcial (trip).
- Se um dado não estiver legível, devolva null. Nunca invente. Use ponto como decimal.` },
    { role: 'user', content }], 400, { model: RECEIPT_MODEL(), timeout: 45000 });
  const n = (v) => (Number.isFinite(+v) && +v > 0 ? +v : null);
  return { price: n(out.price), liters: n(out.liters), total: n(out.total), km: n(out.km) ? Math.round(out.km) : null,
    fuel: ['gasolina', 'etanol', 'diesel', 'gnv'].includes(out.fuel) ? out.fuel : null };
}

// Extrato importado: sugere a categoria das linhas que as regras não reconheceram. Devolve { índice: "nome da categoria" }
async function categorize(items, cats) {
  const out = await chat([
    { role: 'system', content: 'Você classifica lançamentos de extrato bancário brasileiro nas categorias de uma família. Responda só JSON {"r":{"<i>":"<nome exato da categoria>"}}. Saída só em categorias de saída; entrada só em categorias de entrada. Se não der para saber, omita o item.' },
    { role: 'user', content: JSON.stringify({ saida: cats.filter(c => c.kind === 'out').map(c => c.name), entrada: cats.filter(c => c.kind === 'in').map(c => c.name),
      itens: items.map(x => ({ i: x.i, d: x.d, tipo: x.kind === 'in' ? 'entrada' : 'saída' })) }) },
  ], 3000);
  return out.r && typeof out.r === 'object' ? out.r : {};
}

// Dicas prontas (sem chave do GPT)
const TIPS = [
  { emoji: '🌿', title: 'Respira antes de comprar', text: 'Uma caminhada de 10 minutos ou um copo d’água antes de decidir ajuda a separar vontade de necessidade.', kind: 'bem-estar' },
  { emoji: '🍌', title: 'Mercado de barriga cheia', text: 'Ir ao mercado depois de comer costuma diminuir as compras por impulso. Leve uma listinha!', kind: 'consumo' },
  { emoji: '✨', title: 'Curtir faz parte do plano', text: 'A caixinha Viver existe para ser usada. Aproveitar o combinado é sinal de que o plano está funcionando.', kind: 'inspiração' },
  { emoji: '🐷', title: 'Cada real conta', text: 'Pequenos valores guardados com frequência viram tranquilidade lá na frente. Vocês estão no caminho.', kind: 'parabéns' },
  { emoji: '☀️', title: 'Sol e sono em dia', text: 'Dormir bem e pegar um solzinho de manhã deixam a cabeça mais leve, e a vontade de gastar mais calma.', kind: 'bem-estar' },
];
// escolhe a dica pelo tipo de lançamento, para fazer sentido mesmo sem IA
function fallback(ctx) {
  const tx = ctx.tx || {}, v = ctx.boxes?.viver;
  if (tx.type === 'entrada') return { emoji: '🌱', title: 'Entrou, que bom!', text: 'Antes de gastar, que tal separar já a parte do Guardar? Assim o resto fica livre para viver tranquilo.', kind: 'parabéns' };
  if (tx.box === 'guardar') return { ...TIPS[3] };
  if (tx.box === 'viver') return { ...TIPS[2], text: TIPS[2].text + (v ? ` Ainda há ${brl(Math.max(0, v.left))} na caixinha Viver este mês.` : '') };
  const pool = [TIPS[0], TIPS[1], TIPS[4]];
  return { ...pool[(tx.id || 0) % pool.length] };
}
const brl = (n) => 'R$ ' + (+n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// Recado da semana na tela inicial: um parágrafo curto, do jeito da pessoa, de acordo com a etapa da jornada
async function weeklyNote(ctx) {
  const mo = ctx.moment;
  const out = await chat([{ role: 'system', content: `${RULES}
Você escreve o recado da semana do Tindin para ${ctx.person.name}, que aparece na tela inicial. ${STYLE[ctx.person.style] || STYLE.equilibrado}` +
    profileLine(ctx.person) +
    `\nEtapa da família: ${mo.stage} (${mo.label}). Motivo: ${mo.reason}. Reserva cobre ${mo.reserveDays} dias; custo de vida essencial ${mo.custo} por mês; renda ${mo.variable ? 'variável' : 'fixa'}.` +
    (mo.next ? ` Faltam ${mo.next.missing} para a etapa ${mo.next.label}.` : '') +
    `\nDicas que já aparecem para eles (não repita, complemente): ${ctx.tips.join('; ')}.
Escreva 2 ou 3 frases: reconheça o momento sem drama, dê UMA ação concreta para esta semana e termine com ânimo. Responda só JSON: {"text":"recado"}` }], 300);
  return String(out.text || '').slice(0, 600);
}

module.exports = { itemKey, _tidy: tidyReceipt, _merge: mergeReceipt, advice, ask, mediate, weeklyNote, readReceipt, readBill, readFuel, classifyItems, categorize, enabled: () => !!KEY() };
