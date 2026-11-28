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
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, name VARCHAR(40) NOT NULL, emoji VARCHAR(16) NOT NULL DEFAULT 'i:Card',
  sort INT NOT NULL DEFAULT 0, active TINYINT NOT NULL DEFAULT 1, INDEX(family_id))`,
`CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, name VARCHAR(40) NOT NULL, emoji VARCHAR(16) NOT NULL,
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
// 👍/👎 nos conselhos: a IA lê os últimos para aprender o jeito de cada um
`CREATE TABLE IF NOT EXISTS feedback (
  id INT AUTO_INCREMENT PRIMARY KEY, member_id INT NOT NULL, tx_id INT NOT NULL, rating TINYINT NOT NULL,
  reason VARCHAR(300) NULL, advice_title VARCHAR(80) NULL, advice_text VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(member_id), INDEX(tx_id))`,
];
// Colunas novas em tabelas que já existem no servidor
const COLUMNS = [
  ['families', 'about', 'TEXT NULL'], // "Nossa casa": quantas pessoas, crianças, rotina de compras
  ['families', 'extras', 'TEXT NULL'],
  ['accounts', 'initial', 'DECIMAL(12,2) NOT NULL DEFAULT 0'], // saldo com que a conta começou no Tindin
  ['txs', 'ext_id', 'VARCHAR(64) NULL'],
  ['members', 'reset_hash', 'VARCHAR(100) NULL'], // código de nova senha (guardado só o hash)
  ['members', 'reset_exp', 'DATETIME NULL'], // id da linha do extrato importado (evita importar duas vezes) // caixinhas que a família inclui no acordo (dízimo, doação...): JSON [{k,n,e,pct}]
];

const DEFAULT_ACCOUNTS = [['Dinheiro', 'i:Money'], ['Conta', 'i:Bank'], ['Cartão', 'i:Card'], ['Pix', 'i:Flash']];
const DEFAULT_CATEGORIES = [
  ['Mercado', 'i:ShoppingCart', 'out', 'essencial'], ['Casa', 'i:Home2', 'out', 'essencial'], ['Contas', 'i:Bill', 'out', 'essencial'],
  ['Transporte', 'i:Car', 'out', 'essencial'], ['Saúde', 'i:Health', 'out', 'essencial'], ['Educação', 'i:Book1', 'out', 'essencial'],
  ['Lanche e delivery', 'i:Coffee', 'out', 'viver'], ['Passeio', 'i:Ticket', 'out', 'viver'], ['Compras', 'i:Bag2', 'out', 'viver'],
  ['Presentes', 'i:Gift', 'out', 'viver'], ['Cuidados', 'i:Brush', 'out', 'viver'], ['Guardar', 'i:Strongbox2', 'out', 'guardar'],
  ['Outros', 'i:Box', 'out', 'essencial'],
  ['Salário', 'i:Briefcase', 'in', null], ['Extra', 'i:MagicStar', 'in', null], ['Reembolso', 'i:MoneyChange', 'in', null], ['Presente', 'i:Lovely', 'in', null],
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
// Ícones Iconsax no lugar dos emojis padrão antigos (o que a família trocou à mão fica como está)
const OLD_EMOJI = {"💵":"i:Money","🏦":"i:Bank","💳":"i:Card","⚡":"i:Flash","🛒":"i:ShoppingCart","🏠":"i:Home2","💡":"i:Bill","🚗":"i:Car","💊":"i:Health","📚":"i:Book1","🍕":"i:Coffee","🎡":"i:Ticket","🛍️":"i:Bag2","🎁":"i:Gift","💅":"i:Brush","🐷":"i:Strongbox2","📦":"i:Box","💼":"i:Briefcase","✨":"i:MagicStar","↩️":"i:MoneyChange","🎀":"i:Lovely"};
async function migrate() {
  for (const sql of SCHEMA) await pool.query(sql);
  for (const [t, c, def] of COLUMNS) {
    const [[x]] = await pool.query('SELECT COUNT(*) n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?', [t, c]);
    if (!x.n) await pool.query(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`);
  }
  // categorias podem apontar para caixinhas novas, então box deixa de ser lista fixa
  const [[b]] = await pool.query("SELECT DATA_TYPE t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='categories' AND COLUMN_NAME='box'");
  if (b && b.t === 'enum') await pool.query('ALTER TABLE categories MODIFY box VARCHAR(20) NULL');
  // Atenção: no MySQL (utf8mb4_unicode_ci) todo emoji "é igual" a outro emoji numa comparação comum.
  // Por isso comparamos com BINARY, byte a byte.
  if (!(await getSetting('icons_v2'))) {
    // conserto: a primeira versão desta troca comparou sem BINARY e deixou tudo como 'i:Money'
    await repairMoneyIcons();
    for (const [e, i] of Object.entries(OLD_EMOJI)) for (const t of ['categories', 'accounts'])
      await pool.query(`UPDATE ${t} SET emoji=? WHERE BINARY emoji = BINARY ?`, [i, e]);
    await setSetting('icons_v2', '1');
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
    const e = catByName[low(c.name)] || extras[c.family_id + ':' + c.box] || 'i:Tag';
    await pool.query('UPDATE categories SET emoji=? WHERE id=?', [e, c.id]);
  }
  const [accs] = await pool.query("SELECT id, name FROM accounts WHERE BINARY emoji = 'i:Money'");
  for (const a of accs) {
    const n = low(a.name);
    const e = accByName[n] || (/cart[aã]o|card|credito/.test(n) ? 'i:Card' : /pix/.test(n) ? 'i:Flash' : /dinheiro|carteira/.test(n) ? 'i:Money' : 'i:Bank');
    await pool.query('UPDATE accounts SET emoji=? WHERE id=?', [e, a.id]);
  }
}

async function getSetting(k) { const [[r]] = await pool.query('SELECT v FROM settings WHERE k=?', [k]); return r ? r.v : null; }
async function setSetting(k, v) { await pool.query('INSERT INTO settings (k,v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)', [k, v]); }

module.exports = { pool, ensureDatabase, migrate, seedFamily, getSetting, setSetting };
