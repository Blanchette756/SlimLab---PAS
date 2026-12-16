import { panggilApi, ambilSesi, tampilkanNotifikasi, tandaiError, bersihkanError } from './api.js?v=20261216c';

const tabMasuk = document.getElementById('tab-masuk');
const tabDaftar = document.getElementById('tab-daftar');
const formLogin = document.getElementById('form-login');
const formDaftar = document.getElementById('form-daftar');
const notifikasi = document.getElementById('notifikasi-auth');
const tombolMasuk = document.getElementById('tombol-masuk');
const tombolDaftar = document.getElementById('tombol-daftar');

const state = { memproses: false };

function gantiTab(mode) {
    const modeMasuk = mode === 'masuk';
    tabMasuk.setAttribute('aria-selected', String(modeMasuk));
    tabDaftar.setAttribute('aria-selected', String(!modeMasuk));
    formLogin.hidden = !modeMasuk;
    formDaftar.hidden = modeMasuk;
    bersihkanError(formLogin, notifikasi);
    bersihkanError(formDaftar, notifikasi);
}

tabMasuk.addEventListener('click', () => gantiTab('masuk'));
tabDaftar.addEventListener('click', () => gantiTab('daftar'));

document.querySelectorAll('.tombol-intip-sandi').forEach((tombol) => {
    tombol.addEventListener('click', () => {
        const input = document.getElementById(tombol.dataset.target);
        if (!input) return;
        const tampil = input.type === 'password';
        input.type = tampil ? 'text' : 'password';
        tombol.textContent = tampil ? 'Sembunyikan' : 'Tampilkan';
    });
});

function pasangHapusErrorSaatKetik(form) {
    form.addEventListener('input', (peristiwa) => {
        const target = peristiwa.target;
        if (target.getAttribute('aria-invalid') === 'true') {
            target.removeAttribute('aria-invalid');
            const wadahId = target.id === 'daftar-password' ? 'error-daftar-password' : `error-${target.name}`;
            const wadah = document.getElementById(wadahId);
            if (wadah) wadah.textContent = '';
        }
    });
}

pasangHapusErrorSaatKetik(formLogin);
pasangHapusErrorSaatKetik(formDaftar);

formLogin.addEventListener('submit', async (peristiwa) => {
    peristiwa.preventDefault();
    if (state.memproses) return;

    bersihkanError(formLogin, notifikasi);
    const identitas = formLogin.identitas.value.trim();
    const password = formLogin.password.value;
    const aturan = {};

    if (!identitas) aturan.identitas = 'Email atau NPM wajib diisi';
    if (!password) aturan.password = 'Kata sandi wajib diisi';

    if (Object.keys(aturan).length > 0) {
        Object.entries(aturan).forEach(([k, v]) => tandaiError(formLogin, k, v));
        formLogin.querySelector('[aria-invalid="true"]')?.focus();
        return;
    }

    state.memproses = true;
    tombolMasuk.disabled = true;
    tombolMasuk.textContent = 'Memeriksa...';

    try {
        await panggilApi('/api/login', {
            method: 'POST',
            body: JSON.stringify({ identitas, password })
        });
        location.replace('/index.html');
    } catch (error) {
        const sisa = Object.entries(error.aturan || {}).filter(([k, v]) => !tandaiError(formLogin, k, v));
        const tambahan = sisa.map(([, v]) => v).join(' ');
        tampilkanNotifikasi(notifikasi, `${error.message}${tambahan ? `. ${tambahan}` : ''}`);
        formLogin.password.value = '';
        formLogin.password.focus();
    } finally {
        state.memproses = false;
        tombolMasuk.disabled = false;
        tombolMasuk.textContent = 'Masuk ke Sistem';
    }
});

formDaftar.addEventListener('submit', async (peristiwa) => {
    peristiwa.preventDefault();
    if (state.memproses) return;

    bersihkanError(formDaftar, notifikasi);
    const npm = formDaftar.npm_atau_nip.value.trim();
    const nama = formDaftar.nama.value.trim();
    const email = formDaftar.email.value.trim().toLowerCase();
    const password = formDaftar.password.value;
    const aturan = {};

    if (!/^[A-Za-z0-9]{4,30}$/.test(npm)) {
        aturan.npm_atau_nip = 'NPM wajib 4 sampai 30 huruf atau angka';
    }
    if (nama.length < 3) {
        aturan.nama = 'Nama lengkap minimal 3 karakter';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        aturan.email = 'Format email tidak valid';
    }
    if (password.length < 8) {
        aturan.password = 'Kata sandi minimal 8 karakter';
    }

    if (Object.keys(aturan).length > 0) {
        Object.entries(aturan).forEach(([k, v]) => {
            if (k === 'password') {
                formDaftar.password.setAttribute('aria-invalid', 'true');
                document.getElementById('error-daftar-password').textContent = v;
            } else {
                tandaiError(formDaftar, k, v);
            }
        });
        formDaftar.querySelector('[aria-invalid="true"]')?.focus();
        return;
    }

    state.memproses = true;
    tombolDaftar.disabled = true;
    tombolDaftar.textContent = 'Mendaftarkan...';

    try {
        await panggilApi('/api/daftar', {
            method: 'POST',
            body: JSON.stringify({ npm_atau_nip: npm, nama, email, password })
        });
        formDaftar.reset();
        gantiTab('masuk');
        formLogin.identitas.value = email;
        formLogin.password.value = '';
        tampilkanNotifikasi(notifikasi, 'Pendaftaran berhasil. Silakan masuk dengan akun Anda.', 'sukses');
        formLogin.password.focus();
    } catch (error) {
        const sisa = Object.entries(error.aturan || {}).filter(([k, v]) => {
            if (k === 'password') {
                formDaftar.password.setAttribute('aria-invalid', 'true');
                document.getElementById('error-daftar-password').textContent = v;
                return false;
            }
            return !tandaiError(formDaftar, k, v);
        });
        const tambahan = sisa.map(([, v]) => v).join(' ');
        tampilkanNotifikasi(notifikasi, `${error.message}${tambahan ? `. ${tambahan}` : ''}`);
    } finally {
        state.memproses = false;
        tombolDaftar.disabled = false;
        tombolDaftar.textContent = 'Daftar Akun';
    }
});

if (await ambilSesi()) {
    location.replace('/index.html');
}
