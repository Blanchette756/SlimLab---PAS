import { db } from '../config/database.js';

export async function catatAudit(koneksi, data) {
    const pelaksana = koneksi || db();
    await pelaksana.execute(
        `INSERT INTO audit_log
         (pengguna_id, aksi, entitas, entitas_id, status_sebelum, status_sesudah, keterangan)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            data.penggunaId,
            data.aksi,
            data.entitas,
            data.entitasId,
            data.statusSebelum ?? null,
            data.statusSesudah ?? null,
            data.keterangan ?? null
        ]
    );
}

export async function daftarAudit(batas = 100) {
    const limit = Math.min(Math.max(Number(batas) || 50, 1), 200);
    const [rows] = await db().query(
        `SELECT a.id, a.aksi, a.entitas, a.entitas_id, a.status_sebelum, a.status_sesudah,
                a.keterangan, a.dibuat_pada, p.nama AS nama_pengguna, p.peran, p.npm_atau_nip
         FROM audit_log a
         JOIN pengguna p ON p.id = a.pengguna_id
         ORDER BY a.id DESC
         LIMIT ?`,
        [limit]
    );
    return rows;
}
