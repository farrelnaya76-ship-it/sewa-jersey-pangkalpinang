# Sewa Jersey Pangkalpinang

Aplikasi web untuk melihat dan menyewa jersey serta bola futsal di Pangkalpinang. Pelanggan dapat memilih produk dan tanggal sewa, mengatur pengambilan atau pengantaran, melihat zona layanan pada peta, dan mengelola pesanan. Admin dapat mengelola katalog, pesanan, pembayaran, dan pengembalian.

## Fitur

- Katalog jersey dan bola futsal.
- Akun dengan peran admin dan pelanggan.
- Penyewaan berdasarkan tanggal dan pemeriksaan ketersediaan.
- Checkout tunai dengan pilihan pengambilan di toko atau pengantaran.
- Peta outlet dan zona layanan administratif Pangkalpinang menggunakan OpenStreetMap.
- Pengelolaan pengembalian perlengkapan dan denda keterlambatan.
- Pengalihan ke WhatsApp setelah checkout berhasil.
- Verifikasi QR Code: belum tersedia pada implementasi saat ini.

## Teknologi

- React dan TypeScript
- Tailwind CSS
- Vite
- Node.js dan Express.js
- MySQL
- Leaflet dan OpenStreetMap

## Instalasi dan menjalankan aplikasi

**Prasyarat:** Node.js dan npm. MySQL diperlukan jika aplikasi dijalankan menggunakan database MySQL.

```bash
git clone https://github.com/farrelnaya76-ship-it/sewa-jersey-pangkalpinang.git
cd sewa-jersey-pangkalpinang
npm install
npm run dev
```

Server pengembangan menjalankan aplikasi pada `http://localhost:3000`. Jika MySQL tidak tersedia, backend dapat beralih ke penyimpanan in-memory. Untuk memaksa mode tersebut, buat file `.env` di root proyek:

```env
USE_MOCK_DB=true
```

Untuk memakai MySQL, impor skema awal dari `backend/sql/db_sewa_jersey_futsal.sql`, lalu atur koneksi melalui file `.env` di root proyek:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=db_sewa_jersey_futsal
```

Jangan unggah file `.env` atau kredensial database ke GitHub.

## Migrasi database

Jalankan migrasi yang sesuai satu kali pada database lama. Database baru yang dibuat dari skema awal sudah menggunakan struktur terbaru.

- Ketersediaan sewa berdasarkan tanggal: `backend/sql/migrate_date_based_availability.sql`
- Pengantaran pesanan: `backend/sql/migrate_rental_delivery.sql`
- Harga sewa jersey: `backend/sql/migrate_jersey_price_10000.sql`
- Menonaktifkan cabang Bukit Intan: `backend/sql/migrate_remove_branch_bukit_intan.sql`
- Memperbarui koordinat toko utama: `backend/sql/migrate_main_store_coordinates.sql`

## Zona layanan dan pengantaran

Zona layanan mengikuti batas administratif Pangkalpinang dari relasi OpenStreetMap 11018585. Biaya pengantaran gratis di dalam zona. Di luar zona, biaya dihitung dari batas zona, bukan dari outlet terdekat: Rp10.000 ditambah Rp2.000 per kilometer (dibulatkan ke atas). Peta menampilkan atribusi kepada kontributor OpenStreetMap; datanya tersedia di bawah lisensi ODbL.
