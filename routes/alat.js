import { Router } from 'express';
import { kirimJson, kirimError, catatError } from '../config/respon.js';
import { wajibLogin, wajibPeran } from '../middleware/autentikasi.js';
import {
    daftarAlat,
    ringkasanAlat,
    cariAlatDariId,
    cariAlatDariKode,
    tambahAlat,
    ubahStatusAlat,
    perbaruiAlat,
    jumlahPeminjamanAlat,
    hapusAlat
} from '../repositories/alatRepo.js';
import { catatAudit } from '../repositories/auditRepo.js';

const router = Router();
const KONDISI_VALID = ['baik', 'rusak_ringan', 'rusak_berat'];
const STATUS_VALID = ['tersedia', 'dipinjam', 'perbaikan'];

function aktorAudit(pengguna) {
    return pengguna.peran === 'admin'
        ? { penggunaId: null, adminId: pengguna.id }
        : { penggunaId: pengguna.id, adminId: null };
}

function buatKodeAlatOtomatis() {
    const waktu = Date.now().toString(36).toUpperCase().slice(-5);
    const acak = Math.floor(100 + Math.random() * 900);
    return `INV-${waktu}${acak}`;
}

function validasiInputAlat(body, kodeLama = '') {
    const kodeInput = String(body?.kode || '').trim().toUpperCase();
    const kode = kodeInput || kodeLama || buatKodeAlatOtomatis();
    const nama = String(body?.nama || '').trim();
    const kategori = String(body?.kategori || '').trim();
    const lokasiLab = String(body?.lokasi_lab || '').trim();
    const stokTotal = Number(body?.stok_total);
    const kondisi = String(body?.kondisi || 'baik').trim();
    const status = String(body?.status || 'tersedia').trim();

    const aturan = {};
    if (kodeInput && !/^[A-Z0-9-]{3,30}$/.test(kodeInput)) {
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

    return { kode, nama, kategori, lokasiLab, stokTotal, kondisi, status, aturan };
}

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

router.post('/', wajibLogin, wajibPeran('admin', 'petugas', 'kepala_lab'), async (req, res) => {
    const { kode, nama, kategori, lokasiLab, stokTotal, kondisi, status, aturan } = validasiInputAlat(req.body);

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
            ...aktorAudit(req.session.pengguna),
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

router.put('/:id', wajibLogin, wajibPeran('admin', 'petugas', 'kepala_lab'), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        return kirimError(res, 400, 'ID alat tidak valid');
    }

    try {
        const lama = await cariAlatDariId(id);
        if (!lama) {
            return kirimError(res, 404, 'Alat tidak ditemukan');
        }

        const { kode, nama, kategori, lokasiLab, stokTotal, kondisi, status, aturan } = validasiInputAlat(req.body, lama.kode);
        if (Object.keys(aturan).length > 0) {
            return kirimError(res, 422, 'Data alat tidak valid', aturan);
        }

        const duplikat = await cariAlatDariKode(kode);
        if (duplikat && Number(duplikat.id) !== id) {
            return kirimError(res, 409, 'Kode alat sudah digunakan alat lain');
        }

        const sedangKeluar = Math.max(0, Number(lama.stok_total) - Number(lama.stok_tersedia));
        if (stokTotal < sedangKeluar) {
            return kirimError(res, 422, `Stok total tidak boleh kurang dari unit yang sedang dipinjam (${sedangKeluar})`, {
                stok_total: `Minimal ${sedangKeluar} karena masih ada unit dipinjam`
            });
        }

        const stokTersedia = status === 'perbaikan' ? 0 : Math.max(0, stokTotal - sedangKeluar);
        const terbaru = await perbaruiAlat(id, {
            kode,
            nama,
            kategori,
            lokasiLab,
            stokTotal,
            stokTersedia,
            kondisi,
            status
        });

        await catatAudit(null, {
            ...aktorAudit(req.session.pengguna),
            aksi: 'UBAH_ALAT',
            entitas: 'alat',
            entitasId: id,
            statusSebelum: lama.status,
            statusSesudah: terbaru.status,
            keterangan: `Memperbarui data alat ${terbaru.kode} (${terbaru.nama})`
        });

        return kirimJson(res, 200, {
            status: 'success',
            pesan: 'Data alat laboratorium diperbarui',
            data: terbaru
        });
    } catch (error) {
        catatError(error, 'ubah alat');
        return kirimError(res, 500, 'Gagal memperbarui data alat');
    }
});

router.patch('/:id/status', wajibLogin, wajibPeran('admin', 'petugas', 'kepala_lab'), async (req, res) => {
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
            ...aktorAudit(req.session.pengguna),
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

router.delete('/:id', wajibLogin, wajibPeran('admin', 'petugas', 'kepala_lab'), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        return kirimError(res, 400, 'ID alat tidak valid');
    }

    try {
        const lama = await cariAlatDariId(id);
        if (!lama) {
            return kirimError(res, 404, 'Alat tidak ditemukan');
        }

        const terpakai = await jumlahPeminjamanAlat(id);
        if (terpakai > 0) {
            return kirimError(res, 409, 'Alat tidak dapat dihapus karena masih memiliki riwayat peminjaman');
        }

        await hapusAlat(id);
        await catatAudit(null, {
            ...aktorAudit(req.session.pengguna),
            aksi: 'HAPUS_ALAT',
            entitas: 'alat',
            entitasId: id,
            statusSebelum: lama.status,
            statusSesudah: 'dihapus',
            keterangan: `Menghapus alat ${lama.kode} (${lama.nama})`
        });

        return kirimJson(res, 200, {
            status: 'success',
            pesan: `Alat ${lama.kode} berhasil dihapus`
        });
    } catch (error) {
        catatError(error, 'hapus alat');
        return kirimError(res, 500, 'Gagal menghapus alat');
    }
});

export default router;
