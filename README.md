# SlimLab — Sistem Peminjaman Alat Laboratorium

Aplikasi web peminjaman dan pengelolaan inventaris alat laboratorium untuk PAS Rekayasa Perangkat Lunak, Program Studi Teknik Komputer, Universitas Borneo Tarakan.

- **Nama:** Rizky Rahmad Dani 
- **Npm:** 2440304001
- **Live App:** https://sonic-mediumpurple-quail-61.hostingersite.com


## Fitur Utama

- **Autentikasi & Peran:** Daftar akun mahasiswa, login sesi (`mahasiswa`, `petugas`, `kepala_lab`, `admin`), rate limit, dan idle timeout 30 menit.
- **Katalog & Inventaris:** Pencarian, filter lokasi lab dinamis, status kesiapan, jadwal mingguan interaktif, serta CRUD alat untuk admin/petugas.
- **Peminjaman & Verifikasi Kembali:** Batas 1–5 unit & maksimal 7 hari, transaksi MySQL (`FOR UPDATE`), pengajuan kembali oleh mahasiswa, serta cek & persetujuan kondisi alat oleh petugas/admin.
- **Laporan & Audit Log:** Rekap peminjaman, ekspor CSV, audit log perubahan status, dan kelola akun pengguna (khusus admin).

## Cara Menjalankan Lokal

1. Install dependensi:
   ```powershell
   npm install
   ```
2. Salin `.env.example` menjadi `.env`, lalu sesuaikan koneksi MySQL dan `SESSION_SECRET`.
3. Impor skema database `database/schema.sql` ke MySQL.
4. Jalankan seed data awal:
   ```powershell
   node database/seed.js PasswordMinimal8Karakter
   ```
5. Jalankan aplikasi:
   ```powershell
   npm start
   ```
   Akses melalui `http://localhost:3000`.

## Pengujian Otomatis

```powershell
npm test
```