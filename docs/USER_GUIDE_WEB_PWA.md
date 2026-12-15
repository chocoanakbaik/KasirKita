# Panduan Pengguna KasirKita Web/PWA

**Status: disiapkan untuk versi web/PWA.** Panduan ini akan diperbarui mengikuti implementasi dan hasil pengujian. Fitur yang belum tersedia tidak boleh dianggap sudah aktif.

## Memulai

KasirKita dirancang untuk dibuka melalui browser laptop atau HP. Pada perangkat dan browser yang mendukung, pengguna dapat memasang aplikasi dari menu instalasi browser. Login memerlukan akun KasirKita dan akses tenant/outlet yang sah.

## Menyiapkan usaha

Pemilik memilih profil usaha, mengisi identitas usaha dan outlet, mengatur metode pembayaran, membuat katalog produk atau jasa, menambahkan pegawai, dan mengatur hak akses. Profil usaha menentukan tampilan kasir dan fitur khusus yang relevan.

## Kasir dan transaksi

Alur kasir berbeda menurut profil usaha. Makanan dan minuman menggunakan tipe pesanan, varian, add-on, dan tiket dapur. Jasa menggunakan layanan serta penugasan pegawai. Ritel mendukung barcode dan harga bertingkat. Barang pecahan mendukung kuantitas desimal dan satuan.

Sebelum transaksi diselesaikan, pengguna harus memeriksa item, kuantitas, diskon, pembayaran, dan pelanggan bila ada. Sistem akan memvalidasi harga dan stok di sisi server.

## Shift

Kasir membuka shift dengan memasukkan uang modal. Selama shift, pemasukan dan pengeluaran kas dicatat dengan alasan. Saat tutup shift, sistem menampilkan kas yang seharusnya tersedia. Kasir memasukkan hasil hitung fisik, memeriksa selisih, lalu menutup shift sesuai hak akses.

## Kamera dan printer

Pemindaian kamera memerlukan izin kamera dari browser dan koneksi aman HTTPS. Jika kamera tidak tersedia atau izin ditolak, pengguna tetap dapat mencari kode secara manual atau memakai scanner yang bertindak sebagai keyboard.

Struk pelanggan dan tiket dapur dapat dicetak melalui dialog cetak browser pada perangkat yang mendukung. Pengaturan printer dan ukuran kertas perlu diuji di perangkat masing-masing.

## Data dan privasi

Pengguna hanya boleh mengakses usaha dan outlet yang menjadi keanggotaannya. Jangan membagikan akun kasir. Laporkan kehilangan perangkat atau akses tidak sah kepada pemilik usaha. Detail ekspor, backup, dan pemulihan akan ditambahkan setelah alur tersebut tersedia dan diuji.
