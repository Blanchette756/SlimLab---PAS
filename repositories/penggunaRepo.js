import { db } from '../config/database.js';

export async function cariDariIdentitas(identitas) {
    const [rows] = await db().execute(
        `SELECT id, npm_atau_nip, nama, email, password_hash, peran, aktif
         FROM pengguna
         WHERE (LOWER(email) = LOWER(?) OR npm_atau_nip = ?)
         LIMIT 1`,
        [identitas, identitas]
    );
    return rows[0] || null;
}

export async function cekDuplikat(email, npmAtauNip) {
    const [rows] = await db().execute(
        `SELECT id, email, npm_atau_nip
         FROM pengguna
         WHERE LOWER(email) = LOWER(?) OR npm_atau_nip = ?
         LIMIT 1`,
        [email, npmAtauNip]
    );
    return rows[0] || null;
}

export async function buatPengguna({ npmAtauNip, nama, email, passwordHash, peran = 'mahasiswa' }) {
    const [hasil] = await db().execute(
        `INSERT INTO pengguna (npm_atau_nip, nama, email, password_hash, peran)
         VALUES (?, ?, ?, ?, ?)`,
        [npmAtauNip, nama, email, passwordHash, peran]
    );
    return hasil.insertId;
}

export async function sisaBlokirLogin(ip, identitas, batas = 5, jendelaDetik = 900) {
    const [rows] = await db().execute(
        `SELECT COUNT(*) AS total,
                TIMESTAMPDIFF(SECOND, NOW(), DATE_ADD(MAX(waktu_coba), INTERVAL ? SECOND)) AS sisa
         FROM percobaan_login
         WHERE ip_address = ?
           AND LOWER(identitas) = LOWER(?)
           AND waktu_coba >= DATE_SUB(NOW(), INTERVAL ? SECOND)`,
        [jendelaDetik, ip, identitas, jendelaDetik]
    );
    const data = rows[0];
    if (!data || Number(data.total) < batas) {
        return 0;
    }
    return Math.max(0, Number(data.sisa || 0));
}

export async function catatLoginGagal(ip, identitas) {
    await db().execute(
        `INSERT INTO percobaan_login (ip_address, identitas) VALUES (?, ?)`,
        [ip, identitas]
    );
}

export async function cariAdminDariEmail(email) {
    const [rows] = await db().execute(
        `SELECT id, nama, email, password_hash, aktif
         FROM admin
         WHERE LOWER(email) = LOWER(?)
         LIMIT 1`,
        [email]
    );
    return rows[0] || null;
}

export async function daftarPengguna() {
    const [rows] = await db().execute(
        `SELECT id, npm_atau_nip, nama, email, peran, aktif, dibuat_pada
         FROM pengguna
         ORDER BY id DESC`
    );
    return rows;
}

export async function ubahPengguna(id, { peran, aktif }) {
    await db().execute(
        `UPDATE pengguna SET peran = ?, aktif = ? WHERE id = ?`,
        [peran, aktif, id]
    );
    const [rows] = await db().execute(
        `SELECT id, npm_atau_nip, nama, email, peran, aktif, dibuat_pada
         FROM pengguna WHERE id = ? LIMIT 1`,
        [id]
    );
    return rows[0] || null;
}

export async function cariPenggunaDariId(id) {
    const [rows] = await db().execute(
        `SELECT id, npm_atau_nip, nama, email, peran, aktif
         FROM pengguna WHERE id = ? LIMIT 1`,
        [id]
    );
    return rows[0] || null;
}

export async function jumlahPeminjamanPengguna(penggunaId) {
    const [rows] = await db().execute(
        `SELECT COUNT(*) AS total FROM peminjaman WHERE pengguna_id = ?`,
        [penggunaId]
    );
    return Number(rows[0]?.total || 0);
}

export async function hapusPengguna(id) {
    const koneksi = await db().getConnection();
    try {
        await koneksi.beginTransaction();
        await koneksi.execute(`UPDATE audit_log SET pengguna_id = NULL WHERE pengguna_id = ?`, [id]);
        await koneksi.execute(`DELETE FROM pengguna WHERE id = ?`, [id]);
        await koneksi.commit();
    } catch (error) {
        await koneksi.rollback();
        throw error;
    } finally {
        koneksi.release();
    }
}

export async function hapusLoginGagal(ip, identitas) {
    await db().execute(
        `DELETE FROM percobaan_login WHERE ip_address = ? AND LOWER(identitas) = LOWER(?)`,
        [ip, identitas]
    );
}
