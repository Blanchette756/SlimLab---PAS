import { kirimError } from '../config/respon.js';

const BATAS_IDLE_MS = 30 * 60 * 1000;

export function wajibLogin(req, res, next) {
    const pengguna = req.session?.pengguna;
    if (!pengguna) {
        return kirimError(res, 401, 'Silakan masuk terlebih dahulu');
    }

    const sekarang = Date.now();
    const terakhir = req.session.terakhirAktif || sekarang;
    if (sekarang - terakhir > BATAS_IDLE_MS) {
        return req.session.destroy(() => {
            kirimError(res, 401, 'Sesi telah berakhir karena tidak aktif');
        });
    }

    req.session.terakhirAktif = sekarang;
    return next();
}

export function wajibPeran(...daftarPeran) {
    return (req, res, next) => {
        const pengguna = req.session?.pengguna;
        if (!pengguna) {
            return kirimError(res, 401, 'Silakan masuk terlebih dahulu');
        }
        if (!daftarPeran.includes(pengguna.peran)) {
            return kirimError(res, 403, 'Akses ditolak untuk peran Anda');
        }
        return next();
    };
}
