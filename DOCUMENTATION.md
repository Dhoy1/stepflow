# Dokumentasi Teknis StepFlow Web Portal (`Kanmo Group`)

Dokumentasi ini menjelaskan arsitektur sistem, struktur dan relasi database, alur kerja aplikasi (*end-to-end*), API endpoint, keamanan akses, sistem multibahasa, hingga konfigurasi deployment **StepFlow**.

---

## 1. Gambaran Umum Sistem

**StepFlow** adalah platform dokumentasi *Standard Operating Procedure* (SOP) dan panduan sistem internal yang terdiri dari dua subsistem utama:

1. **StepFlow Chrome Extension (`extension/`)** — Ekstensi browser (Manifest V3 + Vite + React) untuk merekam klik/input pengguna pada web secara otomatis, melakukan anotasi screenshot (*highlight*, panah, *blur*, *crop*, *badge* nomor, *callout*), lalu mempublikasikan panduan ke server portal atau mengekspornya secara lokal.
2. **StepFlow Web Portal (`web/`)** — Aplikasi web **Next.js 15 (App Router)** + **React 19** + **Tailwind CSS** sebagai portal pusat untuk melihat katalog panduan, memfilter kategori/format, memutar video tutorial YouTube, mengedit panduan via web, menerjemahkan konten dua arah (`EN ↔ ID`), serta mengekspor panduan ke **PDF**, **Word (`.docx`)**, dan **PowerPoint (`.pptx`)**.

### Stack Teknologi Utama
- **Framework Web:** Next.js `15.5.29` (App Router, SSR & API Routes)
- **UI & Styling:** React `19.3.1`, Tailwind CSS `3.4.17`, Lucide Icons, font `Plus_Jakarta_Sans`
- **Database Utama:** MySQL (`mysql2/promise`) — kompatibel dengan Laragon & Hostinger MySQL/MariaDB
- **Database Alternatif / Fallback:** Supabase (`@supabase/supabase-js`) dan file JSON lokal (`web/data/workflows.json`)
- **Ekspor Dokumen:** `jspdf` (PDF), `docx` (Word), `pptxgenjs` (PowerPoint)
- **Keamanan Login Tim:** Verifikasi PIN server-side + **Google reCAPTCHA v3**

---

## 2. Arsitektur Penyimpanan & Prioritas Database

Lapisan akses data terpusat di [web/src/lib/serverStore.ts](file:///c:/laragon/www/Record/web/src/lib/serverStore.ts) menggunakan strategi **3 lapis prioritas**:

```mermaid
flowchart TD
    A["Aplikasi Web / API Route"] --> B["serverStore.ts"]
    B -->|"1. Jika MYSQL_HOST dan MYSQL_DATABASE aktif"| C["MySQL Pool (mysql.ts)"]
    B -->|"2. Jika MySQL tidak aktif dan Supabase valid"| D["Supabase PostgreSQL & Storage"]
    B -->|"3. Fallback terakhir (workflow)"| E["File JSON Lokal (web/data/workflows.json)"]
    B -->|"Fallback jika MySQL mati (team_accounts)"| F["Daftar Tim Default di serverStore.ts"]
```

- **Prioritas 1 — MySQL (`stepflow_db`):** Dikelola via *connection pool* (`connectionLimit: 10`) di [web/src/lib/mysql.ts](file:///c:/laragon/www/Record/web/src/lib/mysql.ts).
- **Prioritas 2 — Supabase:** Aktif melalui [web/src/lib/supabase.ts](file:///c:/laragon/www/Record/web/src/lib/supabase.ts) apabila `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` disetel valid.
- **Prioritas 3 — JSON Lokal:** Membaca/menulis ke `web/data/workflows.json` bila kedua database di atas belum dikonfigurasi.
- **Penyimpanan Lokal Ekstensi:** Sebelum dipublikasikan ke web portal, rekaman ekstensi disimpan sementara di **IndexedDB** browser ([extension/src/lib/db.ts](file:///c:/laragon/www/Record/extension/src/lib/db.ts)).

---

## 3. Struktur Database & Relasi Antar Tabel (MySQL)

Skema utama berada di [database/schema-mysql.sql](file:///c:/laragon/www/Record/database/schema-mysql.sql) dengan database default `stepflow_db` (`utf8mb4_unicode_ci`, engine `InnoDB`).

### Diagram Relasi Database (ERD)

```mermaid
erDiagram
    workflows ||--o{ steps : "memiliki (FK ON DELETE CASCADE)"
    workflows ||--o{ workflow_edit_logs : "mencatat riwayat (relasi logis workflow_id)"
    team_accounts {
        varchar(50) id PK
        varchar(100) name
        varchar(50) pin
        varchar(50) role
        varchar(50) badge_color
        tinyint(1) is_active
        timestamp created_at
        timestamp updated_at
    }
    workflows {
        varchar(64) id PK
        varchar(255) title
        text description
        varchar(100) category
        text target_url
        text video_url
        varchar(100) author
        varchar(100) last_edited_by
        datetime created_at
        datetime updated_at
    }
    steps {
        varchar(64) id PK
        varchar(64) workflow_id FK
        int order_index
        varchar(50) action_type
        varchar(255) title
        text description
        text url
        text page_title
        longtext screenshot_url
        text video_url
        json highlight_json
        json callout_json
        json blur_regions_json
        longtext target_element_json
        json arrows_json
        datetime created_at
    }
    workflow_edit_logs {
        int id PK
        varchar(100) workflow_id
        varchar(100) editor_name
        datetime edited_at
    }
```

### Detail Masing-Masing Tabel

#### 1. `workflows` (Master Panduan / SOP)
Menyimpan informasi utama setiap panduan.
- **Primary Key:** `id` (`varchar(64)`), contoh format: `wf_mx4bmrci_3osrz`.
- **Kolom Penting:**
  - `title` (`varchar(255)`): Judul panduan.
  - `description` (`text`): Ringkasan / subtitle panduan.
  - `category` (`varchar(100)`, default `'General SOP'`, index `idx_category`): Kategori panduan untuk filter Dashboard.
  - `target_url` (`text`): URL aplikasi target panduan.
  - `video_url` (`text`): Link/ID YouTube untuk **Video Tutorial Utama** (opsional).
  - `author` (`varchar(100)`) & `last_edited_by` (`varchar(100)`): Pembuat awal dan editor terakhir.
  - `created_at` (index `idx_created_at`) & `updated_at` (`datetime`).

#### 2. `steps` (Langkah Panduan & Data Visual)
Menyimpan urutan langkah, screenshot (Base64 data URL / URL publik), link video per langkah, serta konfigurasi anotasi kanvas dalam format JSON.
- **Primary Key:** `id` (`varchar(64)`).
- **Foreign Key & Relasi:**
  - `workflow_id` (`varchar(64)`) → merujuk ke `workflows(id)` lewat constraint `fk_steps_workflow` dengan **`ON DELETE CASCADE`**. Artinya, jika suatu panduan di `workflows` dihapus, seluruh baris di `steps` milik panduan tersebut otomatis terhapus.
- **Index:** `idx_workflow_order (workflow_id, order_index)` agar pengurutan langkah selalu cepat.
- **Kolom Detail:**
  - `order_index` (`int`), `action_type` (`click`, `input`, `change`, `select`, `navigation`, `manual`), `title`, `description`, `url`, `page_title`.
  - `screenshot_url` (`longtext`): Gambar final yang tampil di viewer/ekspor.
  - `video_url` (`text`): Link/ID YouTube khusus langkah tersebut (opsional).
  - `highlight_json`, `callout_json`, `blur_regions_json`, `arrows_json` (`json`) & `target_element_json` (`longtext`): Metadata elemen DOM dan anotasi dari `StepCanvas`.
- **Sinkronisasi saat Simpan:** Saat `saveWorkflowToCloud()` dijalankan, langkah lama untuk `workflow_id` terkait dihapus lalu dimasukkan ulang secara berurutan (`idx + 1`), dan fungsi `getAvailableStepColumns()` secara otomatis menambahkan kolom opsional (`target_element_json`, `arrows_json`, `video_url`) bila database server belum memilikinya.

#### 3. `workflow_edit_logs` (Riwayat Edit Panduan)
Menyimpan jejak audit siapa saja anggota tim yang memperbarui panduan.
- **Primary Key:** `id` (`int AUTO_INCREMENT`).
- **Relasi Logis:** `workflow_id` (`varchar(100)`, index `idx_wf_log`) terhubung secara logis ke `workflows.id` (tanpa constraint FK keras). Setiap pemanggilan `saveWorkflowToCloud()` menyisipkan 1 baris baru berisi `workflow_id`, `editor_name`, dan `edited_at`. Saat `getWorkflowById()` dipanggil, maksimal 20 log terbaru ikut dimuat.

#### 4. `team_accounts` (Akun Tim & PIN Akses Editor)
Menyimpan profil tim dan PIN untuk membuka mode editor di web portal (dikelola langsung lewat database / phpMyAdmin).
- **Primary Key:** `id` (`varchar(50)`).
- **Kolom:** `name`, `pin`, `role` (default `'editor'`), `badge_color` (`emerald`, `blue`, `purple`, dll.), `is_active` (`tinyint(1)`, default `1`), `created_at`, `updated_at`.
- **Auto-Seeding:** Jika tabel belum ada atau kosong saat diakses pertama kali, `ensureTeamAccountsTable()` membuat tabel dan mengisi 3 akun awal (`team_1`, `team_2`, `team_3`).

*(Catatan Skema Supabase: File [web/supabase/schema.sql](file:///c:/laragon/www/Record/web/supabase/schema.sql) berisi definisi dasar tabel `workflows`, `steps` dengan `ON DELETE CASCADE`, serta Storage Bucket `screenshots` jika memakai fallback Supabase.)*

---

## 4. Rute Halaman & API Endpoints

### A. Rute Halaman Web (`web/src/app/`)

| Rute | File | Sifat Render | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `/` | [page.tsx](file:///c:/laragon/www/Record/web/src/app/page.tsx) → [DashboardView.tsx](file:///c:/laragon/www/Record/web/src/components/DashboardView.tsx) | SSR (`revalidate = 0`) + Client UI | Menampilkan katalog panduan, filter kategori & tipe (`Video Tutorial` / `Panduan Langkah`), pencarian judul, tombol **Akses Tim**, serta tombol **Buat Panduan Video** & hapus/edit (khusus tim). |
| `/guide/[id]` | [guide/[id]/page.tsx](file:///c:/laragon/www/Record/web/src/app/guide/[id]/page.tsx) → [GuideViewer.tsx](file:///c:/laragon/www/Record/web/src/app/guide/[id]/GuideViewer.tsx) | `force-dynamic` | Menampilkan detail panduan, video YouTube utama & per langkah (`AutoPauseYoutubePlayer`), **Mode Gulir** & **Mode Interaktif**, lightbox zoom gambar, edit inline (kategori/subtitle/target URL), serta unduh **Word / PPT / PDF**. |
| `/guide/[id]/edit` | [guide/[id]/edit/page.tsx](file:///c:/laragon/www/Record/web/src/app/guide/[id]/edit/page.tsx) → [WebEditor.tsx](file:///c:/laragon/www/Record/web/src/app/guide/[id]/edit/WebEditor.tsx) | `force-dynamic` | Studio editor web (wajib lolos `PinModal`): ubah judul/deskripsi/kategori/URL, kelola video YouTube, atur ulang langkah (*drag & drop*), tambah/hapus langkah, dan edit anotasi gambar lewat [StepCanvas.tsx](file:///c:/laragon/www/Record/web/src/components/StepCanvas.tsx). |

*(Catatan URL Slug: [web/src/lib/slug.ts](file:///c:/laragon/www/Record/web/src/lib/slug.ts) mendukung ekstraksi ID baik berupa ID langsung seperti `wf_...` maupun format slug `wf_...--judul-panduan`.)*

### B. REST API Routes (`web/src/app/api/`)

| Endpoint | Method | Fungsi & Perilaku |
| :--- | :--- | :--- |
| `/api/workflows` | `GET`, `POST`, `OPTIONS` | `GET` mengembalikan daftar seluruh panduan beserta `step_count` & `step_video_count`. `POST` menyimpan panduan baru/publikasi dan mengembalikan `shareUrl` berbasis `NEXT_PUBLIC_APP_URL` (atau `host` saat `localhost`). |
| `/api/workflows/[id]` | `GET`, `PUT`, `DELETE`, `OPTIONS` | `GET` mengambil detail panduan lengkap dengan `steps` dan `editLogs`. `PUT` menyimpan perubahan dari Web Editor / ekstensi. `DELETE` menghapus panduan beserta langkah-langkahnya (`ON DELETE CASCADE` di MySQL). |
| `/api/auth/verify-pin` | `POST` | Menerima `{ pin, editorName, recaptchaToken }`. Memverifikasi token reCAPTCHA v3 ke Google (`action: 'team_login'`, skor minimal `0.5`), lalu mencocokkan `pin` ke tabel `team_accounts`. Mengembalikan objek `team` **tanpa field `pin`**. |
| `/api/teams` | `GET`, `POST`, `DELETE`, `OPTIONS` | `GET` mengembalikan daftar profil tim tersanitasi (`sanitizeTeams()` menyembunyikan `pin`). `POST` dan `DELETE` memvalidasi header `x-editor-pin` terhadap `team_accounts` sebelum menambah/memperbarui/menghapus akun tim. |

---

## 5. Cara Kerja Fitur Kunci di Sistem

### 1. Autentikasi Tim & Proteksi reCAPTCHA v3
- Pengunjung publik dapat langsung membaca, mencari, menerjemahkan, dan mengunduh panduan tanpa login.
- Untuk membuka fitur edit/hapus/buat panduan video, user membuka [PinModal.tsx](file:///c:/laragon/www/Record/web/src/components/PinModal.tsx):
  1. Modal memicu tampilnya badge reCAPTCHA (`body.show-recaptcha-badge` di [globals.css](file:///c:/laragon/www/Record/web/src/app/globals.css)) dan memuat `https://www.google.com/recaptcha/api.js`.
  2. Saat form dikirim, klien meminta `recaptchaToken` (`action: 'team_login'`) lalu mengirimkannya bersama PIN ke `/api/auth/verify-pin`.
  3. Server memverifikasi token menggunakan `RECAPTCHA_SECRET_KEY` dan memeriksa kecocokan PIN terhadap `team_accounts`.
  4. Jika valid, [auth.ts](file:///c:/laragon/www/Record/web/src/lib/auth.ts) menyimpan status login (`stepflow_editor_token`) dan profil tim (`stepflow_active_team`) di `sessionStorage` — sehingga otomatis terkunci kembali saat tab/browser ditutup — sedangkan nama editor (`stepflow_editor_name`) disimpan di `localStorage`.

### 2. Sistem Terjemahan Dua Arah (`EN ↔ ID`)
- **Inisialisasi Awal ([layout.tsx](file:///c:/laragon/www/Record/web/src/app/layout.tsx)):** Skrip `<head>` membaca `sessionStorage.getItem('stepflow_session_lang')`. Pada kunjungan pertama, default disetel ke `'en'`, kelas `page-translating` (layar kabut putih) diaktifkan, dan cookie `googtrans=/id/en` dipasang sebelum render pertama. Halaman `/edit` dikecualikan agar editor tetap menyunting data asli database.
- **Terjemahan Dua Arah ([LanguageSwitcher.tsx](file:///c:/laragon/www/Record/web/src/components/LanguageSwitcher.tsx)):**
  - **Saat mode `EN`:** Widget `TranslateElement` diinisialisasi dengan `pageLanguage: 'id'` (`googtrans=/id/en`) → teks UI & panduan Indonesia diterjemahkan ke Inggris, sedangkan teks Inggris tetap Inggris.
  - **Saat mode `ID`:** Widget `TranslateElement` diinisialisasi dengan `pageLanguage: 'en'` (`googtrans=/en/id`) → isi tutorial berbahasa Inggris ikut diterjemahkan ke Bahasa Indonesia, sedangkan teks Indonesia tetap terjaga.
  - **Pelindung DOM React ([TranslateCrashGuard.tsx](file:///c:/laragon/www/Record/web/src/components/TranslateCrashGuard.tsx)):** Membungkus `Node.prototype.removeChild` dan `Node.prototype.insertBefore` agar penyisipan tag `<font>` oleh Google Translate tidak memicu crash React saat komponen berubah/unmount.

### 3. Integrasi Video YouTube & Ekspor Dokumen
- **Video YouTube ([video.ts](file:///c:/laragon/www/Record/web/src/lib/video.ts)):** Mendukung URL `youtube.com/watch?v=...`, `youtu.be/...`, `shorts/`, `embed/`, `live/`, atau ID 11 karakter langsung; menampilkan thumbnail (`hqdefault.jpg`) di Dashboard dan player `youtube-nocookie.com` dengan `enablejsapi=1` di `GuideViewer` agar video otomatis berhenti saat berpindah mode/langkah.
- **Ekspor Mengikuti Bahasa Aktif:** Pada [GuideViewer.tsx](file:///c:/laragon/www/Record/web/src/app/guide/[id]/GuideViewer.tsx), blok tersembunyi `#export-dom-extractor` ikut diterjemahkan oleh browser; fungsi `getWorkflowForExport()` membaca teks hasil terjemahan dari DOM tersebut sebelum meneruskannya ke `exportToPdf`, `exportToWord`, dan `exportToPptx`.

---

## 6. Struktur Direktori Penting

```text
c:\laragon\www\Record\
├── database\
│   └── schema-mysql.sql                # Skema tabel & seed akun tim MySQL
├── extension\                          # Proyek Chrome Extension (Manifest V3)
│   ├── manifest.json
│   └── src\
│       ├── background\index.ts         # Service worker perekaman & upload API
│       ├── content\                    # Listener interaksi & FloatingDock
│       ├── editor\                     # Editor lokal ekstensi & StepCanvas
│       ├── lib\config.ts               # DEFAULT_API_BASE_URL portal web
│       └── popup\Popup.tsx             # Kontrol rekam baru / append panduan
├── scripts\
│   └── create-hostinger-zip.mjs        # Pembuat arsip web.zip berizin UNIX untuk Hostinger
└── web\                                # Aplikasi Next.js 15 StepFlow Hub
    ├── .env.example                    # Contoh template Environment Variables
    ├── data\workflows.json             # Penyimpanan fallback JSON lokal
    ├── public\robots.txt
    ├── supabase\schema.sql             # Skema alternatif PostgreSQL/Supabase
    └── src\
        ├── app\
        │   ├── layout.tsx              # Font Plus_Jakarta_Sans & skrip awal bahasa
        │   ├── globals.css             # Style Google Translate overlay & badge reCAPTCHA
        │   ├── page.tsx                # Halaman Dashboard utama
        │   ├── api\                    # Endpoint workflows, verify-pin, teams
        │   └── guide\[id]\             # Halaman Viewer & Web Editor
        ├── components\                 # DashboardView, HeroIllustration, LanguageSwitcher, PinModal, StepCanvas, dll.
        ├── lib\                        # auth, mysql, supabase, serverStore, video, slug, exporters
        └── types\index.ts              # Definisi tipe TypeScript (Workflow, Step, TeamProfile, dll.)
```

---

## 7. Konfigurasi Environment & Build Deployment

Variabel lingkungan yang diperlukan di `web/.env.local` (lokal) maupun Environment Variables panel Hostinger:

```env
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_DATABASE=stepflow_db

NEXT_PUBLIC_APP_URL=https://support.kanmoemployeeportal.com

NEXT_PUBLIC_RECAPTCHA_SITE_KEY=...
RECAPTCHA_SECRET_KEY=...
```

**Ringkasan Proses Build Produksi Hostinger:**
1. Pastikan `NEXT_PUBLIC_APP_URL` di `web/.env.local` dan `DEFAULT_API_BASE_URL` di [extension/src/lib/config.ts](file:///c:/laragon/www/Record/extension/src/lib/config.ts) mengarah ke `https://support.kanmoemployeeportal.com`.
2. Build ekstensi (`cd extension` → `node scripts/build.mjs`).
3. Build Next.js (`cd web` → `npm run build`), lalu paketkan menggunakan `node scripts/create-hostinger-zip.mjs` untuk menghasilkan `web.zip` siap upload ke Hostinger (berisi `.next/`, `src/`, `public/`, `data/`, `package.json` tanpa `node_modules/` dan `.env.local`).
