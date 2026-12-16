import { Router } from 'express';
import { kirimJson, kirimError, catatError } from '../config/respon.js';
import { wajibLogin, wajibPeran } from '../middleware/autentikasi.js';
import { validasiPengajuan, KONDISI_KEMBALI_VALID } from '../services/aturanPeminjaman.js';
import {
    daftarPeminjaman,
    buatPengajuan,
    ajukanPengembalian,
    ubahStatusPeminjaman
} from '../repositories/peminjamanRepo.js';

const router = Router();
const STATUS_AKSI_VALID = ['disetujui', 'ditolak', 'dipinjam', 'dikembalikan'];
const STATUS_FILTER_VALID = ['menunggu', 'disetujui', 'ditolak', 'dipinjam', 'pengajuan_kembali', 'dikembalikan'];

function tanggalValid(nilai) {
    return /^\d{4}-\d{2}-\d{2}$/.test(nilai);
}

router.get('/', wajibLogin, async (req, res) => {
    try {
        const pengguna = req.session.pengguna;
        const semua = ['admin', 'petugas', 'kepala_lab'].includes(pengguna.peran);
        const statusInput = String(req.query.status || '').trim();
        const dari = String(req.query.dari || '').trim();
        const sampai = String(req.query.sampai || '').trim();

        const status = STATUS_FILTER_VALID.includes(statusInput) ? statusInput : '';
        if ((dari && !tanggalValid(dari)) || (sampai && !tanggalValid(sampai))) {
            return kirimError(res, 422, 'Format tanggal filter harus YYYY-MM-DD');
        }

        const daftar = await daftarPeminjaman({
            penggunaId: pengguna.id,
            semua,
            status,
            dari,
            sampai
        });

        return kirimJson(res, 200, {
            status: 'success',
            pesan: 'Daftar peminjaman berhasil diambil',
            data: daftar
        });
    } catch (error) {
        catatError(error, 'ambil peminjaman');
        return kirimError(res, 500, 'Gagal mengambil data peminjaman');
    }
});

router.post('/', wajibLogin, async (req, res) => {
    if (req.session.pengguna.peran === 'admin') {
        return kirimError(res, 403, 'Akun admin mengelola inventaris dan persetujuan, bukan mengajukan sebagai peminjam');
    }

    const { data, aturan } = validasiPengajuan(req.body);
    if (Object.keys(aturan).length > 0) {
        return kirimError(res, 422, 'Data pengajuan peminjaman tidak valid', aturan);
    }

    try {
        const hasil = await buatPengajuan({
            penggunaId: req.session.pengguna.id,
            ...data
        });

        return kirimJson(res, 201, {
            status: 'success',
            pesan: 'Pengajuan peminjaman berhasil dikirim',
            data: hasil
        });
    } catch (error) {
        if (error.kodeHttp === 404 || error.kodeHttp === 409) {
            return kirimError(res, error.kodeHttp, error.message);
        }
        catatError(error, 'buat pengajuan');
        return kirimError(res, 500, 'Gagal mengajukan peminjaman');
    }
});

router.post('/:id/ajukan-kembali', wajibLogin, async (req, res) => {
    if (req.session.pengguna.peran === 'admin') {
        return kirimError(res, 403, 'Gunakan tombol verifikasi pengembalian untuk peran admin');
    }

    const peminjamanId = Number(req.params.id);
    if (!Number.isInteger(peminjamanId) || peminjamanId < 1) {
        return kirimError(res, 400, 'ID peminjaman tidak valid');
    }

    try {
        const hasil = await ajukanPengembalian({
            peminjamanId,
            penggunaId: req.session.pengguna.id
        });
        return kirimJson(res, 200, {
            status: 'success',
            pesan: 'Pengajuan pengembalian terkirim. Serahkan alat agar dicek dan disetujui petugas.',
            data: hasil
        });
    } catch (error) {
        if (error.kodeHttp === 403 || error.kodeHttp === 404 || error.kodeHttp === 409) {
            return kirimError(res, error.kodeHttp, error.message);
        }
        catatError(error, 'ajukan pengembalian');
        return kirimError(res, 500, 'Gagal mengajukan pengembalian alat');
    }
});

router.patch('/:id/status', wajibLogin, wajibPeran('admin', 'petugas', 'kepala_lab'), async (req, res) => {
    const peminjamanId = Number(req.params.id);
    if (!Number.isInteger(peminjamanId) || peminjamanId < 1) {
        return kirimError(res, 400, 'ID peminjaman tidak valid');
    }

    const statusBaru = String(req.body?.status_baru || '').trim();
    const catatanPetugas = req.body?.catatan_petugas ? String(req.body.catatan_petugas).trim().slice(0, 255) : null;
    const kondisiKembali = req.body?.kondisi_kembali ? String(req.body.kondisi_kembali).trim() : null;

    const aturan = {};
    if (!STATUS_AKSI_VALID.includes(statusBaru)) {
        aturan.status_baru = 'Status aksi tidak valid';
    }
    if (statusBaru === 'dikembalikan' && !KONDISI_KEMBALI_VALID.includes(kondisiKembali)) {
        aturan.kondisi_kembali = 'Kondisi pengembalian wajib diisi (baik, rusak_ringan, atau rusak_berat)';
    }
    if (Object.keys(aturan).length > 0) {
        return kirimError(res, 422, 'Data perubahan status tidak valid', aturan);
    }

    try {
        const aktor = req.session.pengguna;
        const hasil = await ubahStatusPeminjaman({
            peminjamanId,
            penggunaId: aktor.peran === 'admin' ? null : aktor.id,
            adminId: aktor.peran === 'admin' ? aktor.id : null,
            statusBaru,
            catatanPetugas,
            kondisiKembali
        });

        return kirimJson(res, 200, {
            status: 'success',
            pesan: `Status peminjaman diubah menjadi ${statusBaru}`,
            data: hasil
        });
    } catch (error) {
        if (error.kodeHttp === 404 || error.kodeHttp === 409) {
            return kirimError(res, error.kodeHttp, error.message);
        }
        catatError(error, 'ubah status peminjaman');
        return kirimError(res, 500, 'Gagal memperbarui status peminjaman');
    }
});

export default router;
