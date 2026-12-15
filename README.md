# KasirKita

**KasirKita** adalah sistem point of sale berbasis web yang sedang dibangun ulang untuk usaha mikro dan kecil. Target produknya adalah satu sistem yang dapat digunakan dari browser laptop, tablet, dan HP, serta dapat dipasang sebagai Progressive Web App (PWA).

> **Status proyek: proses modernisasi.** Source aplikasi Python desktop sebelumnya masih disimpan sebagai arsip transisi. Source tersebut bukan lagi arsitektur aktif dan tidak boleh dijadikan acuan untuk fitur baru.

## Arah produk

KasirKita memakai satu fondasi transaksi dan data dengan empat pengalaman operasional sesuai jenis usaha:

1. **Makanan dan minuman** untuk warteg, kedai kopi, booth minuman, dan angkringan. Menyediakan interaksi kasir cepat, tipe pesanan, varian, add-on, serta tiket dapur dan struk kasir.
2. **Jasa perawatan** untuk barber, salon, dan steam kendaraan. Katalog berupa layanan, pemilihan karyawan per transaksi, komisi otomatis, dan riwayat layanan.
3. **Ritel** untuk sembako, kosmetik, dan petshop. Mendukung barcode kamera HP, harga eceran dan grosir, pelanggan, serta kasbon dan pembayaran bertahap.
4. **Barang kuantitas pecahan** untuk agen gas dan galon, toko plastik, serta toko kue. Mendukung kuantitas desimal, satuan, konversi satuan bila dikonfigurasi, dan pengurangan stok otomatis.

Semua kategori memiliki shift kasir, pembukaan dan penutupan shift, pencatatan kas masuk dan keluar, rekonsiliasi, histori, laporan, hak akses, dan audit transaksi.

## Teknologi sasaran

- Next.js dan TypeScript untuk aplikasi web.
- Supabase Postgres untuk penyimpanan cloud, Supabase Auth untuk identitas, dan Row Level Security untuk isolasi tenant.
- PWA untuk instalasi dari browser pada perangkat yang didukung.
- Kamera perangkat melalui API browser dengan izin eksplisit pengguna dan fallback input scanner atau kode manual.
- Vercel untuk hosting web setelah proyek dan akun pemilik deployment diverifikasi.

Arsitektur dan kontrak teknis dijelaskan dalam [arsitektur web PWA](docs/ARCHITECTURE_WEB_PWA.md). Kebutuhan produk ada di [spesifikasi produk](docs/PRODUCT_REQUIREMENTS_WEB_PWA.md). Aturan kontribusi dan pengembangan ada di [pedoman pengembangan](docs/DEVELOPMENT_GUIDE.md).

## Memulai pengembangan

Aplikasi web aktif akan berada di direktori `web/`. Setelah dependensi dan environment tersedia:

```bash
cd web
npm install
npm run dev
```

Konfigurasi lokal disalin dari `.env.example`. Jangan memasukkan secret Supabase, token, atau kredensial produksi ke Git.

## Data dan keamanan

- Setiap usaha adalah tenant terisolasi.
- Setiap baris data operasional harus memiliki tenant identifier dan kebijakan RLS yang sesuai.
- Identitas pengguna tidak otomatis memberi akses ke semua outlet.
- Harga, total, stok, komisi, kasbon, dan penutupan shift harus dihitung atau divalidasi di sisi server/database, bukan dipercaya dari browser.
- Transaksi keuangan dan pergerakan stok harus atomik.
- Tidak ada migrasi destruktif terhadap proyek Supabase TCS lain.
- Database khusus KasirKita harus dibuat terpisah setelah organisasi Supabase tujuan ditetapkan.

## Dokumentasi

- [Arsitektur web PWA](docs/ARCHITECTURE_WEB_PWA.md)
- [Kebutuhan produk](docs/PRODUCT_REQUIREMENTS_WEB_PWA.md)
- [Pedoman pengembangan](docs/DEVELOPMENT_GUIDE.md)
- [Panduan pengguna](docs/USER_GUIDE_WEB_PWA.md)
- [Checklist rilis](docs/RELEASE_CHECKLIST.md)
- [Kebijakan privasi](PRIVACY_POLICY.md)
- [Ketentuan layanan](TERMS_OF_SERVICE.md)
- [Kebijakan penggunaan](ACCEPTABLE_USE_POLICY.md)

Dokumen `*_DESKTOP_V1.md` dan `PANDUAN_PENGGUNA_ALPHA.md` adalah dokumen historis yang telah dinyatakan superseded. Jangan gunakan sebagai spesifikasi untuk pengembangan baru.
