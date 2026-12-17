# E-Modul IPA Berbasis ESD — Pengelolaan Sampah

Aplikasi web **full-stack** untuk e-modul IPA (pengelolaan sampah) berbasis
*Education for Sustainable Development* (ESD). Melatih 12 Keterampilan Proses
Sains (KPS) melalui 10 tahap pembelajaran, dengan **autentikasi nyata** dan tiga
peran: **Siswa**, **Guru IPA**, dan **Super Admin**.

Awalnya hanya satu widget *Full Page Embed* di Google Sites berisi file HTML
tunggal; sekarang menjadi aplikasi Vite + React + TypeScript dengan backend
Express + SQLite.

## Stack

| Lapisan | Teknologi |
|---|---|
| Frontend | Vite 5, React 18, TypeScript (strict), Tailwind CSS 3, react-router-dom 7, zustand |
| Backend | Express 4, better-sqlite3, JWT (`jsonwebtoken`), bcryptjs, zod |
| Persistensi | SQLite (`server/data/app.db`) + cache `localStorage` untuk modul |

## Akun dummy (siap pakai)

Seeder membuat akun berikut otomatis saat server pertama kali dijalankan.

| Peran | Email | Password | Nama |
|---|---|---|---|
| **Super Admin** | `superadmin@ecoschool.id` | `SuperAdmin#2024` | Dr. Ratna Kusuma, M.Pd. |
| Guru IPA | `guru@ecoschool.id` | `GuruIPA#2024` | Ibu Sari Wulandari, S.Pd. |
| Guru IPA | `guru2@ecoschool.id` | `GuruIPA#2024` | Pak Hendra Wijaya, S.Pd. |
| Siswa | `siswa@ecoschool.id` | `Siswa#2024` | Nadia Putri (VII-A) |
| Siswa | `rafi@ecoschool.id` | `Siswa#2024` | Rafi Ahmad (VII-A) |
| Siswa | `sinta@ecoschool.id` | `Siswa#2024` | Sinta Dewi (VII-A) |
| Siswa | `bagas@ecoschool.id` | `Siswa#2024` | Bagas Pratama (VII-B) |

Halaman login menampilkan kartu akun dummy — klik kartu untuk mengisi form otomatis.

### Sekolah, kelas & kode pendaftaran

- **Super Admin** mengelola daftar sekolah di `/admin/settings`; setiap sekolah punya
  **kode sekolah** unik (default `SMP1-HIJAU`).
- **Guru** mendaftar di `/register` dengan **kode sekolah**, lalu dapat membuat kelas di
  dasbor `/guru`. Setiap kelas punya **kode kelas** unik (contoh kelas demo:
  `KLS-VIIA`, `KLS-VIIB`).
- **Siswa** mendaftar dengan **kode kelas**; sekolah, kelas, dan nama kelas terisi
  otomatis dari kode tersebut.
- Direktori kelompok siswa dibatasi ke **sekolah & kelas yang sama**; guru hanya melihat
  siswa dari sekolahnya sendiri, sedangkan super admin lintas sekolah.

## Menjalankan

```bash
npm install

# Development: Vite (5173) + API (4000) sekaligus
npm run dev

# Terpisah
npm run dev:web     # vite saja
npm run api         # backend saja (http://localhost:4000)

# Produksi
npm run build       # typecheck + build frontend ke dist/
npm run api         # backend sekaligus menyajikan dist/ (port 4000)
```

Buka `http://localhost:5173` (dev) atau `http://localhost:4000` (produksi).

### Variabel lingkungan (opsional)

| Variabel | Default | Keterangan |
|---|---|---|
| `PORT` | `4000` | Port API |
| `JWT_SECRET` | `dev-secret-…` | **Wajib diganti di produksi** |
| `JWT_EXPIRES_IN` | `12h` | Masa berlaku token |
| `DB_PATH` | `server/data/app.db` | Lokasi file SQLite |
| `BCRYPT_ROUNDS` | `10` | Cost hashing password |
| `DEMO_MODE` | aktif | `false` untuk menyembunyikan endpoint akun demo |

## Halaman & Hak Akses

| Route | Akses | Isi |
|---|---|---|
| `/` | publik | **Landing page**: penjelasan e-modul, fitur, alur 10 tahap, pilar ESD & 12 KPS, tombol **Masuk** / **Daftar** |
| `/register` | publik | Pendaftaran mandiri: **guru** dengan kode sekolah, **siswa** dengan kode kelas (super admin tidak diizinkan) |
| `/login` | publik | Form login + daftar akun dummy, tautan ke pendaftaran |
| `/modul` | semua peran | Modul 10 tahap. **Siswa**: mengerjakan modul. **Guru/super admin**: *Mode Guru* — pratinjau + **Cek Modul** (baca pekerjaan siswa, baca-saja) |
| `/modul?cek=<id>` | guru, superadmin | Langsung membuka **Cek Modul** milik siswa tertentu |
| `/guru` | guru, superadmin | **Dasbor fasilitator**: kelola kelas + kode kelas, banner panel guru, pemantauan progres aktivitas kelompok, panel ESD/KPS, **Bimbingan & Arahan** (+pemilih siswa), **Penilaian 4 rubrik** (+pemilih siswa) |
| `/guru/siswa/:id` | guru, superadmin | **Halaman hasil siswa**: rapor lengkap (progres, 4 rubrik, umpan balik, arahan, LKPD, eksperimen, produk, kuis) |
| `/admin` | superadmin | Konsol Super Admin → dialihkan ke **Manajemen Pengguna** (`/admin/users`) |
| `/admin/users` | superadmin | **Manajemen Pengguna**: lihat, cari, filter per peran, **pilih baris untuk edit**, tambah pengguna, aktif/nonaktif, ganti password, hapus, plus tautan hasil & cek modul siswa |
| `/admin/classes` | superadmin | **Manajemen Kelas**: CRUD kelas (nama, kode kelas, sekolah, guru pengampu, jumlah siswa/kelompok) |
| `/admin/groups` | superadmin | **Manajemen Kelompok**: CRUD kelompok per kelas (nama, kelas/sekolah, anggota) |
| `/admin/overview` | superadmin | Ringkasan statistik + aktivitas terbaru |
| `/admin/settings` | superadmin | Daftar sekolah + kode sekolah, identitas lembaga & preferensi sistem |
| `/admin/logs` | superadmin | Audit log seluruh aktivitas |

### Pendaftaran mandiri (`/register`) + persetujuan super admin

1. Pilih peran **Siswa** atau **Guru IPA** (kartu radio). Peran **super admin tidak
   tersedia** — akun admin hanya dibuat dari konsol admin.
2. Isi nama lengkap, email, password (minimal 8 karakter) + konfirmasi, plus:
   - **Guru**: *Kode Sekolah* (dari super admin) — wajib.
   - **Siswa**: *Kode Kelas* (dari guru) — wajib; nama kelompok & anggota opsional.
3. Server memvalidasi input dengan zod, menolak **email duplikat (409)**, peran di
   luar siswa/guru **(422)**, serta kode sekolah/kelas yang tidak valid **(400)**.
   Akun baru dibuat dengan `approval_status = 'pending'` dan **belum mendapat
   sesi/token**.
4. Halaman pendaftaran menampilkan layar **“Pendaftaran terkirim”** berisi status
   *menunggu persetujuan super admin*.
5. **Super admin meninjau** pendaftar di `/admin` (banner kuning + filter
   **Menunggu**), lalu memilih **Terima** atau **Tolak**:
   - **Terima** → `approval_status = 'approved'`, `is_active = 1` → akun dapat login.
   - **Tolak** → `approval_status = 'rejected'`, `is_active = 0` → login ditolak
     (data tetap tersimpan, alasan masuk audit log).
6. Login akun `pending`/`rejected` ditolak **403** dengan pesan yang sesuai. Setiap
   pendaftaran & keputusan admin tercatat di audit log (`auth.register`,
   `admin.approve_user`, `admin.reject_user`).
7. Database lama dimigrasikan otomatis: kolom `approval_status`, `school_id`, dan
   `class_id` ditambahkan; akun/siswa lama ditautkan ke sekolah default dan kelas
   berdasarkan `class_name` agar tetap dapat dipakai.


### Halaman pendaratan setelah login

| Peran | Mendarat di | Alasan |
|---|---|---|
| Siswa | `/modul` | langsung mengerjakan modul |
| **Guru** | `/guru` | dasbor fasilitator: monitoring, bimbingan & penilaian rubrik |
| **Super Admin** | `/admin` → `/admin/users` (Manajemen Pengguna) | langsung melihat, memilih, menambah, dan mengedit pengguna; tersedia tab Manajemen Kelas & Manajemen Kelompok |

Header guru menampilkan pengalih **Mode Siswa / Mode Guru**. Super admin **tidak**
memakai pengalih itu — header hanya menampilkan tautan **Konsol Admin**, sehingga
perilakunya tidak tertukar dengan guru. Super admin tetap dapat membuka halaman guru
atau modul lewat tautan eksplisit (ikon hasil/cek modul pada tabel pengguna).

### Konsol Super Admin (`/admin`)

Menu samping memiliki tiga halaman manajemen data dengan tab berbagi di bagian atas:
**Manajemen Pengguna** (`/admin/users`), **Manajemen Kelas** (`/admin/classes`), dan
**Manajemen Kelompok** (`/admin/groups`).

#### Manajemen Pengguna (`/admin/users`)

1. **Tab per peran** berisi jumlah: Semua / Siswa / Guru IPA / Super Admin.
2. **Filter status pendaftaran**: Semua / **Menunggu** / Disetujui / Ditolak, plus
   banner kuning “*N pendaftar menunggu persetujuan*” dengan tombol **Lihat pendaftar**.
3. **Pencarian & filter status** (aktif/nonaktif), tombol muat ulang.
4. **Tambah Pengguna** → formulir nama, email, password, peran, sekolah, kelas, kelompok,
   status. Formulir **menyesuaikan peran yang dipilih**:
   - **Siswa** → tampil pilihan *Sekolah*, field *Kelas*, *Nama Kelompok*, *Anggota Kelompok*.
   - **Guru IPA** → tampil pilihan *Sekolah*; field kelas & kelompok disembunyikan.
   - **Super Admin** → field sekolah, kelas & kelompok **disembunyikan** (dan dikosongkan
     otomatis saat menyimpan). Mengubah peran siswa → guru/admin menghapus data kelas.
5. **Pilih pengguna** dengan mengklik baris tabel (atau ikon pensil) → modal edit berisi
   ringkasan progres, status aktivitas, rata-rata nilai, login terakhir, dan seluruh
   field yang dapat diubah (termasuk reset password).
6. **Terima / Tolak pendaftaran** lewat ikon centang & perisai pada kolom Aksi. Badge
   **Menunggu** (kuning) atau **Ditolak** (merah) tampil di kolom Status.
7. **Aktif/nonaktif** dan **hapus** per baris; akun sendiri & super admin terakhir
   dilindungi server.

#### Manajemen Kelas (`/admin/classes`)

1. Tabel kelas berisi **Nama Kelas**, **Kode Kelas** (dapat disalin), **Sekolah**,
   **Guru Pengampu**, jumlah **Siswa**, dan jumlah **Kelompok**.
2. **Tambah Kelas** → pilih sekolah, nama kelas, kode kelas (otomatis bila kosong),
   dan guru pengampu (opsional, difilter sesuai sekolah).
3. **Edit** dapat mengubah nama, kode, sekolah, dan guru pengampu; mengganti nama kelas
   otomatis memperbarui `class_name` siswa di kelas tersebut.
4. **Hapus** hanya diizinkan untuk kelas tanpa siswa; menghapus kelas juga menghapus
   kelompok di dalamnya (kelompok kosong).

#### Manajemen Kelompok (`/admin/groups`)

1. Tabel kelompok berisi **Nama Kelompok**, **Kelas**, **Sekolah**, daftar **Anggota**,
   dan jumlah **Siswa** yang terdaftar pada kelompok tersebut.
2. **Tambah Kelompok** → pilih kelas (dikelompokkan per sekolah), nama kelompok, dan
   anggota (dipisah koma; nama tanpa akun diperbolehkan).
3. **Edit** dapat mengubah nama, kelas, dan anggota; mengganti nama/anggota otomatis
   menyinkronkan data siswa yang tergabung. Memindahkan kelompok ke kelas lain hanya
   dapat dilakukan bila kelompok belum memiliki siswa.
4. **Hapus** kelompok akan melepas siswa terkait dari kelompok (`group_name` dan
   `group_members` dikosongkan) lalu menghapus kelompoknya.
5. Kelompok tersimpan pada tabel `groups` sehingga langsung terlihat oleh siswa di
   kelas & sekolah yang sama melalui `/api/directory`.

### Tahap 1 Modul — Identitas & Kelompok (`/modul`, siswa)

1. **Nama Lengkap** dan **Kelas** mengikuti akun siswa; kelas bersifat read-only karena
   ditentukan dari kode kelas saat pendaftaran.
2. **Nama Kelompok** — dua cara:
   - **Gabung kelompok** → kartu daftar kelompok pada **kelas & sekolah yang sama**
     (jumlah anggota + nama anggotanya). Sekali klik, nama kelompok **dan** anggotanya
     langsung terisi.
   - **Buat kelompok baru** → tulis nama kelompok baru; kelompok ini hanya muncul untuk
     siswa di kelas & sekolah yang sama setelah disimpan.
3. **Anggota Kelompok** — otomatis terisi dari kelompok yang dipilih; siswa yang sedang
   login selalu ikut terhitung (chip *“kamu”*). Teman sekelas dapat ditambah/dikeluarkan
   dengan mengetuk chip, dan daftar tetap bisa diedit manual (dipisah koma).
4. Menekan **Masuk & Mulai Belajar** menyimpan identitas ke `PUT /api/me/profile`
   (tabel `users`), sehingga kelompok langsung terlihat oleh guru sekolah yang sama
   (dasbor pemantauan) dan siswa lain di kelas & sekolah yang sama (direktori kelompok).
   Nama kelompok wajib diisi untuk siswa.
5. Guru/super admin yang membuka modul (pratinjau / Cek Modul) hanya melihat isian
   read-only, tanpa pemilih kelompok. Tombol unggah serta aksi tambah/hapus/komentar
   juga disembunyikan sehingga pekerjaan siswa tidak dapat diubah.

### Dasbor Fasilitator (`/guru`)

1. **Kelas Saya & Kode Pendaftaran Siswa** — menampilkan sekolah guru, daftar kelas
   beserta **kode kelas** (dapat disalin), jumlah siswa, tombol buat kelas baru, dan
   hapus kelas kosong. Hanya siswa dari sekolah guru yang tampil di dasbor.
2. **Pemantauan Progres Aktivitas Kelompok** — tabel nama kelompok, perwakilan siswa,
   progres e-modul (persen + tahap), status aktivitas, serta aksi cepat per baris:
   *Nilai*, *Kirim arahan*, *Lihat hasil*, dan *Cek modul*.
3. **Panel samping ESD & KPS** — tiga pilar ESD dan 12 indikator KPS sebagai acuan rubrik.
4. **Bimbingan & Arahan Aktivitas Siswa** — pilih siswa sendiri; pratinjau isian modul
   (jumlah baris LKPD, foto, hipotesis, produk) tampil otomatis; tombol *Kirim Arahan*.
5. **Penilaian Proses & Hasil Siswa** — pilih siswa sendiri; empat skor rubrik + umpan
   balik/apresiasi, rata-rata dihitung langsung, tombol *Simpan Penilaian ke Rapor*.
6. Kedua panel punya tombol **Halaman hasil siswa** → `/guru/siswa/:id`.

### Mode Guru: Cek Modul

1. Login sebagai guru → otomatis masuk **dasbor fasilitator** (`/guru`).
2. Gunakan pengalih **Mode Siswa** pada header untuk membuka modul dalam *Mode Guru*,
   atau tombol **Cek Modul** pada tabel / ikon buku di `/admin`.
3. Pilih siswa pada dropdown **Cek Modul Siswa**.
4. Modul menampilkan data siswa tersebut (`localStorage` guru tidak tertimpa permanen —
   dipulihkan saat keluar), **seluruh 10 tahap terbuka**, dan bersifat **baca-saja**
   (input read-only; tombol unggah, formulir tambah/hapus, komentar, serta aksi
   kuis/tahap disembunyikan).
5. Nilai rubrik & arahan milik siswa ikut tampil pada rapor tahap 10.
6. Tautan **Beri nilai siswa ini** membuka `/guru?student=<id>&panel=penilaian` dengan
   formulir penilaian sudah terisi siswa tersebut; **Halaman hasil siswa** membuka
   `/guru/siswa/<id>`.

## API

Semua endpoint (kecuali login & register) memerlukan header `Authorization: Bearer <token>`.

| Method | Endpoint | Akses |
|---|---|---|
| POST | `/api/auth/login` | publik |
| POST | `/api/auth/register` | publik (siswa & guru) — akun dibuat `pending` |
| GET | `/api/auth/me` | semua |
| POST | `/api/auth/change-password` | semua |
| GET | `/api/auth/demo-accounts` | publik (dapat dimatikan) |
| GET / PUT / DELETE | `/api/module-state` | GET semua, PUT/DELETE siswa |
| GET | `/api/module-state/:studentId` | guru, superadmin (Cek Modul) |
| GET | `/api/me/grades` | siswa (nilai rubrik + arahan milik sendiri) |
| GET | `/api/me/progress` | siswa (progres modul milik sendiri) |
| PUT | `/api/me/profile` | siswa (simpan nama kelompok + anggota; kelas mengikuti akun) |
| GET | `/api/directory` | semua peran (siswa: hanya sekolah & kelasnya; guru: sekolahnya) |
| GET | `/api/guru/students` | guru (sekolahnya), superadmin (semua) |
| GET | `/api/guru/students/:id` | guru, superadmin |
| PUT | `/api/guru/students/:id/grades` | guru, superadmin |
| PUT | `/api/guru/students/:id/guidance` | guru, superadmin |
| GET / POST | `/api/guru/classes` | guru (lihat/buat kelas + kode kelas) |
| DELETE | `/api/guru/classes/:id` | guru (hapus kelas kosong) |
| GET | `/api/admin/overview` | superadmin |
| GET / POST | `/api/admin/users` | superadmin |
| POST | `/api/admin/users/:id/approve` | superadmin (terima pendaftaran) |
| POST | `/api/admin/users/:id/reject` | superadmin (tolak pendaftaran) |
| PATCH / DELETE | `/api/admin/users/:id` | superadmin |
| GET / POST | `/api/admin/schools` | superadmin (daftar & tambah sekolah + kode) |
| PATCH / DELETE | `/api/admin/schools/:id` | superadmin (ubah/hapus sekolah) |
| GET / PUT | `/api/admin/settings` | superadmin |
| GET | `/api/admin/audit-logs` | superadmin |
| GET / POST | `/api/admin/classes` | superadmin (daftar & tambah kelas) |
| PATCH / DELETE | `/api/admin/classes/:id` | superadmin (ubah/hapus kelas) |
| GET / POST | `/api/admin/groups` | superadmin (daftar & tambah kelompok) |
| PATCH / DELETE | `/api/admin/groups/:id` | superadmin (ubah/hapus kelompok) |
| GET | `/api/health` | publik |

## Struktur

```
server/                        backend Express + SQLite
├─ index.ts                    bootstrap, serving dist/, error handler
├─ config.ts                   konfigurasi & env
├─ db.ts                       koneksi SQLite + skema + settings + migrasi ringan
├─ schools.ts                  sekolah/kelas, kode unik, migrasi keanggotaan
├─ groups.ts                   tabel kelompok + sinkronisasi dari data siswa
├─ seed.ts                     akun dummy & data awal
├─ password.ts                 bcrypt hash/verify
├─ http.ts                     HttpError, asyncHandler, error handler
├─ progress.ts                 ringkasan progres dari state_json
├─ audit.ts                    pencatatan audit log
├─ middleware/auth.ts          requireAuth, requireRole, signToken
└─ routes/                     auth, me, moduleState, guru, admin, adminSystem

src/                           frontend React
├─ App.tsx                     router + proteksi route
├─ lib/api.ts                  fetch wrapper + token + ApiError
├─ lib/apiTypes.ts             tipe payload API
├─ store/useAuthStore.ts       sesi login (persist)
├─ store/useModuleStore.ts     state modul + sinkronisasi + Mode Cek Modul
├─ pages/                      LoginPage, ModulePage, GuruPage
├─ pages/admin/                AdminLayout + halaman manajemen pengguna/kelas/kelompok, ringkasan, pengaturan, log
├─ components/guru/            GuruReviewBar (Mode Guru / Cek Modul)
└─ components/                 steps/Step01..10, layout/, ui/

scripts/                       smoke test (render, store, API)
reference/                     kode sumber Google Sites asli + analisis
```

## Pengujian

```bash
npm test              # typecheck (client+server) + render + store
npm run test:api      # uji end-to-end API (server harus berjalan lebih dulu)
```

Status terakhir: `typecheck` bersih · render **20/20 komponen** ·
store **34/34 assertion** · API **125/125 assertion**.

## Catatan keamanan & batasan

- Ganti `JWT_SECRET` dan password semua akun dummy sebelum dipakai sungguhan.
- Token disimpan di `localStorage` (rentan XSS); untuk produksi ketat
  pertimbangkan cookie `HttpOnly` + CSRF token.
- Super Admin tidak dapat menghapus/menonaktifkan akunnya sendiri, dan sistem
  menolak bila tidak tersisa satu super admin aktif.
- Bukti foto observasi, foto eksperimen, dan file produk diisi berupa **tautan (link)**
  dari penyimpanan eksternal (Google Drive, OneDrive, dll); belum ada unggah/pengelolaan
  berkas di server.
- **Mode Cek Modul** milik guru bersifat baca-saja: tidak menulis ke state siswa,
  dan state modul guru dipulihkan saat keluar dari mode tersebut.
- Belum ada rate limiting pada endpoint login — tambahkan sebelum publik.
- Isolasi data berlaku di server: siswa hanya melihat direktori sekolah & kelasnya,
  guru hanya mengakses siswa sekolahnya, dan `className` kiriman klien diabaikan agar
  scoping kelas tidak dapat dimanipulasi.

