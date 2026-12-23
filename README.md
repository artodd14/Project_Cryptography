# CryptoLab

CryptoLab adalah aplikasi pembelajaran kriptografi berbasis HTML, CSS, dan JavaScript murni. Aplikasi berjalan sepenuhnya di browser untuk memperagakan Vigenère Cipher dan Hill Cipher pada teks maupun citra digital.

## Menjalankan aplikasi

Tidak diperlukan instalasi paket, Python, Streamlit, backend, atau server aplikasi.

1. Unduh atau clone repository ini.
2. Buka `index.html` di browser.
3. Pilih tipe input, algoritma, dan mode operasi.
4. Masukkan teks atau unggah citra, atur kunci, lalu tekan tombol proses.

Tailwind CSS dan font web dimuat dari CDN, sehingga koneksi internet diperlukan agar keduanya tersedia. Fitur kriptografi dijalankan di browser.

## Fitur

- **Vigenère Cipher** dan **Hill Cipher** untuk enkripsi/dekripsi teks dan citra.
- Hill Cipher mendukung matriks kunci 2×2 dan 3×3, preset, kunci acak valid, serta validasi invertibilitas modulo 26 atau 256.
- Input teks dinormalisasi ke huruf A–Z. Padding Hill teks menggunakan `X`.
- Pemrosesan citra menggunakan Canvas dan kanal RGB; kanal alpha dipertahankan. Padding Hill citra menggunakan nilai 0.
- Citra uji bawaan: Pola Geometris, Gradien RGB, dan Kartu UDINUS.
- Hasil teks dapat diunduh sebagai `.txt`; hasil citra diekspor sebagai PNG lossless.
- Hill Cipher citra menyediakan metadata JSON untuk membantu mengembalikan piksel padding saat dekripsi lintas sesi.
- Analitik teks mencakup rincian langkah dan grafik frekuensi huruf.
- Analitik citra mencakup histogram RGB, entropy, MSE, PSNR, korelasi piksel, NPCR, UACI, dan sampel matriks piksel 5×5.
- Tersedia tema terang dan gelap.

## Struktur berkas

| Berkas | Keterangan |
| --- | --- |
| `index.html` | Struktur halaman dan elemen antarmuka |
| `style.css` | Gaya, tema, tata letak, dan responsivitas |
| `app.js` | Interaksi antarmuka, Canvas, analitik, dan ekspor |
| `crypto.js` | Fungsi inti Vigenère dan Hill Cipher |

## Identitas proyek

- **Anggota:** Arya Saputra (`A11.2024.15930`) dan Bayu Pangreksa Buwana (`A11.2024.15920`)
- **Kelompok:** A11.4315
- **Program studi:** Teknik Informatika, Universitas Dian Nuswantoro (UDINUS)

## Catatan penggunaan

- Untuk Hill Cipher citra, dekripsi lintas sesi memerlukan PNG hasil dan metadata JSON yang sesuai. Gunakan matriks kunci yang sama saat dekripsi.
- Aplikasi ini ditujukan untuk pembelajaran cipher klasik, bukan untuk melindungi data sensitif dalam penggunaan nyata.

## Panduan penggunaan

Lihat [PANDUAN_PENGGUNAAN.txt](./PANDUAN_PENGGUNAAN.txt) untuk langkah operasi setiap fitur.
