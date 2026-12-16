import { Router } from 'express';
import { kirimJson, kirimError, catatError } from '../config/respon.js';
import { wajibLogin, wajibPeran } from '../middleware/autentikasi.js';
import {
    daftarAlat,
    ringkasanAlat,
    cariAlatDariId,
    cariAlatDariKode,
    tambahAlat,
    ubahStatusAlat
} from '../repositories/alatRepo.js';
import { catatAudit } from '../repositories/auditRepo.js';

const router = Router();
const KONDISI_VALID = ['baik', 'rusak_ringan', 'rusak_berat'];
const STATUS_VALID = ['tersedia', 'dipinjam', 'perbaikan'];

router.get('/', wajibLogin, async (req, res) => {
    try {
        const cari = String(req.query.cari || '').trim().slice(0, 100);
        const lokasi = String(req.query.lokasi || '').trim().slice(0, 100);
        const statusInput = String(req.query.status || '').trim();
        const status = STATUS_VALID.includes(statusInput) ? statusInput : '';

        const [daftar, ringkasan] = await Promise.all([
            daftarAlat({ cari, lokasi, status }),
            ringkasanAlat()
        ]);

        return kirimJson(res, 200, {
            status: 'success',
            pesan: 'Data alat berhasil diambil',
            data: { daftar, ringkasan }
        });
    } catch (error) {
        catatError(error, 'ambil daftar alat');
        return kirimError(res, 500, 'Gagal mengambil daftar alat');
    }
});

router.post('/', wajibLogin, wajibPeran('petugas', 'kepala_lab'), async (req, res) => {
    const kode = String(req.body?.kode || '').trim().toUpperCase();
    const nama = String(req.body?.nama || '').trim();
    const kategori = String(req.body?.kategori || '').trim();
    const lokasiLab = String(req.body?.lokasi_lab || '').trim();
    const stokTotal = Number(req.body?.stok_total);
    const kondisi = String(req.body?.kondisi || 'baik').trim();
    const status = String(req.body?.status || 'tersedia').trim();

    const aturan = {};
    if (!/^[A-Z0-9-]{3,30}$/.test(kode)) {
        aturan.kode = 'Kode alat wajib 3 sampai 30 karakter huruf kapital, angka, atau tanda hubung';
    }
    if (nama.length < 3 || nama.length > 150) {
        aturan.nama = 'Nama alat wajib 3 sampai 150 karakter';
    }
    if (kategori.length < 2 || kategori.length > 80) {
        aturan.kategori = 'Kategori wajib diisi';
    }
    if (lokasiLab.length < 2 || lokasiLab.length > 100) {
        aturan.lokasi_lab = 'Lokasi laboratorium wajib diisi';
    }
    if (!Number.isInteger(stokTotal) || stokTotal < 1 || stokTotal > 500) {
        aturan.stok_total = 'Stok total harus bilangan bulat 1 sampai 500';
    }
    if (!KONDISI_VALID.includes(kondisi)) {
        aturan.kondisi = 'Kondisi harus baik, rusak_ringan, atau rusak_berat';
    }
    if (!STATUS_VALID.includes(status)) {
        aturan.status = 'Status harus tersedia, dipinjam, atau perbaikan';
    }

    if (Object.keys(aturan).length > 0) {
        return kirimError(res, 422, 'Data alat tidak valid', aturan);
    }

    try {
        const sudahAda = await cariAlatDariKode(kode);
        if (sudahAda) {
            return kirimError(res, 409, 'Kode alat sudah terdaftar');
        }

        const alatBaru = await tambahAlat({
            kode,
            nama,
            kategori,
            lokasiLab,
            stokTotal,
            kondisi,
            status
        });

        await catatAudit(null, {
            penggunaId: req.session.pengguna.id,
            aksi: 'TAMBAH_ALAT',
            entitas: 'alat',
            entitasId: alatBaru.id,
            statusSebelum: null,
            statusSesudah: alatBaru.status,
            keterangan: `Menambahkan alat ${alatBaru.kode} (${alatBaru.nama})`
        });

        return kirimJson(res, 201, {
            status: 'success',
            pesan: 'Alat laboratorium berhasil ditambahkan',
            data: alatBaru
        });
    } catch (error) {
        catatError(error, 'tambah alat');
        return kirimError(res, 500, 'Gagal menambahkan alat');
    }
});

router.patch('/:id/status', wajibLogin, wajibPeran('petugas', 'kepala_lab'), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        return kirimError(res, 400, 'ID alat tidak valid');
    }

    const kondisi = String(req.body?.kondisi || '').trim();
    const status = String(req.body?.status || '').trim();
    const aturan = {};

    if (!KONDISI_VALID.includes(kondisi)) {
        aturan.kondisi = 'Kondisi tidak valid';
    }
    if (!STATUS_VALID.includes(status)) {
        aturan.status = 'Status tidak valid';
    }
    if (Object.keys(aturan).length > 0) {
        return kirimError(res, 422, 'Data pembaruan status alat tidak valid', aturan);
    }

    try {
        const lama = await cariAlatDariId(id);
        if (!lama) {
            return kirimError(res, 404, 'Alat tidak ditemukan');
        }

        const stokTersedia = status === 'perbaikan' ? 0 : lama.stok_tersedia;
        const terbaru = await ubahStatusAlat(id, { kondisi, status, stokTersedia });

        await catatAudit(null, {
            penggunaId: req.session.pengguna.id,
            aksi: 'UBAH_STATUS_ALAT',
            entitas: 'alat',
            entitasId: id,
            statusSebelum: lama.status,
            statusSesudah: terbaru.status,
            keterangan: `Mengubah status ${lama.kode} (${lama.kondisi} -> ${kondisi})`
        });

        return kirimJson(res, 200, {
            status: 'success',
            pesan: 'Status dan kondisi alat diperbarui',
            data: terbaru
        });
    } catch (error) {
        catatError(error, 'ubah status alat');
        return kirimError(res, 500, 'Gagal memperbarui status alat');
    }
});

export default router;
