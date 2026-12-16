import 'dotenv/config';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

const passwordAwal = process.argv[2] || process.env.SEED_PASSWORD;

if (!passwordAwal || passwordAwal.length < 8) {
    console.error('Gunakan: node database/seed.js <password_minimal_8_karakter>');
    process.exit(1);
}

const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME || 'slimlab',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || process.env.DB_PASS || ''
});

async function jalankanSeed() {
    try {
        const passwordHash = await bcrypt.hash(passwordAwal, 12);

        const daftarPengguna = [
            ['2440304001', 'Rizky Rahmad Dani', 'rizky@ubt.ac.id', passwordHash, 'mahasiswa'],
            ['198901012020121001', 'Andi Pratama', 'petugas@ubt.ac.id', passwordHash, 'petugas'],
            ['198505152015041002', 'Kharis Hudaiby Hanif', 'kepala@ubt.ac.id', passwordHash, 'kepala_lab']
        ];

        for (const pengguna of daftarPengguna) {
            await pool.execute(
                `INSERT INTO pengguna (npm_atau_nip, nama, email, password_hash, peran)
                 VALUES (?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE nama = VALUES(nama), peran = VALUES(peran)`,
                pengguna
            );
        }

        const daftarAlat = [
            ['OSC-01', 'Osiloskop Digital Rigol DS1054Z', 'Elektronika', 'Lab Elektronika', 5, 5, 'baik', 'tersedia'],
            ['MIC-02', 'Mikrokontroler ESP32 DevKit V1', 'Mikrokontroler', 'Lab Teknik Komputer', 15, 15, 'baik', 'tersedia'],
            ['PWR-03', 'Power Supply DC 30V 5A', 'Elektronika', 'Lab Elektronika', 2, 0, 'rusak_ringan', 'perbaikan'],
            ['NET-04', 'MikroTik RouterBoard hEX S', 'Jaringan', 'Lab Jaringan', 6, 6, 'baik', 'tersedia'],
            ['SLD-05', 'Soldering Station Hakko FX-888D', 'Perangkat Keras', 'Lab Teknik Komputer', 6, 6, 'baik', 'tersedia']
        ];

        for (const alat of daftarAlat) {
            await pool.execute(
                `INSERT INTO alat (kode, nama, kategori, lokasi_lab, stok_total, stok_tersedia, kondisi, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE nama = VALUES(nama), lokasi_lab = VALUES(lokasi_lab)`,
                alat
            );
        }

        const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
        const adminPassword = String(process.env.ADMIN_PASSWORD || '');
        if (adminEmail && adminPassword.length >= 8) {
            const adminHash = await bcrypt.hash(adminPassword, 12);
            await pool.execute(
                `INSERT INTO admin (nama, email, password_hash, aktif)
                 VALUES (?, ?, ?, 1)
                 ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), aktif = 1`,
                ['Administrator Lab', adminEmail, adminHash]
            );
        }

        console.log('Seed pengguna dan alat laboratorium berhasil dijalankan.');
    } catch (error) {
        console.error('Gagal menjalankan seed:', error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

jalankanSeed();
