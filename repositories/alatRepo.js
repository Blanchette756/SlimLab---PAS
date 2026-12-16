import { db } from '../config/database.js';

export async function daftarAlat({ cari = '', lokasi = '', status = '' } = {}) {
    const syarat = [];
    const params = [];

    if (cari) {
        const cariAman = cari.replace(/[\\%_]/g, '\\$&');
        syarat.push("(kode LIKE ? ESCAPE '\\\\' OR nama LIKE ? ESCAPE '\\\\')");
        params.push(`%${cariAman}%`, `%${cariAman}%`);
    }
    if (lokasi) {
        syarat.push('lokasi_lab = ?');
        params.push(lokasi);
    }
    if (status) {
        syarat.push('status = ?');
        params.push(status);
    }

    const klausaWhere = syarat.length > 0 ? `WHERE ${syarat.join(' AND ')}` : '';
    const [rows] = await db().execute(
        `SELECT id, kode, nama, kategori, lokasi_lab, stok_total, stok_tersedia, kondisi, status, diperbarui_pada
         FROM alat
         ${klausaWhere}
         ORDER BY kode ASC`,
        params
    );
    return rows;
}

export async function ringkasanAlat() {
    const [rows] = await db().execute(
        `SELECT COUNT(*) AS total_jenis,
                COALESCE(SUM(stok_total), 0) AS total_stok,
                COALESCE(SUM(stok_tersedia), 0) AS unit_tersedia,
                COALESCE(SUM(CASE WHEN status = 'perbaikan' THEN 1 ELSE 0 END), 0) AS dalam_perbaikan
         FROM alat`
    );
    const data = rows[0] || {};
    return {
        total_jenis: Number(data.total_jenis || 0),
        total_stok: Number(data.total_stok || 0),
        unit_tersedia: Number(data.unit_tersedia || 0),
        dalam_perbaikan: Number(data.dalam_perbaikan || 0)
    };
}

export async function cariAlatDariId(id) {
    const [rows] = await db().execute(
        `SELECT id, kode, nama, kategori, lokasi_lab, stok_total, stok_tersedia, kondisi, status
         FROM alat WHERE id = ? LIMIT 1`,
        [id]
    );
    return rows[0] || null;
}

export async function cariAlatDariKode(kode) {
    const [rows] = await db().execute(
        `SELECT id, kode FROM alat WHERE UPPER(kode) = UPPER(?) LIMIT 1`,
        [kode]
    );
    return rows[0] || null;
}

export async function tambahAlat(data) {
    const stokTersedia = data.status === 'perbaikan' ? 0 : data.stokTotal;
    const [hasil] = await db().execute(
        `INSERT INTO alat (kode, nama, kategori, lokasi_lab, stok_total, stok_tersedia, kondisi, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            data.kode.toUpperCase(),
            data.nama,
            data.kategori,
            data.lokasiLab,
            data.stokTotal,
            stokTersedia,
            data.kondisi,
            data.status
        ]
    );
    return cariAlatDariId(hasil.insertId);
}

export async function ubahStatusAlat(id, { kondisi, status, stokTersedia }) {
    await db().execute(
        `UPDATE alat
         SET kondisi = ?, status = ?, stok_tersedia = ?
         WHERE id = ?`,
        [kondisi, status, stokTersedia, id]
    );
    return cariAlatDariId(id);
}

export async function perbaruiAlat(id, data) {
    await db().execute(
        `UPDATE alat
         SET kode = ?, nama = ?, kategori = ?, lokasi_lab = ?,
             stok_total = ?, stok_tersedia = ?, kondisi = ?, status = ?
         WHERE id = ?`,
        [
            data.kode.toUpperCase(),
            data.nama,
            data.kategori,
            data.lokasiLab,
            data.stokTotal,
            data.stokTersedia,
            data.kondisi,
            data.status,
            id
        ]
    );
    return cariAlatDariId(id);
}

export async function jumlahPeminjamanAlat(alatId) {
    const [rows] = await db().execute(
        `SELECT COUNT(*) AS total FROM peminjaman WHERE alat_id = ?`,
        [alatId]
    );
    return Number(rows[0]?.total || 0);
}

export async function hapusAlat(id) {
    await db().execute(`DELETE FROM alat WHERE id = ?`, [id]);
}
