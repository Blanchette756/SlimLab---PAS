import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { kirimJson, kirimError, catatError } from '../config/respon.js';
import { wajibLogin } from '../middleware/autentikasi.js';
import {
    cariDariIdentitas,
    cariAdminDariEmail,
    cekDuplikat,
    buatPengguna,
    sisaBlokirLogin,
    catatLoginGagal,
    hapusLoginGagal
} from '../repositories/penggunaRepo.js';
import { catatAudit } from '../repositories/auditRepo.js';

const router = Router();
const HASH_PALSU = '$2a$12$LgszvZTpbzWap7xwe5040OmYZp5R/ESKSiJf4qfL02aeT2hRM/FFO';
const BATAS_LOGIN_GAGAL = 5;
const BATAS_DAFTAR_IP = 10;
const JENDELA_BLOKIR_DETIK = 900;

function simpanSesiBaru(req, profil) {
    return new Promise((resolve, reject) => {
        req.session.regenerate((error) => {
            if (error) return reject(error);
            req.session.pengguna = profil;
            req.session.terakhirAktif = Date.now();
            return req.session.save((errSimpan) => {
                if (errSimpan) return reject(errSimpan);
                return resolve();
            });
        });
    });
}

function validasiDaftar(body) {
    const aturan = {};
    const npm = String(body?.npm_atau_nip || '').trim();
    const nama = String(body?.nama || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!/^[A-Za-z0-9]{4,30}$/.test(npm)) {
        aturan.npm_atau_nip = 'NPM wajib diisi 4 sampai 30 huruf atau angka tanpa spasi';
    }
    if (nama.length < 3 || nama.length > 120) {
        aturan.nama = 'Nama lengkap wajib diisi 3 sampai 120 karakter';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) {
        aturan.email = 'Wajib diisi dengan format email yang valid';
    }
    if (password.length < 8 || password.length > 255) {
        aturan.password = 'Kata sandi minimal 8 karakter';
    }

    return { npm, nama, email, password, aturan };
}

router.post('/daftar', async (req, res) => {
    const { npm, nama, email, password, aturan } = validasiDaftar(req.body);
    if (Object.keys(aturan).length > 0) {
        return kirimError(res, 422, 'Data pendaftaran tidak valid', aturan);
    }

    const alamatIp = req.ip || 'tidak-diketahui';

    try {
        const sisaBlokirDaftar = await sisaBlokirLogin(alamatIp, '__daftar__', BATAS_DAFTAR_IP, JENDELA_BLOKIR_DETIK);
        if (sisaBlokirDaftar > 0) {
            res.set('Retry-After', String(sisaBlokirDaftar));
            return kirimError(res, 429, 'Terlalu banyak pendaftaran dari jaringan ini. Coba lagi nanti');
        }

        const sudahAda = await cekDuplikat(email, npm);
        if (sudahAda) {
            return kirimError(res, 409, 'Email atau NPM sudah terdaftar');
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const penggunaId = await buatPengguna({
            npmAtauNip: npm,
            nama,
            email,
            passwordHash,
            peran: 'mahasiswa'
        });

        await catatLoginGagal(alamatIp, '__daftar__');
        await catatAudit(null, {
            penggunaId,
            aksi: 'DAFTAR_AKUN',
            entitas: 'pengguna',
            entitasId: penggunaId,
            statusSebelum: null,
            statusSesudah: 'aktif',
            keterangan: `Pendaftaran akun mahasiswa ${npm}`
        });

        return kirimJson(res, 201, {
            status: 'success',
            pesan: 'Pendaftaran berhasil. Silakan masuk dengan akun Anda.',
            data: {
                npm_atau_nip: npm,
                nama,
                email
            }
        });
    } catch (error) {
        catatError(error, 'daftar akun');
        return kirimError(res, 500, 'Gagal mendaftarkan akun');
    }
});

router.post('/login', async (req, res) => {
    const identitas = String(req.body?.identitas || req.body?.email || '').trim();
    const password = String(req.body?.password || '');
    const aturan = {};

    if (identitas === '' || identitas.length > 190) {
        aturan.identitas = 'Email atau NPM wajib diisi';
    }
    if (password === '' || password.length > 255) {
        aturan.password = 'Kata sandi wajib diisi';
    }
    if (Object.keys(aturan).length > 0) {
        return kirimError(res, 422, 'Data login tidak valid', aturan);
    }

    const alamatIp = req.ip || 'tidak-diketahui';

    try {
        const sisaBlokir = await sisaBlokirLogin(alamatIp, identitas, BATAS_LOGIN_GAGAL, JENDELA_BLOKIR_DETIK);
        if (sisaBlokir > 0) {
            res.set('Retry-After', String(sisaBlokir));
            return kirimError(
                res,
                429,
                `Terlalu banyak percobaan login gagal. Coba lagi dalam ${Math.ceil(sisaBlokir / 60)} menit`
            );
        }

        const admin = await cariAdminDariEmail(identitas);
        const pengguna = admin ? null : await cariDariIdentitas(identitas);
        const target = admin || pengguna;
        const hashTarget = target?.password_hash || HASH_PALSU;
        const cocok = await bcrypt.compare(password, hashTarget);

        if (!target || !cocok || Number(target.aktif) !== 1) {
            await catatLoginGagal(alamatIp, identitas);
            return kirimError(res, 401, 'Email/NPM atau kata sandi salah');
        }

        await hapusLoginGagal(alamatIp, identitas);

        const profil = admin
            ? {
                id: Number(admin.id),
                npm_atau_nip: 'ADMIN',
                nama: admin.nama,
                email: admin.email,
                peran: 'admin'
            }
            : {
                id: Number(pengguna.id),
                npm_atau_nip: pengguna.npm_atau_nip,
                nama: pengguna.nama,
                email: pengguna.email,
                peran: pengguna.peran
            };

        await simpanSesiBaru(req, profil);

        return kirimJson(res, 200, {
            status: 'success',
            pesan: 'Login berhasil',
            data: profil
        });
    } catch (error) {
        catatError(error, 'proses login');
        return kirimError(res, 500, 'Gagal memproses login');
    }
});

router.get('/saya', wajibLogin, (req, res) => {
    return kirimJson(res, 200, {
        status: 'success',
        pesan: 'Sesi aktif',
        data: req.session.pengguna
    });
});

router.post('/logout', (req, res) => {
    req.session.destroy(() => {
        res.clearCookie('slimlab.sid');
        return kirimJson(res, 200, {
            status: 'success',
            pesan: 'Berhasil keluar dari sistem'
        });
    });
});

export default router;
