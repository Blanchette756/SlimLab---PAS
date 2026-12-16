import {
    panggilApi,
    ambilSesi,
    aturSidebar,
    tampilkanNotifikasi,
    tandaiError,
    bersihkanError,
    formatStatus
} from './api.js?v=20261216d';

const inputCari = document.getElementById('input-cari');
const tabFilterLokasi = document.getElementById('tab-filter-lokasi');
const filterStatus = document.getElementById('filter-status');
const statusMuat = document.getElementById('status-muat-alat');
const statusKosong = document.getElementById('status-kosong-alat');
const wadahKartu = document.getElementById('wadah-tabel-alat');
const footerTabel = document.getElementById('footer-tabel-alat');
const notifikasiAlat = document.getElementById('notifikasi-alat');

const skorKesiapan = document.getElementById('skor-kesiapan');
const lencanaKesiapan = document.getElementById('lencana-kesiapan');
const barKesiapan = document.getElementById('bar-kesiapan');
const metrikJenis = document.getElementById('metrik-jenis');
const metrikTersedia = document.getElementById('metrik-tersedia');
const metrikPerbaikan = document.getElementById('metrik-perbaikan');

const railKapasitas = document.getElementById('rail-kapasitas');
const railBarKapasitas = document.getElementById('rail-bar-kapasitas');
const railBulan = document.getElementById('rail-bulan');
const railKalender = document.getElementById('rail-kalender');
const judulAktivitasRail = document.getElementById('judul-aktivitas-rail');
const tombolResetJadwal = document.getElementById('tombol-reset-jadwal');
const railAktivitas = document.getElementById('rail-aktivitas');

const tombolBukaTambah = document.getElementById('tombol-buka-tambah');
const dialogTambah = document.getElementById('dialog-tambah-alat');
const judulDialogTambah = document.getElementById('judul-dialog-tambah');
const formAlatId = document.getElementById('form-alat-id');
const formTambah = document.getElementById('form-tambah-alat');
const notifTambah = document.getElementById('notif-dialog-tambah');
const tombolSimpanAlat = document.getElementById('tombol-simpan-alat');

const dialogStatus = document.getElementById('dialog-ubah-status');
const formStatus = document.getElementById('form-ubah-status');
const notifStatus = document.getElementById('notif-dialog-status');
const labelAlatDipilih = document.getElementById('label-alat-dipilih');
const tombolSimpanStatus = document.getElementById('tombol-simpan-status');

let penggunaAktif = null;
let lokasiAktif = '';
let jedaCari = null;
let daftarPeminjamanRail = [];
let tanggalDipilih = '';

function formatIsoLokal(tgl) {
    const thn = tgl.getFullYear();
    const bln = String(tgl.getMonth() + 1).padStart(2, '0');
    const hr = String(tgl.getDate()).padStart(2, '0');
    return `${thn}-${bln}-${hr}`;
}

function pinjamanPadaTanggal(isoTanggal) {
    return daftarPeminjamanRail.filter((item) => {
        if (item.status === 'ditolak') return false;
        return item.tanggal_pinjam <= isoTanggal && isoTanggal <= item.tanggal_kembali;
    });
}

function buatLencana(status, kondisi) {
    const infoStatus = formatStatus(status);
    const infoKondisi = formatStatus(kondisi);
    const span = document.createElement('span');
    span.className = `lencana ${infoStatus.kelas}`;
    const titik = document.createElement('span');
    titik.className = 'titik-status';
    titik.setAttribute('aria-hidden', 'true');
    const teks = document.createElement('span');
    teks.textContent = `${infoStatus.teks} • ${infoKondisi.teks}`;
    span.append(titik, teks);
    return span;
}

function renderAktivitasRail() {
    railAktivitas.textContent = '';

    let sumber = daftarPeminjamanRail.slice(0, 3);
    if (tanggalDipilih) {
        sumber = pinjamanPadaTanggal(tanggalDipilih);
        judulAktivitasRail.textContent = `Jadwal ${tanggalDipilih}`;
        tombolResetJadwal.hidden = false;
    } else {
        judulAktivitasRail.textContent = 'Aktivitas Peminjaman Terbaru';
        tombolResetJadwal.hidden = true;
    }

    if (sumber.length === 0) {
        const li = document.createElement('li');
        const span = document.createElement('span');
        span.textContent = tanggalDipilih
            ? 'Tidak ada jadwal peminjaman pada tanggal ini.'
            : 'Belum ada aktivitas peminjaman tercatat.';
        li.appendChild(span);
        railAktivitas.appendChild(li);
        return;
    }

    for (const item of sumber) {
        const li = document.createElement('li');
        const judul = document.createElement('strong');
        judul.textContent = `${item.nama_alat} (${item.jumlah} unit)`;
        const info = document.createElement('span');
        const label = formatStatus(item.status).teks;
        info.textContent = `${label} • ${item.nama_peminjam} • ${item.tanggal_pinjam} s/d ${item.tanggal_kembali}`;
        li.append(judul, info);
        railAktivitas.appendChild(li);
    }
}

function renderKalenderMingguIni() {
    const sekarang = new Date();
    const hariIniIso = formatIsoLokal(sekarang);
    const namaHari = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    railBulan.textContent = `Jadwal Minggu Ini • ${sekarang.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}`;
    railKalender.textContent = '';

    const hariMinggu = sekarang.getDay();
    const selisihSenin = hariMinggu === 0 ? -6 : 1 - hariMinggu;
    const senin = new Date(sekarang);
    senin.setDate(sekarang.getDate() + selisihSenin);

    for (let i = 0; i < 7; i += 1) {
        const tgl = new Date(senin);
        tgl.setDate(senin.getDate() + i);
        const iso = formatIsoLokal(tgl);
        const adaJadwal = pinjamanPadaTanggal(iso).length > 0;

        const li = document.createElement('li');
        const tombol = document.createElement('button');
        tombol.type = 'button';
        tombol.className = 'tombol-hari';
        if (iso === hariIniIso) tombol.classList.add('hari-ini');
        if (adaJadwal) tombol.classList.add('ada-jadwal');
        if (tanggalDipilih === iso) tombol.classList.add('dipilih');

        const spanHari = document.createElement('span');
        spanHari.textContent = namaHari[tgl.getDay()];
        const strongTgl = document.createElement('strong');
        strongTgl.textContent = String(tgl.getDate());
        const titik = document.createElement('span');
        titik.className = 'titik-jadwal';
        titik.setAttribute('aria-hidden', 'true');

        tombol.addEventListener('click', () => {
            tanggalDipilih = tanggalDipilih === iso ? '' : iso;
            renderKalenderMingguIni();
            renderAktivitasRail();
        });

        tombol.append(spanHari, strongTgl, titik);
        li.appendChild(tombol);
        railKalender.appendChild(li);
    }
}

async function muatAktivitasRail() {
    try {
        const hasil = await panggilApi('/api/peminjaman');
        daftarPeminjamanRail = hasil.data || [];
    } catch {
        daftarPeminjamanRail = [];
    }
    renderKalenderMingguIni();
    renderAktivitasRail();
}

function perbaruiTabLokasi(daftar) {
    if (!daftar) return;
    const ada = new Set(Array.from(tabFilterLokasi.querySelectorAll('button')).map((b) => b.dataset.lokasi || ''));
    for (const alat of daftar) {
        if (alat.lokasi_lab && !ada.has(alat.lokasi_lab)) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tombol-filter-tab';
            btn.dataset.lokasi = alat.lokasi_lab;
            btn.setAttribute('aria-pressed', String(lokasiAktif === alat.lokasi_lab));
            btn.textContent = alat.lokasi_lab;
            tabFilterLokasi.appendChild(btn);
            ada.add(alat.lokasi_lab);
        }
    }
}

function bukaDialogUbahStatus(alat) {
    bersihkanError(formStatus, notifStatus);
    formStatus.id.value = alat.id;
    formStatus.kondisi.value = alat.kondisi;
    formStatus.status.value = alat.status;
    labelAlatDipilih.textContent = `${alat.nama} (${alat.lokasi_lab})`;
    dialogStatus.showModal();
}

function bukaDialogEditAlat(alat) {
    formTambah.reset();
    bersihkanError(formTambah, notifTambah);
    judulDialogTambah.textContent = 'Edit Alat Laboratorium';
    formAlatId.value = String(alat.id);
    formTambah.kode.value = alat.kode;
    formTambah.nama.value = alat.nama;
    formTambah.kategori.value = alat.kategori;
    formTambah.lokasi_lab.value = alat.lokasi_lab;
    formTambah.stok_total.value = String(alat.stok_total);
    formTambah.kondisi.value = alat.kondisi;
    formTambah.status.value = alat.status;
    dialogTambah.showModal();
}

async function hapusAlat(alat) {
    if (!confirm(`Hapus alat ${alat.nama} secara permanen?`)) return;
    notifikasiAlat.hidden = true;
    try {
        const hasil = await panggilApi(`/api/alat/${alat.id}`, { method: 'DELETE' });
        tampilkanNotifikasi(notifikasiAlat, hasil.pesan, 'sukses');
        await muatAlat();
    } catch (error) {
        tampilkanNotifikasi(notifikasiAlat, error.message);
    }
}

function renderRingkasan(ringkasan) {
    const tersedia = Number(ringkasan.unit_tersedia ?? 0);
    const totalStok = Number(ringkasan.total_stok ?? tersedia);
    const perbaikan = Number(ringkasan.dalam_perbaikan ?? 0);
    const totalJenis = Number(ringkasan.total_jenis ?? 0);
    const persen = totalStok > 0 ? Math.round((tersedia / totalStok) * 100) : 0;

    skorKesiapan.textContent = `${persen}%`;
    barKesiapan.value = persen;
    lencanaKesiapan.className = persen >= 70 ? 'pil-status-lime' : 'pil-status-merah';
    lencanaKesiapan.lastElementChild.textContent = persen >= 70 ? 'Optimal' : 'Stok Terbatas';

    metrikTersedia.textContent = '';
    const kecilTotal = document.createElement('small');
    kecilTotal.textContent = ` / ${totalStok} unit`;
    metrikTersedia.append(document.createTextNode(String(tersedia)), kecilTotal);

    metrikJenis.textContent = '';
    const kecilJenis = document.createElement('small');
    kecilJenis.textContent = ' jenis';
    metrikJenis.append(document.createTextNode(String(totalJenis)), kecilJenis);

    metrikPerbaikan.textContent = `${perbaikan} dalam perbaikan`;

    railKapasitas.textContent = '';
    const railKecil = document.createElement('small');
    railKecil.textContent = ` / ${totalStok} unit`;
    railKapasitas.append(document.createTextNode(String(tersedia)), railKecil);
    railBarKapasitas.value = persen;
}

function renderKartuAlat(daftar, ringkasan) {
    perbaruiTabLokasi(daftar);
    renderRingkasan(ringkasan);

    wadahKartu.textContent = '';

    if (!daftar || daftar.length === 0) {
        wadahKartu.hidden = true;
        statusKosong.hidden = false;
        footerTabel.textContent = 'Menampilkan 0 alat laboratorium';
        return;
    }

    statusKosong.hidden = true;
    wadahKartu.hidden = false;

    const adalahPetugas = penggunaAktif && ['admin', 'petugas', 'kepala_lab'].includes(penggunaAktif.peran);
    const adalahAdmin = penggunaAktif && penggunaAktif.peran === 'admin';

    for (const alat of daftar) {
        const kartu = document.createElement('article');
        kartu.className = 'kartu-alat';

        const atas = document.createElement('header');
        atas.className = 'atas-kartu-alat';

        const kategori = document.createElement('span');
        kategori.className = 'tag-kode-alat';
        kategori.textContent = alat.kategori;

        const lokasi = document.createElement('span');
        lokasi.className = 'tag-lokasi-alat';
        lokasi.textContent = alat.lokasi_lab;

        atas.append(kategori, lokasi);

        const judul = document.createElement('h3');
        judul.textContent = alat.nama;

        const statusWrap = document.createElement('section');
        statusWrap.appendChild(buatLencana(alat.status, alat.kondisi));

        const rasio = Number(alat.stok_total) > 0
            ? Math.round((Number(alat.stok_tersedia) / Number(alat.stok_total)) * 100)
            : 0;
        const progres = document.createElement('progress');
        progres.max = 100;
        progres.value = rasio;
        progres.className = alat.status === 'perbaikan'
            ? 'progres-bento progres-kecil progres-merah'
            : 'progres-bento progres-kecil progres-lime';

        const bawah = document.createElement('footer');
        bawah.className = 'bawah-kartu-alat';

        const stok = document.createElement('span');
        stok.className = 'angka-stok-kartu';
        const stokSmall = document.createElement('small');
        stokSmall.textContent = ` / ${alat.stok_total} unit`;
        stok.append(document.createTextNode(String(alat.stok_tersedia)), stokSmall);

        const aksi = document.createElement('section');
        aksi.className = 'aksi-tabel';

        if (!adalahAdmin) {
            if (alat.status !== 'perbaikan' && Number(alat.stok_tersedia) > 0) {
                const tautan = document.createElement('a');
                tautan.className = 'tombol-utama tombol-kecil';
                tautan.href = `/peminjaman.html?alat_id=${alat.id}`;
                tautan.textContent = 'Ajukan Pinjam';
                aksi.appendChild(tautan);
            } else {
                const nonaktif = document.createElement('button');
                nonaktif.type = 'button';
                nonaktif.className = 'tombol-sekunder tombol-kecil';
                nonaktif.disabled = true;
                nonaktif.textContent = 'Tidak Tersedia';
                aksi.appendChild(nonaktif);
            }
        }

        if (adalahPetugas) {
            const tombolEdit = document.createElement('button');
            tombolEdit.type = 'button';
            tombolEdit.className = 'tombol-sekunder tombol-kecil';
            tombolEdit.textContent = 'Edit';
            tombolEdit.addEventListener('click', () => bukaDialogEditAlat(alat));

            const tombolStatus = document.createElement('button');
            tombolStatus.type = 'button';
            tombolStatus.className = 'tombol-sekunder tombol-kecil';
            tombolStatus.textContent = 'Status';
            tombolStatus.addEventListener('click', () => bukaDialogUbahStatus(alat));

            const tombolHapus = document.createElement('button');
            tombolHapus.type = 'button';
            tombolHapus.className = 'tombol-bahaya tombol-kecil';
            tombolHapus.textContent = 'Hapus';
            tombolHapus.addEventListener('click', () => hapusAlat(alat));

            aksi.append(tombolEdit, tombolStatus, tombolHapus);
        }

        bawah.append(stok, aksi);
        kartu.append(atas, judul, statusWrap, progres, bawah);
        wadahKartu.appendChild(kartu);
    }

    footerTabel.textContent = `Menampilkan ${daftar.length} dari ${ringkasan.total_jenis ?? daftar.length} alat laboratorium`;
}

async function muatAlat() {
    statusMuat.hidden = false;
    statusKosong.hidden = true;
    wadahKartu.hidden = true;
    notifikasiAlat.hidden = true;

    const query = new URLSearchParams();
    if (inputCari.value.trim()) query.set('cari', inputCari.value.trim());
    if (lokasiAktif) query.set('lokasi', lokasiAktif);
    if (filterStatus.value) query.set('status', filterStatus.value);

    try {
        const hasil = await panggilApi(`/api/alat?${query.toString()}`);
        statusMuat.hidden = true;
        renderKartuAlat(hasil.data.daftar, hasil.data.ringkasan);
    } catch (error) {
        statusMuat.hidden = true;
        tampilkanNotifikasi(notifikasiAlat, error.message || 'Gagal memuat daftar alat');
    }
}

document.getElementById('form-filter-alat').addEventListener('submit', (e) => {
    e.preventDefault();
    muatAlat();
});

inputCari.addEventListener('input', () => {
    clearTimeout(jedaCari);
    jedaCari = setTimeout(muatAlat, 250);
});

tabFilterLokasi.addEventListener('click', (peristiwa) => {
    const tombol = peristiwa.target.closest('button[data-lokasi]');
    if (!tombol) return;
    tabFilterLokasi.querySelectorAll('button').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === tombol));
    });
    lokasiAktif = tombol.dataset.lokasi || '';
    muatAlat();
});

filterStatus.addEventListener('change', muatAlat);

tombolResetJadwal.addEventListener('click', () => {
    tanggalDipilih = '';
    renderKalenderMingguIni();
    renderAktivitasRail();
});

tombolBukaTambah.addEventListener('click', () => {
    formTambah.reset();
    bersihkanError(formTambah, notifTambah);
    judulDialogTambah.textContent = 'Tambah Alat Laboratorium';
    formAlatId.value = '';
    formTambah.kode.value = '';
    dialogTambah.showModal();
});

document.getElementById('tutup-dialog-tambah').addEventListener('click', () => dialogTambah.close());
document.getElementById('tutup-dialog-status').addEventListener('click', () => dialogStatus.close());

formTambah.addEventListener('submit', async (peristiwa) => {
    peristiwa.preventDefault();
    bersihkanError(formTambah, notifTambah);
    tombolSimpanAlat.disabled = true;
    tombolSimpanAlat.textContent = 'Menyimpan...';

    const editId = formAlatId.value.trim();
    const endpoint = editId ? `/api/alat/${editId}` : '/api/alat';
    const method = editId ? 'PUT' : 'POST';

    try {
        await panggilApi(endpoint, {
            method,
            body: JSON.stringify({
                kode: formTambah.kode.value.trim(),
                nama: formTambah.nama.value.trim(),
                kategori: formTambah.kategori.value.trim(),
                lokasi_lab: formTambah.lokasi_lab.value.trim(),
                stok_total: Number(formTambah.stok_total.value),
                kondisi: formTambah.kondisi.value,
                status: formTambah.status.value
            })
        });
        dialogTambah.close();
        tampilkanNotifikasi(
            notifikasiAlat,
            editId ? 'Data alat laboratorium diperbarui' : 'Alat laboratorium berhasil ditambahkan',
            'sukses'
        );
        await muatAlat();
    } catch (error) {
        Object.entries(error.aturan || {}).forEach(([k, v]) => tandaiError(formTambah, k, v));
        tampilkanNotifikasi(notifTambah, error.message);
    } finally {
        tombolSimpanAlat.disabled = false;
        tombolSimpanAlat.textContent = 'Simpan Alat';
    }
});

formStatus.addEventListener('submit', async (peristiwa) => {
    peristiwa.preventDefault();
    bersihkanError(formStatus, notifStatus);
    tombolSimpanStatus.disabled = true;
    tombolSimpanStatus.textContent = 'Menyimpan...';

    try {
        const id = formStatus.id.value;
        await panggilApi(`/api/alat/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({
                kondisi: formStatus.kondisi.value,
                status: formStatus.status.value
            })
        });
        dialogStatus.close();
        tampilkanNotifikasi(notifikasiAlat, 'Status dan kondisi alat diperbarui', 'sukses');
        await muatAlat();
    } catch (error) {
        tampilkanNotifikasi(notifStatus, error.message);
    } finally {
        tombolSimpanStatus.disabled = false;
        tombolSimpanStatus.textContent = 'Simpan Perubahan';
    }
});

penggunaAktif = await ambilSesi();
if (!penggunaAktif) {
    location.replace('/login.html');
} else {
    aturSidebar(penggunaAktif);

    if (['admin', 'petugas', 'kepala_lab'].includes(penggunaAktif.peran)) {
        tombolBukaTambah.hidden = false;
    }

    await Promise.all([muatAlat(), muatAktivitasRail()]);
}
