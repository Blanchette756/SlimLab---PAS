import {
    panggilApi,
    ambilSesi,
    aturSidebar,
    tampilkanNotifikasi,
    tandaiError,
    bersihkanError,
    formatStatus
} from './api.js?v=20261216a';

const inputCari = document.getElementById('input-cari');
const filterLokasi = document.getElementById('filter-lokasi');
const filterStatus = document.getElementById('filter-status');
const statusMuat = document.getElementById('status-muat-alat');
const statusKosong = document.getElementById('status-kosong-alat');
const wadahTabel = document.getElementById('wadah-tabel-alat');
const isiTabel = document.getElementById('isi-tabel-alat');
const footerTabel = document.getElementById('footer-tabel-alat');
const notifikasiAlat = document.getElementById('notifikasi-alat');

const metrikJenis = document.getElementById('metrik-jenis');
const metrikTersedia = document.getElementById('metrik-tersedia');
const metrikPerbaikan = document.getElementById('metrik-perbaikan');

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
let jedaCari = null;

function buatLencana(status, kondisi) {
    const infoStatus = formatStatus(status);
    const infoKondisi = formatStatus(kondisi);
    const span = document.createElement('span');
    span.className = `lencana ${infoStatus.kelas}`;
    span.textContent = `${infoStatus.teks} • ${infoKondisi.teks}`;
    return span;
}

function bukaDialogUbahStatus(alat) {
    bersihkanError(formStatus, notifStatus);
    formStatus.id.value = alat.id;
    formStatus.kondisi.value = alat.kondisi;
    formStatus.status.value = alat.status;
    labelAlatDipilih.textContent = `${alat.kode} (${alat.nama})`;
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
    if (!confirm(`Hapus alat ${alat.kode} (${alat.nama}) secara permanen?`)) return;
    notifikasiAlat.hidden = true;
    try {
        const hasil = await panggilApi(`/api/alat/${alat.id}`, { method: 'DELETE' });
        tampilkanNotifikasi(notifikasiAlat, hasil.pesan, 'sukses');
        await muatAlat();
    } catch (error) {
        tampilkanNotifikasi(notifikasiAlat, error.message);
    }
}

function perbaruiOpsiLokasi(daftar) {
    if (!daftar) return;
    const ada = new Set(Array.from(filterLokasi.options).map((o) => o.value));
    for (const alat of daftar) {
        if (alat.lokasi_lab && !ada.has(alat.lokasi_lab)) {
            const opt = document.createElement('option');
            opt.value = alat.lokasi_lab;
            opt.textContent = alat.lokasi_lab;
            filterLokasi.appendChild(opt);
            ada.add(alat.lokasi_lab);
        }
    }
}

function renderTabelAlat(daftar, ringkasan) {
    perbaruiOpsiLokasi(daftar);
    metrikJenis.textContent = String(ringkasan.total_jenis ?? 0);
    metrikTersedia.textContent = `${ringkasan.unit_tersedia ?? 0} unit`;
    metrikPerbaikan.textContent = String(ringkasan.dalam_perbaikan ?? 0);

    isiTabel.textContent = '';

    if (!daftar || daftar.length === 0) {
        wadahTabel.hidden = true;
        statusKosong.hidden = false;
        footerTabel.textContent = 'Menampilkan 0 alat laboratorium';
        return;
    }

    statusKosong.hidden = true;
    wadahTabel.hidden = false;

    const adalahPetugas = penggunaAktif && ['admin', 'petugas', 'kepala_lab'].includes(penggunaAktif.peran);
    const adalahAdmin = penggunaAktif && penggunaAktif.peran === 'admin';

    for (const alat of daftar) {
        const tr = document.createElement('tr');

        const tdKode = document.createElement('td');
        tdKode.className = 'kode-mono';
        tdKode.textContent = alat.kode;

        const tdNama = document.createElement('td');
        tdNama.textContent = alat.nama;

        const tdLokasi = document.createElement('td');
        tdLokasi.textContent = alat.lokasi_lab;

        const tdStok = document.createElement('td');
        tdStok.textContent = `${alat.stok_tersedia} / ${alat.stok_total} unit`;

        const tdStatus = document.createElement('td');
        tdStatus.appendChild(buatLencana(alat.status, alat.kondisi));

        const tdAksi = document.createElement('td');
        tdAksi.className = 'aksi-tabel';

        if (!adalahAdmin) {
            if (alat.status !== 'perbaikan' && Number(alat.stok_tersedia) > 0) {
                const tautan = document.createElement('a');
                tautan.className = 'tombol-utama tombol-kecil';
                tautan.href = `/peminjaman.html?alat_id=${alat.id}`;
                tautan.textContent = 'Ajukan Pinjam';
                tdAksi.appendChild(tautan);
            } else {
                const nonaktif = document.createElement('button');
                nonaktif.type = 'button';
                nonaktif.className = 'tombol-sekunder tombol-kecil';
                nonaktif.disabled = true;
                nonaktif.textContent = 'Tidak Tersedia';
                tdAksi.appendChild(nonaktif);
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

            tdAksi.append(tombolEdit, tombolStatus, tombolHapus);
        }

        tr.append(tdKode, tdNama, tdLokasi, tdStok, tdStatus, tdAksi);
        isiTabel.appendChild(tr);
    }

    footerTabel.textContent = `Menampilkan ${daftar.length} dari ${ringkasan.total_jenis ?? daftar.length} alat laboratorium`;
}

async function muatAlat() {
    statusMuat.hidden = false;
    statusKosong.hidden = true;
    wadahTabel.hidden = true;
    notifikasiAlat.hidden = true;

    const query = new URLSearchParams();
    if (inputCari.value.trim()) query.set('cari', inputCari.value.trim());
    if (filterLokasi.value) query.set('lokasi', filterLokasi.value);
    if (filterStatus.value) query.set('status', filterStatus.value);

    try {
        const hasil = await panggilApi(`/api/alat?${query.toString()}`);
        statusMuat.hidden = true;
        renderTabelAlat(hasil.data.daftar, hasil.data.ringkasan);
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

filterLokasi.addEventListener('change', muatAlat);
filterStatus.addEventListener('change', muatAlat);

tombolBukaTambah.addEventListener('click', () => {
    formTambah.reset();
    bersihkanError(formTambah, notifTambah);
    judulDialogTambah.textContent = 'Tambah Alat Laboratorium';
    formAlatId.value = '';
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

    await muatAlat();
}
