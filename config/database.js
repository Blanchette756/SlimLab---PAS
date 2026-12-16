import mysql from 'mysql2/promise';

let pool = null;

export function db() {
    if (!pool) {
        pool = mysql.createPool({
            host: process.env.DB_HOST || '127.0.0.1',
            port: Number(process.env.DB_PORT || 3306),
            database: process.env.DB_NAME || 'slimlab',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || process.env.DB_PASS || '',
            waitForConnections: true,
            connectionLimit: 10,
            timezone: '+08:00'
        });
    }
    return pool;
}

export async function tutupDb() {
    if (pool) {
        await pool.end();
        pool = null;
    }
}
