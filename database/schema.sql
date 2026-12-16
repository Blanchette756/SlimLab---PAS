CREATE TABLE IF NOT EXISTS pengguna (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    npm_atau_nip VARCHAR(30) NOT NULL UNIQUE,
    nama VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    peran ENUM('mahasiswa', 'petugas', 'kepala_lab') NOT NULL DEFAULT 'mahasiswa',
    aktif TINYINT(1) NOT NULL DEFAULT 1,
    dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    aktif TINYINT(1) NOT NULL DEFAULT 1,
    dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS alat (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    kode VARCHAR(30) NOT NULL UNIQUE,
    nama VARCHAR(150) NOT NULL,
    kategori VARCHAR(80) NOT NULL,
    lokasi_lab VARCHAR(100) NOT NULL,
    stok_total INT UNSIGNED NOT NULL DEFAULT 1,
    stok_tersedia INT UNSIGNED NOT NULL DEFAULT 1,
    kondisi ENUM('baik', 'rusak_ringan', 'rusak_berat') NOT NULL DEFAULT 'baik',
    status ENUM('tersedia', 'dipinjam', 'perbaikan') NOT NULL DEFAULT 'tersedia',
    diperbarui_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_stok_wajar CHECK (stok_tersedia <= stok_total)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS peminjaman (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    kode_transaksi VARCHAR(30) NOT NULL UNIQUE,
    pengguna_id INT UNSIGNED NOT NULL,
    alat_id INT UNSIGNED NOT NULL,
    jumlah INT UNSIGNED NOT NULL,
    tanggal_pinjam DATE NOT NULL,
    tanggal_kembali DATE NOT NULL,
    keperluan VARCHAR(255) NOT NULL,
    status ENUM('menunggu', 'disetujui', 'ditolak', 'dipinjam', 'pengajuan_kembali', 'dikembalikan') NOT NULL DEFAULT 'menunggu',
    catatan_petugas VARCHAR(255) NULL,
    kondisi_kembali ENUM('baik', 'rusak_ringan', 'rusak_berat') NULL,
    disetujui_oleh INT UNSIGNED NULL,
    disetujui_admin_id INT UNSIGNED NULL,
    dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    diperbarui_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_peminjaman_pengguna FOREIGN KEY (pengguna_id) REFERENCES pengguna(id) ON DELETE RESTRICT,
    CONSTRAINT fk_peminjaman_alat FOREIGN KEY (alat_id) REFERENCES alat(id) ON DELETE RESTRICT,
    CONSTRAINT fk_peminjaman_petugas FOREIGN KEY (disetujui_oleh) REFERENCES pengguna(id) ON DELETE SET NULL,
    CONSTRAINT fk_peminjaman_admin FOREIGN KEY (disetujui_admin_id) REFERENCES admin(id) ON DELETE SET NULL,
    CONSTRAINT chk_jumlah_positif CHECK (jumlah >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_log (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    pengguna_id INT UNSIGNED NULL,
    admin_id INT UNSIGNED NULL,
    aksi VARCHAR(80) NOT NULL,
    entitas VARCHAR(50) NOT NULL,
    entitas_id INT UNSIGNED NOT NULL,
    status_sebelum VARCHAR(50) NULL,
    status_sesudah VARCHAR(50) NULL,
    keterangan VARCHAR(255) NULL,
    dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_pengguna FOREIGN KEY (pengguna_id) REFERENCES pengguna(id) ON DELETE RESTRICT,
    CONSTRAINT fk_audit_admin FOREIGN KEY (admin_id) REFERENCES admin(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS percobaan_login (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ip_address VARCHAR(64) NOT NULL,
    identitas VARCHAR(190) NOT NULL,
    waktu_coba TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_percobaan_ip_identitas (ip_address, identitas, waktu_coba)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
