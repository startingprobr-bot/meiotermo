// Tindin · biblioteca de dicas por etapa da jornada (funciona sem IA).
// Etapas: 0 começo · 1 Respirar · 2 Colchão · 3 Construindo · 4 Sonhos · 5 Fazer o dinheiro trabalhar.
// "when(d)" decide se a dica faz sentido para os dados da família. Textos podem ser funções de d.
// Fontes oficiais citadas nos links; nada de promessa de valor nem recomendação de produto específico.
const brl = (n) => 'R$ ' + (+n || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const ALL = [1, 2, 3, 4, 5];

module.exports = [
  // ---- Começo: o Tindin ainda está conhecendo vocês ----
  { id: 'start_income', stages: [0], cat: 'Começo', when: (d) => !d.hasIncome, title: 'Lance as entradas do mês',
    text: 'Salário, extras, tudo o que entrou. É com isso que o Tindin monta o acordo do mês e entende o momento de vocês.',
    steps: ['Toque no + e escolha "Entrou".', 'Lance cada entrada do mês (salário, bico, reembolso).', 'Pronto: o acordo do mês se divide sozinho.'] },
  { id: 'start_balance', stages: [0, 1, 2], cat: 'Começo', when: (d) => d.noBalance, title: 'Diga quanto tem em cada conta',
    text: 'Sem isso o Tindin não sabe se é hora de respirar ou de planejar sonhos.',
    steps: ['No Início, toque em "ver contas" embaixo do saldo.', 'Toque em "ajustar" e coloque o que o app do banco mostra hoje.'] },
  { id: 'start_brief', stages: [0, ...ALL], cat: 'Começo', when: (d) => !d.briefDone, title: 'Conte um pouco sobre você',
    text: 'Uns 8 minutos para as dicas e os recados falarem do seu jeito.', action: 'brief',
    steps: ['Toque em "Me conta sobre você" no Início ou em Eu → Meu jeito e preferências.'] },

  // ---- Dinheiro esquecido (vale para quase todo mundo) ----
  { id: 'svr', stages: [0, 1, 2, 3], cat: 'Dinheiro esquecido', title: 'Dinheiro esquecido no Banco Central',
    text: 'Ainda há bilhões esquecidos em contas antigas, tarifas cobradas a mais e consórcios. A consulta é grátis e leva 2 minutos.',
    steps: ['Entre no site oficial valoresareceber.bcb.gov.br (só esse é oficial).', 'Consulte pelo CPF de cada um de vocês. Dá para consultar também de parentes falecidos, se vocês forem herdeiros.', 'Se aparecer valor, peça a devolução por Pix ali mesmo (precisa de conta gov.br prata ou ouro).', 'Cuidado: o Banco Central não manda link nem cobra taxa. Quem cobra para "liberar" é golpe.'],
    link: 'https://valoresareceber.bcb.gov.br' },
  { id: 'pispasep', stages: [0, 1, 2, 3], cat: 'Dinheiro esquecido', title: 'PIS/PASEP antigo da família',
    text: 'Quem trabalhou de carteira assinada ou no serviço público entre 1971 e 1988 pode ter cotas esquecidas. Herdeiros também podem pedir. O prazo vai até setembro de 2028.',
    steps: ['Pense em quem da família trabalhou nesse período (pais, avós).', 'Consulte no app FGTS ou numa agência da Caixa.', 'Herdeiros levam os documentos do titular falecido.'],
    link: 'https://www.caixa.gov.br/beneficios-trabalhador/Ressarcimento-pis-pasep' },
  { id: 'nfp', stages: [0, 1, 2, 3, 4], cat: 'Dinheiro esquecido', title: 'Nota Fiscal Paulista (se moram em SP)',
    text: 'Pedir CPF na nota gera créditos que viram dinheiro na conta ou desconto no IPVA. Os créditos vencem em 12 meses.',
    steps: ['Peça CPF na nota no mercado, farmácia e lojas.', 'Entre no site ou app da Nota Fiscal Paulista com seu CPF.', 'Em "Conta Corrente", transfira para sua conta ou use no IPVA antes de vencer.'],
    link: 'https://portal.fazenda.sp.gov.br/servicos/nfp' },
  { id: 'ir_fgts', stages: [1, 2, 3], cat: 'Dinheiro esquecido', title: 'Restituição do IR e FGTS',
    text: 'Vale conferir se ficou restituição do Imposto de Renda retida na malha ou saldo de FGTS de empregos antigos.',
    steps: ['Restituição: app ou site da Receita Federal, em "Meu Imposto de Renda".', 'FGTS: app FGTS, aba de contas antigas (inativas).'] },

  // ---- Contas da casa ----
  { id: 'tarifa_social', stages: [1, 2], cat: 'Contas da casa', title: 'Desconto na conta de luz',
    text: 'Famílias no CadÚnico com renda de até meio salário mínimo por pessoa têm direito à Tarifa Social (até 80 kWh pode zerar). De meio a um salário mínimo por pessoa existe o Desconto Social.',
    steps: ['Confira se a família está no CadÚnico e com o cadastro atualizado (CRAS da cidade).', 'O titular da conta de luz precisa ser o responsável familiar no CadÚnico.', 'Se cumprir as regras e não receber o desconto, peça à distribuidora de energia.'] },
  { id: 'planos', stages: [1, 2, 3], cat: 'Contas da casa', title: 'Revise celular e internet',
    text: 'Plano antigo costuma custar mais que o plano novo da mesma operadora. Uma ligação pode baixar a conta.',
    steps: ['Veja quanto pagam hoje de celular e internet.', 'Compare com os planos atuais no site da operadora e da concorrente.', 'Ligue e peça a "oferta de retenção" ou troque de plano.'] },
  { id: 'assinaturas', stages: [1, 2, 3, 4], cat: 'Contas da casa', when: (d) => d.subs.length > 0,
    title: (d) => `Vocês têm ${d.subs.length} ${d.subs.length === 1 ? 'conta que se repete' : 'contas que se repetem'} todo mês`,
    text: (d) => `${d.subs.slice(0, 3).join(', ')}${d.subs.length > 3 ? '…' : ''}. Vale olhar se todas ainda fazem sentido.`,
    steps: ['Abra cada uma na lista (etiqueta "todo mês").', 'Pergunte: usamos de verdade nos últimos 30 dias?', 'O que não usam: cancele e apague "esta e as próximas".'] },

  // ---- Dívidas ----
  { id: 'rotativo', stages: [1, 2], cat: 'Dívidas', title: 'Fuja do rotativo do cartão',
    text: 'Pagar só o mínimo da fatura joga o resto nos juros mais caros do país, que passam de 400% ao ano. Prefira parcelar a fatura ou pegar um crédito mais barato para quitá-la.',
    steps: ['Olhe na fatura o "CET" do rotativo e do parcelamento.', 'Se não der para pagar tudo, compare: parcelamento da fatura x empréstimo pessoal x consignado.', 'Escolha o de menor CET e pare de usar o cartão até equilibrar.'] },
  { id: 'renegociar', stages: [1, 2], cat: 'Dívidas', title: 'Renegocie as dívidas',
    text: 'Bancos e lojas fazem mutirões de renegociação com descontos grandes para dívida atrasada.',
    steps: ['Liste as dívidas: com quem, quanto e os juros de cada uma.', 'Consulte as ofertas no banco e no Serasa (feirões de renegociação).', 'Só feche parcela que caiba no Essencial do mês.'] },
  { id: 'ordem', stages: [1, 2], cat: 'Dívidas', title: 'Pague primeiro o que tem juros maiores',
    text: 'Com dinheiro curto, a ordem importa: primeiro moradia, luz, água e comida; depois as dívidas de juros mais altos (cartão, cheque especial).',
    steps: ['Garanta o essencial da casa.', 'Depois, cartão rotativo e cheque especial.', 'Por último, as dívidas de juros menores.'] },

  // ---- Renda extra ----
  { id: 'vender', stages: [1, 2, 3], cat: 'Renda extra', title: 'Transforme o que está parado em dinheiro',
    text: 'Roupas, eletrônicos e móveis sem uso valem dinheiro hoje e só perdem valor com o tempo.',
    steps: ['Separe 10 coisas que ninguém usa há 6 meses.', 'Fotografe com luz natural e anuncie em apps de usados ou grupos do bairro.', 'Lance o que entrar como "Extra".'] },
  { id: 'habilidade', stages: [1, 2, 3], cat: 'Renda extra', title: 'Uma habilidade pode virar renda',
    text: 'Cozinhar, consertar, ensinar, cuidar de pets, fazer unhas ou design: pequenos serviços no fim de semana ajudam a respirar.',
    steps: ['Liste o que cada um faz bem e gosta.', 'Ofereça primeiro para conhecidos e no grupo do bairro.', 'Combine antes: esse dinheiro vai para a reserva ou para a dívida.'] },
  { id: 'salario_si', stages: ALL, cat: 'Renda variável', when: (d) => d.variable, title: 'Pague um "salário" para vocês mesmos',
    text: (d) => `Com renda que varia, tudo que entra vai para uma conta-caixa e dela sai um valor fixo por mês${d.refIncome ? ` (pelos últimos meses, algo perto de ${brl(d.refIncome)})` : ''}. Assim os meses fracos não viram aperto.`,
    steps: ['Escolha uma conta para ser a "caixa".', 'Defina o salário pela menor entrada dos últimos 6 meses.', 'Mês bom: o que passar fica na caixa e vira reserva.'] },

  // ---- Economizar ----
  { id: 'vazamento', stages: [1, 2, 3], cat: 'Economizar', when: (d) => d.leak && d.leak.v > 0,
    title: (d) => `${d.leak.name} foi o maior gasto do mês`,
    text: (d) => `Foram ${brl(d.leak.v)} em ${d.leak.name.toLowerCase()} este mês. Cortar um quarto disso já dá ${brl(d.leak.v / 4)} a mais por mês.`,
    steps: ['Abra a aba Análise e toque na barra para ver os lançamentos.', 'Combinem juntos uma meta para o próximo mês.', 'Lancem tudo para acompanhar.'] },
  { id: 'mercado', stages: [1, 2], cat: 'Economizar', title: 'Mercado com lista e de barriga cheia',
    text: 'Ir ao mercado com lista e depois de comer costuma diminuir as compras por impulso. Marcas próprias custam bem menos.',
    steps: ['Façam a lista juntos olhando a despensa.', 'Comam antes de sair.', 'Experimentem a marca própria em 3 itens.'] },

  // ---- Construindo e Sonhos ----
  { id: 'reserva_onde', stages: [2, 3], cat: 'Reserva', title: 'Onde guardar a reserva',
    text: 'A reserva precisa estar segura e disponível no mesmo dia. Opções comuns: Tesouro Selic ou CDB com liquidez diária de banco grande. Poupança rende menos.',
    steps: ['Abra uma conta separada só para a reserva.', 'Coloque lá a caixinha Guardar todo mês, logo que o salário cair.', 'Reserva não é para gastar: é para emergência de verdade.'] },
  { id: 'pague_se', stages: [2, 3, 4], cat: 'Hábito', title: 'Pague-se primeiro',
    text: 'Guardar no começo do mês, não com o que sobra. Esse é o hábito que mais separa quem consegue juntar de quem não consegue.',
    steps: ['Programe uma transferência automática para o dia do salário.', 'Valor: o da caixinha Guardar do acordo.', 'Viva o resto do mês com o que ficou.'] },
  { id: 'sonho', stages: [3, 4], cat: 'Sonhos', title: (d) => d.dream ? `Um plano para: ${d.dream}` : 'Coloquem os sonhos no papel',
    text: 'Sonho com valor e prazo vira meta. Dividindo pelo número de meses, vocês sabem quanto guardar.',
    steps: ['Escolham 1 sonho e estimem quanto custa.', 'Definam o prazo em meses.', 'Valor ÷ meses = quanto guardar por mês para ele.'] },
  { id: 'encontro', stages: ALL, cat: 'Casal', title: 'Encontro financeiro da semana',
    text: '15 minutos com um café para olhar o mês juntos, sem cobrança. Casais que conversam sobre dinheiro com calma brigam menos por ele.',
    steps: ['Escolham um dia e horário fixo.', 'Abram a aba Análise juntos.', 'Cada um diz uma coisa que deu certo antes de falar do que ajustar.'] },

  // ---- Fazer o dinheiro trabalhar (só explicação) ----
  { id: 'investir_basico', stages: [5], cat: 'Investir', title: 'O básico antes de investir',
    text: 'Com a reserva pronta, dá para pensar no longo prazo. Antes, entender três coisas: prazo, risco e liquidez. Nenhum investimento bom tem tudo ao mesmo tempo.',
    steps: ['Defina o objetivo e o prazo de cada dinheiro.', 'Prazo curto pede segurança; prazo longo aceita mais oscilação.', 'Desconfie de promessas de rendimento alto e garantido.'] },
  { id: 'tesouro', stages: [4, 5], cat: 'Investir', title: 'Como funciona o Tesouro Direto',
    text: 'Títulos do governo, com aplicação a partir de poucos reais: Selic (para reserva), IPCA+ (protege da inflação no longo prazo) e prefixado.',
    steps: ['Abra conta numa corretora ou no app do seu banco.', 'Leia sobre cada tipo de título no site oficial do Tesouro Direto.', 'Comece pequeno e aprenda acompanhando.'],
    link: 'https://www.tesourodireto.com.br' },
];
