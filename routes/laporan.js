import { Router } from 'express';
import { kirimJson, kirimError, catatError } from '../config/respon.js';
import { wajibLogin, wajibPeran } from '../middleware/autentikasi.js';
import { ringkasanAlat } from '../repositories/alatRepo.js';
import { daftarPeminjaman, ringkasanLaporan } from '../repositories/peminjamanRepo.js';
import { daftarAudit } from '../repositories/auditRepo.js';

const router = Router();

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

router.get('/', wajibLogin, wajibPeran('petugas', 'kepala_lab'), async (req, res) => {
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

router.get('/csv', wajibLogin, wajibPeran('petugas', 'kepala_lab'), async (req, res) => {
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

export default router;
