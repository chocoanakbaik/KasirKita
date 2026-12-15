# Arsip Kebutuhan KasirKita Desktop v1

**Status: SUPERSEDED.** Dokumen ini tidak lagi menjadi daftar kebutuhan aktif.

KasirKita kini dikembangkan sebagai POS web/PWA lintas perangkat. Kebutuhan aktif berada di [PRODUCT_REQUIREMENTS_WEB_PWA.md](PRODUCT_REQUIREMENTS_WEB_PWA.md).

Aplikasi desktop terdahulu menggunakan Python, Tkinter, dan SQLite lokal. Batasan single-device, offline-only, transaksi tunai saja, serta larangan sinkronisasi cloud dalam dokumen lama ini tidak berlaku untuk arah produk baru.

Source desktop dipertahankan sementara untuk referensi dan kemungkinan ekspor data. Tidak ada data pengguna yang boleh dihapus atau ditimpa dalam proses modernisasi. Migrasi dari database lokal harus menjadi alur terpisah yang dapat diuji dan dibatalkan.

Prinsip yang tetap berlaku:
- Uang menggunakan representasi presisi, bukan floating point.
- Transaksi penjualan, pembayaran, stok, komisi, dan kas harus atomik.
- Data historis menyimpan snapshot nilai pada saat transaksi.
- Akses tenant dan outlet wajib ditegakkan oleh backend dan RLS.
- Fitur baru harus mempunyai acceptance criteria, tes, dan bukti verifikasi.
