import { db } from '../config/database.js';
import { bolehTransisi, bolehPinjamAlat } from '../services/aturanPeminjaman.js';
import { catatAudit } from './auditRepo.js';

function buatKodeTransaksi() {
    const sekarang = new Date();
    const tgl = sekarang.toISOString().slice(2, 10).replace(/-/g, '');
    const acak = Math.floor(1000 + Math.random() * 9000);
    return `PJM-${tgl}-${acak}`;
}

export async function daftarPeminjaman({ penggunaId = null, semua = false, status = '', dari = '', sampai = '' } = {}) {
    const syarat = [];
    const params = [];

    if (!semua && penggunaId) {
        syarat.push('p.pengguna_id = ?');
        params.push(penggunaId);
    }
    if (status) {
        syarat.push('p.status = ?');
        params.push(status);
    }
    if (dari) {
        syarat.push('p.tanggal_pinjam >= ?');
        params.push(dari);
    }
    if (sampai) {
        syarat.push('p.tanggal_pinjam <= ?');
        params.push(sampai);
    }

    const klausaWhere = syarat.length > 0 ? `WHERE ${syarat.join(' AND ')}` : '';
    const [rows] = await db().execute(
        `SELECT p.id, p.kode_transaksi, p.pengguna_id, p.alat_id, p.jumlah,
                DATE_FORMAT(p.tanggal_pinjam, '%Y-%m-%d') AS tanggal_pinjam,
                DATE_FORMAT(p.tanggal_kembali, '%Y-%m-%d') AS tanggal_kembali,
                p.keperluan, p.status, p.catatan_petugas, p.kondisi_kembali,
                p.dibuat_pada, p.diperbarui_pada,
                u.nama AS nama_peminjam, u.npm_atau_nip,
                a.kode AS kode_alat, a.nama AS nama_alat, a.lokasi_lab
         FROM peminjaman p
         JOIN pengguna u ON u.id = p.pengguna_id
         JOIN alat a ON a.id = p.alat_id
         ${klausaWhere}
         ORDER BY p.id DESC`,
        params
    );
    return rows;
}

export async function buatPengajuan({ penggunaId, alatId, jumlah, tanggalPinjam, tanggalKembali, keperluan }) {
    const koneksi = await db().getConnection();
    try {
        await koneksi.beginTransaction();

        const [alatRows] = await koneksi.execute(
            `SELECT id, kode, nama, stok_tersedia, status FROM alat WHERE id = ? FOR UPDATE`,
            [alatId]
        );
        const alat = alatRows[0] || null;
        const cek = bolehPinjamAlat(alat, jumlah);
        if (!cek.boleh) {
            await koneksi.rollback();
            const error = new Error(cek.alasan);
            error.kodeHttp = cek.kodeHttp;
            throw error;
        }

        const kodeTransaksi = buatKodeTransaksi();
        const [hasil] = await koneksi.execute(
            `INSERT INTO peminjaman
             (kode_transaksi, pengguna_id, alat_id, jumlah, tanggal_pinjam, tanggal_kembali, keperluan, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'menunggu')`,
            [kodeTransaksi, penggunaId, alatId, jumlah, tanggalPinjam, tanggalKembali, keperluan]
        );

        await catatAudit(koneksi, {
            penggunaId,
            aksi: 'AJUKAN_PEMINJAMAN',
            entitas: 'peminjaman',
            entitasId: hasil.insertId,
            statusSebelum: null,
            statusSesudah: 'menunggu',
            keterangan: `Pengajuan ${kodeTransaksi} (${alat.kode} x${jumlah})`
        });

        await koneksi.commit();
        return { id: hasil.insertId, kode_transaksi: kodeTransaksi, status: 'menunggu' };
    } catch (error) {
        await koneksi.rollback();
        throw error;
    } finally {
        koneksi.release();
    }
}

export async function ajukanPengembalian({ peminjamanId, penggunaId }) {
    const koneksi = await db().getConnection();
    try {
        await koneksi.beginTransaction();

        const [rows] = await koneksi.execute(
            `SELECT p.id, p.kode_transaksi, p.pengguna_id, p.status, a.kode AS kode_alat
             FROM peminjaman p
             JOIN alat a ON a.id = p.alat_id
             WHERE p.id = ? FOR UPDATE`,
            [peminjamanId]
        );
        const lama = rows[0];
        if (!lama) {
            const error = new Error('Data peminjaman tidak ditemukan');
            error.kodeHttp = 404;
            throw error;
        }
        if (Number(lama.pengguna_id) !== Number(penggunaId)) {
            const error = new Error('Anda hanya dapat mengajukan pengembalian untuk transaksi sendiri');
            error.kodeHttp = 403;
            throw error;
        }
        if (!bolehTransisi(lama.status, 'pengajuan_kembali')) {
            const error = new Error('Pengembalian hanya dapat diajukan saat status sedang dipinjam');
            error.kodeHttp = 409;
            throw error;
        }

        await koneksi.execute(
            `UPDATE peminjaman SET status = 'pengajuan_kembali' WHERE id = ?`,
            [peminjamanId]
        );

        await catatAudit(koneksi, {
            penggunaId,
            aksi: 'AJUKAN_PENGEMBALIAN',
            entitas: 'peminjaman',
            entitasId: peminjamanId,
            statusSebelum: lama.status,
            statusSesudah: 'pengajuan_kembali',
            keterangan: `Peminjam mengajukan pengembalian ${lama.kode_transaksi} (${lama.kode_alat})`
        });

        await koneksi.commit();
        return { id: peminjamanId, kode_transaksi: lama.kode_transaksi, status: 'pengajuan_kembali' };
    } catch (error) {
        await koneksi.rollback();
        throw error;
    } finally {
        koneksi.release();
    }
}

export async function ubahStatusPeminjaman({ peminjamanId, penggunaId = null, adminId = null, statusBaru, catatanPetugas = null, kondisiKembali = null }) {
    const koneksi = await db().getConnection();
    try {
        await koneksi.beginTransaction();

        const [pjmRows] = await koneksi.execute(
            `SELECT id, kode_transaksi, alat_id, jumlah, status FROM peminjaman WHERE id = ? FOR UPDATE`,
            [peminjamanId]
        );
        const lama = pjmRows[0];
        if (!lama) {
            const error = new Error('Data peminjaman tidak ditemukan');
            error.kodeHttp = 404;
            throw error;
        }

        if (!bolehTransisi(lama.status, statusBaru)) {
            const error = new Error(`Transisi status dari ${lama.status} ke ${statusBaru} tidak diizinkan`);
            error.kodeHttp = 409;
            throw error;
        }

        const [alatRows] = await koneksi.execute(
            `SELECT id, kode, stok_total, stok_tersedia, kondisi, status FROM alat WHERE id = ? FOR UPDATE`,
            [lama.alat_id]
        );
        const alat = alatRows[0];

        if (statusBaru === 'disetujui') {
            const cek = bolehPinjamAlat(alat, lama.jumlah);
            if (!cek.boleh) {
                const error = new Error(cek.alasan);
                error.kodeHttp = 409;
                throw error;
            }
            const stokSisa = Number(alat.stok_tersedia) - Number(lama.jumlah);
            const statusAlatBaru = stokSisa === 0 ? 'dipinjam' : 'tersedia';
            await koneksi.execute(
                `UPDATE alat SET stok_tersedia = ?, status = ? WHERE id = ?`,
                [stokSisa, statusAlatBaru, alat.id]
            );
        }

        if (statusBaru === 'ditolak' && lama.status === 'disetujui') {
            const stokPulih = Math.min(Number(alat.stok_total), Number(alat.stok_tersedia) + Number(lama.jumlah));
            const statusAlatBaru = alat.status === 'perbaikan' ? 'perbaikan' : 'tersedia';
            await koneksi.execute(
                `UPDATE alat SET stok_tersedia = ?, status = ? WHERE id = ?`,
                [stokPulih, statusAlatBaru, alat.id]
            );
        }

        if (statusBaru === 'dikembalikan') {
            const kondisiAkhir = kondisiKembali || 'baik';
            if (kondisiAkhir === 'rusak_berat') {
                await koneksi.execute(
                    `UPDATE alat SET kondisi = 'rusak_berat', status = 'perbaikan' WHERE id = ?`,
                    [alat.id]
                );
            } else {
                const stokPulih = Math.min(Number(alat.stok_total), Number(alat.stok_tersedia) + Number(lama.jumlah));
                await koneksi.execute(
                    `UPDATE alat SET stok_tersedia = ?, kondisi = ?, status = 'tersedia' WHERE id = ?`,
                    [stokPulih, kondisiAkhir, alat.id]
                );
            }
        }

        const penyetuju = statusBaru === 'disetujui' || statusBaru === 'ditolak' ? penggunaId : null;
        const penyetujuAdmin = statusBaru === 'disetujui' || statusBaru === 'ditolak' ? adminId : null;
        await koneksi.execute(
            `UPDATE peminjaman
             SET status = ?,
                 catatan_petugas = COALESCE(?, catatan_petugas),
                 kondisi_kembali = COALESCE(?, kondisi_kembali),
                 disetujui_oleh = COALESCE(?, disetujui_oleh),
                 disetujui_admin_id = COALESCE(?, disetujui_admin_id)
             WHERE id = ?`,
            [statusBaru, catatanPetugas, kondisiKembali, penyetuju, penyetujuAdmin, peminjamanId]
        );

        await catatAudit(koneksi, {
            penggunaId,
            adminId,
            aksi: 'UBAH_STATUS_PEMINJAMAN',
            entitas: 'peminjaman',
            entitasId: peminjamanId,
            statusSebelum: lama.status,
            statusSesudah: statusBaru,
            keterangan: `${lama.kode_transaksi} (${alat.kode}): ${lama.status} -> ${statusBaru}`
        });

        await koneksi.commit();
        return { id: peminjamanId, kode_transaksi: lama.kode_transaksi, status: statusBaru };
    } catch (error) {
        await koneksi.rollback();
        throw error;
    } finally {
        koneksi.release();
    }
}

export async function ringkasanLaporan() {
    const [rows] = await db().execute(
        `SELECT COUNT(*) AS total_transaksi,
                COALESCE(SUM(CASE WHEN status = 'menunggu' THEN 1 ELSE 0 END), 0) AS menunggu,
                COALESCE(SUM(CASE WHEN status = 'disetujui' THEN 1 ELSE 0 END), 0) AS disetujui,
                COALESCE(SUM(CASE WHEN status IN ('dipinjam', 'pengajuan_kembali') THEN 1 ELSE 0 END), 0) AS dipinjam,
                COALESCE(SUM(CASE WHEN status = 'pengajuan_kembali' THEN 1 ELSE 0 END), 0) AS pengajuan_kembali,
                COALESCE(SUM(CASE WHEN status = 'dikembalikan' THEN 1 ELSE 0 END), 0) AS dikembalikan,
                COALESCE(SUM(CASE WHEN status = 'ditolak' THEN 1 ELSE 0 END), 0) AS ditolak
         FROM peminjaman`
    );
    const data = rows[0] || {};
    return {
        total_transaksi: Number(data.total_transaksi || 0),
        menunggu: Number(data.menunggu || 0),
        disetujui: Number(data.disetujui || 0),
        dipinjam: Number(data.dipinjam || 0),
        pengajuan_kembali: Number(data.pengajuan_kembali || 0),
        dikembalikan: Number(data.dikembalikan || 0),
        ditolak: Number(data.ditolak || 0)
    };
}
