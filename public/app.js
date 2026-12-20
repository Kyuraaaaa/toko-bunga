let searchQuery = '';
let sortOrder = 'default';
let allFlowers = [];
let allOrdersAdmin = [];
let currentUser = JSON.parse(localStorage.getItem('floristUser')) || null;
let activeCategory = 'Semua';
let isRegisterMode = false;

const formatRupiah = (num) => 'Rp' + Number(num).toLocaleString('id-ID');

document.addEventListener('DOMContentLoaded', () => {
  updateAuthUI();
  loadFlowers();

  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.oninput = (e) => {
      searchQuery = e.target.value.toLowerCase().trim();
      renderFlowers();
    };
  }

  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) {
    sortSelect.onchange = (e) => {
      sortOrder = e.target.value;
      renderFlowers();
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
      <img src="${f.image_url \vert{}\vert{} 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=600&q=80'}" alt="${f.name}" />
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
}

async function handleCreateOrder(e) {
  e.preventDefault();
  const flowerId = Number(document.getElementById('orderFlowerId').value);
  const selectedFlower = allFlowers.find(item => item.id === flowerId);
  const qty = Number(document.getElementById('orderQty').value);
  const customerName = document.getElementById('orderName').value.trim();
  const customerPhone = document.getElementById('orderPhone').value.trim();
  const shippingAddress = document.getElementById('orderAddress').value.trim();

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
    'Total: ' + formatRupiah(data.total_price) + '\n\n' +
    'Nama Penerima: ' + customerName + '\n' +
    'No. WA: ' + customerPhone + '\n' +
    'Alamat: ' + shippingAddress;

  const waUrl = `https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(message)}`;
  window.open(waUrl, '_blank');

  alert(`Pesanan berhasil dibuat!\nNo. Resi: ${data.receipt_no}\nTotal: ${formatRupiah(data.total_price)}`); loadFlowers(); loadUserOrders(); }  // === HISTORI PESANAN USER === async function loadUserOrders() { const sec = document.getElementById('userOrdersSection'); sec.classList.remove('hidden'); const res = await fetch(`/api/orders/my/${
