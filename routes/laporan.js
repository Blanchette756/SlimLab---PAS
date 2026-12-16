import { Router } from 'express';
import { kirimJson, kirimError, catatError } from '../config/respon.js';
import { wajibLogin, wajibPeran } from '../middleware/autentikasi.js';
import { ringkasanAlat } from '../repositories/alatRepo.js';
import { daftarPeminjaman, ringkasanLaporan } from '../repositories/peminjamanRepo.js';
import { daftarAudit, catatAudit } from '../repositories/auditRepo.js';
import {
    daftarPengguna,
    ubahPengguna,
    cariPenggunaDariId,
    jumlahPeminjamanPengguna,
    hapusPengguna
} from '../repositories/penggunaRepo.js';

const router = Router();
const PERAN_VALID = ['mahasiswa', 'petugas', 'kepala_lab'];

function tanggalValid(nilai) {
    return /^\d{4}-\d{2}-\d{2}$/.test(nilai);
}

function amankanSelCsv(nilai) {
    let teks = String(nilai ?? '');
    if (/^[=+\-@]/.test(teks)) {
        teks = `'${teks}`;
    }
    return `"${teks.replace(/"/g, '""')}"`;
}

router.get('/', wajibLogin, wajibPeran('admin', 'petugas', 'kepala_lab'), async (req, res) => {
    try {
        const dari = String(req.query.dari || '').trim();
        const sampai = String(req.query.sampai || '').trim();
        if ((dari && !tanggalValid(dari)) || (sampai && !tanggalValid(sampai))) {
            return kirimError(res, 422, 'Format tanggal filter harus YYYY-MM-DD');
        }

        const [ringkasanAlatData, ringkasanPeminjamanData, auditLog, rekapPeminjaman] = await Promise.all([
            ringkasanAlat(),
            ringkasanLaporan(),
            daftarAudit(100),
            daftarPeminjaman({ semua: true, dari, sampai })
        ]);

        return kirimJson(res, 200, {
            status: 'success',
            pesan: 'Laporan berhasil diambil',
            data: {
                ringkasan_alat: ringkasanAlatData,
                ringkasan_peminjaman: ringkasanPeminjamanData,
                audit_log: auditLog,
                rekap_peminjaman: rekapPeminjaman
            }
        });
    } catch (error) {
        catatError(error, 'ambil laporan');
        return kirimError(res, 500, 'Gagal mengambil laporan');
    }
});

router.get('/csv', wajibLogin, wajibPeran('admin', 'petugas', 'kepala_lab'), async (req, res) => {
    try {
        const dari = String(req.query.dari || '').trim();
        const sampai = String(req.query.sampai || '').trim();
        if ((dari && !tanggalValid(dari)) || (sampai && !tanggalValid(sampai))) {
            return kirimError(res, 422, 'Format tanggal filter harus YYYY-MM-DD');
        }
        const daftar = await daftarPeminjaman({ semua: true, dari, sampai });

        const header = [
            'Kode Transaksi',
            'NPM/NIP',
            'Nama Peminjam',
            'Kode Alat',
            'Nama Alat',
            'Jumlah',
            'Tanggal Pinjam',
            'Tanggal Kembali',
            'Status',
            'Kondisi Kembali',
            'Keperluan'
        ].map(amankanSelCsv).join(',');

        const baris = daftar.map((item) => [
            item.kode_transaksi,
            item.npm_atau_nip,
            item.nama_peminjam,
            item.kode_alat,
            item.nama_alat,
            item.jumlah,
            item.tanggal_pinjam,
            item.tanggal_kembali,
            item.status,
            item.kondisi_kembali || '-',
            item.keperluan
        ].map(amankanSelCsv).join(','));

        const isiCsv = `\uFEFF${[header, ...baris].join('\r\n')}`;
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="laporan-slimlab.csv"');
        return res.status(200).send(isiCsv);
    } catch (error) {
        catatError(error, 'ekspor csv');
        return kirimError(res, 500, 'Gagal mengekspor laporan CSV');
    }
});

router.get('/pengguna', wajibLogin, wajibPeran('admin'), async (req, res) => {
    try {
        const daftar = await daftarPengguna();
        return kirimJson(res, 200, {
            status: 'success',
            pesan: 'Daftar pengguna berhasil diambil',
            data: daftar
        });
    } catch (error) {
        catatError(error, 'ambil daftar pengguna');
        return kirimError(res, 500, 'Gagal mengambil daftar pengguna');
    }
});

router.patch('/pengguna/:id', wajibLogin, wajibPeran('admin'), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        return kirimError(res, 400, 'ID pengguna tidak valid');
    }

    const peran = String(req.body?.peran || '').trim();
    const aktif = Number(req.body?.aktif) === 1 ? 1 : 0;
    if (!PERAN_VALID.includes(peran)) {
        return kirimError(res, 422, 'Peran pengguna tidak valid');
    }

    try {
        const terbaru = await ubahPengguna(id, { peran, aktif });
        if (!terbaru) {
            return kirimError(res, 404, 'Pengguna tidak ditemukan');
        }

        await catatAudit(null, {
            adminId: req.session.pengguna.id,
            aksi: 'UBAH_PENGGUNA',
            entitas: 'pengguna',
            entitasId: id,
            statusSebelum: null,
            statusSesudah: `${peran}:${aktif === 1 ? 'aktif' : 'nonaktif'}`,
            keterangan: `Admin memperbarui akun ${terbaru.npm_atau_nip} (${peran})`
        });

        return kirimJson(res, 200, {
            status: 'success',
            pesan: 'Data pengguna berhasil diperbarui',
            data: terbaru
        });
    } catch (error) {
        catatError(error, 'ubah pengguna');
        return kirimError(res, 500, 'Gagal memperbarui pengguna');
    }
});

router.delete('/pengguna/:id', wajibLogin, wajibPeran('admin'), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        return kirimError(res, 400, 'ID pengguna tidak valid');
    }

    try {
        const target = await cariPenggunaDariId(id);
        if (!target) {
            return kirimError(res, 404, 'Pengguna tidak ditemukan');
        }

        const totalPinjam = await jumlahPeminjamanPengguna(id);
        if (totalPinjam > 0) {
            return kirimError(res, 409, 'Akun tidak dapat dihapus karena masih memiliki riwayat peminjaman. Ubah status menjadi Nonaktif.');
        }

        await hapusPengguna(id);
        await catatAudit(null, {
            adminId: req.session.pengguna.id,
            aksi: 'HAPUS_PENGGUNA',
            entitas: 'pengguna',
            entitasId: id,
            statusSebelum: target.peran,
            statusSesudah: 'dihapus',
            keterangan: `Admin menghapus akun ${target.nama} (${target.npm_atau_nip})`
        });

        return kirimJson(res, 200, {
            status: 'success',
            pesan: `Akun ${target.nama} berhasil dihapus`
        });
    } catch (error) {
        catatError(error, 'hapus pengguna');
        return kirimError(res, 500, 'Gagal menghapus pengguna');
    }
});

export default router;
