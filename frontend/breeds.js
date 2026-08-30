/* breeds.js — Katalog Ras Kucing */
'use strict';

const API = 'https://skripsi-production-2b6a.up.railway.app';

function getUser()    { try { return JSON.parse(localStorage.getItem('auth_user')); } catch { return null; } }
function getToken()   { return localStorage.getItem('auth_token'); }
function isLoggedIn() { return !!getToken() && !!getUser(); }

const BREEDS = [
  {
    id:'bengal', name:'Bengal', origin:'Amerika Serikat', tags:['short','active'], color:'#f59e0b',
    img:'img/bengal.jpg',
    desc:'Kucing eksotis dengan pola bulu menyerupai macan tutul, hasil persilangan kucing domestik dengan Asian Leopard Cat.',
    char:'Pola spotted/marbled unik, tubuh atletis, mata hijau/biru/cokelat', lifespan:'12–16 tahun', weight:'3.5–7 kg',
    temperament:'Sangat aktif, intelijen tinggi, suka bermain air, vokal',
    care:{ grooming:'Sisir 1–2× seminggu. Bulu pendek dan padat, sangat mudah dirawat.',
      exercise:'Butuh minimal 1 jam aktivitas aktif per hari. Sediakan cat tree tinggi.',
      health:'Rentan PRA dan HCM. Vaksinasi dan pemeriksaan rutin tiap 6 bulan.',
      special:'Suka bermain air — sediakan mangkuk air besar atau air mancur.' },
    food:{ main:'Protein hewani tinggi minimal 40%. Cocok dengan raw diet atau wet food berkualitas.',
      recommended:['Wet food tuna/salmon','Raw chicken','Kibble high-protein','Freeze-dried raw'],
      avoid:['Makanan tinggi karbohidrat','Grain-only kibble','Susu sapi','Makanan berbumbu'],
      portion:'2–3× sehari, 60–80g wet food atau 50–60g dry food',
      water:'Minum minimal 200ml/hari. Gunakan air mancur kucing.' }
  },
  {
    id:'british', name:'British Shorthair', origin:'Inggris', tags:['short','calm'], color:'#6366f1',
    img:'img/british.jpg',
    desc:'Kucing dengan tubuh kompak dan bulat, bulu pendek tebal seperti plush. Salah satu ras tertua dan paling populer di Eropa.',
    char:'Wajah bulat, pipi gemuk, mata besar oranye/tembaga, telinga kecil', lifespan:'12–17 tahun', weight:'4–8 kg',
    temperament:'Kalem, mandiri, loyal, tidak terlalu manja, cocok untuk keluarga',
    care:{ grooming:'Sisir 2–3× seminggu terutama musim rontok. Bulu tebal mudah menggumpal.',
      exercise:'Moderat. Ajak bermain 20–30 menit/hari.',
      health:'Rentan obesitas dan HCM. Monitor berat badan ketat.',
      special:'Kucing mandiri — jangan dipaksa dipeluk. Cocok untuk apartemen.' },
    food:{ main:'Makanan terkontrol kalori. Pilih wet food atau kibble protein 35-40%.',
      recommended:['Wet food ayam/ikan','Kibble senior/light','Treats rendah kalori'],
      avoid:['Makanan tinggi lemak','Treats berlebihan','Dairy products'],
      portion:'2× sehari, porsi terkontrol. Timbang makanan agar tidak overfeeding.',
      water:'Pastikan selalu tersedia air segar.' }
  },
  {
    id:'domestic-long', name:'Domestic Long Hair', origin:'Campuran / Mixed', tags:['long','calm'], color:'#10b981',
    img:'img/domestic_long.jpg',
    desc:'Kucing domestik berbulu panjang hasil perkawinan campuran. Variasi warna dan pola sangat beragam.',
    char:'Bulu panjang lebat, ekor berbulu, ukuran dan warna sangat bervariasi', lifespan:'12–18 tahun', weight:'3.5–7 kg',
    temperament:'Ramah, adaptif, umumnya afektif, kepribadian bervariasi tiap individu',
    care:{ grooming:'Sisir SETIAP HARI. Cegah matted fur dan hairball.',
      exercise:'Sediakan mainan dan scratching post.',
      health:'Periksa rutin untuk hairball. Berikan makanan hairball control.',
      special:'Berikan rumput kucing dan pasta hairball secara rutin.' },
    food:{ main:'Prioritaskan makanan hairball control. Wet food sangat membantu hidrasi.',
      recommended:['Wet food hairball formula','Kibble fiber tinggi','Cat grass','Pasta hairball'],
      avoid:['Makanan kering-only','Tulang ikan kecil','Lemak berlebih'],
      portion:'2× sehari. Kombinasi wet dan dry food ideal.',
      water:'Hidrasi sangat penting. Campurkan sedikit air ke wet food.' }
  },
  {
    id:'domestic-short', name:'Domestic Short Hair', origin:'Campuran / Mixed', tags:['short','active'], color:'#f97316',
    img:'img/domestic_short.jpg',
    desc:'Kucing domestik paling umum di dunia. Bulu pendek, mudah dirawat, dan sangat adaptif.',
    char:'Bulu pendek halus, tubuh proporsional, variasi warna dan pola beragam', lifespan:'12–20 tahun', weight:'3.5–6 kg',
    temperament:'Ramah, adaptif, mudah bergaul dengan manusia dan hewan lain',
    care:{ grooming:'Sisir 1× seminggu. Bulu pendek sangat mudah dirawat.',
      exercise:'Moderat. Mainan sederhana sudah cukup.',
      health:'Vaksinasi dasar dan check-up tahunan sudah cukup.',
      special:'Kucing terbaik untuk pemula! Low maintenance dan tahan banting.' },
    food:{ main:'Makanan seimbang berkualitas baik. Variasikan wet dan dry food.',
      recommended:['Kibble balanced nutrition','Wet food protein hewani','Treats alami'],
      avoid:['Bawang dan bawang putih','Cokelat','Anggur dan kismis'],
      portion:'2× sehari. Jangan free-feeding karena rentan obesitas.',
      water:'Sediakan air bersih selalu.' }
  },
  {
    id:'maine-coon', name:'Maine Coon', origin:'Maine, Amerika Serikat', tags:['long','active'], color:'#8b5cf6',
    img:'img/maine_coon.jpg',
    desc:'Kucing domestik terbesar di dunia. Dijuluki "Anjingnya dunia kucing" karena sifatnya yang setia.',
    char:'Ukuran besar, telinga berjumbai, ekor lebat panjang, bulu tahan air', lifespan:'12–15 tahun', weight:'4–8 kg',
    temperament:'Ramah, setia, suka air, suka bermain, gentle giant, vokal dengan suara merdu',
    care:{ grooming:'Sisir 3–4× seminggu. Fokus perut, ketiak, dan belakang telinga.',
      exercise:'Butuh ruang bermain luas. Sediakan cat tree besar.',
      health:'Rentan HCM dan displasia pinggul. Pemeriksaan kardiologi rutin.',
      special:'Tumbuh lambat hingga 3–5 tahun.' },
    food:{ main:'Protein hewani tinggi untuk mendukung massa otot besar.',
      recommended:['Wet food daging sapi/ayam','Kibble large breed','Ikan salmon/tuna'],
      avoid:['Grain berlebih','Makanan rendah protein','Dairy'],
      portion:'3× sehari karena tubuh besar.',
      water:'Suka bermain air! Minum minimal 250ml/hari.' }
  },
  {
    id:'persian', name:'Persian', origin:'Persia (Iran)', tags:['long','calm'], color:'#ec4899',
    img:'img/persian.jpg',
    desc:'Kucing mewah berbulu panjang dengan wajah datar (brachycephalic). Simbol keeleganan sejak zaman kuno.',
    char:'Wajah sangat datar, bulu sangat panjang dan lebat, mata besar bulat', lifespan:'10–15 tahun', weight:'3–6 kg',
    temperament:'Sangat tenang, suka di-groom, tidak suka keramaian, setia pada satu orang',
    care:{ grooming:'Sisir SETIAP HARI tanpa kecuali! Grooming profesional bulanan.',
      exercise:'Minimal. Kucing indoor sejati.',
      health:'Bersihkan lipatan wajah dan mata SETIAP HARI. Rentan PKD.',
      special:'High maintenance tertinggi! Tidak cocok untuk pemula.' },
    food:{ main:'Wet food lebih direkomendasikan karena wajah datar menyulitkan makan kibble.',
      recommended:['Wet food halus (pate)','Kibble flat-face formula','Suplemen bulu'],
      avoid:['Kibble keras besar','Makanan berbumbu','Makanan asam'],
      portion:'2× sehari dengan porsi kecil. Gunakan mangkuk datar dan lebar.',
      water:'Bersihkan mangkuk air setiap hari.' }
  },
  {
    id:'scottish-fold', name:'Scottish Fold', origin:'Skotlandia', tags:['short','calm'], color:'#14b8a6',
    img:'img/scottish_fold.jpg',
    desc:'Kucing unik dengan mutasi genetik yang membuat telinga terlipat ke depan. Wajah bundar seperti burung hantu.',
    char:'Telinga terlipat ke depan/bawah, wajah sangat bundar, mata besar', lifespan:'11–15 tahun', weight:'3–6 kg',
    temperament:'Manis, suka perhatian, tidak suka sendirian, adaptif',
    care:{ grooming:'Sisir 2× seminggu. Bersihkan lipatan telinga setiap minggu.',
      exercise:'Moderat. Hindari lompatan terlalu tinggi karena masalah sendi.',
      health:'WAJIB: Monitor osteochondrodysplasia (OCD). Cek sendi rutin.',
      special:'Jangan pernah kawin sesama Scottish Fold!' },
    food:{ main:'Makanan dengan suplemen sendi sangat direkomendasikan.',
      recommended:['Wet food sendi-support','Kibble Omega-3','Suplemen glucosamine'],
      avoid:['Makanan tinggi purin','Organ dalam berlebih'],
      portion:'2× sehari. Jaga berat ideal.',
      water:'Hidrasi baik sangat penting untuk kesehatan sendi.' }
  },
  {
    id:'siamese', name:'Siamese', origin:'Thailand (dulu Siam)', tags:['short','active'], color:'#3b82f6',
    img:'img/siamese.jpg',
    desc:'Salah satu ras tertua dan paling dikenal di dunia. Pola color-point unik dengan mata biru safir.',
    char:'Tubuh ramping panjang, pola color-point, mata biru intens', lifespan:'12–20 tahun', weight:'3–5.5 kg',
    temperament:'Sangat vokal, sosial, cerdas, demanding, butuh perhatian konstan',
    care:{ grooming:'Sisir 1× seminggu. Bulu pendek halus sangat mudah dirawat.',
      exercise:'SANGAT aktif! Mainkan setiap hari minimal 30 menit.',
      health:'Rentan masalah gigi dan asma. Sikat gigi 2–3× seminggu.',
      special:'Kucing paling "cerewet"! Jangan tinggal sendirian lama.' },
    food:{ main:'Metabolisme tinggi. Protein hewani berkualitas tinggi.',
      recommended:['Wet food ayam/kalkun','Kibble high-protein lean','Camilan ikan'],
      avoid:['Makanan berlemak tinggi','Cokelat','Bawang'],
      portion:'3× sehari porsi kecil karena metabolisme cepat.',
      water:'Campurkan air ke wet food. Gunakan mangkuk keramik.' }
  },
  {
    id:'sphynx', name:'Sphynx', origin:'Ontario, Kanada', tags:['short','active'], color:'#ef4444',
    img:'img/sphynx.jpg',
    desc:'Kucing tanpa bulu yang unik dengan kulit keriput hangat. Meskipun terlihat "dingin", mereka paling hangat dan afektif.',
    char:'Tidak berbulu, kulit keriput, telinga besar, suhu tubuh tinggi', lifespan:'8–14 tahun', weight:'3.5–7 kg',
    temperament:'Sangat affectionate, ekstrovert, suka jadi pusat perhatian, akrobatik',
    care:{ grooming:'Mandi 1× SEMINGGU wajib! Kulit berminyak cepat kotor.',
      exercise:'Sangat aktif! Butuh banyak mainan.',
      health:'Jaga suhu ruangan minimal 20°C. HCM adalah risiko utama.',
      special:'Butuh sweater/baju di ruangan ber-AC.' },
    food:{ main:'Metabolisme SANGAT tinggi. Butuh kalori lebih banyak.',
      recommended:['Wet food kalori tinggi','Kibble kitten-formula','Raw diet'],
      avoid:['Diet rendah kalori','Grain-heavy','Makanan dingin dari kulkas'],
      portion:'3–4× sehari! Porsi lebih besar dari kucing biasa.',
      water:'Wet food adalah pilihan utama.' }
  },
  {
    id:'turkish-angora', name:'Turkish Angora', origin:'Ankara, Turki', tags:['long','active'], color:'#a855f7',
    img:'img/turkish_angora.jpg',
    desc:'Kucing anggun berbulu panjang halus seperti sutra dari Turki. Salah satu ras tertua dan kebanggaan nasional Turki.',
    char:'Bulu panjang seperti sutra, sering putih, mata biru/amber/odd-eyed', lifespan:'12–18 tahun', weight:'3–5 kg',
    temperament:'Playful, sangat cerdas, loyal, suka jadi bos rumah, bisa belajar trik',
    care:{ grooming:'Sisir 2–3× seminggu. Bulu halus tidak mudah kusut.',
      exercise:'Sangat aktif. Ajari trik untuk stimulasi otak.',
      health:'Monitor pendengaran — putih bermata biru sering tuli.',
      special:'Sangat cerdas — bisa membuka laci, kran, dan pintu!' },
    food:{ main:'Protein hewani berkualitas tinggi untuk menjaga bulu berkilau.',
      recommended:['Wet food salmon/tuna','Kibble coat-care','Suplemen omega-3'],
      avoid:['Makanan rendah protein','Grain berlebih','Bawang dan rempah'],
      portion:'2–3× sehari. Jaga agar tidak kurus atau terlalu gemuk.',
      water:'Gunakan mangkuk keramik atau air mancur kucing.' }
  }
];

/* ── State ── */
let activeFilter = 'all';
let searchQuery  = '';

function tagLabel(t) {
  return { long:'Bulu Panjang', short:'Bulu Pendek', active:'Aktif', calm:'Tenang' }[t] || t;
}

/* ── Filter ── */
function filterBreeds(tag, btn) {
  activeFilter = tag;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  renderCatalog();
}

/* ── Render Catalog ── */
function renderCatalog() {
  const grid = document.getElementById('breedsCatalog');
  if (!grid) return;

  const filtered = BREEDS.filter(b => {
    const matchTag    = activeFilter === 'all' || b.tags.includes(activeFilter);
    const matchSearch = !searchQuery ||
      b.name.toLowerCase().includes(searchQuery) ||
      b.origin.toLowerCase().includes(searchQuery) ||
      b.desc.toLowerCase().includes(searchQuery);
    return matchTag && matchSearch;
  });

  if (!filtered.length) {
    grid.innerHTML = `<div class="breeds-empty">
      <div class="empty-icon">🔍</div>
      <p>Tidak ada ras yang cocok dengan "<strong>${searchQuery}</strong>"</p>
    </div>`;
    const cnt = document.getElementById('breedsCount');
    if (cnt) cnt.innerHTML = '';
    return;
  }

  const cnt = document.getElementById('breedsCount');
  if (cnt) cnt.innerHTML = `Menampilkan <strong>${filtered.length}</strong> dari ${BREEDS.length} ras`;

  grid.innerHTML = filtered.map((b, i) => `
    <div class="breed-card-item" onclick="openModal('${b.id}')" style="animation-delay:${i * 0.05}s">
      <div class="bci-img">
        <img src="${b.img}" alt="${b.name}"
             onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"/>
        <div class="bci-img-fallback" style="background:${b.color}25;display:none;">
          <span style="font-size:5rem">${b.name[0]}</span>
        </div>
        <div class="bci-color-bar" style="background:linear-gradient(90deg,${b.color},${b.color}88)"></div>
        <div class="bci-overlay">
          <span>Lihat Detail →</span>
        </div>
      </div>
      <div class="bci-body">
        <div class="bci-header">
          <div>
            <h3 class="bci-name">${b.name}</h3>
            <p class="bci-origin"><span class="origin-dot" style="background:${b.color}"></span>${b.origin}</p>
          </div>
        </div>
        <p class="bci-desc">${b.desc.slice(0,95)}...</p>
        <div class="bci-stats">
          <div class="bci-stat"><span class="bci-stat-icon">⏳</span><span>${b.lifespan}</span></div>
          <div class="bci-stat"><span class="bci-stat-icon">⚖️</span><span>${b.weight}</span></div>
        </div>
        <div class="bci-tags">
          ${b.tags.map(t => `<span class="bci-tag" style="background:${b.color}18;color:${b.color};border-color:${b.color}35">${tagLabel(t)}</span>`).join('')}
        </div>
      </div>
    </div>`).join('');
}

/* ── Modal ── */
function openModal(id) {
  const b = BREEDS.find(x => x.id === id);
  if (!b) return;
  const loggedIn = isLoggedIn();

  const imgEl = document.getElementById('modalImg');
  imgEl.style.cssText = `height:220px;overflow:hidden;border-radius:20px 20px 0 0;background:${b.color}15;`;
  imgEl.innerHTML = `<img src="${b.img}" alt="${b.name}"
    style="width:100%;height:220px;object-fit:cover;object-position:center 20%;border-radius:20px 20px 0 0;display:block"
    onerror="this.style.display='none';this.parentElement.innerHTML='<div style=\\'height:220px;background:${b.color}22;display:flex;align-items:center;justify-content:center;font-size:6rem;border-radius:20px 20px 0 0\\'>${b.name[0]}</div>'"/>
    <div style="position:absolute;inset:0;background:linear-gradient(to bottom,transparent 45%,rgba(15,15,26,.85));border-radius:20px 20px 0 0;pointer-events:none"></div>
    <div style="position:absolute;bottom:16px;left:20px">
      <h2 style="font-size:1.8rem;font-weight:800;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.5)">${b.name}</h2>
      <p style="color:rgba(255,255,255,.75);font-size:.85rem">📍 ${b.origin}</p>
    </div>`;

  document.getElementById('modalTitle').textContent  = '';
  document.getElementById('modalOrigin').textContent = '';

  document.getElementById('mDesc').textContent   = b.desc;
  document.getElementById('mChar').textContent   = b.char;
  document.getElementById('mLife').textContent   = b.lifespan;
  document.getElementById('mWeight').textContent = b.weight;
  document.getElementById('mTemp').textContent   = b.temperament;

  if (loggedIn) {
    document.getElementById('careLock').style.display    = 'none';
    document.getElementById('careContent').style.display = 'block';
    document.getElementById('mGroom').textContent   = b.care.grooming;
    document.getElementById('mExer').textContent    = b.care.exercise;
    document.getElementById('mHealth').textContent  = b.care.health;
    document.getElementById('mSpecial').textContent = b.care.special;
  } else {
    document.getElementById('careLock').style.display    = 'flex';
    document.getElementById('careContent').style.display = 'none';
  }

  if (loggedIn) {
    document.getElementById('foodLock').style.display    = 'none';
    document.getElementById('foodContent').style.display = 'block';
    document.getElementById('mFoodMain').innerHTML =
      `<p class="food-main-text"><strong>🍖 Rekomendasi Utama:</strong> ${b.food.main}</p>
       <p class="food-portion"><strong>📏 Porsi:</strong> ${b.food.portion}</p>
       <p class="food-water"><strong>💧 Air:</strong> ${b.food.water}</p>`;
    document.getElementById('mFoodGrid').innerHTML =
      `<p class="food-section-title">✅ Makanan Direkomendasikan</p>
       <div class="food-chips">${b.food.recommended.map(f=>`<span class="food-chip good">${f}</span>`).join('')}</div>
       <p class="food-section-title" style="margin-top:12px">❌ Hindari</p>
       <div class="food-chips">${b.food.avoid.map(f=>`<span class="food-chip bad">${f}</span>`).join('')}</div>`;
    document.getElementById('mFoodAvoid').innerHTML = '';
  } else {
    document.getElementById('foodLock').style.display    = 'flex';
    document.getElementById('foodContent').style.display = 'none';
  }

  document.querySelectorAll('.mtab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.mtab-panel').forEach(p => p.classList.remove('active'));
  document.querySelector('.mtab').classList.add('active');
  document.getElementById('panel-info').classList.add('active');

  document.getElementById('modalOverlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  document.body.style.overflow = '';
}

function switchTab(tab, btn) {
  document.querySelectorAll('.mtab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.mtab-panel').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('panel-' + tab).classList.add('active');
}

/* ── Navbar Auth ── */
function initNavAuth() {
  const el   = document.getElementById('navAuth');
  const note = document.getElementById('heroNote');
  if (!el) return;
  const user = getUser();

  if (isLoggedIn() && user) {
    const init    = user.nama_lengkap.trim().split(/\s+/).slice(0,2).map(w=>w[0].toUpperCase()).join('');
    const isAdmin = (user.role === 'admin');
    el.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px">
        ${isAdmin ? `<a href="admin.html" class="nav-auth-btn outline" style="font-size:.78rem;padding:6px 14px;color:#fbbf24;border-color:rgba(245,158,11,.3);">Panel Admin</a>` : ''}
        <div class="nav-user-avatar">${init}</div>
        <span class="nav-user-name">${user.nama_lengkap}</span>
        <button class="nav-logout-btn" onclick="logout()">Keluar</button>
      </div>`;
    if (note) note.style.display = 'none';
  } else {
    el.innerHTML = `
      <a href="login.html" class="nav-auth-btn outline">Masuk</a>
      <a href="register.html" class="nav-auth-btn solid">Daftar</a>`;
    if (note) note.style.display = 'flex';
  }
}

async function logout() {
  const token = getToken();
  if (token) {
    try { await fetch(API+'/auth/logout',{method:'POST',headers:{'X-Auth-Token':token}}); }
    catch(_) {}
  }
  localStorage.removeItem('auth_token');
  localStorage.removeItem('auth_user');
  window.location.reload();
}

/* ── Init ── */
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

function init() {
  const si = document.getElementById('searchInput');
  if (si) {
    si.addEventListener('input', function() {
      searchQuery = this.value.toLowerCase().trim();
      renderCatalog();
    });
  }
  initNavAuth();
  renderCatalog();
}
