export function kirimJson(res, kode, isi) {
    return res.status(kode).json({ code: kode, ...isi });
}

export function kirimError(res, kode, pesan, aturan = null) {
    const isi = { status: 'error', pesan };
    if (aturan && Object.keys(aturan).length > 0) {
        isi.aturan = aturan;
    }
    return kirimJson(res, kode, isi);
}

export function catatError(error, konteks) {
    console.error(`[slimlab] ${konteks}:`, error?.message || error);
}
