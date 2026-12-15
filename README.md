# KasirKita

**KasirKita** adalah sistem point of sale berbasis web yang sedang dibangun ulang untuk usaha mikro dan kecil. Satu aplikasi ditargetkan dapat digunakan dari browser laptop, tablet, dan HP, serta dipasang sebagai Progressive Web App (PWA).

> **Status proyek: modernisasi aktif.** Source Python desktop sebelumnya dipertahankan sebagai arsip transisi. Source tersebut bukan lagi arsitektur aktif.

## Arah produk

KasirKita memakai satu fondasi transaksi dan data dengan empat pengalaman operasional sesuai jenis usaha:

1. **Makanan dan minuman** untuk warteg, kedai kopi, booth minuman, dan angkringan. Menyediakan interaksi kasir cepat, tipe pesanan, varian, add-on, tiket dapur, dan struk kasir.
2. **Jasa perawatan** untuk barber, salon, dan steam kendaraan. Katalog layanan, pemilihan karyawan per transaksi, komisi, dan riwayat layanan.
3. **Ritel** untuk sembako, kosmetik, dan petshop. Barcode kamera HP, harga eceran dan grosir, pelanggan, kasbon, dan pembayaran bertahap.
4. **Barang kuantitas pecahan** untuk agen gas dan galon, toko plastik, serta toko kue. Kuantitas desimal, satuan, konversi, dan pengurangan stok otomatis.

Semua kategori memiliki shift, pembukaan dan penutupan kas, kas masuk dan keluar, rekonsiliasi, histori, laporan, hak akses, dan audit.

## Teknologi dan backend

- Next.js dan TypeScript untuk aplikasi web.
- Supabase Auth dan Postgres pada proyek **TCS Backend yang sudah ada**.
- Objek database KasirKita menggunakan prefix `kk_` dan RLS berbasis tenant.
- PWA untuk instalasi browser pada perangkat yang didukung.
- Kamera melalui API browser dengan izin eksplisit dan fallback scanner manual.
- Hosting Vercel setelah kepemilikan akun dan proyek deployment diverifikasi.

KasirKita **tidak membuat proyek Supabase baru**. Migrasi KasirKita hanya boleh menambah atau mengubah objek bernama `kk_`. Jangan mengubah tabel, schema, policy, atau data TCS Insight dan layanan TCS lainnya.

## Memulai pengembangan

Aplikasi web aktif berada di direktori `web/`:

```bash
cd web
npm install
cp .env.example .env.local
npm run dev
```

Gunakan URL dan anon key dari proyek TCS Backend. Jangan pernah memasukkan service-role key ke variabel browser atau Git.

## Status implementasi

Fondasi tabel tenant dan operasional KasirKita sudah dipasang di TCS Backend. Layar kasir awal masih menggunakan data contoh. Checkout demo belum menyimpan transaksi ke database. Autentikasi, fungsi transaksi atomik, seluruh aturan role, laporan, integrasi scanner dan printer, serta pengujian penerimaan harus selesai sebelum aplikasi dipakai untuk transaksi riil.

## Dokumentasi

- [Arsitektur web PWA](docs/ARCHITECTURE_WEB_PWA.md)
- [Kebutuhan produk](docs/PRODUCT_REQUIREMENTS_WEB_PWA.md)
- [Pedoman pengembangan](docs/DEVELOPMENT_GUIDE.md)
- [Panduan pengguna](docs/USER_GUIDE_WEB_PWA.md)
- [Checklist rilis](docs/RELEASE_CHECKLIST.md)
- [Kebijakan privasi](PRIVACY_POLICY.md)
- [Ketentuan layanan](TERMS_OF_SERVICE.md)
- [Kebijakan penggunaan](ACCEPTABLE_USE_POLICY.md)

Dokumen desktop lama telah dinyatakan superseded dan tidak boleh digunakan sebagai spesifikasi fitur baru.
