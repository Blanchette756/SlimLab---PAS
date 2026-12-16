import {
    panggilApi,
    ambilSesi,
    aturSidebar,
    tampilkanNotifikasi,
    labelPeran,
    formatStatus
} from './api.js';

const kontenLaporan = document.getElementById('konten-laporan');
const notifLaporan = document.getElementById('notifikasi-laporan');
const tombolCsv = document.getElementById('tombol-unduh-csv');

const formFilter = document.getElementById('form-filter-laporan');
const inputDari = document.getElementById('filter-dari');
const inputSampai = document.getElementById('filter-sampai');

const metrikTotal = document.getElementById('lap-total-transaksi');
const metrikDipinjam = document.getElementById('lap-sedang-dipinjam');
const metrikPerbaikan = document.getElementById('lap-perlu-perbaikan');

const muatRekap = document.getElementById('status-muat-rekap');
const kosongRekap = document.getElementById('status-kosong-rekap');
const wadahRekap = document.getElementById('wadah-tabel-rekap');
const isiRekap = document.getElementById('isi-tabel-rekap');

const muatAudit = document.getElementById('status-muat-audit');
const kosongAudit = document.getElementById('status-kosong-audit');
const wadahAudit = document.getElementById('wadah-tabel-audit');
const isiAudit = document.getElementById('isi-tabel-audit');

function formatWaktu(iso) {
    if (!iso) return '-';
    const tgl = new Date(iso);
    if (Number.isNaN(tgl.getTime())) return String(iso);
    return tgl.toLocaleString('id-ID', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function renderRekap(daftar) {
    isiRekap.textContent = '';
    muatRekap.hidden = true;

    if (!daftar || daftar.length === 0) {
        wadahRekap.hidden = true;
        kosongRekap.hidden = false;
        return;
    }

    kosongRekap.hidden = true;
    wadahRekap.hidden = false;

    for (const item of daftar) {
        const tr = document.createElement('tr');

        const tdKode = document.createElement('td');
        tdKode.className = 'kode-mono';
        tdKode.textContent = item.kode_transaksi;

        const tdPeminjam = document.createElement('td');
        tdPeminjam.textContent = `${item.nama_peminjam} (${item.npm_atau_nip})`;

        const tdAlat = document.createElement('td');
        tdAlat.textContent = `${item.kode_alat} (${item.jumlah} unit)`;

        const tdJadwal = document.createElement('td');
        tdJadwal.textContent = `${item.tanggal_pinjam} s/d ${item.tanggal_kembali}`;

        const tdStatus = document.createElement('td');
        const info = formatStatus(item.status);
        const lencana = document.createElement('span');
        lencana.className = `lencana ${info.kelas}`;
        lencana.textContent = info.teks;
        tdStatus.appendChild(lencana);

        const tdKondisi = document.createElement('td');
        if (item.kondisi_kembali) {
            const infoK = formatStatus(item.kondisi_kembali);
            const badgeK = document.createElement('span');
            badgeK.className = `lencana ${infoK.kelas}`;
            badgeK.textContent = infoK.teks;
            tdKondisi.appendChild(badgeK);
        } else {
            tdKondisi.textContent = '-';
        }

        tr.append(tdKode, tdPeminjam, tdAlat, tdJadwal, tdStatus, tdKondisi);
        isiRekap.appendChild(tr);
    }
}

function renderAudit(daftar) {
    isiAudit.textContent = '';
    muatAudit.hidden = true;

    if (!daftar || daftar.length === 0) {
        wadahAudit.hidden = true;
        kosongAudit.hidden = false;
        return;
    }

    kosongAudit.hidden = true;
    wadahAudit.hidden = false;

    for (const log of daftar) {
        const tr = document.createElement('tr');

        const tdWaktu = document.createElement('td');
        tdWaktu.textContent = formatWaktu(log.dibuat_pada);

        const tdUser = document.createElement('td');
        tdUser.textContent = `${log.nama_pengguna} (${labelPeran(log.peran)})`;

        const tdAksi = document.createElement('td');
        tdAksi.textContent = log.keterangan || log.aksi;

        const tdTransisi = document.createElement('td');
        const badge = document.createElement('span');
        badge.className = 'lencana lencana-biru';
        const dari = log.status_sebelum ? `${log.status_sebelum} -> ` : '';
        badge.textContent = `${dari}${log.status_sesudah || log.aksi}`;
        tdTransisi.appendChild(badge);

        tr.append(tdWaktu, tdUser, tdAksi, tdTransisi);
        isiAudit.appendChild(tr);
    }
}

async function muatLaporan() {
    notifLaporan.hidden = true;
    muatRekap.hidden = false;
    muatAudit.hidden = false;
    wadahRekap.hidden = true;
    wadahAudit.hidden = true;

    const query = new URLSearchParams();
    if (inputDari.value) query.set('dari', inputDari.value);
    if (inputSampai.value) query.set('sampai', inputSampai.value);

    const qString = query.toString();
    tombolCsv.href = qString ? `/api/laporan/csv?${qString}` : '/api/laporan/csv';

    try {
        const hasil = await panggilApi(`/api/laporan?${qString}`);
        const data = hasil.data;
        metrikTotal.textContent = String(data.ringkasan_peminjaman.total_transaksi ?? 0);
        metrikDipinjam.textContent = String(data.ringkasan_peminjaman.dipinjam ?? 0);
        metrikPerbaikan.textContent = String(data.ringkasan_alat.dalam_perbaikan ?? 0);

        renderRekap(data.rekap_peminjaman);
        renderAudit(data.audit_log);
    } catch (error) {
        muatRekap.hidden = true;
        muatAudit.hidden = true;
        tampilkanNotifikasi(notifLaporan, error.message || 'Gagal memuat laporan');
    }
}

formFilter.addEventListener('submit', (e) => {
    e.preventDefault();
    muatLaporan();
});

document.getElementById('tombol-reset-filter').addEventListener('click', () => {
    inputDari.value = '';
    inputSampai.value = '';
    muatLaporan();
});

const penggunaAktif = await ambilSesi();
if (!penggunaAktif) {
    location.replace('/login.html');
} else {
    aturSidebar(penggunaAktif);
    if (penggunaAktif.peran !== 'petugas' && penggunaAktif.peran !== 'kepala_lab') {
        kontenLaporan.hidden = true;
        tombolCsv.hidden = true;
        tampilkanNotifikasi(notifLaporan, 'Halaman laporan dan audit log hanya dapat diakses oleh Petugas Lab atau Kepala Lab.');
    } else {
        await muatLaporan();
    }
}
