import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import { db, tutupDb } from './config/database.js';
import { kirimJson, kirimError, catatError } from './config/respon.js';
import { sesiMasihAktif, wajibHalamanLogin, cegahCsrfOrigin } from './middleware/autentikasi.js';
import authRoutes from './routes/auth.js';
import alatRoutes from './routes/alat.js';
import peminjamanRoutes from './routes/peminjaman.js';
import laporanRoutes from './routes/laporan.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const produksi = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'"
    );
    next();
});

app.use(express.json({ limit: '1mb' }));

app.use((error, req, res, next) => {
    if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
        return kirimError(res, 400, 'Format JSON tidak valid');
    }
    return next(error);
});

app.use(
    session({
        name: 'slimlab.sid',
        secret: process.env.SESSION_SECRET || 'slimlab-ubah-rahasia-di-env',
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            sameSite: 'lax',
            secure: produksi,
            maxAge: 30 * 60 * 1000
        }
    })
);

app.get('/api/health', async (req, res) => {
    try {
        await db().execute('SELECT 1');
        return kirimJson(res, 200, {
            status: 'success',
            pesan: 'Server SlimLab dan MySQL aktif'
        });
    } catch (error) {
        catatError(error, 'cek kesehatan database');
        return kirimError(res, 503, 'Koneksi database belum siap');
    }
});

app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
}, cegahCsrfOrigin);

app.use('/api', authRoutes);
app.use('/api/alat', alatRoutes);
app.use('/api/peminjaman', peminjamanRoutes);
app.use('/api/laporan', laporanRoutes);

app.get('/login.html', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const status = sesiMasihAktif(req);
    if (status.aktif) {
        return res.redirect('/index.html');
    }
    return res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

app.get(['/', '/index.html'], wajibHalamanLogin(), (req, res) => {
    return res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.get('/peminjaman.html', wajibHalamanLogin(), (req, res) => {
    return res.sendFile(path.join(__dirname, 'views', 'peminjaman.html'));
});

app.get('/laporan.html', wajibHalamanLogin(['admin', 'petugas', 'kepala_lab']), (req, res) => {
    return res.sendFile(path.join(__dirname, 'views', 'laporan.html'));
});

app.use(express.static(path.join(__dirname, 'public'), { index: false }));

app.use('/api', (req, res) => {
    return kirimError(res, 404, 'Endpoint API tidak ditemukan');
});

app.use((error, req, res, next) => {
    catatError(error, 'error server');
    return kirimError(res, 500, 'Terjadi kesalahan pada server');
});

const server = app.listen(PORT, () => {
    console.log(`SlimLab berjalan di http://localhost:${PORT}`);
});

async function matikanServer() {
    server.close(async () => {
        await tutupDb();
        process.exit(0);
    });
}

process.on('SIGINT', matikanServer);
process.on('SIGTERM', matikanServer);
