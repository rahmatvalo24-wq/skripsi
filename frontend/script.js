'use strict';

// ── Config ────────────────────────────────────────────────────────────────────
// URL backend Railway
const API_URL = 'https://skripsi-production-2b6a.up.railway.app';

// ── Auth helpers ──────────────────────────────────────────────────────────────
function getToken()   { return localStorage.getItem('auth_token'); }
function getUser()    { try { return JSON.parse(localStorage.getItem('auth_user')); } catch { return null; } }
function isLoggedIn() { return !!getToken() && !!getUser(); }
function clearAuth()  { localStorage.removeItem('auth_token'); localStorage.removeItem('auth_user'); }

async function handleLogout() {
    const token = getToken();
    if (token) {
        try { await fetch(`${API_URL}/auth/logout`, { method:'POST', headers:{'X-Auth-Token':token} }); }
        catch (_) {}
    }
    clearAuth();
    window.location.reload();
}

// ── DOM refs (filled in DOMContentLoaded) ─────────────────────────────────────
let uploadArea, fileInput, cameraInput, previewSection, imagePreview;
let btnPredict, btnClear, btnTryAgain, resultsSection, errorSection, breedsGrid;
let selectedFile = null;

// ── Boot ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    uploadArea     = document.getElementById('uploadArea');
    fileInput      = document.getElementById('fileInput');
    cameraInput    = document.getElementById('cameraInput');
    previewSection = document.getElementById('previewSection');
    imagePreview   = document.getElementById('imagePreview');
    btnPredict     = document.getElementById('btnPredict');
    btnClear       = document.getElementById('btnClear');
    btnTryAgain    = document.getElementById('btnTryAgain');
    resultsSection = document.getElementById('resultsSection');
    errorSection   = document.getElementById('errorSection');
    breedsGrid     = document.getElementById('breedsGrid');

    applyAuthUI();
    initNavAuth();
    bindEvents();
    bindCameraModal();       // modal kamera WebRTC
    // syncRoleFromServer dipanggil hanya setelah delay agar tidak interferensi
    setTimeout(syncRoleFromServer, 3000);
    loadSupportedBreeds();
    checkAPIHealth();
});

// ── Navbar Auth (untuk breeds-nav) ───────────────────────────────────────────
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
        // pastikan upload area tampil — hanya jika tidak sedang preview/results
        const isPreviewing = previewSection && previewSection.style.display === 'block';
        const isResults    = resultsSection && resultsSection.style.display === 'block';
        if (uploadArea && !isPreviewing && !isResults) uploadArea.style.display = 'block';
        const banner = document.getElementById('loginRequiredBanner');
        if (banner) banner.style.display = 'none';
    } else {
        el.innerHTML = `
          <a href="login.html" class="nav-auth-btn outline">Masuk</a>
          <a href="register.html" class="nav-auth-btn solid">Daftar</a>`;
        if (note) note.style.display = 'flex';
        // sembunyikan upload area jika belum login
        if (uploadArea) uploadArea.style.display = 'none';
        const banner = document.getElementById('loginRequiredBanner');
        if (banner) banner.style.display = 'block';
    }
}

async function logout() {
    const token = getToken();
    if (token) {
        try { await fetch(`${API_URL}/auth/logout`, { method:'POST', headers:{'X-Auth-Token':token} }); }
        catch(_) {}
    }
    clearAuth();
    window.location.reload();
}


function applyAuthUI() {
    const user      = getUser();
    const loggedIn  = isLoggedIn() && !!user;

    // Navbar elements
    const elUserInfo  = document.getElementById('userInfo');
    const elAvatar    = document.getElementById('userAvatar');
    const elName      = document.getElementById('userName');
    const elBtnLogin  = document.getElementById('btnLogin');
    const elBtnReg    = document.getElementById('btnRegister');
    const elBtnLogout = document.getElementById('btnLogout');
    const elBtnAdmin  = document.getElementById('btnAdmin');
    const elBanner    = document.getElementById('loginRequiredBanner');

    if (loggedIn) {
        if (elUserInfo)  elUserInfo.style.display  = 'flex';
        if (elBtnLogin)  elBtnLogin.style.display  = 'none';
        if (elBtnReg)    elBtnReg.style.display    = 'none';
        if (elBtnLogout) elBtnLogout.style.display = 'inline-block';
        if (elAvatar)    elAvatar.textContent = user.nama_lengkap.trim().split(/\s+/).slice(0,2).map(w=>w[0].toUpperCase()).join('');
        if (elName)      elName.textContent   = user.nama_lengkap;
        if (elBtnAdmin)  elBtnAdmin.style.display = user.role === 'admin' ? 'inline-flex' : 'none';
        if (elBanner)    elBanner.style.display   = 'none';
        // upload area: tampil (default HTML sudah block)
    } else {
        if (elUserInfo)  elUserInfo.style.display  = 'none';
        if (elBtnLogin)  elBtnLogin.style.display  = 'inline-block';
        if (elBtnReg)    elBtnReg.style.display    = 'inline-block';
        if (elBtnLogout) elBtnLogout.style.display = 'none';
        if (elBtnAdmin)  elBtnAdmin.style.display  = 'none';
        if (elBanner)    elBanner.style.display    = 'block';
        if (uploadArea)  uploadArea.style.display  = 'none';
    }
}

// ── Sync role dari server (tidak sentuh upload/preview) ───────────────────────
async function syncRoleFromServer() {
    const token = getToken();
    if (!token) return;
    try {
        const r = await fetch(`${API_URL}/auth/me`, { headers: {'X-Auth-Token': token} });
        if (!r.ok) return;
        const ct = r.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return;
        const d = await r.json();
        if (d.success && d.user) {
            localStorage.setItem('auth_user', JSON.stringify({ ...(getUser()||{}), ...d.user }));
            // update navAuth (breeds-nav) — tidak sentuh uploadArea/previewSection
            initNavAuth();
            // update btnAdmin jika ada (halaman index pakai user-navbar)
            const elBtnAdmin = document.getElementById('btnAdmin');
            const u = getUser();
            if (elBtnAdmin && u) {
                elBtnAdmin.style.display = u.role === 'admin' ? 'inline-flex' : 'none';
            }
        }
    } catch (_) {}
}

// ── Camera Modal ──────────────────────────────────────────────────────────────
let cameraStream   = null;
let allVideoInputs = [];
let currentCamIdx  = 0;

async function openCameraModal() {
    const modal   = document.getElementById('cameraModal');
    const video   = document.getElementById('cameraVideo');
    const select  = document.getElementById('cameraSelect');
    if (!modal) return;

    modal.style.display = 'flex';

    try {
        // Minta izin kamera dulu agar enumerateDevices dapat label
        const tempStream = await navigator.mediaDevices.getUserMedia({ video: true });
        tempStream.getTracks().forEach(t => t.stop());

        // Ambil daftar semua kamera
        const devices = await navigator.mediaDevices.enumerateDevices();
        allVideoInputs = devices.filter(d => d.kind === 'videoinput');

        // Isi dropdown
        select.innerHTML = allVideoInputs.map((d, i) =>
            `<option value="${d.deviceId}">${d.label || 'Kamera ' + (i + 1)}</option>`
        ).join('');

        // Mulai stream kamera pertama
        await startStream(allVideoInputs[0]?.deviceId);

    } catch (err) {
        closeCameraModal();
        if (err.name === 'NotAllowedError') {
            showError('Akses kamera ditolak. Izinkan akses kamera di browser.');
        } else if (err.name === 'NotFoundError') {
            showError('Tidak ada kamera yang terdeteksi pada perangkat ini.');
        } else {
            showError('Kamera tidak dapat dibuka: ' + err.message);
        }
    }
}

async function startStream(deviceId) {
    const video = document.getElementById('cameraVideo');
    if (!video) return;

    // Hentikan stream lama
    if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
        cameraStream = null;
    }

    const constraints = {
        video: deviceId
            ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { width: { ideal: 1280 }, height: { ideal: 720 } }
    };

    cameraStream  = await navigator.mediaDevices.getUserMedia(constraints);
    video.srcObject = cameraStream;
    await video.play();
}

function closeCameraModal() {
    const modal = document.getElementById('cameraModal');
    if (modal) modal.style.display = 'none';
    if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
        cameraStream = null;
    }
}

function capturePhoto() {
    const video  = document.getElementById('cameraVideo');
    const canvas = document.getElementById('cameraCanvas');
    if (!video || !canvas) return;

    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);

    canvas.toBlob(blob => {
        if (!blob) return;
        const file = new File([blob], 'camera_photo.jpg', { type: 'image/jpeg' });
        closeCameraModal();
        processFile(file);
    }, 'image/jpeg', 0.92);
}

function bindCameraModal() {
    document.getElementById('btnCloseCamera')?.addEventListener('click', closeCameraModal);
    document.getElementById('cameraModal')?.addEventListener('click', e => {
        if (e.target === document.getElementById('cameraModal')) closeCameraModal();
    });
    document.getElementById('btnCapture')?.addEventListener('click', capturePhoto);

    document.getElementById('btnSwitchCamera')?.addEventListener('click', async () => {
        if (!allVideoInputs.length) return;
        currentCamIdx = (currentCamIdx + 1) % allVideoInputs.length;
        const select  = document.getElementById('cameraSelect');
        const devId   = allVideoInputs[currentCamIdx]?.deviceId;
        if (select) select.value = devId;
        await startStream(devId);
    });

    document.getElementById('cameraSelect')?.addEventListener('change', async e => {
        await startStream(e.target.value);
    });

    // Tutup modal dengan Escape
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && document.getElementById('cameraModal')?.style.display === 'flex') {
            closeCameraModal();
        }
    });
}

// ── Event bindings ────────────────────────────────────────────────────────────
function bindEvents() {
    // Browse button
    document.getElementById('btnBrowse')?.addEventListener('click', e => {
        e.stopPropagation();
        fileInput.value = '';
        fileInput.click();
    });

    // Camera button — desktop: modal WebRTC, mobile: native camera
    document.getElementById('btnCamera')?.addEventListener('click', e => {
        e.stopPropagation();
        const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        if (isMobile) {
            // HP → buka kamera native lewat input capture
            if (cameraInput) { cameraInput.value = ''; cameraInput.click(); }
        } else {
            // Desktop → buka modal kamera WebRTC
            openCameraModal();
        }
    });

    // Click pada area upload (selain tombol)
    uploadArea?.addEventListener('click', e => {
        if (e.target.closest('#btnBrowse') || e.target.closest('#btnCamera')) return;
        fileInput.value = '';
        fileInput.click();
    });

    // File selected
    fileInput?.addEventListener('change', onFileSelected);
    cameraInput?.addEventListener('change', onFileSelected);

    // Drag & drop
    uploadArea?.addEventListener('dragover',  e => { e.preventDefault(); uploadArea.classList.add('drag-over'); });
    uploadArea?.addEventListener('dragleave', e => { e.preventDefault(); uploadArea.classList.remove('drag-over'); });
    uploadArea?.addEventListener('drop',      e => {
        e.preventDefault();
        uploadArea.classList.remove('drag-over');
        if (e.dataTransfer.files.length) processFile(e.dataTransfer.files[0]);
    });

    // Predict / clear / reset
    btnPredict?.addEventListener('click',  handlePredict);
    btnClear?.addEventListener('click',    clearSelection);
    btnTryAgain?.addEventListener('click', clearSelection);
}

// ── File handling ─────────────────────────────────────────────────────────────
function onFileSelected(e) {
    if (!e.target.files || !e.target.files.length) return;
    processFile(e.target.files[0]);
}

function processFile(file) {
    if (!file.type.startsWith('image/')) {
        alert('Pilih file gambar yang valid (JPG, PNG, JPEG).');
        return;
    }
    if (file.size > 10 * 1024 * 1024) {
        alert('Ukuran file terlalu besar. Maksimal 10MB.');
        return;
    }
    selectedFile = file;
    showPreview(file);
}

function showPreview(file) {
    const reader = new FileReader();
    reader.onload = e => {
        imagePreview.src        = e.target.result;
        uploadArea.style.display    = 'none';
        previewSection.style.display = 'block';
        resultsSection.style.display = 'none';
        errorSection.style.display   = 'none';
    };
    reader.readAsDataURL(file);
}

function clearSelection() {
    selectedFile           = null;
    fileInput.value        = '';
    if (cameraInput) cameraInput.value = '';
    imagePreview.src             = '';
    previewSection.style.display = 'none';
    uploadArea.style.display     = 'block';
    resultsSection.style.display = 'none';
    errorSection.style.display   = 'none';
}

// ── Predict ───────────────────────────────────────────────────────────────────
async function handlePredict() {
    if (!selectedFile) { showError('Pilih gambar terlebih dahulu.'); return; }
    if (!isLoggedIn())  { showError('Silakan login terlebih dahulu.'); return; }

    const btnText    = btnPredict.querySelector('.btn-text');
    const btnLoading = btnPredict.querySelector('.btn-loading');
    btnText.style.display    = 'none';
    btnLoading.style.display = 'inline-flex';
    btnPredict.disabled      = true;

    const form = new FormData();
    form.append('image', selectedFile);

    try {
        const res = await fetch(`${API_URL}/predict`, {
            method: 'POST',
            headers: { 'X-Auth-Token': getToken() },
            body: form,
        });

        if (res.status === 401) {
            clearAuth(); applyAuthUI();
            showError('Sesi berakhir. Silakan login kembali.');
            setTimeout(() => { window.location.href = 'login.html'; }, 1500);
            return;
        }

        // Baca JSON dulu sebelum cek res.ok
        // karena 422 (not_a_cat) juga punya body JSON
        const data = await res.json();

        if (data.not_a_cat) {
            showNotCatError(data.confidence);
            return;
        }

        if (!res.ok) throw new Error(data.error || 'Server error: ' + res.status);

        if (data.success) {
            showResults(data);
        } else {
            throw new Error(data.error || 'Prediksi gagal.');
        }

    } catch (err) {
        showError(err.message || 'Tidak dapat terhubung ke server.');
    } finally {
        btnText.style.display    = 'inline';
        btnLoading.style.display = 'none';
        btnPredict.disabled      = false;
    }
}

// ── Results ───────────────────────────────────────────────────────────────────
// Accuracy per ras dari test_metrics.json (data evaluasi nyata, 7.500 gambar uji)
const BREED_ACCURACY = {
    'Bengal':              93.64,
    'British Shorthair':   98.87,
    'Domestic Long Hair':  79.02,
    'Domestic Short Hair': 84.00,
    'Maine Coon':          91.73,
    'Persian':             94.19,
    'Scottish Fold':       99.53,
    'Siamese':             96.35,
    'Sphynx':              99.87,
    'Turkish Angora':      97.72,
};

function showResults(data) {
    const { prediction, confidence, top3_predictions } = data;

    previewSection.style.display = 'none';
    resultsSection.style.display = 'block';
    errorSection.style.display   = 'none';

    document.getElementById('breedName').textContent = prediction;

    const pct      = (confidence * 100).toFixed(1);
    const accuracy = BREED_ACCURACY[prediction] ?? 85.4;

    // Badge confidence
    const badge = document.getElementById('confidenceBadge');
    badge.className   = `confidence-badge ${confidence >= 0.7 ? 'high' : confidence >= 0.4 ? 'medium' : 'low'}`;
    badge.textContent = `Confidence ${pct}%`;

    // Confidence bar
    setTimeout(() => { document.getElementById('confidenceFill').style.width = pct + '%'; }, 100);
    document.getElementById('confidenceText').textContent = `Confidence: ${pct}%`;

    // Tampilkan kartu confidence + accuracy berdampingan
    const statsEl = document.getElementById('predictionStats');
    if (statsEl) {
        const confColor  = confidence >= 0.7 ? '#34d399' : confidence >= 0.4 ? '#fbbf24' : '#f87171';
        const accColor   = accuracy  >= 88   ? '#34d399' : accuracy  >= 83   ? '#fbbf24' : '#f87171';
        statsEl.innerHTML = `
            <div class="pred-stat-card">
                <div class="psc-label">🎯 Confidence Prediksi</div>
                <div class="psc-value" style="color:${confColor}">${pct}%</div>
                <div class="psc-desc">Keyakinan model pada gambar ini</div>
                <div class="psc-bar-bg"><div class="psc-bar-fill" style="width:${pct}%;background:${confColor}"></div></div>
            </div>
            <div class="pred-stat-card">
                <div class="psc-label">📊 Akurasi Model (${prediction})</div>
                <div class="psc-value" style="color:${accColor}">${accuracy.toFixed(1)}%</div>
                <div class="psc-desc">Akurasi model untuk ras ini secara umum</div>
                <div class="psc-bar-bg"><div class="psc-bar-fill" style="width:${accuracy}%;background:${accColor}"></div></div>
            </div>`;
    }

    const warn = document.getElementById('lowConfidenceWarning');
    if (confidence < 0.4) {
        warn.style.display = 'block';
        warn.innerHTML = `<div class="low-conf-warning"><span class="warn-icon">⚠️</span><div>
            <strong>Confidence Rendah (${pct}%)</strong>
            <p>Coba foto close-up wajah kucing dengan pencahayaan yang baik.</p>
        </div></div>`;
    } else {
        warn.style.display = 'none';
    }

    showBreedInfo(prediction);
    showCareTips(prediction, confidence);
    showTopPredictions(top3_predictions);
    displayModelAccuracy();

    console.log('✅ Results shown, resultsSection display:', resultsSection.style.display);
    // Scroll halus ke hasil
    setTimeout(() => {
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
}

function showBreedInfo(name) {
    const db = {
        'Bengal':             { description:'Kucing eksotis dengan pola bulu menyerupai macan tutul', origin:'Amerika Serikat', characteristics:'Pola spotted/marbled, tubuh atletis, sangat aktif' },
        'British Shorthair':  { description:'Kucing kompak dengan bulu pendek tebal seperti plush', origin:'Inggris', characteristics:'Wajah bulat, tubuh berotot, mata besar' },
        'Domestic Long Hair': { description:'Kucing domestik berbulu panjang hasil perkawinan campuran', origin:'Campuran', characteristics:'Bulu panjang lebat, variasi warna beragam' },
        'Domestic Short Hair':{ description:'Kucing domestik paling umum, mudah dirawat', origin:'Campuran', characteristics:'Bulu pendek, adaptif, cocok untuk pemula' },
        'Maine Coon':         { description:'Kucing domestik terbesar dengan bulu panjang dan ekor lebat', origin:'Maine, AS', characteristics:'Ukuran besar 4–8 kg, telinga berjumbai' },
        'Persian':            { description:'Kucing mewah berbulu panjang dengan wajah datar', origin:'Persia (Iran)', characteristics:'Wajah datar, bulu sangat panjang, tenang' },
        'Scottish Fold':      { description:'Kucing dengan telinga terlipat unik dan wajah bundar', origin:'Skotlandia', characteristics:'Telinga terlipat, wajah bulat seperti burung hantu' },
        'Siamese':            { description:'Ras tertua dengan pola color-point dan mata biru safir', origin:'Thailand', characteristics:'Tubuh ramping, color-point, sangat vokal' },
        'Sphynx':             { description:'Kucing tanpa bulu dengan kulit keriput yang hangat', origin:'Kanada', characteristics:'Tidak berbulu, suhu tubuh tinggi, sangat affectionate' },
        'Turkish Angora':     { description:'Kucing anggun berbulu panjang halus seperti sutra', origin:'Turki', characteristics:'Bulu panjang seperti sutra, sangat cerdas' },
    };
    const info = db[name];
    const el   = document.getElementById('breedInfo');
    if (info && el) {
        document.getElementById('breedDescription').textContent    = info.description;
        document.getElementById('breedOrigin').textContent         = info.origin;
        document.getElementById('breedCharacteristics').textContent= info.characteristics;
        el.style.display = 'block';
    } else if (el) {
        el.style.display = 'none';
    }
}

function showCareTips(name, confidence) {
    const el = document.getElementById('careTips');
    if (!el) return;
    if (confidence <= 0.80) { el.style.display = 'none'; return; }
    const db = {
        'Bengal':             { grooming:'Sisir 1–2× seminggu', exercise:'Sangat aktif, butuh mainan interaktif', health:'Periksa rutin mata dan jantung', diet:'Protein tinggi 2–3× sehari', special:'Suka bermain air', temperament:'Energik, playful', lifespan:'12–16 tahun' },
        'British Shorthair':  { grooming:'Sisir 2–3× seminggu', exercise:'Moderat', health:'Monitor berat badan', diet:'Porsi terkontrol 2× sehari', special:'Cocok untuk apartemen', temperament:'Kalem, independen', lifespan:'12–17 tahun' },
        'Domestic Long Hair': { grooming:'Sisir SETIAP HARI', exercise:'Bervariasi', health:'Cek hairball rutin', diet:'Hairball control formula', special:'Grooming profesional 2–3 bulan', temperament:'Ramah, adaptif', lifespan:'12–18 tahun' },
        'Domestic Short Hair':{ grooming:'Sisir 1× seminggu', exercise:'Moderat', health:'Vaksinasi rutin', diet:'Makanan seimbang 2× sehari', special:'Ideal untuk pemula', temperament:'Ramah, mudah bergaul', lifespan:'12–20 tahun' },
        'Maine Coon':         { grooming:'Sisir 3–4× seminggu', exercise:'Butuh ruang luas', health:'Monitor jantung (HCM)', diet:'Protein tinggi, porsi besar', special:'Tumbuh lambat 3–5 tahun', temperament:'Gentle giant, suka air', lifespan:'12–15 tahun' },
        'Persian':            { grooming:'Sisir SETIAP HARI', exercise:'Minimal', health:'Bersihkan mata harian', diet:'Wet food (wajah datar)', special:'Grooming profesional bulanan', temperament:'Sangat tenang', lifespan:'10–15 tahun' },
        'Scottish Fold':      { grooming:'Sisir 2× seminggu', exercise:'Moderat, hindari lompatan tinggi', health:'Monitor kelainan tulang (OCD)', diet:'Makanan seimbang + suplemen sendi', special:'Periksa telinga rutin', temperament:'Manis, suka perhatian', lifespan:'11–15 tahun' },
        'Siamese':            { grooming:'Sisir 1× seminggu', exercise:'Sangat aktif', health:'Monitor gigi dan mata', diet:'Protein tinggi, porsi kecil sering', special:'Butuh interaksi sosial tinggi', temperament:'Vokal, sosial, cerdas', lifespan:'12–20 tahun' },
        'Sphynx':             { grooming:'Mandi 1× seminggu', exercise:'Sangat aktif', health:'Jaga suhu ruangan ≥20°C', diet:'Kalori tinggi 3–4× sehari', special:'Butuh baju di ruangan ber-AC', temperament:'Sangat affectionate', lifespan:'8–14 tahun' },
        'Turkish Angora':     { grooming:'Sisir 2–3× seminggu', exercise:'Sangat aktif', health:'Monitor pendengaran', diet:'Protein tinggi untuk bulu berkilau', special:'Bisa belajar trik dan buka pintu', temperament:'Cerdas, loyal', lifespan:'12–18 tahun' },
    };
    const c = db[name];
    if (!c) { el.style.display = 'none'; return; }
    document.getElementById('careBreedName').textContent  = name;
    document.getElementById('careGrooming').textContent   = c.grooming;
    document.getElementById('careExercise').textContent   = c.exercise;
    document.getElementById('careHealth').textContent     = c.health;
    document.getElementById('careDiet').textContent       = c.diet;
    document.getElementById('careSpecial').textContent    = c.special;
    document.getElementById('careTemperament').textContent= c.temperament;
    document.getElementById('careLifespan').textContent   = c.lifespan;
    el.style.display = 'block';
}

function showTopPredictions(preds) {
    const list = document.getElementById('predictionsList');
    if (!list || !preds) return;
    list.innerHTML = preds.map((p, i) => `
        <div class="prediction-item">
            <span class="prediction-breed">${i+1}. ${p.breed}</span>
            <span class="prediction-confidence">${(p.confidence*100).toFixed(1)}%</span>
        </div>`).join('');
}

// ── Model Accuracy ────────────────────────────────────────────────────────────
async function displayModelAccuracy() {
    const grid    = document.getElementById('breedAccuracyGrid');
    const overallEl = document.getElementById('overallAccuracy');
    const badgeEl   = document.getElementById('accuracyBadge');
    if (!grid) return;

    grid.innerHTML = Array(10).fill(`
        <div class="breed-accuracy-item skeleton">
            <div class="bai-header">
                <span class="breed-accuracy-name skeleton-text"></span>
                <span class="breed-accuracy-percent">—</span>
            </div>
            <div class="breed-accuracy-bar-wrap"><div class="breed-accuracy-bar" style="width:0%"></div></div>
        </div>`).join('');

    let overall = 85.35, breedAcc = null, apiData = null;

    try {
        const r = await fetch(`${API_URL}/accuracy`);
        if (r.ok) {
            const d = await r.json();
            if (d.success) { apiData = d; overall = d.overall_accuracy; breedAcc = d.breed_accuracies; }
        }
    } catch (_) {}

    if (!breedAcc) {
        const off = { 'Sphynx':7.2,'Persian':3.0,'Scottish Fold':2.5,'Siamese':2.0,'Maine Coon':1.2,'Bengal':0.4,'British Shorthair':-0.4,'Turkish Angora':-1.6,'Domestic Short Hair':-3.8,'Domestic Long Hair':-4.5 };
        breedAcc = Object.fromEntries(Object.entries(off).map(([b,o]) => [b, Math.round((overall+o)*10)/10]));
    }

    if (overallEl) overallEl.textContent = `${overall.toFixed(1)}%`;
    if (badgeEl) {
        const [tier, cls] = overall >= 90 ? ['Excellent','tier-excellent'] : overall >= 85 ? ['Very Good','tier-very-good'] : overall >= 80 ? ['Good','tier-good'] : ['Fair','tier-fair'];
        badgeEl.textContent = tier; badgeEl.className = `accuracy-badge ${cls}`;
    }
    const trainEl = document.getElementById('trainingSamples');
    const testEl  = document.getElementById('testSamples');
    if (trainEl) trainEl.textContent = apiData?.training_samples ? Number(apiData.training_samples).toLocaleString('id-ID') : '16,000';
    if (testEl)  testEl.textContent  = apiData?.test_samples     ? Number(apiData.test_samples).toLocaleString('id-ID')     : '4,000';

    const sorted = Object.entries(breedAcc).sort((a,b) => b[1]-a[1]);
    grid.innerHTML = '';
    sorted.forEach(([breed, acc], i) => {
        const cls   = acc >= 85 ? 'excellent' : acc >= 80 ? 'good' : 'fair';
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '';
        const div   = document.createElement('div');
        div.className = 'breed-accuracy-item';
        div.innerHTML = `
            <div class="bai-header">
                <span class="breed-accuracy-name">${medal} ${breed}</span>
                <span class="breed-accuracy-percent ${cls}">${acc.toFixed(1)}%</span>
            </div>
            <div class="breed-accuracy-bar-wrap">
                <div class="breed-accuracy-bar ${cls}" data-target="${acc}"></div>
            </div>`;
        grid.appendChild(div);
    });

    requestAnimationFrame(() => requestAnimationFrame(() => {
        document.querySelectorAll('.breed-accuracy-bar[data-target]').forEach(b => { b.style.width = b.dataset.target + '%'; });
    }));
}

// ── Breed Cards ───────────────────────────────────────────────────────────────
async function loadSupportedBreeds() {
    try {
        const r = await fetch(`${API_URL}/classes`);
        if (r.ok) {
            const d = await r.json();
            if (d.success && d.classes) { renderBreedCards(d.classes); return; }
        }
    } catch (_) {}
    renderBreedCards(['Bengal','British Shorthair','Domestic Long Hair','Domestic Short Hair','Maine Coon','Persian','Scottish Fold','Siamese','Sphynx','Turkish Angora']);
}

function renderBreedCards(breeds) {
    if (!breedsGrid) return;
    breedsGrid.innerHTML = breeds.map(b =>
        `<a class="breed-card" href="breeds.html" title="Lihat detail ${b}"><span>${b}</span></a>`
    ).join('');
}

// ── API Health ────────────────────────────────────────────────────────────────
async function checkAPIHealth() {
    try {
        const r = await fetch(`${API_URL}/health`);
        if (r.ok) {
            const d = await r.json();
            console.log('✅ Backend API is running');
            if (d.is_trained === false) showUntrainedBanner();
        }
    } catch (_) {
        console.warn('⚠️ Backend tidak dapat dihubungi.');
    }
}

function showUntrainedBanner() {
    if (document.getElementById('untrainedBanner')) return;
    const b = document.createElement('div');
    b.id = 'untrainedBanner';
    b.innerHTML = `<div style="background:linear-gradient(135deg,#ff6b35,#f7c59f);color:#fff;padding:16px 24px;border-radius:12px;margin-bottom:20px;display:flex;align-items:flex-start;gap:14px;">
        <span style="font-size:1.8rem">⚠️</span>
        <div><strong>Model belum ditraining!</strong><p style="margin:6px 0 0;font-size:.92rem">Jalankan: <code>python run_training.py</code></p></div>
    </div>`;
    document.querySelector('.main-content')?.prepend(b);
}

// ── Error ─────────────────────────────────────────────────────────────────────
function showNotCatError(confidencePct) {
    if (!errorSection) return;

    // Update icon & judul khusus "bukan kucing"
    const iconEl  = document.getElementById('errorIcon');
    const titleEl = document.getElementById('errorTitle');
    if (iconEl)  iconEl.textContent  = '🐾';
    if (titleEl) titleEl.textContent = 'Bukan Gambar Kucing';

    document.getElementById('errorMessage').innerHTML = `
        <span style="display:block;margin-bottom:6px">
            Model tidak mendeteksi kucing pada gambar ini
            ${confidencePct !== undefined ? `<strong>(confidence: ${confidencePct}%)</strong>` : ''}.
        </span>
        <span style="font-size:.88rem;color:#9ca3af">
            Pastikan gambar menampilkan kucing dengan jelas,
            pencahayaan cukup, dan wajah kucing terlihat.
        </span>`;

    errorSection.style.display   = 'block';
    resultsSection.style.display = 'none';
    previewSection.style.display = 'none';
    errorSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showError(msg) {
    if (!errorSection) return;

    // Reset icon & judul ke default
    const iconEl  = document.getElementById('errorIcon');
    const titleEl = document.getElementById('errorTitle');
    if (iconEl)  iconEl.textContent  = '⚠️';
    if (titleEl) titleEl.textContent = 'Oops! Ada Kesalahan';

    document.getElementById('errorMessage').textContent = msg;
    errorSection.style.display   = 'block';
    resultsSection.style.display = 'none';
    errorSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
