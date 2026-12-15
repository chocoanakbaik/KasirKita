# Arsip Panduan KasirKita Desktop Alpha

**Status: SUPERSEDED. Jangan gunakan untuk mengoperasikan versi web/PWA.**

Panduan ini menjelaskan aplikasi desktop lama berbasis Python, Tkinter, dan SQLite lokal. Alur login lokal, lokasi database, installer Windows, pemindaian SKU melalui keyboard, dan menu desktop di dalamnya tidak menggambarkan aplikasi KasirKita yang sedang dibangun ulang.

Panduan aktif untuk aplikasi web/PWA akan dipelihara di [USER_GUIDE_WEB_PWA.md](USER_GUIDE_WEB_PWA.md).

## Catatan data lama

- Database SQLite desktop tidak otomatis tersinkron ke cloud.
- Jangan menghapus folder data aplikasi lama selama proses transisi.
- Jangan menganggap instalasi PWA dapat membaca database SQLite desktop.
- Ekspor dan impor data hanya boleh dilakukan melalui alat migrasi yang memvalidasi jumlah produk, transaksi, item, stok, nilai uang, dan relasi data.
- Simpan backup terpisah sebelum melakukan migrasi.
