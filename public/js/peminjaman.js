import {
    panggilApi,
    ambilSesi,
    aturSidebar,
    tampilkanNotifikasi,
    tandaiError,
    bersihkanError,
    formatStatus
} from './api.js?v=20261216d';

const selectAlat = document.getElementById('select-alat');
const formPengajuan = document.getElementById('form-pengajuan');
const notifForm = document.getElementById('notif-form-pengajuan');
const tombolAjukan = document.getElementById('tombol-ajukan');
const notifHalaman = document.getElementById('notifikasi-peminjaman');

const statusMuat = document.getElementById('status-muat-peminjaman');
const statusKosong = document.getElementById('status-kosong-peminjaman');
const wadahTabel = document.getElementById('wadah-tabel-peminjaman');
const isiTabel = document.getElementById('isi-tabel-peminjaman');

const dialogTolak = document.getElementById('dialog-tolak');
const formTolak = document.getElementById('form-tolak');
const infoTolak = document.getElementById('info-tolak');
const notifTolak = document.getElementById('notif-dialog-tolak');

const dialogKembali = document.getElementById('dialog-kembali');
const formKembali = document.getElementById('form-kembali');
const infoKembali = document.getElementById('info-kembali');
const notifKembali = document.getElementById('notif-dialog-kembali');

let penggunaAktif = null;
let statusFilterAktif = '';

function aturTanggalDefault() {
    const hariIni = new Date();
    const besok = new Date(hariIni.getTime() + 24 * 60 * 60 * 1000);
    formPengajuan.tanggal_pinjam.value = hariIni.toISOString().slice(0, 10);
    formPengajuan.tanggal_kembali.value = besok.toISOString().slice(0, 10);
}

async function muatOpsiAlat() {
    const alatDipilihUrl = new URLSearchParams(location.search).get('alat_id');
    try {
        const hasil = await panggilApi('/api/alat');
        const daftar = hasil.data.daftar || [];
        selectAlat.textContent = '';

        const opsiDefault = document.createElement('option');
        opsiDefault.value = '';
        opsiDefault.textContent = 'Pilih alat laboratorium...';
        selectAlat.appendChild(opsiDefault);

        for (const alat of daftar) {
            const opsi = document.createElement('option');
            opsi.value = String(alat.id);
            opsi.textContent = `${alat.nama} (${alat.lokasi_lab} • Tersedia: ${alat.stok_tersedia})`;
            if (alat.status === 'perbaikan' || Number(alat.stok_tersedia) < 1) {
                opsi.disabled = true;
                opsi.textContent += ' [Tidak Tersedia]';
            }
            if (alatDipilihUrl && String(alat.id) === alatDipilihUrl && !opsi.disabled) {
                opsi.selected = true;
            }
            selectAlat.appendChild(opsi);
        }
    } catch {
        selectAlat.textContent = '';
        const gagal = document.createElement('option');
        gagal.value = '';
        gagal.textContent = 'Gagal memuat daftar alat';
        selectAlat.appendChild(gagal);
    }
}

async function prosesStatusPeminjaman(id, payload, pesanSukses) {
    notifHalaman.hidden = true;
    await panggilApi(`/api/peminjaman/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
    });
    tampilkanNotifikasi(notifHalaman, pesanSukses, 'sukses');
    await Promise.all([muatPeminjaman(), muatOpsiAlat()]);
}

function renderTabelPeminjaman(daftar) {
    isiTabel.textContent = '';

    if (!daftar || daftar.length === 0) {
        wadahTabel.hidden = true;
        statusKosong.hidden = false;
        return;
    }

    statusKosong.hidden = true;
    wadahTabel.hidden = false;

    const adalahPetugas = ['admin', 'petugas', 'kepala_lab'].includes(penggunaAktif.peran);

    for (const item of daftar) {
        const tr = document.createElement('tr');

        const tdKode = document.createElement('td');
        tdKode.className = 'kode-mono';
        tdKode.textContent = item.kode_transaksi;

        const tdPeminjam = document.createElement('td');
        const namaPeminjam = document.createElement('strong');
        namaPeminjam.textContent = item.nama_peminjam;
        const npmPeminjam = document.createElement('span');
        npmPeminjam.style.display = 'block';
        npmPeminjam.style.fontSize = '0.75rem';
        npmPeminjam.style.color = '#9CA3AF';
        npmPeminjam.textContent = item.npm_atau_nip;
        tdPeminjam.append(namaPeminjam, npmPeminjam);

        const tdAlat = document.createElement('td');
        const infoAlat = document.createElement('strong');
        infoAlat.textContent = `${item.nama_alat} (${item.jumlah} unit)`;
        const jadwal = document.createElement('span');
        jadwal.style.display = 'block';
        jadwal.style.fontSize = '0.75rem';
        jadwal.style.color = '#9CA3AF';
        jadwal.textContent = `${item.tanggal_pinjam} s/d ${item.tanggal_kembali}`;
        tdAlat.append(infoAlat, jadwal);

        const tdStatus = document.createElement('td');
        const infoStatus = formatStatus(item.status);
        const lencana = document.createElement('span');
        lencana.className = `lencana ${infoStatus.kelas}`;
        lencana.textContent = infoStatus.teks;
        tdStatus.appendChild(lencana);

        const tdAksi = document.createElement('td');
        tdAksi.className = 'aksi-tabel';

        if (adalahPetugas && item.status === 'menunggu') {
            const btnSetuju = document.createElement('button');
            btnSetuju.type = 'button';
            btnSetuju.className = 'tombol-utama tombol-kecil';
            btnSetuju.textContent = 'Setujui';
            btnSetuju.addEventListener('click', async () => {
                btnSetuju.disabled = true;
                try {
                    await prosesStatusPeminjaman(
                        item.id,
                        { status_baru: 'disetujui' },
                        `Pengajuan ${item.kode_transaksi} disetujui`
                    );
                } catch (error) {
                    tampilkanNotifikasi(notifHalaman, error.message);
                    btnSetuju.disabled = false;
                }
            });

            const btnTolak = document.createElement('button');
            btnTolak.type = 'button';
            btnTolak.className = 'tombol-bahaya tombol-kecil';
            btnTolak.textContent = 'Tolak';
            btnTolak.addEventListener('click', () => {
                bersihkanError(formTolak, notifTolak);
                formTolak.reset();
                formTolak.id.value = item.id;
                infoTolak.textContent = `${item.kode_transaksi}: ${item.nama_peminjam} (${item.nama_alat})`;
                dialogTolak.showModal();
            });

            tdAksi.append(btnSetuju, btnTolak);
        } else if (adalahPetugas && item.status === 'disetujui') {
            const btnSerah = document.createElement('button');
            btnSerah.type = 'button';
            btnSerah.className = 'tombol-utama tombol-kecil';
            btnSerah.textContent = 'Serahkan Alat';
            btnSerah.addEventListener('click', async () => {
                btnSerah.disabled = true;
                try {
                    await prosesStatusPeminjaman(
                        item.id,
                        { status_baru: 'dipinjam' },
                        `Alat pada ${item.kode_transaksi} diserahkan ke peminjam`
                    );
                } catch (error) {
                    tampilkanNotifikasi(notifHalaman, error.message);
                    btnSerah.disabled = false;
                }
            });
            tdAksi.appendChild(btnSerah);
        } else if (adalahPetugas && item.status === 'pengajuan_kembali') {
            const btnVerifikasi = document.createElement('button');
            btnVerifikasi.type = 'button';
            btnVerifikasi.className = 'tombol-utama tombol-kecil';
            btnVerifikasi.textContent = 'Cek & Setujui Kembali';
            btnVerifikasi.addEventListener('click', () => {
                bersihkanError(formKembali, notifKembali);
                formKembali.reset();
                formKembali.id.value = item.id;
                infoKembali.textContent = `${item.kode_transaksi}: ${item.nama_peminjam} - ${item.nama_alat} (${item.jumlah} unit)`;
                dialogKembali.showModal();
            });

            const btnBelum = document.createElement('button');
            btnBelum.type = 'button';
            btnBelum.className = 'tombol-bahaya tombol-kecil';
            btnBelum.textContent = 'Belum Sesuai';
            btnBelum.addEventListener('click', async () => {
                const alasan = prompt('Catatan mengapa pengembalian belum bisa disetujui (contoh: kabel probe belum lengkap):');
                if (alasan === null) return;
                btnBelum.disabled = true;
                try {
                    await prosesStatusPeminjaman(
                        item.id,
                        { status_baru: 'dipinjam', catatan_petugas: alasan.trim() || 'Barang belum sesuai saat pengecekan' },
                        `Pengembalian ${item.kode_transaksi} dikembalikan ke status Dipinjam`
                    );
                } catch (error) {
                    tampilkanNotifikasi(notifHalaman, error.message);
                    btnBelum.disabled = false;
                }
            });

            tdAksi.append(btnVerifikasi, btnBelum);
        } else if (adalahPetugas && item.status === 'dipinjam') {
            const btnKembali = document.createElement('button');
            btnKembali.type = 'button';
            btnKembali.className = 'tombol-sekunder tombol-kecil';
            btnKembali.textContent = 'Catat Kembali';
            btnKembali.addEventListener('click', () => {
                bersihkanError(formKembali, notifKembali);
                formKembali.reset();
                formKembali.id.value = item.id;
                infoKembali.textContent = `${item.kode_transaksi}: ${item.nama_alat} (${item.jumlah} unit)`;
                dialogKembali.showModal();
            });
            tdAksi.appendChild(btnKembali);
        } else if (!adalahPetugas && item.status === 'dipinjam') {
            const btnAjukanKembali = document.createElement('button');
            btnAjukanKembali.type = 'button';
            btnAjukanKembali.className = 'tombol-utama tombol-kecil';
            btnAjukanKembali.textContent = 'Kembalikan Alat';
            btnAjukanKembali.addEventListener('click', async () => {
                if (!confirm(`Ajukan pengembalian untuk ${item.nama_alat} (${item.jumlah} unit)? Petugas akan mengecek kondisi barang terlebih dahulu.`)) return;
                btnAjukanKembali.disabled = true;
                try {
                    const res = await panggilApi(`/api/peminjaman/${item.id}/ajukan-kembali`, {
                        method: 'POST'
                    });
                    tampilkanNotifikasi(notifHalaman, res.pesan, 'sukses');
                    await muatPeminjaman();
                } catch (error) {
                    tampilkanNotifikasi(notifHalaman, error.message);
                    btnAjukanKembali.disabled = false;
                }
            });
            tdAksi.appendChild(btnAjukanKembali);
        } else if (!adalahPetugas && item.status === 'pengajuan_kembali') {
            const ket = document.createElement('span');
            ket.style.fontSize = '0.8125rem';
            ket.style.color = '#FBBF24';
            ket.textContent = 'Menunggu cek & persetujuan petugas';
            tdAksi.appendChild(ket);
        } else {
            const ket = document.createElement('span');
            ket.style.fontSize = '0.8125rem';
            ket.style.color = '#9CA3AF';
            if (item.kondisi_kembali) {
                ket.textContent = `Kondisi: ${formatStatus(item.kondisi_kembali).teks}`;
            } else if (item.catatan_petugas) {
                ket.textContent = item.catatan_petugas;
            } else {
                ket.textContent = item.keperluan;
            }
            tdAksi.appendChild(ket);
        }

        tr.append(tdKode, tdPeminjam, tdAlat, tdStatus, tdAksi);
        isiTabel.appendChild(tr);
    }
}

async function muatPeminjaman() {
    statusMuat.hidden = false;
    statusKosong.hidden = true;
    wadahTabel.hidden = true;

    const query = new URLSearchParams();
    if (statusFilterAktif) query.set('status', statusFilterAktif);

    try {
        const hasil = await panggilApi(`/api/peminjaman?${query.toString()}`);
        statusMuat.hidden = true;
        renderTabelPeminjaman(hasil.data);
    } catch (error) {
        statusMuat.hidden = true;
        tampilkanNotifikasi(notifHalaman, error.message || 'Gagal memuat riwayat peminjaman');
    }
}

document.getElementById('tab-filter-peminjaman').addEventListener('click', (peristiwa) => {
    const tombol = peristiwa.target.closest('button[data-status]');
    if (!tombol) return;

    statusFilterAktif = tombol.dataset.status || '';
    document.querySelectorAll('#tab-filter-peminjaman button').forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn === tombol));
    });
    muatPeminjaman();
});

formPengajuan.addEventListener('submit', async (peristiwa) => {
    peristiwa.preventDefault();
    bersihkanError(formPengajuan, notifForm);
    tombolAjukan.disabled = true;
    tombolAjukan.textContent = 'Mengirim...';

    try {
        await panggilApi('/api/peminjaman', {
            method: 'POST',
            body: JSON.stringify({
                alat_id: Number(formPengajuan.alat_id.value),
                jumlah: Number(formPengajuan.jumlah.value),
                tanggal_pinjam: formPengajuan.tanggal_pinjam.value,
                tanggal_kembali: formPengajuan.tanggal_kembali.value,
                keperluan: formPengajuan.keperluan.value.trim()
            })
        });
        formPengajuan.reset();
        aturTanggalDefault();
        tampilkanNotifikasi(notifForm, 'Pengajuan peminjaman berhasil dikirim', 'sukses');
        await muatPeminjaman();
    } catch (error) {
        Object.entries(error.aturan || {}).forEach(([k, v]) => tandaiError(formPengajuan, k, v));
        tampilkanNotifikasi(notifForm, error.message);
    } finally {
        tombolAjukan.disabled = false;
        tombolAjukan.textContent = 'Ajukan Peminjaman';
    }
});

document.getElementById('tutup-dialog-tolak').addEventListener('click', () => dialogTolak.close());
document.getElementById('tutup-dialog-kembali').addEventListener('click', () => dialogKembali.close());

formTolak.addEventListener('submit', async (peristiwa) => {
    peristiwa.preventDefault();
    bersihkanError(formTolak, notifTolak);
    const catatan = formTolak.catatan_petugas.value.trim();
    if (!catatan) {
        tampilkanNotifikasi(notifTolak, 'Alasan penolakan wajib diisi');
        return;
    }

    try {
        await prosesStatusPeminjaman(
            formTolak.id.value,
            { status_baru: 'ditolak', catatan_petugas: catatan },
            'Pengajuan peminjaman telah ditolak'
        );
        dialogTolak.close();
    } catch (error) {
        tampilkanNotifikasi(notifTolak, error.message);
    }
});

formKembali.addEventListener('submit', async (peristiwa) => {
    peristiwa.preventDefault();
    bersihkanError(formKembali, notifKembali);

    try {
        await prosesStatusPeminjaman(
            formKembali.id.value,
            {
                status_baru: 'dikembalikan',
                kondisi_kembali: formKembali.kondisi_kembali.value,
                catatan_petugas: formKembali.catatan_petugas.value.trim() || null
            },
            'Pengembalian dan kondisi alat berhasil dicatat'
        );
        dialogKembali.close();
    } catch (error) {
        tampilkanNotifikasi(notifKembali, error.message);
    }
});

penggunaAktif = await ambilSesi();
if (!penggunaAktif) {
    location.replace('/login.html');
} else {
    aturSidebar(penggunaAktif);
    aturTanggalDefault();
    await Promise.all([muatOpsiAlat(), muatPeminjaman()]);
}
