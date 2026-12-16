import {
    panggilApi,
    ambilSesi,
    aturSidebar,
    tampilkanNotifikasi,
    labelPeran,
    formatStatus
} from './api.js?v=20261216d';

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
const seksiPengguna = document.getElementById('seksi-kelola-pengguna');
const isiTabelPengguna = document.getElementById('isi-tabel-pengguna');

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
        tdAlat.textContent = `${item.nama_alat} (${item.jumlah} unit)`;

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
    if (!['admin', 'petugas', 'kepala_lab'].includes(penggunaAktif.peran)) {
        kontenLaporan.hidden = true;
        tombolCsv.hidden = true;
        tampilkanNotifikasi(notifLaporan, 'Halaman laporan dan audit log hanya dapat diakses oleh Admin, Petugas Lab, atau Kepala Lab.');
    } else {
        await muatLaporan();
        if (penggunaAktif.peran === 'admin') {
            seksiPengguna.hidden = false;
            await muatDaftarPengguna();
        }
    }
}

async function muatDaftarPengguna() {
    if (!isiTabelPengguna) return;
    isiTabelPengguna.textContent = '';
    try {
        const hasil = await panggilApi('/api/laporan/pengguna');
        const daftar = hasil.data || [];
        for (const u of daftar) {
            const tr = document.createElement('tr');

            const tdNpm = document.createElement('td');
            tdNpm.className = 'kode-mono';
            tdNpm.textContent = u.npm_atau_nip;

            const tdNama = document.createElement('td');
            const namaEl = document.createElement('strong');
            namaEl.style.display = 'block';
            namaEl.textContent = u.nama;
            const emailEl = document.createElement('span');
            emailEl.style.display = 'block';
            emailEl.style.fontSize = '0.75rem';
            emailEl.style.color = '#9CA3AF';
            emailEl.textContent = u.email;
            tdNama.append(namaEl, emailEl);

            const tdPeran = document.createElement('td');
            const selectPeran = document.createElement('select');
            for (const p of ['mahasiswa', 'petugas', 'kepala_lab']) {
                const opt = document.createElement('option');
                opt.value = p;
                opt.textContent = labelPeran(p);
                opt.selected = u.peran === p;
                selectPeran.appendChild(opt);
            }
            tdPeran.appendChild(selectPeran);

            const tdStatus = document.createElement('td');
            const selectStatus = document.createElement('select');
            for (const [val, teks] of [['1', 'Aktif'], ['0', 'Nonaktif']]) {
                const opt = document.createElement('option');
                opt.value = val;
                opt.textContent = teks;
                opt.selected = String(u.aktif) === val;
                selectStatus.appendChild(opt);
            }
            tdStatus.appendChild(selectStatus);

            const tdAksi = document.createElement('td');
            tdAksi.className = 'aksi-tabel';

            const btnSimpan = document.createElement('button');
            btnSimpan.type = 'button';
            btnSimpan.className = 'tombol-utama tombol-kecil';
            btnSimpan.textContent = 'Simpan';
            btnSimpan.addEventListener('click', async () => {
                btnSimpan.disabled = true;
                try {
                    await panggilApi(`/api/laporan/pengguna/${u.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({
                            peran: selectPeran.value,
                            aktif: Number(selectStatus.value)
                        })
                    });
                    tampilkanNotifikasi(notifLaporan, `Akun ${u.nama} diperbarui`, 'sukses');
                    await muatLaporan();
                } catch (error) {
                    tampilkanNotifikasi(notifLaporan, error.message);
                } finally {
                    btnSimpan.disabled = false;
                }
            });

            const btnHapus = document.createElement('button');
            btnHapus.type = 'button';
            btnHapus.className = 'tombol-bahaya tombol-kecil';
            btnHapus.textContent = 'Hapus';
            btnHapus.addEventListener('click', async () => {
                if (!confirm(`Hapus akun ${u.nama} (${u.npm_atau_nip}) secara permanen?`)) return;
                btnHapus.disabled = true;
                try {
                    const resHapus = await panggilApi(`/api/laporan/pengguna/${u.id}`, {
                        method: 'DELETE'
                    });
                    tampilkanNotifikasi(notifLaporan, resHapus.pesan, 'sukses');
                    await Promise.all([muatDaftarPengguna(), muatLaporan()]);
                } catch (error) {
                    tampilkanNotifikasi(notifLaporan, error.message);
                    btnHapus.disabled = false;
                }
            });

            tdAksi.append(btnSimpan, btnHapus);

            tr.append(tdNpm, tdNama, tdPeran, tdStatus, tdAksi);
            isiTabelPengguna.appendChild(tr);
        }
    } catch (error) {
        tampilkanNotifikasi(notifLaporan, error.message);
    }
}
