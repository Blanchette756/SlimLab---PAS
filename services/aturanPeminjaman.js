export const TRANSISI_STATUS = {
    menunggu: ['disetujui', 'ditolak'],
    disetujui: ['dipinjam', 'ditolak'],
    dipinjam: ['pengajuan_kembali', 'dikembalikan'],
    pengajuan_kembali: ['dikembalikan', 'dipinjam'],
    ditolak: [],
    dikembalikan: []
};

export const KONDISI_KEMBALI_VALID = ['baik', 'rusak_ringan', 'rusak_berat'];

export function bolehTransisi(dari, ke) {
    const daftar = TRANSISI_STATUS[dari];
    return Array.isArray(daftar) && daftar.includes(ke);
}

export function validasiPengajuan(body) {
    const aturan = {};
    const alatId = Number(body?.alat_id);
    const jumlah = Number(body?.jumlah);
    const tanggalPinjam = String(body?.tanggal_pinjam || '').trim();
    const tanggalKembali = String(body?.tanggal_kembali || '').trim();
    const keperluan = String(body?.keperluan || '').trim();

    if (!Number.isInteger(alatId) || alatId < 1) {
        aturan.alat_id = 'Alat laboratorium wajib dipilih';
    }
    if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 5) {
        aturan.jumlah = 'Jumlah pinjam harus antara 1 sampai 5 unit';
    }

    const formatTanggal = /^\d{4}-\d{2}-\d{2}$/;
    if (!formatTanggal.test(tanggalPinjam)) {
        aturan.tanggal_pinjam = 'Tanggal pinjam wajib berformat YYYY-MM-DD';
    }
    if (!formatTanggal.test(tanggalKembali)) {
        aturan.tanggal_kembali = 'Tanggal kembali wajib berformat YYYY-MM-DD';
    }

    if (formatTanggal.test(tanggalPinjam) && formatTanggal.test(tanggalKembali)) {
        const tglMulai = new Date(`${tanggalPinjam}T00:00:00Z`);
        const tglSelesai = new Date(`${tanggalKembali}T00:00:00Z`);
        const selisihHari = Math.round((tglSelesai - tglMulai) / (1000 * 60 * 60 * 24));
        if (Number.isNaN(selisihHari) || selisihHari < 0) {
            aturan.tanggal_kembali = 'Tanggal kembali tidak boleh lebih awal dari tanggal pinjam';
        } else if (selisihHari > 7) {
            aturan.tanggal_kembali = 'Durasi peminjaman maksimal 7 hari kalender';
        }
    }

    if (keperluan.length < 5 || keperluan.length > 255) {
        aturan.keperluan = 'Keperluan wajib diisi 5 sampai 255 karakter';
    }

    return {
        data: { alatId, jumlah, tanggalPinjam, tanggalKembali, keperluan },
        aturan
    };
}

export function bolehPinjamAlat(alat, jumlah) {
    if (!alat) {
        return { boleh: false, alasan: 'Alat tidak ditemukan', kodeHttp: 404 };
    }
    if (alat.status === 'perbaikan') {
        return { boleh: false, alasan: 'Alat sedang dalam perbaikan dan tidak dapat dipinjam', kodeHttp: 409 };
    }
    if (Number(alat.stok_tersedia) < Number(jumlah)) {
        return {
            boleh: false,
            alasan: `Stok tersedia hanya ${alat.stok_tersedia} unit`,
            kodeHttp: 409
        };
    }
    return { boleh: true, alasan: '', kodeHttp: 200 };
}
