export async function panggilApi(url, opsi = {}) {
    const respon = await fetch(url, {
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            ...(opsi.headers || {})
        },
        ...opsi
    });

    let isi = null;
    try {
        isi = await respon.json();
    } catch {
        isi = null;
    }

    if (!respon.ok) {
        const galat = new Error(isi?.pesan || 'Terjadi kesalahan pada permintaan');
        galat.kode = respon.status;
        galat.aturan = isi?.aturan || {};
        throw galat;
    }

    return isi;
}

export async function ambilSesi() {
    try {
        const hasil = await panggilApi('/api/saya');
        return hasil.data || null;
    } catch {
        return null;
    }
}

export async function keluarSesi() {
    try {
        await panggilApi('/api/logout', { method: 'POST' });
    } finally {
        location.replace('/login.html');
    }
}

export function inisialNama(nama) {
    const bagian = String(nama || '').trim().split(/\s+/).filter(Boolean);
    if (bagian.length === 0) return 'SL';
    if (bagian.length === 1) return bagian[0].slice(0, 2).toUpperCase();
    return (bagian[0][0] + bagian[1][0]).toUpperCase();
}

export function labelPeran(peran) {
    const peta = {
        mahasiswa: 'Mahasiswa',
        petugas: 'Petugas Lab',
        kepala_lab: 'Kepala Lab'
    };
    return peta[peran] || 'Pengguna';
}

export function aturSidebar(pengguna) {
    const avatar = document.getElementById('sidebar-avatar');
    const nama = document.getElementById('sidebar-nama');
    const peran = document.getElementById('sidebar-peran');
    const menuLaporan = document.getElementById('menu-laporan');
    const tombolKeluar = document.getElementById('tombol-keluar');

    if (!pengguna) {
        if (avatar) avatar.textContent = 'TB';
        if (nama) nama.textContent = 'Tamu Katalog';
        if (peran) peran.textContent = 'Akses Publik';
        if (menuLaporan) menuLaporan.hidden = true;
        if (tombolKeluar) {
            tombolKeluar.textContent = 'Masuk ke Sistem';
            tombolKeluar.addEventListener('click', () => {
                location.href = '/login.html';
            });
        }
        return;
    }

    if (avatar) avatar.textContent = inisialNama(pengguna.nama);
    if (nama) nama.textContent = pengguna.nama;
    if (peran) peran.textContent = `${labelPeran(pengguna.peran)} • ${pengguna.npm_atau_nip}`;

    if (menuLaporan) {
        const bolehLaporan = pengguna.peran === 'petugas' || pengguna.peran === 'kepala_lab';
        menuLaporan.hidden = !bolehLaporan;
    }

    if (tombolKeluar) {
        tombolKeluar.textContent = 'Keluar dari Sistem';
        tombolKeluar.addEventListener('click', keluarSesi);
    }
}

export function tampilkanNotifikasi(elemen, pesan, jenis = 'error') {
    if (!elemen) return;
    elemen.textContent = pesan;
    elemen.className = `notifikasi notifikasi-${jenis}`;
    elemen.hidden = false;
}

export function tandaiError(form, namaField, pesan) {
    const input = form.querySelector(`[name="${namaField}"]`);
    const wadah = document.getElementById(`error-${namaField}`);
    if (!input || !wadah) return false;

    input.setAttribute('aria-invalid', 'true');
    wadah.textContent = pesan;
    return true;
}

export function bersihkanError(form, elemenNotif) {
    form.querySelectorAll('[aria-invalid="true"]').forEach((el) => {
        el.removeAttribute('aria-invalid');
    });
    form.querySelectorAll('.pesan-error-field').forEach((el) => {
        el.textContent = '';
    });
    if (elemenNotif) {
        elemenNotif.hidden = true;
    }
}

export function formatStatus(status) {
    const peta = {
        tersedia: { teks: 'Tersedia', kelas: 'lencana-hijau' },
        dipinjam: { teks: 'Dipinjam', kelas: 'lencana-aksen' },
        perbaikan: { teks: 'Perbaikan', kelas: 'lencana-merah' },
        menunggu: { teks: 'Menunggu', kelas: 'lencana-kuning' },
        disetujui: { teks: 'Disetujui', kelas: 'lencana-biru' },
        dikembalikan: { teks: 'Dikembalikan', kelas: 'lencana-hijau' },
        ditolak: { teks: 'Ditolak', kelas: 'lencana-merah' },
        baik: { teks: 'Baik', kelas: 'lencana-hijau' },
        rusak_ringan: { teks: 'Rusak Ringan', kelas: 'lencana-oranye' },
        rusak_berat: { teks: 'Rusak Berat', kelas: 'lencana-merah' }
    };
    return peta[status] || { teks: status, kelas: 'lencana-biru' };
}
