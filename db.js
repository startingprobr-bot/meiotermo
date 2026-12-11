require('dotenv').config();
const mysql = require('mysql2/promise');

const conn = {
  host: process.env.DB_HOST || '127.0.0.1', port: +(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root', password: process.env.DB_PASS || '',
};
const base = { waitForConnections: true, connectionLimit: 10, dateStrings: true, decimalNumbers: true, timezone: 'Z', charset: 'utf8mb4' };
const pool = process.env.DATABASE_URL
  ? mysql.createPool({ uri: process.env.DATABASE_URL, ...base })
  : mysql.createPool({ ...conn, database: process.env.DB_NAME || 'meiotermo', ...base });

// Caixinhas do acordo do mês: essencial (contas da vida), guardar (o que rende), viver (curtir sem culpa)
const SCHEMA = [
`CREATE TABLE IF NOT EXISTS families (
  id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL, invite_code CHAR(6) NOT NULL UNIQUE,
  pct_essencial TINYINT NOT NULL DEFAULT 60, pct_guardar TINYINT NOT NULL DEFAULT 15, pct_viver TINYINT NOT NULL DEFAULT 25,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
`CREATE TABLE IF NOT EXISTS members (
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, name VARCHAR(40) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE, password_hash VARCHAR(100) NOT NULL,
  emoji VARCHAR(16) NOT NULL DEFAULT '🙂', color VARCHAR(9) NOT NULL DEFAULT '#B8A9F5',
  style ENUM('poupador','equilibrado','vivedor') NOT NULL DEFAULT 'equilibrado', about VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(family_id))`,
`CREATE TABLE IF NOT EXISTS accounts (
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, name VARCHAR(40) NOT NULL, emoji VARCHAR(40) NOT NULL DEFAULT 'h:CreditCard',
  sort INT NOT NULL DEFAULT 0, active TINYINT NOT NULL DEFAULT 1, INDEX(family_id))`,
`CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, name VARCHAR(40) NOT NULL, emoji VARCHAR(40) NOT NULL,
  kind ENUM('in','out') NOT NULL, box VARCHAR(20) NULL,
  sort INT NOT NULL DEFAULT 0, active TINYINT NOT NULL DEFAULT 1, INDEX(family_id))`,
`CREATE TABLE IF NOT EXISTS receipts (
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, store VARCHAR(120) NULL, total DECIMAL(12,2) NULL,
  items MEDIUMTEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(family_id))`,
`CREATE TABLE IF NOT EXISTS txs (
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, member_id INT NOT NULL,
  type ENUM('in','out') NOT NULL, date DATE NOT NULL, amount DECIMAL(12,2) NOT NULL,
  description VARCHAR(120) NOT NULL, category_id INT NULL, account_id INT NULL, paid TINYINT NOT NULL DEFAULT 1,
  group_id VARCHAR(16) NULL, group_idx SMALLINT NULL, group_total SMALLINT NULL, receipt_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX(family_id, date), INDEX(group_id))`,
// Conselho é privado: cada pessoa tem o seu para o mesmo lançamento
`CREATE TABLE IF NOT EXISTS advice (
  id INT AUTO_INCREMENT PRIMARY KEY, tx_id INT NOT NULL, member_id INT NOT NULL, body TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY u (tx_id, member_id), INDEX(member_id))`,
`CREATE TABLE IF NOT EXISTS notices (
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, to_member INT NOT NULL, from_member INT NOT NULL,
  tx_id INT NULL, text VARCHAR(200) NOT NULL, seen TINYINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(to_member, seen))`,
`CREATE TABLE IF NOT EXISTS push_subs (
  id INT AUTO_INCREMENT PRIMARY KEY, member_id INT NOT NULL, endpoint VARCHAR(600) NOT NULL,
  p256dh VARCHAR(200) NOT NULL, auth VARCHAR(100) NOT NULL, UNIQUE KEY u (endpoint(255)), INDEX(member_id))`,
`CREATE TABLE IF NOT EXISTS settings (k VARCHAR(40) PRIMARY KEY, v TEXT NOT NULL)`,
// Briefing de cada pessoa (privado): respostas em JSON, viram instruções curtas para a IA
`CREATE TABLE IF NOT EXISTS briefs (
  member_id INT PRIMARY KEY, answers MEDIUMTEXT NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP)`,
// Ciclo menstrual: dado de saúde (LGPD art. 11). Separado, só da própria pessoa, apagável. Nunca vai para o parceiro.
`CREATE TABLE IF NOT EXISTS cycles (
  member_id INT PRIMARY KEY, mode VARCHAR(12) NOT NULL DEFAULT 'ciclo', last_start DATE NULL, cycle_len TINYINT NULL,
  pms TINYINT NOT NULL DEFAULT 0, share_sensitive TINYINT NOT NULL DEFAULT 0, consent_at DATETIME NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP)`,
// Dicas da tela inicial que a família já marcou ("já fiz" / "não serve")
`CREATE TABLE IF NOT EXISTS tip_marks (
  family_id INT NOT NULL, tip_id VARCHAR(40) NOT NULL, member_id INT NOT NULL, status VARCHAR(10) NOT NULL,
  at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (family_id, tip_id))`,
// Recado semanal da IA para cada pessoa (gerado uma vez por semana para não gastar a IA a cada abertura)
`CREATE TABLE IF NOT EXISTS weekly_notes (
  member_id INT NOT NULL, week CHAR(8) NOT NULL, text TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (member_id, week))`,
// Recados do casal pela IA: "original" só quem escreveu vê; "text" é o que chega para o outro (no jeito dele)
`CREATE TABLE IF NOT EXISTS messages (
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, from_member INT NOT NULL, to_member INT NOT NULL,
  original TEXT NOT NULL, text TEXT NOT NULL, seen TINYINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(family_id), INDEX(to_member, seen))`,
// Fatura do cartão: agrupa as compras (cada uma continua sendo um lançamento com sua categoria)
`CREATE TABLE IF NOT EXISTS bills (
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, account_id INT NULL, name VARCHAR(80) NOT NULL,
  due DATE NULL, total DECIMAL(12,2) NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(family_id))`,
// 👍/👎 nos conselhos: a IA lê os últimos para aprender o jeito de cada um
`CREATE TABLE IF NOT EXISTS feedback (
  id INT AUTO_INCREMENT PRIMARY KEY, member_id INT NOT NULL, tx_id INT NOT NULL, rating TINYINT NOT NULL,
  reason VARCHAR(300) NULL, advice_title VARCHAR(80) NULL, advice_text VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(member_id), INDEX(tx_id))`,
// o que a família corrigiu na classificação dos itens da nota: o mesmo produto já sai certo na próxima
`CREATE TABLE IF NOT EXISTS item_kinds (
  family_id INT NOT NULL, k VARCHAR(80) NOT NULL, kind VARCHAR(12) NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (family_id, k))`,
// Abastecimentos: carros, postos (com a localização, para o app reconhecer) e cada abastecimento
`CREATE TABLE IF NOT EXISTS cars (id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, name VARCHAR(40) NOT NULL, active TINYINT NOT NULL DEFAULT 1, INDEX(family_id))`,
`CREATE TABLE IF NOT EXISTS stations (id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, name VARCHAR(60) NOT NULL, lat DOUBLE NULL, lng DOUBLE NULL, active TINYINT NOT NULL DEFAULT 1, INDEX(family_id))`,
`CREATE TABLE IF NOT EXISTS fuel_logs (
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, car_id INT NOT NULL, station_id INT NULL, tx_id INT NULL, date DATE NOT NULL,
  fuel VARCHAR(16) NOT NULL, liters DECIMAL(8,3) NOT NULL, price DECIMAL(8,3) NOT NULL, total DECIMAL(10,2) NOT NULL, km INT NOT NULL,
  is_full TINYINT NOT NULL DEFAULT 1, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(family_id, car_id, km))`,
// Nome de produto que a família corrigiu (ou ligou a um código de barras): vale para todas as notas com aquele item
`CREATE TABLE IF NOT EXISTS product_names (family_id INT NOT NULL, k VARCHAR(80) NOT NULL, product VARCHAR(60) NOT NULL, brand VARCHAR(40) NULL, PRIMARY KEY (family_id, k))`,
// Lista de compras (estilo bloco de notas): o que foi marcado fica guardado, escondido
`CREATE TABLE IF NOT EXISTS shop_items (id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, name VARCHAR(80) NOT NULL, code VARCHAR(20) NULL,
  done TINYINT NOT NULL DEFAULT 0, done_at DATETIME NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(family_id, done))`,
];
// Colunas novas em tabelas que já existem no servidor
const COLUMNS = [
  ['families', 'about', 'TEXT NULL'], // "Nossa casa": quantas pessoas, crianças, rotina de compras
  ['families', 'extras', 'TEXT NULL'],
  ['families', 'couple', 'TEXT NULL'], // briefing do casal (os dois veem): como juntam o dinheiro, quem cuida das contas, encontro financeiro
  ['accounts', 'initial', 'DECIMAL(12,2) NOT NULL DEFAULT 0'], // saldo com que a conta começou no Tindin
  ['txs', 'ext_id', 'VARCHAR(64) NULL'],
  ['txs', 'open_end', 'TINYINT NOT NULL DEFAULT 0'], // "todo mês, sem data para acabar": o servidor vai criando os próximos meses
  ['txs', 'xfer', 'VARCHAR(16) NULL'], // transferência entre contas: as duas pontas (saída + entrada) têm o mesmo código
  ['txs', 'bill_id', 'INT NULL'], // compra que veio de uma fatura de cartão (bills)
  ['txs', 'viver_part', 'DECIMAL(12,2) NULL'], // parte de uma compra de mercado que conta na caixinha Viver (mimos + conveniência escolhida)
  ['receipts', 'cnpj', 'VARCHAR(14) NULL'], // mercado identificado pelo CNPJ (base de preços)
  ['receipts', 'conv', 'VARCHAR(10) NULL'], // como a conveniência dessa nota conta: essencial | meio | viver
  ['members', 'reset_hash', 'VARCHAR(100) NULL'], // código de nova senha (guardado só o hash)
  ['members', 'reset_exp', 'DATETIME NULL'], // id da linha do extrato importado (evita importar duas vezes) // caixinhas que a família inclui no acordo (dízimo, doação...): JSON [{k,n,e,pct}]
];

const DEFAULT_ACCOUNTS = [['Dinheiro', 'h:Money01'], ['Conta', 'h:Bank'], ['Cartão', 'h:CreditCard'], ['Pix', 'h:Flash']];
const DEFAULT_CATEGORIES = [
  ['Mercado', 'h:ShoppingCart01', 'out', 'essencial'], ['Casa', 'h:Home01', 'out', 'essencial'], ['Contas', 'h:Invoice01', 'out', 'essencial'],
  ['Transporte', 'h:Car01', 'out', 'essencial'], ['Saúde', 'h:Pulse01', 'out', 'essencial'], ['Educação', 'h:Book02', 'out', 'essencial'],
  ['Lanche e delivery', 'h:Coffee01', 'out', 'viver'], ['Passeio', 'h:Ticket01', 'out', 'viver'], ['Compras', 'h:ShoppingBag01', 'out', 'viver'],
  ['Presentes', 'h:Gift', 'out', 'viver'], ['Cuidados', 'h:Brush', 'out', 'viver'], ['Guardar', 'h:PiggyBank', 'out', 'guardar'],
  ['Outros', 'h:Package01', 'out', 'essencial'],
  ['Salário', 'h:Briefcase01', 'in', null], ['Extra', 'h:Sparkles', 'in', null], ['Reembolso', 'h:MoneyExchange01', 'in', null], ['Presente', 'h:Favourite', 'in', null],
];

async function seedFamily(fid) {
  await pool.query('INSERT INTO accounts (family_id,name,emoji,sort) VALUES ?', [DEFAULT_ACCOUNTS.map((a, i) => [fid, a[0], a[1], i])]);
  await pool.query('INSERT INTO categories (family_id,name,emoji,kind,box,sort) VALUES ?', [DEFAULT_CATEGORIES.map((c, i) => [fid, ...c, i])]);
}

async function ensureDatabase() {
  if (process.env.DATABASE_URL) return;
  const c = await mysql.createConnection(conn);
  await c.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'meiotermo'}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await c.end();
}
// Ícones (Hugeicons) no lugar dos emojis padrão antigos (o que a família trocou à mão fica como está)
const OLD_EMOJI = {"💵":"h:Money01","🏦":"h:Bank","💳":"h:CreditCard","⚡":"h:Flash","🛒":"h:ShoppingCart01","🏠":"h:Home01","💡":"h:Invoice01","🚗":"h:Car01","💊":"h:Pulse01","📚":"h:Book02","🍕":"h:Coffee01","🎡":"h:Ticket01","🛍️":"h:ShoppingBag01","🎁":"h:Gift","💅":"h:Brush","🐷":"h:PiggyBank","📦":"h:Package01","💼":"h:Briefcase01","✨":"h:Sparkles","↩️":"h:MoneyExchange01","🎀":"h:Favourite"};
const I2H = {"Money":"Money01","Bank":"Bank","Card":"CreditCard","Flash":"Flash","ShoppingCart":"ShoppingCart01","Home2":"Home01","Bill":"Invoice01","Car":"Car01","Health":"Pulse01","Book1":"Book02","Coffee":"Coffee01","Ticket":"Ticket01","Bag2":"ShoppingBag01","Gift":"Gift","Brush":"Brush","Strongbox2":"PiggyBank","Box":"Package01","Briefcase":"Briefcase01","MagicStar":"Sparkles","MoneyChange":"MoneyExchange01","Lovely":"Favourite","Tag":"Tag01","ShoppingBag":"ShoppingBag02","Shop":"Store01","Building4":"Building03","Drop":"Droplet","Wifi":"Wifi01","Mobile":"SmartPhone01","Bus":"Bus01","GasStation":"FuelStation","Airplane":"Airplane01","Routing2":"Route01","Hospital":"Hospital01","Heart":"Favourite","Teacher":"Mortarboard01","Reserve":"Restaurant01","Cake":"Cake","Glass":"GlassWater","Cup":"Award01","Music":"MusicNote01","Gameboy":"GameController01","Scissor":"Scissor01","Magicpen":"Sparkles","Pet":"PawPrint","Tree":"Plant01","Sun1":"Sun01","Happyemoji":"Smile","People":"UserGroup","Crown1":"Star","Award":"Award01","Save2":"Savings","Wallet3":"Wallet01","Moneys":"Money02","MoneyRecive":"MoneyReceive01","MoneySend":"MoneySend01","Coin1":"Coins01","DollarCircle":"Coins01","Star1":"Star","Receipt2":"Invoice01","Category2":"Tag01","Repeat":"Repeat","Calendar1":"Calendar03","Diagram":"Chart01","Weight":"Dumbbell01","Bubble":"Sparkles"};
async function migrate() {
  for (const sql of SCHEMA) await pool.query(sql);
  for (const [t, c, def] of COLUMNS) {
    const [[x]] = await pool.query('SELECT COUNT(*) n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?', [t, c]);
    if (!x.n) await pool.query(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`);
  }
  // categorias podem apontar para caixinhas novas, então box deixa de ser lista fixa
  const [[b]] = await pool.query("SELECT DATA_TYPE t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='categories' AND COLUMN_NAME='box'");
  if (b && b.t === 'enum') await pool.query('ALTER TABLE categories MODIFY box VARCHAR(20) NULL');
  // nomes de ícone (ex.: h:GameController01) precisam de mais espaço que um emoji
  for (const t of ['categories', 'accounts']) {
    const [[w]] = await pool.query("SELECT CHARACTER_MAXIMUM_LENGTH n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME='emoji'", [t]);
    if (w && w.n < 40) await pool.query(`ALTER TABLE ${t} MODIFY emoji VARCHAR(40) NOT NULL`);
  }
  // Atenção: no MySQL (utf8mb4_unicode_ci) todo emoji "é igual" a outro emoji numa comparação comum.
  // Por isso comparamos com BINARY, byte a byte.
  if (!(await getSetting('icons_v2'))) {
    // conserto: a primeira versão desta troca comparou sem BINARY e deixou tudo como 'h:Money01'
    await repairMoneyIcons();
    for (const [e, i] of Object.entries(OLD_EMOJI)) for (const t of ['categories', 'accounts'])
      await pool.query(`UPDATE ${t} SET emoji=? WHERE BINARY emoji = BINARY ?`, [i, e]);
    await setSetting('icons_v2', '1');
  }
  // troca de família de ícones: Iconsax (i:) → Hugeicons (h:), nas categorias, contas e caixinhas da família
  if (!(await getSetting('icons_v3'))) {
    for (const [i, h] of Object.entries(I2H)) for (const t of ['categories', 'accounts'])
      await pool.query(`UPDATE ${t} SET emoji=? WHERE BINARY emoji = BINARY ?`, ['h:' + h, 'i:' + i]);
    for (const t of ['categories', 'accounts']) await pool.query(`UPDATE ${t} SET emoji='h:Tag01' WHERE BINARY emoji LIKE 'i:%'`);
    // emojis comuns das caixinhas da família também viram ícone de linha
    const EXTRA_EMOJI = { '⛪': 'h:Church', '🙏': 'h:Charity', '🤲': 'h:HeartHandshake', '💜': 'h:Favourite', '🎓': 'h:Mortarboard01', '🥕': 'h:Carrot' };
    for (const [e, h] of Object.entries(EXTRA_EMOJI)) await pool.query('UPDATE categories SET emoji=? WHERE BINARY emoji = BINARY ?', [h, e]);
    const [fams] = await pool.query('SELECT id, extras FROM families WHERE extras IS NOT NULL');
    for (const f of fams) {
      try {
        const ex = JSON.parse(f.extras).map(x => /^i:/.test(x.e || '') ? { ...x, e: 'h:' + (I2H[x.e.slice(2)] || 'Tag01') } : EXTRA_EMOJI[x.e] ? { ...x, e: EXTRA_EMOJI[x.e] } : x);
        await pool.query('UPDATE families SET extras=? WHERE id=?', [JSON.stringify(ex), f.id]);
      } catch {}
    }
    await setSetting('icons_v3', '1');
  }
}
// Devolve o ícone certo pelo nome (categorias e contas padrão), pela caixinha da família, ou um ícone neutro
async function repairMoneyIcons() {
  const low = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const catByName = Object.fromEntries(DEFAULT_CATEGORIES.map(c => [low(c[0]), c[1]]));
  const accByName = Object.fromEntries(DEFAULT_ACCOUNTS.map(a => [low(a[0]), a[1]]));
  const [fams] = await pool.query('SELECT id, extras FROM families');
  const extras = {};
  for (const f of fams) { try { for (const x of JSON.parse(f.extras || '[]')) extras[f.id + ':' + x.k] = x.e; } catch {} }
  const [cats] = await pool.query("SELECT id, family_id, name, box FROM categories WHERE BINARY emoji = 'i:Money'");
  for (const c of cats) {
    const e = catByName[low(c.name)] || extras[c.family_id + ':' + c.box] || 'h:Tag01';
    await pool.query('UPDATE categories SET emoji=? WHERE id=?', [e, c.id]);
  }
  const [accs] = await pool.query("SELECT id, name FROM accounts WHERE BINARY emoji = 'i:Money'");
  for (const a of accs) {
    const n = low(a.name);
    const e = accByName[n] || (/cart[aã]o|card|credito/.test(n) ? 'h:CreditCard' : /pix/.test(n) ? 'h:Flash' : /dinheiro|carteira/.test(n) ? 'h:Money01' : 'h:Bank');
    await pool.query('UPDATE accounts SET emoji=? WHERE id=?', [e, a.id]);
  }
}

async function getSetting(k) { const [[r]] = await pool.query('SELECT v FROM settings WHERE k=?', [k]); return r ? r.v : null; }
async function setSetting(k, v) { await pool.query('INSERT INTO settings (k,v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)', [k, v]); }

module.exports = { pool, ensureDatabase, migrate, seedFamily, getSetting, setSetting };
