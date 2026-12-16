import test from 'node:test';
import assert from 'node:assert/strict';
import { wajibLogin, wajibPeran, cegahCsrfOrigin } from '../middleware/autentikasi.js';

function buatResponPalsu() {
    const respon = {
        kode: 200,
        isi: null,
        status(kode) {
            this.kode = kode;
            return this;
        },
        json(data) {
            this.isi = data;
            return this;
        }
    };
    return respon;
}

test('wajibLogin menolak permintaan tanpa sesi dengan 401 dan meloloskan sesi aktif', () => {
    const resTolak = buatResponPalsu();
    let lanjutTolak = false;
    wajibLogin({ session: {} }, resTolak, () => {
        lanjutTolak = true;
    });
    assert.equal(lanjutTolak, false);
    assert.equal(resTolak.kode, 401);

    const resLolos = buatResponPalsu();
    let lanjutLolos = false;
    const reqAktif = {
        session: {
            pengguna: { id: 1, peran: 'mahasiswa' },
            terakhirAktif: Date.now()
        }
    };
    wajibLogin(reqAktif, resLolos, () => {
        lanjutLolos = true;
    });
    assert.equal(lanjutLolos, true);
});

test('wajibLogin memutus sesi yang tidak aktif lebih dari 30 menit', () => {
    const res = buatResponPalsu();
    let lanjut = false;
    let dihancurkan = false;
    const reqKadaluarsa = {
        session: {
            pengguna: { id: 1, peran: 'mahasiswa' },
            terakhirAktif: Date.now() - 31 * 60 * 1000,
            destroy(cb) {
                dihancurkan = true;
                if (cb) cb();
            }
        }
    };
    wajibLogin(reqKadaluarsa, res, () => {
        lanjut = true;
    });
    assert.equal(lanjut, false);
    assert.equal(dihancurkan, true);
    assert.equal(res.kode, 401);
});

test('wajibPeran menolak mahasiswa dengan 403 dan mengizinkan admin serta petugas', () => {
    const penjaga = wajibPeran('admin', 'petugas', 'kepala_lab');

    const resMhs = buatResponPalsu();
    let lanjutMhs = false;
    penjaga(
        { session: { pengguna: { id: 2, peran: 'mahasiswa' }, terakhirAktif: Date.now() } },
        resMhs,
        () => {
            lanjutMhs = true;
        }
    );
    assert.equal(lanjutMhs, false);
    assert.equal(resMhs.kode, 403);

    const resAdmin = buatResponPalsu();
    let lanjutAdmin = false;
    penjaga(
        { session: { pengguna: { id: 1, peran: 'admin' }, terakhirAktif: Date.now() } },
        resAdmin,
        () => {
            lanjutAdmin = true;
        }
    );
    assert.equal(lanjutAdmin, true);
});

test('cegahCsrfOrigin memblokir permintaan mutasi lintas origin dan mengizinkan same-origin', () => {
    const resBlokir = buatResponPalsu();
    let lanjutBlokir = false;
    const reqAsing = {
        method: 'POST',
        get(header) {
            const nama = header.toLowerCase();
            if (nama === 'origin') return 'https://evil.example';
            if (nama === 'host') return 'slimlab.test';
            return '';
        }
    };
    cegahCsrfOrigin(reqAsing, resBlokir, () => {
        lanjutBlokir = true;
    });
    assert.equal(lanjutBlokir, false);
    assert.equal(resBlokir.kode, 403);

    const resSah = buatResponPalsu();
    let lanjutSah = false;
    const reqSah = {
        method: 'PATCH',
        get(header) {
            const nama = header.toLowerCase();
            if (nama === 'origin') return 'https://slimlab.test';
            if (nama === 'host') return 'slimlab.test';
            return '';
        }
    };
    cegahCsrfOrigin(reqSah, resSah, () => {
        lanjutSah = true;
    });
    assert.equal(lanjutSah, true);
});
