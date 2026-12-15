# Arsip Arsitektur Desktop KasirKita

**Status: SUPERSEDED. Jangan gunakan dokumen ini sebagai pedoman implementasi baru.**

KasirKita telah beralih dari aplikasi desktop Python, Tkinter, dan SQLite lokal menuju aplikasi web/PWA lintas perangkat. Dokumen ini dipertahankan hanya untuk menjelaskan keputusan historis dan membantu penelusuran source lama.

Arsitektur aktif dan satu-satunya acuan implementasi baru adalah [ARCHITECTURE_WEB_PWA.md](ARCHITECTURE_WEB_PWA.md).

## Batas penggunaan source lama

- Paket `kasirkita/` adalah implementasi desktop terdahulu.
- SQLite lokal dan migrasi skema desktop tidak menjadi database produksi aplikasi web.
- Tkinter, PyInstaller, Inno Setup, serta workflow installer Windows bukan fondasi aplikasi web baru.
- Jangan menambahkan fitur baru ke aplikasi desktop kecuali ada permintaan migrasi atau perbaikan arsip yang eksplisit.
- Jangan menjalankan migrasi data lama secara otomatis. Jika data desktop perlu dipindahkan, buat proses ekspor, pemetaan, validasi, dan impor terpisah dengan backup serta rekonsiliasi.

## Prinsip yang tetap berlaku

Aturan integritas bisnis berikut tetap relevan dan harus diterapkan kembali dalam arsitektur baru:

- Harga dan total uang tidak boleh dihitung memakai floating point biner.
- Penjualan, pembayaran, dan pergerakan stok harus disimpan secara atomik.
- Riwayat transaksi menyimpan snapshot nama, harga, pajak, dan detail item pada saat transaksi.
- Kegagalan satu langkah transaksi tidak boleh meninggalkan catatan parsial.
- Perubahan skema harus versioned, diuji, dan tidak destruktif.
- Backup dan proses pemulihan wajib diuji.
- Dokumentasi tidak boleh menyatakan fitur selesai sebelum implementasi dan verifikasinya benar-benar tersedia.

Untuk semua keputusan baru, lihat [arsitektur web PWA](ARCHITECTURE_WEB_PWA.md), [spesifikasi produk](PRODUCT_REQUIREMENTS_WEB_PWA.md), dan [pedoman pengembangan](DEVELOPMENT_GUIDE.md).
