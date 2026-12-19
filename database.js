const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'tokobunga.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  // Tabel Users
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'user'))
  )`);

  // Tabel Katalog Bunga
  db.run(`CREATE TABLE IF NOT EXISTS flowers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price INTEGER NOT NULL,
    stock INTEGER NOT NULL,
    description TEXT,
    image_url TEXT
  )`);

  // Tabel Pesanan (Baru)
  db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    receipt_no TEXT UNIQUE NOT NULL,
    user_id INTEGER,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    shipping_address TEXT NOT NULL,
    flower_id INTEGER NOT NULL,
    flower_name TEXT NOT NULL,
    qty INTEGER NOT NULL,
    total_price INTEGER NOT NULL,
    status TEXT DEFAULT 'Menunggu Konfirmasi',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Seed akun default
  db.run(`INSERT OR IGNORE INTO users (username, password, role) VALUES ('admin', 'admin123', 'admin')`);
  db.run(`INSERT OR IGNORE INTO users (username, password, role) VALUES ('user', 'user123', 'user')`);

  // Seed katalog awal
  db.get("SELECT COUNT(*) as count FROM flowers", (err, row) => {
    if (row && row.count === 0) {
      const stmt = db.prepare(`INSERT INTO flowers (name, category, price, stock, description, image_url) VALUES (?, ?, ?, ?, ?, ?)`);
      stmt.run('Mawar Putih Ivory', 'Buket', 185000, 12, 'Rangkaian 10 tangkai mawar putih segar dengan balutan kertas kraft minimalis.', 'https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=600&q=80');
      stmt.run('Tulip Pastel Mix', 'Buket', 245000, 8, 'Perpaduan tulip merah muda dan krem impor, cocok untuk kado ulang tahun atau wisuda.', 'https://images.unsplash.com/photo-1520763185298-1b434c919102?auto=format&fit=crop&w=600&q=80');
      stmt.run('Monstera Deliciosa', 'Tanaman Hias', 120000, 15, 'Tanaman hias indoor siap pajang lengkap dengan pot terakota ukuran sedang.', 'https://images.unsplash.com/photo-1614594975525-e45190c55d0b?auto=format&fit=crop&w=600&q=80');
      stmt.run('Papan Bunga Akrilik', 'Karangan', 450000, 5, 'Papan ucapan modern berbahan akrilik bening dengan aksen bunga kering.', 'https://images.unsplash.com/photo-1508610048659-a06b669e3321?auto=format&fit=crop&w=600&q=80');
      stmt.finalize();
    }
  });
});

module.exports = db;