import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import { db, tutupDb } from './config/database.js';
import { kirimJson, kirimError, catatError } from './config/respon.js';
import authRoutes from './routes/auth.js';
import alatRoutes from './routes/alat.js';
import peminjamanRoutes from './routes/peminjaman.js';
import laporanRoutes from './routes/laporan.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const produksi = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);

app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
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

app.use('/api', authRoutes);
app.use('/api/alat', alatRoutes);
app.use('/api/peminjaman', peminjamanRoutes);
app.use('/api/laporan', laporanRoutes);

app.use(express.static(path.join(__dirname, 'public')));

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
