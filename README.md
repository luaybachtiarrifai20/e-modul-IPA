# E-Modul IPA Berbasis ESD — Pengelolaan Sampah

Aplikasi web **full-stack** untuk e-modul IPA (pengelolaan sampah) berbasis
*Education for Sustainable Development* (ESD). Melatih 12 Keterampilan Proses
Sains (KPS) melalui 10 tahap pembelajaran, dengan **autentikasi nyata** dan tiga
peran: **Siswa**, **Guru IPA**, dan **Super Admin**.

Awalnya hanya satu widget *Full Page Embed* di Google Sites berisi file HTML
tunggal; sekarang menjadi aplikasi Vite + React + TypeScript dengan **database
Cloud Firestore** dan **autentikasi Firebase Authentication** (frontend langsung
ke Firebase). Kode backend Express + SQLite lama tetap disimpan di `server/`
hanya sebagai sumber migrasi data.

## Stack

| Lapisan | Teknologi |
|---|---|
| Frontend | Vite 5, React 18, TypeScript (strict), Tailwind CSS 3, react-router-dom 7, zustand |
| Auth | Firebase Authentication (Email/Password) |
| Database | Cloud Firestore (`firebase` Web SDK) + Security Rules (`firestore.rules`) |
| Kompatibilitas data | Lapisan adapter `src/lib/firebaseApi.ts` yang menggantikan seluruh endpoint `/api/*` |
| Legacy/migrasi | Express 4 + better-sqlite3 (`server/data/app.db`) + skrip `scripts/migrate-sqlite-to-firestore.ts` |

## Akun dummy (siap pakai)

Akun berikut dibuat pada Firebase Authentication + Firestore oleh skrip migrasi
`npm run migrate:firestore` (password demo dipertahankan).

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

## Menyiapkan Firebase (wajib)

1. Buat project baru di [Firebase Console](https://console.firebase.google.com).
2. Aktifkan **Authentication → Sign-in method → Email/Password**.
3. Buat database **Cloud Firestore** (mode produksi).
4. Tambahkan aplikasi **Web** pada *Project settings*, lalu salin konfigurasinya ke
   file `.env` (contoh tersedia di `.env.example`):

   ```bash
   cp .env.example .env
   # isi VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID,
   # VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID, VITE_FIREBASE_APP_ID
   ```

5. Deploy Security Rules + index Firestore:

   ```bash
   npx firebase login
   npx firebase use <project-id>
   npm run deploy:rules
   ```

6. (Opsional) aktifkan Firebase Hosting untuk frontend:

   ```bash
   npm run build
   npx firebase deploy --only hosting
   ```

### Migrasi database SQLite lama ke Firestore

Skrip migrasi membaca `server/data/app.db` lalu membuat akun Firebase Auth dan
seluruh koleksi Firestore (`schools`, `classes`, `groups`, `users`, direktori
siswa, `moduleStates`, `grades`, `settings`, `auditLogs`, plus lookup kode
sekolah/kelas).

1. Unduh **Service Account JSON** dari *Project settings → Service accounts →
   Generate new private key*. Simpan di luar git, misalnya `serviceAccountKey.json`
   (sudah ada di `.gitignore`).
2. Jalankan:

   ```bash
   FIREBASE_SERVICE_ACCOUNT=./serviceAccountKey.json npm run migrate:firestore
   ```

Catatan migrasi:
- Hash password bcrypt lama tidak bisa diimpor ke Firebase Auth. Akun demo
  memakai password demo pada tabel di atas; akun lain dibuat ulang dengan
  password sementara dari env `MIGRATION_DEFAULT_PASSWORD` (default `Emodul#2024`)
  — sebaiknya reset melalui fitur *Kirim email reset password* di Manajemen Pengguna.
- Skrip aman dijalankan ulang; akun Firebase Auth yang sudah ada akan dipakai
  kembali dan dokumen Firestore ditulis ulang.

## Menjalankan

```bash
npm install

# Development (Vite 5173 langsung ke Firebase)
npm run dev

# Produksi
npm run build       # typecheck + build frontend ke dist/
npm run preview     # pratinjau hasil build
```

Buka `http://localhost:5173` (dev) atau `http://localhost:4173` (preview).

### Variabel lingkungan Firebase (`.env`)

| Variabel | Keterangan |
|---|---|
| `VITE_FIREBASE_API_KEY` | API key Web app Firebase |
| `VITE_FIREBASE_AUTH_DOMAIN` | `<project-id>.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | ID project Firebase |
| `VITE_FIREBASE_STORAGE_BUCKET` | Bucket default Firebase |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Sender ID |
| `VITE_FIREBASE_APP_ID` | App ID Web |
| `FIREBASE_SERVICE_ACCOUNT` | Path Service Account JSON (hanya untuk migrasi) |
| `MIGRATION_DEFAULT_PASSWORD` | Password sementara akun non-demo saat migrasi |
| `DB_PATH` | Lokasi SQLite sumber migrasi (default `server/data/app.db`) |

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
| `/admin/users` | superadmin | **Manajemen Pengguna**: lihat, cari, filter per peran, **pilih baris untuk edit**, tambah pengguna, aktif/nonaktif, kirim email reset password, hapus, plus tautan hasil & cek modul siswa |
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
3. Adapter memvalidasi input, menolak **email duplikat (409)**, peran di luar
   siswa/guru **(422)**, serta kode sekolah/kelas yang tidak valid **(400)**. Akun
   Firebase Auth dibuat lalu langsung diakhiri sesinya; profil Firestore dibuat
   dengan `approvalStatus = 'pending'`.
4. Halaman pendaftaran menampilkan layar **“Pendaftaran terkirim”** berisi status
   *menunggu persetujuan super admin*.
5. **Super admin meninjau** pendaftar di `/admin/users` (banner kuning + filter
   **Menunggu**), lalu memilih **Terima** atau **Tolak**:
   - **Terima** → `approvalStatus = 'approved'`, `isActive = true` → akun dapat login.
   - **Tolak** → `approvalStatus = 'rejected'`, `isActive = false` → login ditolak
     (data tetap tersimpan, alasan masuk audit log).
6. Login akun `pending`/`rejected`/nonaktif langsung diakhiri sesinya lalu ditolak
   dengan pesan yang sesuai. Setiap pendaftaran & keputusan admin tercatat di
   koleksi `auditLogs` (`auth.register`, `admin.approve_user`, `admin.reject_user`).
7. Data SQLite lama dipindahkan ke Firestore dengan `npm run migrate:firestore`
   (lihat bagian *Menyiapkan Firebase*), termasuk penautan sekolah/kelas/kelompok.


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

## Lapisan API (Firestore)

Frontend tidak lagi memanggil server Express; `api.get/post/put/patch/delete`
di `src/lib/api.ts` diteruskan ke `src/lib/firebaseApi.ts` yang menjalankan
operasi yang sama langsung ke **Cloud Firestore** dan **Firebase Authentication**.
Nama-nama "endpoint" berikut dipertahankan agar halaman tidak perlu diubah dan
dipetakan ke koleksi Firestore:

Koleksi Firestore: `schools`, `schoolCodes`, `classCodes`,
`schools/{schoolId}/classes`, `schools/{schoolId}/classes/{classId}/students`,
`schools/{schoolId}/classes/{classId}/groups`, `users`, `moduleStates`,
`grades`, `settings`, `auditLogs`. Semua akses dibatasi oleh
[`firestore.rules`](./firestore.rules).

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
firestore.rules                Security Rules Firestore (isolasi peran/sekolah/kelas)
firebase.json                  konfigurasi Firestore + Hosting
firestore.indexes.json         daftar index Firestore
.env.example                   contoh variabel lingkungan Firebase

server/                        backend Express + SQLite (legacy / sumber migrasi)
├─ index.ts                    bootstrap, serving dist/, error handler
├─ db.ts                       koneksi SQLite + skema + settings + migrasi ringan
├─ schools.ts                  sekolah/kelas, kode unik, migrasi keanggotaan
├─ groups.ts                   tabel kelompok + sinkronisasi dari data siswa
├─ seed.ts                     akun dummy & data awal
└─ routes/                     auth, me, moduleState, guru, admin, adminSystem

src/                           frontend React
├─ App.tsx                     router + proteksi route
├─ lib/firebase.ts             inisialisasi Firebase app/auth/firestore
├─ lib/firebaseApi.ts          adapter Firestore + Firebase Auth untuk semua API
├─ lib/api.ts                  wrapper `api` + homePath/resolveLandingPath
├─ lib/apiTypes.ts             tipe payload API
├─ store/useAuthStore.ts       sesi login (persist)
├─ store/useModuleStore.ts     state modul + sinkronisasi + Mode Cek Modul
├─ pages/                      LoginPage, ModulePage, GuruPage
├─ pages/admin/                AdminLayout + halaman manajemen pengguna/kelas/kelompok, ringkasan, pengaturan, log
├─ components/guru/            GuruReviewBar (Mode Guru / Cek Modul)
└─ components/                 steps/Step01..10, layout/, ui/

scripts/                       smoke test (render, store, API lama) + migrasi Firestore
reference/                     kode sumber Google Sites asli + analisis
```

## Pengujian

```bash
npm test              # typecheck (client+server) + render + store
npm run test:api      # uji end-to-end API (server harus berjalan lebih dulu)
```

Status terakhir: `typecheck` bersih · render **20/20 komponen** ·
store **34/34 assertion**. `npm run test:api` (125 assertion) tetap disediakan
untuk menguji server Express/SQLite lama yang dipakai sebagai sumber migrasi.

## Catatan keamanan & batasan

- Firebase Web API key bersifat publik (bukan rahasia); keamanan data sepenuhnya
  dijaga oleh `firestore.rules` + Firebase Authentication. Jangan pernah
  menaruh Service Account JSON di repo/frontend.
- Ganti password akun dummy sebelum dipakai sungguhan.
- Super Admin tidak dapat menghapus/menonaktifkan akunnya sendiri, dan sistem
  menolak bila tidak tersisa satu super admin aktif.
- Bukti foto observasi, foto eksperimen, dan file produk diisi berupa **tautan (link)**
  dari penyimpanan eksternal (Google Drive, OneDrive, dll); belum ada unggah/pengelolaan
  berkas di server.
- **Mode Cek Modul** milik guru bersifat baca-saja: tidak menulis ke state siswa,
  dan state modul guru dipulihkan saat keluar dari mode tersebut.
- Login dilindungi rate limiting bawaan Firebase Authentication.
- Isolasi data dijaga di sisi klien (adapter) dan Firestore Security Rules:
  siswa hanya melihat direktori sekolah & kelasnya, guru hanya mengakses siswa
  sekolahnya, dan `className` kiriman klien diabaikan.
- Karena memakai Web SDK penuh: super admin **tidak dapat mengatur password
  pengguna lain secara langsung** — field reset password mengirim email reset
  Firebase; menghapus pengguna menghapus profil & datanya di Firestore sementara
  akun Firebase Auth-nya perlu dibersihkan manual/lewat Admin SDK.

