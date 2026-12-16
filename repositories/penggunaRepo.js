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

export async function hapusLoginGagal(ip, identitas) {
    await db().execute(
        `DELETE FROM percobaan_login WHERE ip_address = ? AND LOWER(identitas) = LOWER(?)`,
        [ip, identitas]
    );
}
