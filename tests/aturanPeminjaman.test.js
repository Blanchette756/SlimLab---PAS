import test from 'node:test';
import assert from 'node:assert/strict';
import {
    bolehTransisi,
    validasiPengajuan,
    bolehPinjamAlat
} from '../services/aturanPeminjaman.js';

test('validasiPengajuan menerima batas bawah dan batas atas jumlah 1 sampai 5 unit', () => {
    const satu = validasiPengajuan({
        alat_id: 1,
        jumlah: 1,
        tanggal_pinjam: '2026-12-16',
        tanggal_kembali: '2026-12-16',
        keperluan: 'Praktikum Modul 1'
    });
    assert.deepEqual(satu.aturan, {});

    const lima = validasiPengajuan({
        alat_id: 1,
        jumlah: 5,
        tanggal_pinjam: '2026-12-16',
        tanggal_kembali: '2026-12-23',
        keperluan: 'Praktikum Modul 2'
    });
    assert.deepEqual(lima.aturan, {});
});

test('validasiPengajuan menolak jumlah di luar batas 1 sampai 5 unit', () => {
    const nol = validasiPengajuan({
        alat_id: 1,
        jumlah: 0,
        tanggal_pinjam: '2026-12-16',
        tanggal_kembali: '2026-12-17',
        keperluan: 'Praktikum Modul 1'
    });
    assert.ok(nol.aturan.jumlah);

    const enam = validasiPengajuan({
        alat_id: 1,
        jumlah: 6,
        tanggal_pinjam: '2026-12-16',
        tanggal_kembali: '2026-12-17',
        keperluan: 'Praktikum Modul 1'
    });
    assert.ok(enam.aturan.jumlah);
});

test('validasiPengajuan menolak durasi melebihi 7 hari atau tanggal kembali lebih awal', () => {
    const delapanHari = validasiPengajuan({
        alat_id: 1,
        jumlah: 2,
        tanggal_pinjam: '2026-12-16',
        tanggal_kembali: '2026-12-24',
        keperluan: 'Praktikum Jaringan'
    });
    assert.ok(delapanHari.aturan.tanggal_kembali);

    const terbalik = validasiPengajuan({
        alat_id: 1,
        jumlah: 2,
        tanggal_pinjam: '2026-12-18',
        tanggal_kembali: '2026-12-16',
        keperluan: 'Praktikum Jaringan'
    });
    assert.ok(terbalik.aturan.tanggal_kembali);
});

test('bolehPinjamAlat memeriksa status perbaikan dan kecukupan stok', () => {
    const tidakAda = bolehPinjamAlat(null, 1);
    assert.equal(tidakAda.boleh, false);
    assert.equal(tidakAda.kodeHttp, 404);

    const perbaikan = bolehPinjamAlat({ status: 'perbaikan', stok_tersedia: 2 }, 1);
    assert.equal(perbaikan.boleh, false);
    assert.equal(perbaikan.kodeHttp, 409);

    const stokKurang = bolehPinjamAlat({ status: 'tersedia', stok_tersedia: 1 }, 2);
    assert.equal(stokKurang.boleh, false);
    assert.equal(stokKurang.kodeHttp, 409);

    const cukup = bolehPinjamAlat({ status: 'tersedia', stok_tersedia: 3 }, 2);
    assert.equal(cukup.boleh, true);
});

test('bolehTransisi hanya mengizinkan alur status peminjaman yang sah', () => {
    assert.equal(bolehTransisi('menunggu', 'disetujui'), true);
    assert.equal(bolehTransisi('menunggu', 'ditolak'), true);
    assert.equal(bolehTransisi('disetujui', 'dipinjam'), true);
    assert.equal(bolehTransisi('dipinjam', 'pengajuan_kembali'), true);
    assert.equal(bolehTransisi('pengajuan_kembali', 'dikembalikan'), true);
    assert.equal(bolehTransisi('pengajuan_kembali', 'dipinjam'), true);
    assert.equal(bolehTransisi('dipinjam', 'dikembalikan'), true);

    assert.equal(bolehTransisi('menunggu', 'dikembalikan'), false);
    assert.equal(bolehTransisi('menunggu', 'pengajuan_kembali'), false);
    assert.equal(bolehTransisi('ditolak', 'disetujui'), false);
    assert.equal(bolehTransisi('dikembalikan', 'dipinjam'), false);
});
