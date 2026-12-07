# Analisis Google Sites "E-Modul IPA Berbasis ESD - Pengelolaan Sampah"

Dokumen ini mencatat hasil ekstraksi konten dari Google Sites milik klien,
sebagai bahan migrasi ke website berbasis kode.

## 1. Sumber & Status Akses

| Item | Nilai |
|---|---|
| URL publik | `https://sites.google.com/view/e-modulipaberbasisesd` |
| Judul situs | E-Modul IPA Berbasis ESD - Pengelolaan Sampah |
| Status HTTP | `200 OK` (publik, sudah bisa diakses anonim) |
| Struktur situs | **1 halaman saja**, berisi widget *Full Page Embed* |
| Halaman lain | Tidak ada (menu kosong, tidak ada navigasi) |

Sebelumnya URL `/d/<id>/p/<id>/edit` mengembalikan `302` ke `accounts.google.com`
karena situs masih *Restricted*. Setelah diubah ke **Anyone**, akses berhasil.

## 2. Apa Isi Embed-nya

Google Sites hanya menjadi "cangkang". Seluruh modul adalah **satu file HTML
mandiri (± 260 KB)** hasil build dari esbuild, ditempel ke widget *Embed code*.

URL embed internal:
```
https://<hash>-atari-embeds.googleusercontent.com/embeds/<id>/inner-frame-minified.html
```

Kode sumber asli berhasil diekstrak dari atribut `data-code` pada HTML Google Sites
dan disimpan di: **`reference/e-modul-source.html`** (4.160 baris).

## 3. Stack yang Dipakai Saat Ini

| Teknologi | Versi / Cara | Catatan |
|---|---|---|
| Tailwind CSS | `cdn.tailwindcss.com` | ⚠️ build di browser (bukan production) |
| React | 18.2 UMD **development** | ⚠️ dev build, bukan `production.min.js` |
| ReactDOM | 18.2 UMD **development** | ⚠️ idem |
| three.js | r128 | ⚠️ **dimuat tapi 0 pemakaian** (`THREE.*` = 0) |
| lucide-react | bundled (35 ikon) | dikompilasi jadi `React.createElement` |
| shadcn/ui-style tokens | CSS variables HSL | tema light/dark sudah ada |

Arsitektur: satu fungsi `App()` monolitik (± 1.800 baris) dengan
`switch (currentStep)` 10 cabang + `renderTeacherDashboard()` + `renderEsdAndKpsPanel()`.

## 4. Model Data yang Sudah Ada (siap dipindahkan)

| Konstanta | Isi |
|---|---|
| `ESD_PILLARS` | 3 pilar: Lingkungan, Sosial, Ekonomi (masing-masing 3 poin) |
| `KPS_LIST` | 12 Keterampilan Proses Sains (Mengamati … Menerapkan konsep) |
| `LEARNING_STEPS` | 10 langkah, tiap langkah punya `activeKps` & `activeEsd` |
| `INITIAL_DRAG_ITEMS` | 6 item sampah (organik / anorganik / B3) + emoji + hint |
| `QUIZ_QUESTIONS` | 4 soal pilihan ganda + `correctIndex` + pembahasan |
| `PEER_PROJECTS` | 2 proyek siswa (galeri karya, likes, komentar) |

### 10 Langkah Pembelajaran
1. Beranda & Mulai Belajar — identitas siswa, pengenalan modul, pilar ESD
2. Tujuan, Petunjuk & Kompetensi Pembelajaran
3. Orientasi Permasalahan Sampah — pertanyaan pemantik
4. Aktivitas Interaktif: Klasifikasi Jenis Sampah (drag & drop)
5. Kerja Kelompok & LKPD Digital Observasi (tabel observasi)
6. Merumuskan Masalah & Membuat Hipotesis
7. Penyelidikan Penguraian Sampah & Analisis Data (log eksperimen)
8. Tabel Solusi 3R + ESD & Pengembangan Produk (unggah karya)
9. Ruang Presentasi & Galeri Karya Siswa
10. Evaluasi, Refleksi & Hasil Akhir (kuis + rapor capaian)

### Peran Pengguna
- **Siswa** — alur 10 langkah, dengan penguncian langkah (`maxUnlockedStep`)
- **Guru** — dashboard pemantauan (`renderTeacherDashboard`)

State utama: `studentProfile`, `initialResponse`, `itemPlacements`,
`observationRows`, `problemStatement`, `hypothesis`, `experimentLogs`,
`quiz`, `reflection`, `peerProjects`.

## 5. Masalah Teknis pada Versi Google Sites

1. **React development build di produksi** → file besar, lambat, bocor warning ke console
2. **Tailwind CDN** → CSS dikompilasi ulang di browser setiap load (FOUC + lambat)
3. **three.js dimuat sia-sia** (± 600 KB terbuang, 0 pemakaian)
4. **Tidak ada persistensi** — `localStorage` tidak dipakai sama sekali;
   semua isian siswa hilang saat reload
5. **Tidak ada URL/deep link per langkah** — semuanya state internal React,
   tidak bisa dibagikan, tidak bisa di-refresh
6. **SEO nihil** — konten hanya ada setelah JS jalan, di dalam iframe Google Sites
7. **Monolitik** — 1 komponen 1.800 baris, sulit dirawat
8. **Ketergantungan Google Sites** — embed bersarang (Sites → embed → iframe internal)

## 6. Rekomendasi Migrasi

1. **Stack**: Next.js (App Router) + Tailwind CSS v3 + TypeScript
   - Kelebihan: route per langkah (`/langkah/1..10`), SEO, RSC, mudah deploy (Vercel)
   - Alternatif: Astro + React island jika ingin statis & sangat cepat
2. **Pecah monolit** menjadi:
   - `lib/data/` → `esd-pillars.ts`, `kps.ts`, `learning-steps.ts`, `quiz.ts`, `waste-items.ts`, `peer-projects.ts`
   - `components/steps/Step01Identity.tsx` … `Step10Result.tsx`
   - `components/layout/` → Sidebar, StepNav, EsdKpsPanel, RoleSwitcher
3. **Persistensi**: `localStorage` (via `zustand` + `persist`) + tombol Reset
4. **Hapus** three.js; ganti React ke build production
5. **Tambahkan**: deep link per langkah, tombol cetak/unduh, aksesibilitas
   (label, keyboard nav untuk drag & drop), fallback drag & drop versi tap
6. **Aset gambar** untuk tiap langkah masih perlu dilengkapi (saat ini
   bagian gambar/ilustrasi hanya berupa placeholder di dalam embed)
