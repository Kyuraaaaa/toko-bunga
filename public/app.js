let searchQuery = '';
let sortOrder = 'default';
let allFlowers = [];
let allOrdersAdmin = [];
let currentUser = JSON.parse(localStorage.getItem('floristUser')) || null;
let activeCategory = 'Semua';
let isRegisterMode = false;

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 260);
  }, 3200);
}
const formatRupiah = (num) => 'Rp' + Number(num).toLocaleString('id-ID');

document.addEventListener('DOMContentLoaded', () => {
  updateAuthUI();
  loadFlowers();
  
  const leavesContainer = document.getElementById('fallingLeaves');
  if (leavesContainer) {
    for (let i = 0; i < 10; i++) {
      const leaf = document.createElement('span');
      leaf.className = 'leaf-drop';
      leaf.style.left = Math.random() * 100 + '%';
      leaf.style.animationDuration = (7 + Math.random() * 6) + 's';
      leaf.style.animationDelay = (Math.random() * 6) + 's';
      const scale = 0.6 + Math.random() * 0.7;
      leaf.style.transform = `scale(${scale})`;
      leavesContainer.appendChild(leaf);
    }
  }

const flowerImageFile = document.getElementById('flowerImageFile');
  if (flowerImageFile) {
    flowerImageFile.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 800;
          const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1;
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          // Kompres jadi JPEG kualitas 75% agar ringan di SQLite
          const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
          document.getElementById('flowerImage').value = dataUrl;

          const preview = document.getElementById('flowerImagePreview');
          if (preview) {
            preview.src = dataUrl;
            preview.classList.remove('hidden');
          }
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    };
  }

  document.getElementById('btnOpenLogin').onclick = () => {
    isRegisterMode = false;
    updateAuthModalMode();
    openModal('loginModal');
  };
  document.getElementById('btnLogout').onclick = logout;
  document.getElementById('btnAddFlower').onclick = openAddModal;
  document.getElementById('btnViewOrders').onclick = loadAdminOrders;
  document.getElementById('btnMyOrders').onclick = loadUserOrders;

  document.getElementById('authSwitchLink').onclick = (e) => {
    e.preventDefault();
    isRegisterMode = !isRegisterMode;
    updateAuthModalMode();
  };

  document.getElementById('loginForm').onsubmit = handleAuth;
  document.getElementById('flowerForm').onsubmit = handleSaveFlower;
  document.getElementById('orderForm').onsubmit = handleCreateOrder;

  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeCategory = btn.dataset.category;
      renderFlowers();
    };
  });
});

function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

function updateAuthModalMode() {
  document.getElementById('authTitle').textContent = isRegisterMode ? 'Daftar Akun Baru' : 'Masuk ke Akun';
  document.getElementById('authSubmitBtn').textContent = isRegisterMode ? 'Daftar & Masuk' : 'Masuk';
  document.getElementById('authSwitchText').textContent = isRegisterMode ? 'Sudah punya akun?' : 'Belum punya akun?';
  document.getElementById('authSwitchLink').textContent = isRegisterMode ? 'Masuk di sini' : 'Daftar akun user';
  document.getElementById('loginError').classList.add('hidden');
}

function updateAuthUI() {
  const btnLogin = document.getElementById('btnOpenLogin');
  const btnLogout = document.getElementById('btnLogout');
  const btnMyOrders = document.getElementById('btnMyOrders');
  const userBadge = document.getElementById('userBadge');
  const adminPanel = document.getElementById('adminPanel');
  const userOrdersSection = document.getElementById('userOrdersSection');

  if (currentUser) {
    btnLogin.classList.add('hidden');
    btnLogout.classList.remove('hidden');
    userBadge.classList.remove('hidden');
    userBadge.textContent = `${currentUser.username} (${currentUser.role})`;
    if (currentUser.role === 'admin') {
      adminPanel.classList.remove('hidden');
      btnMyOrders.classList.add('hidden');
      userOrdersSection.classList.add('hidden');
    } else {
      adminPanel.classList.add('hidden');
      btnMyOrders.classList.remove('hidden');
    }
  } else {
    btnLogin.classList.remove('hidden');
    btnLogout.classList.add('hidden');
    btnMyOrders.classList.add('hidden');
    userBadge.classList.add('hidden');
    adminPanel.classList.add('hidden');
    userOrdersSection.classList.add('hidden');
  }
}

async function handleAuth(e) {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value.trim();
  const errorEl = document.getElementById('loginError');
  const endpoint = isRegisterMode ? '/api/register' : '/api/login';

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });

  const data = await res.json();
  if (!res.ok) {
    errorEl.textContent = data.error;
    errorEl.classList.remove('hidden');
    return;
  }

  currentUser = data.user;
  localStorage.setItem('floristUser', JSON.stringify(currentUser));
  closeModal('loginModal');
  updateAuthUI();
  renderFlowers();
}

function logout() {
  currentUser = null;
  localStorage.removeItem('floristUser');
  updateAuthUI();
  renderFlowers();
}

async function loadFlowers() {
  const res = await fetch('/api/flowers');
  allFlowers = await res.json();
  renderFlowers();
}

function renderFlowers() {
  const grid = document.getElementById('catalogGrid');
  const isAdmin = currentUser && currentUser.role === 'admin';

  let filtered = allFlowers.filter(f => {
    const matchCategory = activeCategory === 'Semua' || f.category === activeCategory;
    const matchSearch = f.name.toLowerCase().includes(searchQuery) ||
                        (f.description && f.description.toLowerCase().includes(searchQuery));
    return matchCategory && matchSearch;
  });

  if (sortOrder === 'price_asc') {
    filtered.sort((a, b) => a.price - b.price);
  } else if (sortOrder === 'price_desc') {
    filtered.sort((a, b) => b.price - a.price);
  }

  if (filtered.length === 0) {
    grid.innerHTML = `<p style="color: var(--muted);">Belum ada produk yang cocok.</p>`;
    return;
  }

grid.innerHTML = filtered.map(f => `
    <article class="card">
     <img src="${f.image_url || 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=600&q=80'}" alt="${f.name}" />
      <div class="card-body">
        <span class="card-category">${f.category}</span>
        <h3 class="card-title">${f.name}</h3>
        <p class="card-desc">${f.description || ''}</p>
        <div class="card-footer">
          <span class="price">${formatRupiah(f.price)}</span>
          <span class="stock">Stok: ${f.stock}</span>
        </div>
        <div class="card-actions">
          ${isAdmin ? `
            <button class="btn btn-outline" onclick="openEditModal(${f.id})">Edit</button>
            <button class="btn btn-danger" onclick="deleteFlower(${f.id})">Hapus</button>
          ` : `
            <button class="btn btn-primary" ${f.stock <= 0 ? 'disabled' : ''} onclick="openOrderModal(${f.id})">
              ${f.stock <= 0 ? 'Stok Habis' : 'Pesan Sekarang'}
            </button>
          `}
        </div>
      </div>
    </article>
  `).join('');
}

// === CHECKOUT USER ===
function openOrderModal(flowerId) {
  if (!currentUser) {
    alert('Silakan masuk atau daftar akun terlebih dahulu agar pesanan tercatat di histori Anda.');
    openModal('loginModal');
    return;
  }
  const f = allFlowers.find(item => item.id === flowerId);
  if (!f) return;

  document.getElementById('orderForm').reset();
  document.getElementById('orderFlowerId').value = f.id;
  document.getElementById('orderQty').max = f.stock;
  document.getElementById('orderSummary').innerHTML = `<strong>${f.name}</strong> — ${formatRupiah(f.price)} (Tersedia:${f.stock})`;
  openModal('orderModal');
  const dateInput = document.getElementById('orderDeliveryDate');
  if (dateInput) {
    const today = new Date().toISOString().split('T')[0];
    dateInput.min = today;
    dateInput.value = today;
  }
}

async function handleCreateOrder(e) {
  e.preventDefault();
  const flowerId = Number(document.getElementById('orderFlowerId').value);
  const selectedFlower = allFlowers.find(item => item.id === flowerId);
  const qty = Number(document.getElementById('orderQty').value);
  const customerName = document.getElementById('orderName').value.trim();
  const customerPhone = document.getElementById('orderPhone').value.trim();
  const shippingAddress = document.getElementById('orderAddress').value.trim();

  const deliveryDateRaw = document.getElementById('orderDeliveryDate')
    ? document.getElementById('orderDeliveryDate').value
    : '';
  const deliveryDate = deliveryDateRaw
    ? new Date(deliveryDateRaw + 'T00:00:00').toLocaleDateString('id-ID', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      })
    : '-';

  const payload = {
    user_id: currentUser.id,
    customer_name: customerName,
    customer_phone: customerPhone,
    shipping_address: shippingAddress,
    flower_id: flowerId,
    qty: qty
  };

  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok) return alert(data.error);

  closeModal('orderModal');

  const ADMIN_WA = '6281369100242';
  const productName = selectedFlower ? selectedFlower.name : 'Produk Kembang';
  const message =
    'Halo Admin Kembang, saya baru saja membuat pesanan:\n\n' +
    'No. Resi: ' + data.receipt_no + '\n' +
    'Produk: ' + productName + '\n' +
    'Jumlah: ' + qty + '\n' +
    'Total: ' + formatRupiah(data.total_price) + '\n' +
    'Jadwal Kirim: ' + deliveryDate + '\n\n' +
    'Nama Penerima: ' + customerName + '\n' +
    'No. WA: ' + customerPhone + '\n' +
    'Alamat: ' + shippingAddress;

  const waUrl = `https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(message)}`;
  window.open(waUrl, '_blank');

 showToast(`Pesanan dibuat! Resi: ${data.receipt_no} (${formatRupiah(data.total_price)})`);
  loadFlowers();
  loadUserOrders();
}

// === HISTORI PESANAN USER ===
async function loadUserOrders() {
  const sec = document.getElementById('userOrdersSection');
  sec.classList.remove('hidden');
  const res = await fetch(`/api/orders/my/${currentUser.id}`);
  const orders = await res.json();
  const body = document.getElementById('userOrdersBody');

  if (orders.length === 0) {
    body.innerHTML = `<tr><td colspan="5">Belum ada histori pesanan.</td></tr>`;
    return;
  }

  body.innerHTML = orders.map(o => `
    <tr>
      <td><strong>${o.receipt_no}</strong></td>
      <td>${new Date(o.created_at).toLocaleDateString('id-ID')}</td>
      <td>${o.flower_name} (${o.qty}x)</td>
      <td>${formatRupiah(o.total_price)}</td>
      <td><span class="status-badge">${o.status}</span></td>
    </tr>
  `).join('');
}

// === RINGKASAN STATISTIK ADMIN ===
function renderMonthlyRevenue() {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const totalOmzet = allOrdersAdmin
    .filter(o => {
      const orderDate = new Date(o.created_at);
      return (
        o.status === 'Selesai' &&
        orderDate.getMonth() === currentMonth &&
        orderDate.getFullYear() === currentYear
      );
    })
    .reduce((sum, o) => sum + Number(o.total_price || 0), 0);

  const totalOrders = allOrdersAdmin.length;
  const pendingOrders = allOrdersAdmin.filter(
    o => o.status === 'Menunggu Konfirmasi' || o.status === 'Diproses'
  ).length;

  const elOmzet = document.getElementById('monthlyRevenueAmount');
  const elTotal = document.getElementById('statTotalOrders');
  const elPending = document.getElementById('statPendingOrders');

  if (elOmzet) elOmzet.textContent = formatRupiah(totalOmzet);
  if (elTotal) elTotal.textContent = totalOrders;
  if (elPending) elPending.textContent = pendingOrders;
}

// === PESANAN & CETAK RESI ADMIN ===
async function loadAdminOrders() {
  const sec = document.getElementById('adminOrdersSection');
  sec.classList.remove('hidden');
  const res = await fetch('/api/orders', { headers: { 'x-user-role': currentUser.role } });
  allOrdersAdmin = await res.json();
  const body = document.getElementById('adminOrdersBody');

  renderMonthlyRevenue();

  if (allOrdersAdmin.length === 0) {
    body.innerHTML = `<tr><td colspan="6">Belum ada pesanan masuk.</td></tr>`;
    return;
  }

  body.innerHTML = allOrdersAdmin.map(o => `
    <tr>
      <td><strong>${o.receipt_no}</strong></td>
      <td>${o.customer_name}<br><small>${o.customer_phone}</small></td>
      <td>${o.flower_name} (${o.qty}x)</td>
      <td>${formatRupiah(o.total_price)}</td>
      <td>
        <select class="status-select" onchange="updateOrderStatus(${o.id}, this.value)">
          ${['Menunggu Konfirmasi', 'Diproses', 'Dikirim', 'Selesai'].map(st =>
            `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`
          ).join('')}
        </select>
      </td>
      <td>
        <button class="btn btn-outline" onclick="printReceipt(${o.id})">Cetak Resi</button>
      </td>
    </tr>
  `).join('');
}

async function updateOrderStatus(orderId, status) {
  const res = await fetch(`/api/orders/${orderId}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'x-user-role': currentUser.role },
    body: JSON.stringify({ status })
  });
  if (res.ok) {
    const order = allOrdersAdmin.find(item => item.id === orderId);
    if (order) order.status = status;
    renderMonthlyRevenue();
  }
}

// === EXPORT LAPORAN PESANAN KE EXCEL / CSV ===
function exportOrdersCSV() {
  if (!allOrdersAdmin || allOrdersAdmin.length === 0) {
    if (typeof showToast === 'function') {
      showToast('Belum ada data pesanan untuk diunduh.', 'warning');
    } else {
      alert('Belum ada data pesanan untuk diunduh.');
    }
    return;
  }

  const headers = [
    'No. Resi',
    'Tanggal',
    'Nama Pembeli',
    'No. WhatsApp',
    'Alamat Pengiriman',
    'Produk',
    'Qty',
    'Total Harga',
    'Status'
  ];

  const escapeCSV = (val) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = allOrdersAdmin.map(o => [
    o.receipt_no,
    new Date(o.created_at).toLocaleDateString('id-ID'),
    o.customer_name,
    o.customer_phone,
    o.shipping_address,
    o.flower_name,
    o.qty,
    o.total_price,
    o.status
  ].map(escapeCSV).join(','));

  // \uFEFF = BOM UTF-8 agar langsung rapi saat dibuka di Microsoft Excel
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  const today = new Date().toISOString().split('T')[0];
  link.href = url;
  link.download = `laporan-pesanan-kembang-${today}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  if (typeof showToast === 'function') {
    showToast('Laporan pesanan berhasil diunduh!');
  }
}

function printReceipt(orderId) {
  const o = allOrdersAdmin.find(item => item.id === orderId);
  if (!o) return;

  const area = document.getElementById('printReceiptArea');
  area.innerHTML = `
    <div class="receipt-header">
      <div>
        <h1>Kembang.</h1>
        <p>Florist & Tanaman Hias — Resi Pengiriman Resmi</p>
      </div>
      <div style="text-align:right;">
        <strong>No. Resi: ${o.receipt_no}</strong><br>
        <span>Tanggal: ${new Date(o.created_at).toLocaleDateString('id-ID')}</span>
      </div>
    </div>
    <div class="receipt-grid">
      <div>
        <strong>Penerima:</strong><br>
        ${o.customer_name}<br>
        ${o.customer_phone}<br>
        ${o.shipping_address}
      </div>
      <div>
        <strong>Pengirim:</strong><br>
        Kembang Florist
      </div>
    </div>
    <table class="receipt-table">
      <thead>
        <tr>
          <th>Deskripsi Produk</th>
          <th>Qty</th>
          <th>Total Harga</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${o.flower_name}</td>
          <td>${o.qty}</td>
          <td>${formatRupiah(o.total_price)}</td>
        </tr>
      </tbody>
    </table>
    <div class="receipt-footer">
      <span>Terima kasih telah berbelanja di Kembang Florist.</span>
      <span>Dicetak oleh Admin</span>
    </div>
  `;
  window.print();
}

// === CRUD BUNGA ADMIN ===
function openAddModal() {
  document.getElementById('flowerModalTitle').textContent = 'Tambah Bunga Baru';
  document.getElementById('flowerForm').reset();
  document.getElementById('flowerId').value = '';
  openModal('flowerModal');
}

function openEditModal(id) {
  const f = allFlowers.find(item => item.id === id);
  if (!f) return;
  document.getElementById('flowerModalTitle').textContent = 'Edit Katalog Bunga';
  document.getElementById('flowerId').value = f.id;
  document.getElementById('flowerName').value = f.name;
  document.getElementById('flowerCategory').value = f.category;
  document.getElementById('flowerPrice').value = f.price;
  document.getElementById('flowerStock').value = f.stock;
  document.getElementById('flowerImage').value = f.image_url || '';
  document.getElementById('flowerDesc').value = f.description || '';
  openModal('flowerModal');
  const preview = document.getElementById('flowerImagePreview');
  if (preview) {
    if (f.image_url) {
      preview.src = f.image_url;
      preview.classList.remove('hidden');
    } else {
      preview.src = '';
      preview.classList.add('hidden');
    }
  }
  openModal('flowerModal');
}

async function handleSaveFlower(e) {
  e.preventDefault();
  const id = document.getElementById('flowerId').value;
  const payload = {
    name: document.getElementById('flowerName').value,
    category: document.getElementById('flowerCategory').value,
    price: Number(document.getElementById('flowerPrice').value),
    stock: Number(document.getElementById('flowerStock').value),
    image_url: document.getElementById('flowerImage').value,
    description: document.getElementById('flowerDesc').value
  };
  const res = await fetch(id ? `/api/flowers/${id}` : '/api/flowers', {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-role': currentUser.role },
    body: JSON.stringify(payload)
  });
  if (res.ok) {
    closeModal('flowerModal');
    loadFlowers();
  }
}

async function deleteFlower(id) {
  if (!confirm('Yakin ingin menghapus bunga ini dari katalog?')) return;
  const res = await fetch(`/api/flowers/${id}`, {
    method: 'DELETE',
    headers: { 'x-user-role': currentUser.role }
  });
  if (res.ok) loadFlowers();
}

async function handleGoogleLogin(response) {
  const res = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: response.credential })
  });
  const data = await res.json();
  if (!res.ok) {
    alert(data.error || 'Login Google gagal.');
    return;
  }
  currentUser = data.user;
  localStorage.setItem('floristUser', JSON.stringify(currentUser));
  closeModal('loginModal');
  updateAuthUI();
  renderFlowers();
}
// === DATABASE VIEWER (KHUSUS ADMIN) ===
async function openDatabaseViewer() {
  openModal('dbViewerModal');
  const container = document.getElementById('dbViewerContent');
  container.innerHTML = '<p style="color:#666;">Memuat isi database dari server...</p>';

  try {
    const res = await fetch('/api/admin/database', {
      headers: { 'x-user-role': currentUser ? currentUser.role : '' }
    });
    if (!res.ok) {
      container.innerHTML = '<p style="color:#b91c1c;">Gagal memuat database (khusus admin).</p>';
      return;
    }

    const data = await res.json();
    const tableNames = Object.keys(data);

    if (tableNames.length === 0) {
      container.innerHTML = '<p>Tidak ada tabel ditemukan.</p>';
      return;
    }

    container.innerHTML = tableNames.map(tableName => {
      const rows = data[tableName];
      if (!rows || rows.length === 0) {
        return `<div style="margin-bottom:24px;">
          <h3 style="margin-bottom:8px;">Tabel: <code>${tableName}</code> (0 baris)</h3>
          <p style="color:#666; font-size:0.9rem;">Tabel kosong.</p>
        </div>`;
      }

      const cols = Object.keys(rows[0]);
      const thead = cols.map(c => `<th style="text-align:left; padding:8px; border-bottom:2px solid #e5e7eb; white-space:nowrap;">${c}</th>`).join('');
      const tbody = rows.map(row => {
        const tds = cols.map(c => {
          let val = row[c] ?? '';
          if (typeof val === 'string' && val.startsWith('data:image')) {
            val = '[Base64 Image]';
          } else if (typeof val === 'string' && val.length > 60) {
            val = val.slice(0, 60) + '...';
          }
          return `<td style="padding:8px; border-bottom:1px solid #f3f4f6; font-size:0.85rem; white-space:nowrap;">${String(val).replace(/</g, '&lt;')}</td>`;
        }).join('');
        return `<tr>${tds}</tr>`;
      }).join('');

      return `
        <div style="margin-bottom:28px;">
          <h3 style="margin-bottom:8px;">Tabel: <code>${tableName}</code> (${rows.length} baris)</h3>
          <div style="overflow-x:auto; border:1px solid #e5e7eb; border-radius:10px;">
            <table style="width:100%; border-collapse:collapse;">
              <thead style="background:#f9fafb;"><tr>${thead}</tr></thead>
              <tbody>${tbody}</tbody>
            </table>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    container.innerHTML = '<p style="color:#b91c1c;">Terjadi kesalahan koneksi.</p>';
  }
}
