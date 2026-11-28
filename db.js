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
  id INT AUTO_INCREMENT PRIMARY KEY, family_id INT NOT NULL, name VARCHAR(40) NOT NULL, emoji VARCHAR(16) NOT NULL DEFAULT '💳',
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
  ['txs', 'ext_id', 'VARCHAR(64) NULL'], // id da linha do extrato importado (evita importar duas vezes) // caixinhas que a família inclui no acordo (dízimo, doação...): JSON [{k,n,e,pct}]
];

const DEFAULT_ACCOUNTS = [['Dinheiro', '💵'], ['Conta', '🏦'], ['Cartão', '💳'], ['Pix', '⚡']];
const DEFAULT_CATEGORIES = [
  ['Mercado', '🛒', 'out', 'essencial'], ['Casa', '🏠', 'out', 'essencial'], ['Contas', '💡', 'out', 'essencial'],
  ['Transporte', '🚗', 'out', 'essencial'], ['Saúde', '💊', 'out', 'essencial'], ['Educação', '📚', 'out', 'essencial'],
  ['Lanche e delivery', '🍕', 'out', 'viver'], ['Passeio', '🎡', 'out', 'viver'], ['Compras', '🛍️', 'out', 'viver'],
  ['Presentes', '🎁', 'out', 'viver'], ['Cuidados', '💅', 'out', 'viver'], ['Guardar', '🐷', 'out', 'guardar'],
  ['Outros', '📦', 'out', 'essencial'],
  ['Salário', '💼', 'in', null], ['Extra', '✨', 'in', null], ['Reembolso', '↩️', 'in', null], ['Presente', '🎀', 'in', null],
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
async function migrate() {
  for (const sql of SCHEMA) await pool.query(sql);
  for (const [t, c, def] of COLUMNS) {
    const [[x]] = await pool.query('SELECT COUNT(*) n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?', [t, c]);
    if (!x.n) await pool.query(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`);
  }
  // categorias podem apontar para caixinhas novas, então box deixa de ser lista fixa
  const [[b]] = await pool.query("SELECT DATA_TYPE t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='categories' AND COLUMN_NAME='box'");
  if (b && b.t === 'enum') await pool.query('ALTER TABLE categories MODIFY box VARCHAR(20) NULL');
}

async function getSetting(k) { const [[r]] = await pool.query('SELECT v FROM settings WHERE k=?', [k]); return r ? r.v : null; }
async function setSetting(k, v) { await pool.query('INSERT INTO settings (k,v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)', [k, v]); }

module.exports = { pool, ensureDatabase, migrate, seedFamily, getSetting, setSetting };
