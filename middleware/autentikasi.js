import { kirimError } from '../config/respon.js';

const BATAS_IDLE_MS = 30 * 60 * 1000;
const METODE_MUTASI = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function sesiMasihAktif(req) {
    const pengguna = req.session?.pengguna;
    if (!pengguna) {
        return { aktif: false, kadaluarsa: false };
    }

    const sekarang = Date.now();
    const terakhir = req.session.terakhirAktif || sekarang;
    if (sekarang - terakhir > BATAS_IDLE_MS) {
        req.session.destroy(() => {});
        return { aktif: false, kadaluarsa: true };
    }

    req.session.terakhirAktif = sekarang;
    return { aktif: true, kadaluarsa: false, pengguna };
}

export function wajibLogin(req, res, next) {
    const status = sesiMasihAktif(req);
    if (!status.aktif) {
        const pesan = status.kadaluarsa
            ? 'Sesi telah berakhir karena tidak aktif'
            : 'Silakan masuk terlebih dahulu';
        return kirimError(res, 401, pesan);
    }
    return next();
}

export function wajibPeran(...daftarPeran) {
    return (req, res, next) => {
        const status = sesiMasihAktif(req);
        if (!status.aktif) {
            return kirimError(res, 401, 'Silakan masuk terlebih dahulu');
        }
        if (!daftarPeran.includes(status.pengguna.peran)) {
            return kirimError(res, 403, 'Akses ditolak untuk peran Anda');
        }
        return next();
    };
}

export function wajibHalamanLogin(daftarPeran = null) {
    return (req, res, next) => {
        res.setHeader('Cache-Control', 'no-store');
        const status = sesiMasihAktif(req);
        if (!status.aktif) {
            return res.redirect('/login.html');
        }
        if (daftarPeran && !daftarPeran.includes(status.pengguna.peran)) {
            return res.redirect('/index.html');
        }
        return next();
    };
}

export function cegahCsrfOrigin(req, res, next) {
    if (!METODE_MUTASI.has(req.method)) {
        return next();
    }

    const sumber = req.get('origin') || req.get('referer');
    if (!sumber) {
        return next();
    }

    try {
        const hostAsal = new URL(sumber).host;
        const hostServer = req.get('x-forwarded-host') || req.get('host');
        if (hostServer && hostAsal !== hostServer) {
            return kirimError(res, 403, 'Permintaan lintas asal ditolak');
        }
    } catch {
        return kirimError(res, 403, 'Header asal permintaan tidak valid');
    }

    return next();
}
