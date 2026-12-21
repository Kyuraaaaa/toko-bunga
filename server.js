const { OAuth2Client } = require('google-auth-library');

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '490895697364-cmscgd3ntg4icevgu8mqo19bkgja5qis.apps.googleusercontent.com';
const client = new OAuth2Client(GOOGLE_CLIENT_ID);

// Daftar email yang diizinkan jadi ADMIN (bisa tambah lebih dari satu)
const ADMIN_EMAILS = [
  'srimulyanira72@gmail.com'
];
const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function requireAdmin(req, res, next) {
  if (req.headers['x-user-role'] !== 'admin') {
    return res.status(403).json({ error: 'Akses ditolak. Khusus Admin.' });
  }
  next();
}

app.post('/api/auth/google', async (req, res) => {
  try {
    const { credential } = req.body;
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const email = payload.email;
    const name = payload.name || email.split('@')[0];

    // Cek apakah email termasuk Admin
    const role = ADMIN_EMAILS.includes(email.toLowerCase()) ? 'admin' : 'user';

    // Simpan / ambil user di database berdasarkan email
    db.get('SELECT id, username, role FROM users WHERE username = ?', [email], (err, user) => {
      if (err) return res.status(500).json({ error: err.message });
      if (user) {
        // Pastikan role selalu sinkron dengan ADMIN_EMAILS
        if (user.role !== role) {
          db.run('UPDATE users SET role = ? WHERE id = ?', [role, user.id]);
          user.role = role;
        }
        return res.json({ user: { ...user, name } });
      } else {
        db.run(
          'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
          [email, 'GOOGLE_OAUTH_USER', role],
          function (err2) {
            if (err2) return res.status(500).json({ error: err2.message });
            res.status(201).json({ user: { id: this.lastID, username: email, role, name } });
          }
        );
      }
    });
  } catch (error) {
    res.status(401).json({ error: 'Token Google tidak valid.' });
  }
});
// LOGIN
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  db.get(
    'SELECT id, username, role FROM users WHERE username = ? AND password = ?',
    [username, password],
    (err, user) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!user) return res.status(401).json({ error: 'Username atau password salah.' });
      res.json({ user });
    }
  );
});

// REGISTER USER BIASA
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username dan password wajib diisi.' });
  db.run(
    `INSERT INTO users (username, password, role) VALUES (?, ?, 'user')`,
    [username, password],
    function (err) {
      if (err) return res.status(400).json({ error: 'Username sudah digunakan.' });
      res.status(201).json({ user: { id: this.lastID, username, role: 'user' } });
    }
  );
});

// GET Katalog Bunga
app.get('/api/flowers', (req, res) => {
  db.all('SELECT * FROM flowers ORDER BY id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// TAMBAH Bunga (Admin)
app.post('/api/flowers', requireAdmin, (req, res) => {
  const { name, category, price, stock, description, image_url } = req.body;
  db.run(
    `INSERT INTO flowers (name, category, price, stock, description, image_url) VALUES (?, ?, ?, ?, ?, ?)`,
    [name, category, price, stock, description, image_url],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ id: this.lastID, ...req.body });
    }
  );
});

// EDIT Bunga (Admin)
app.put('/api/flowers/:id', requireAdmin, (req, res) => {
  const { name, category, price, stock, description, image_url } = req.body;
  db.run(
    `UPDATE flowers SET name=?, category=?, price=?, stock=?, description=?, image_url=? WHERE id=?`,
    [name, category, price, stock, description, image_url, req.params.id],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: 'Katalog berhasil diperbarui' });
    }
  );
});

// HAPUS Bunga (Admin)
app.delete('/api/flowers/:id', requireAdmin, (req, res) => {
  db.run('DELETE FROM flowers WHERE id = ?', req.params.id, function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Bunga berhasil dihapus' });
  });
});

// BUAT PESANAN BARU (User)
app.post('/api/orders', (req, res) => {
  const { user_id, customer_name, customer_phone, shipping_address, flower_id, qty } = req.body;
  db.get('SELECT * FROM flowers WHERE id = ?', [flower_id], (err, flower) => {
    if (err || !flower) return res.status(404).json({ error: 'Produk tidak ditemukan.' });
    if (flower.stock < qty) return res.status(400).json({ error: 'Stok tidak mencukupi.' });

    const total_price = flower.price * qty;
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    const receipt_no = `KMB-${today}-${rand}`;

    db.run(
      `INSERT INTO orders (receipt_no, user_id, customer_name, customer_phone, shipping_address, flower_id, flower_name, qty, total_price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [receipt_no, user_id, customer_name, customer_phone, shipping_address, flower_id, flower.name, qty, total_price],
      function (err2) {
        if (err2) return res.status(500).json({ error: err2.message });
        db.run('UPDATE flowers SET stock = stock - ? WHERE id = ?', [qty, flower_id]);
        res.status(201).json({ id: this.lastID, receipt_no, total_price });
      }
    );
  });
});

// GET Histori Pesanan User
app.get('/api/orders/my/:userId', (req, res) => {
  db.all(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC',
    [req.params.userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// GET Semua Pesanan (Admin)
app.get('/api/orders', requireAdmin, (req, res) => {
  db.all('SELECT * FROM orders ORDER BY id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// UPDATE Status Pesanan (Admin)
app.put('/api/orders/:id/status', requireAdmin, (req, res) => {
  const { status } = req.body;
  db.run('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Status diperbarui' });
  });
});

// === DATABASE VIEWER (KHUSUS ADMIN) ===
app.get('/api/admin/database', (req, res) => {
  const role = req.headers['x-user-role'];
  if (role !== 'admin') {
    return res.status(403).json({ error: 'Akses ditolak. Khusus Admin.' });
  }

  db.all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'", [], (err, tables) => {
    if (err) return res.status(500).json({ error: err.message });

    const result = {};
    if (!tables || tables.length === 0) return res.json(result);

    let pending = tables.length;
    tables.forEach((t) => {
      db.all(`SELECT * FROM "${t.name}" LIMIT 100`, [], (err2, rows) => {
        result[t.name] = err2 ? [] : rows;
        pending -= 1;
        if (pending === 0) {
          res.json(result);
        }
      });
    });
  });
});
app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
