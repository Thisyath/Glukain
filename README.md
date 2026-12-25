# Glukain — AI Pemantau Mandiri Pasien Diabetes

## Latar Belakang

Pasien diabetes yang sudah didiagnosis dokter umumnya menjalani pemeriksaan berkala (HbA1c, gula darah, profil lipid, tekanan darah). Hasilnya sering hanya diterima sebagai **foto atau PDF lembar laboratorium** berisi deretan angka, tanpa penjelasan apakah kondisi sedang membaik, memburuk, atau perlu perhatian lebih lanjut. Akibatnya pasien sulit menjawab tiga pertanyaan sederhana: *seberapa baik kondisiku sekarang, apa yang berubah sejak pemeriksaan terakhir, dan apa yang harus kulakukan berikutnya.*

**Glukain** adalah aplikasi web pendamping yang dirancang untuk menjembatani kesenjangan itu. Alurnya:

1. Pasien **mengunggah** foto atau PDF hasil pemeriksaan lab.
2. Sistem **membaca nilai medis** dari dokumen tersebut (OCR).
3. Pasien **memeriksa dan mengoreksi** hasil bacaan sebelum disimpan, agar data yang masuk tetap berada di bawah kendalinya.
4. Sistem **menentukan fase kondisi** (TerKontrol / Perlu Perhatian / Berisiko Tinggi / Belum Dapat Ditentukan) memakai aturan berbasis ambang batas.
5. Sistem **menyusun rekomendasi** diet, aktivitas, dan catatan obat sesuai fase tersebut, lalu menampilkannya di dasbor.

Tujuan Glukain adalah membantu pasien memahami tren kondisinya sendiri dan mendorong kepatuhan pada anjuran dokter — bukan menggantikan peran tenaga medis.

### Batasan

- **Glukain bukan pengganti saran dokter** dan bukan alat diagnosis. Sistem tidak menegakkan diagnosis dan tidak meresepkan obat.
- Fase kondisi ditentukan oleh **aturan berbasis ambang batas (rule-based)**, bukan model prediktif. Sistem ini juga tidak memprediksi risiko diabetes.
- Ambang batas yang dipakai adalah usulan awal dan masih perlu divalidasi dengan sumber medis.
- Pembacaan dokumen (OCR) memakai **Groq** (`AI_API_KEY`, provider OpenAI-compatible, model bawaan `qwen/qwen3.8-27b`). Tanpa kunci, unggahan dokumen akan gagal dibaca. Mendukung berkas JPG, PNG, dan PDF (PDF dikonversi ke gambar sebelum dibaca).

---

## Tech Stack

| Lapisan | Teknologi |
|---|---|
| Frontend | React 18, TypeScript, Vite 5, Tailwind CSS 3 |
| Routing & data | React Router 6, TanStack Query, Axios |
| Form & validasi | React Hook Form, Zod |
| Grafik | Recharts |
| Backend | Node.js, Express 4, TypeScript, `tsx` |
| Database | MySQL 8, Prisma ORM 5 |
| Autentikasi | JWT, Argon2id |
| Keamanan | Helmet, CORS, express-rate-limit |
| Email | Brevo API (HTTPS) |
| OCR / AI | Groq (via `AI_API_KEY`, OpenAI-compatible) |
| Unggahan berkas | Multer |

---

## Struktur Folder

```
Glukain/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.ts
│   │   │   └── thresholds.ts
│   │   ├── lib/
│   │   │   └── prisma.ts
│   │   ├── middlewares/
│   │   │   ├── authJwt.ts
│   │   │   ├── rateLimit.ts
│   │   │   └── validate.ts
│   │   ├── routes/
│   │   │   ├── auth.routes.ts
│   │   │   ├── dashboard.routes.ts
│   │   │   └── documents.routes.ts
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   ├── classification.service.ts
│   │   │   ├── dashboard.service.ts
│   │   │   └── extraction.service.ts
│   │   ├── utils/
│   │   │   ├── jwt.ts
│   │   │   └── time.ts
│   │   ├── app.ts
│   │   └── server.ts
│   ├── uploads/
│   ├── .env.example
│   ├── .dockerignore
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   ├── auth.ts
│   │   │   ├── client.ts
│   │   │   ├── dashboard.ts
│   │   │   └── documents.ts
│   │   ├── components/
│   │   │   ├── assets/
│   │   │   │   └── BrandMark.tsx
│   │   │   ├── auth/
│   │   │   │   ├── AuthLayout.tsx
│   │   │   │   ├── BrandStory.tsx
│   │   │   │   ├── FormHeading.tsx
│   │   │   │   ├── Notice.tsx
│   │   │   │   └── TextField.tsx
│   │   │   ├── BottomNav.tsx
│   │   │   ├── Button.tsx
│   │   │   ├── InfoAlert.tsx
│   │   │   ├── Layout.tsx
│   │   │   ├── NavigationSidebar.tsx
│   │   │   ├── PageHeading.tsx
│   │   │   ├── WebHeader.tsx
│   │   │   └── icons.tsx
│   │   ├── lib/
│   │   │   └── format.ts
│   │   ├── pages/
│   │   │   ├── ChatbotPage.tsx
│   │   │   ├── ConfirmExtractionPage.tsx
│   │   │   ├── DashboardPage.tsx
│   │   │   ├── FoodScanPage.tsx
│   │   │   ├── ForgotPasswordPage.tsx
│   │   │   ├── HistoryPage.tsx
│   │   │   ├── LandingPage.tsx
│   │   │   ├── LoginPage.tsx
│   │   │   ├── MedicationsPage.tsx
│   │   │   ├── ProcessingPage.tsx
│   │   │   ├── ProfilePage.tsx
│   │   │   ├── RecommendationsPage.tsx
│   │   │   ├── RegisterPage.tsx
│   │   │   ├── ResetPasswordPage.tsx
│   │   │   ├── UploadDocumentPage.tsx
│   │   │   └── VerifyEmailPage.tsx
│   │   ├── styles/
│   │   │   └── index.css
│   │   ├── App.tsx
│   │   ├── design-tokens.tokens.json
│   │   ├── main.tsx
│   │   └── navigation.ts
│   ├── index.html
│   ├── tailwind.config.js
│   ├── vite.config.ts
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## Endpoint API

### Konvensi umum

| Aspek | Ketentuan |
|---|---|
| Base URL (lokal) | `http://localhost:3001` |
| Prefiks API | `/api/v1` |
| Format bodi | JSON (`application/json`), kecuali unggah berkas (`multipart/form-data`) |
| Autentikasi | Header `Authorization: Bearer <accessToken>` |
| Format sukses | `{ "data": … }` |
| Format gagal | `{ "error": { "code": "…", "message": "…" } }` |
| Bahasa pesan | Indonesia (siap ditampilkan ke pengguna) |
| Kode status | `200` sukses, `201` dibuat, `202` diproses, `204` tanpa isi, `4xx` gagal, `500` kesalahan server |

Pengguna hanya bisa mengakses datanya sendiri. Percobaan membuka data milik akun lain dijawab **`404`**, bukan `403`.

### Pemeriksaan kesehatan

| Method | Path | Auth | Keterangan |
|---|---|---|---|
| `GET` | `/health` | — | Status server dan database |

### Autentikasi — `/api/v1/auth`

| Method | Path | Auth | Keterangan |
|---|---|---|---|
| `POST` | `/register` | — | Daftar akun baru |
| `POST` | `/verify-email` | — | Verifikasi lewat kode email 6 digit, lalu langsung login (mengembalikan access token + cookie refresh) |
| `POST` | `/resend-verification` | — | Kirim ulang kode verifikasi (6 digit) |
| `POST` | `/login` | — | Masuk, mengembalikan access token + cookie refresh |
| `POST` | `/refresh` | Cookie | Perpanjang access token |
| `POST` | `/logout` | Cookie | Keluar dan mencabut refresh token |
| `POST` | `/forgot-password` | — | Minta kode reset password (6 digit) |
| `POST` | `/reset-password` | — | Simpan password baru memakai kode reset |

### Dokumen — `/api/v1/documents` (butuh login)

| Method | Path | Keterangan |
|---|---|---|
| `POST` | `/` | Unggah berkas hasil lab (`multipart/form-data`, field `file`, opsional `checkupDate`) |
| `GET` | `/?page=1&limit=10` | Daftar dokumen milik pengguna |
| `GET` | `/:id` | Detail dokumen + hasil ekstraksi |
| `GET` | `/:id/file` | Berkas asli untuk pratinjau |
| `PUT` | `/:id/extraction` | Konfirmasi/koreksi nilai → klasifikasi fase + rekomendasi |
| `POST` | `/:id/retry` | Ulangi ekstraksi |

### Dasbor dan laporan — `/api/v1` (butuh login)

| Method | Path | Keterangan |
|---|---|---|
| `GET` | `/dashboard` | Ringkasan fase terbaru, grafik, alert, obat hari ini |
| `GET` | `/recommendations/latest` | Rekomendasi terbaru |
| `GET` | `/alerts/active` | Alert aktif (atau `null`) |
| `GET` | `/history?range=3m\|6m\|1y\|all` | Riwayat pemeriksaan dan tren |

### Kode error

| Kode | HTTP | Arti |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Data tidak lolos validasi (disertai `details` per field) |
| `INVALID_TOKEN` | 400 | Token verifikasi/reset tidak valid atau sudah dipakai |
| `TOKEN_EXPIRED` | 400 / 401 | Token email kedaluwarsa (400) atau access token kedaluwarsa (401) |
| `INVALID_CREDENTIALS` | 401 | Email atau password salah |
| `UNAUTHORIZED` | 401 | Header token tidak ada / tidak valid |
| `EMAIL_NOT_VERIFIED` | 403 | Email belum diverifikasi |
| `NOT_FOUND` | 404 | Data tidak ada, atau bukan milik pengguna |
| `FILE_MISSING` | 404 | Berkas tercatat di database tetapi hilang dari server |
| `EMAIL_EXISTS` | 409 | Email sudah terdaftar |
| `LIMIT_FILE_SIZE` | 413 | Berkas melebihi 10 MB |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Format berkas bukan JPG/PNG/PDF |
| `ACCOUNT_LOCKED` | 423 | Akun terkunci sementara (5 kali salah password) |
| `DAILY_QUOTA_EXCEEDED` | 429 | Kuota unggah harian (10/hari) habis |
| `RATE_LIMITED` | 429 | Terlalu banyak permintaan dari satu IP |
| `INTERNAL_ERROR` | 500 | Kesalahan tak terduga di server |

---

## Email lewat Brevo (cara utama — wajib di Railway)

Glukain mengirim email lewat **Brevo API (HTTPS)**. Variabel yang perlu diisi:

| Variabel | Isi |
|---|---|
| `BREVO_API_KEY` | API key **v3** Brevo, diawali `xkeysib-` |
| `EMAIL_FROM` | Alamat pengirim yang **sudah diverifikasi** di dashboard Brevo |
| `SUPPORT_EMAIL` | (opsional) kontak dukungan yang tampil di footer email |

### Langkah menyiapkan Brevo

1. Buat akun di [brevo.com](https://www.brevo.com), lalu masuk ke dashboard.
2. Verifikasi alamat pengirim di menu **Senders, Domains & Dedicated → Senders → Add a sender**, lalu ikuti tautan verifikasi yang dikirim ke alamat tersebut. (Bisa juga memverifikasi seluruh domain.)
3. Buat API key di menu **SMTP & API → API Keys → Generate a new API key** — pilih versi **v3** (diawali `xkeysib-`) dan salin nilainya (biasanya hanya tampil sekali).
4. Isi di `backend/.env` (lokal) atau di tab **Variables** service `backend` (Railway):

   ```env
   BREVO_API_KEY="xkeysib-..."
   EMAIL_FROM="alamat-yang-sudah-diverifikasi@domain-anda.com"
   ```

5. Daftar dari aplikasi untuk menguji. Bila `BREVO_API_KEY` atau `EMAIL_FROM` kosong, email tidak dikirim dan kodenya dicetak ke log server (khusus pengembangan).

**Batas paket gratis Brevo:** sekitar **300 email/hari** — cukup untuk kode verifikasi dan reset kata sandi. Cek kuota terbaru di dashboard Brevo.

**Bila pengiriman gagal** — mis. `401` (API key salah) atau `400` (alamat `EMAIL_FROM` belum diverifikasi) — server mencatat status + pesan error Brevo di log (`[EMAIL] Gagal mengirim email: Brevo 401: ...`) tanpa menampilkan API key. Permintaan dari aplikasi tetap berhasil dan pengguna bisa meminta kirim ulang kode. Batas waktu kirim bawaan 8 detik (`BREVO_TIMEOUT_MS=8000`, lebih pendek dari timeout frontend `VITE_API_TIMEOUT_MS=10000`).

---

## Konfigurasi lingkungan

Nilai yang dapat berbeda antarlingkungan (rahasia, URL/endpoint, batas waktu, kuota, ukuran maksimal, harga/durasi, dan ambang batas) dibaca dari environment. Semua default di bawah sama dengan perilaku sebelumnya — mengosongkan variabel akan memakai default tersebut.

### Backend

Sumber: `backend/src/config/env.ts`; daftar siap salin ada di `backend/.env.example`. Di Railway, isi lewat tab **Variables** service backend.

| Variabel | Default | Kegunaan |
|---|---|---|
| `PORT` | `3001` | Port HTTP backend |
| `NODE_ENV` | `development` | Mode runtime (`production` mengaktifkan cookie `secure`) |
| `DATABASE_URL` | — (wajib) | Koneksi MySQL |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Origin CORS & tautan kebijakan privasi di email |
| `TRUST_PROXY_HOPS` | `2` | Jumlah hop reverse proxy tepercaya (`trust proxy`) |
| `JWT_ACCESS_SECRET` | — (wajib, ≥32) | Secret access token |
| `JWT_ACCESS_TTL` | `900` | Umur access token (detik) |
| `REFRESH_TTL_DAYS` | `7` | Umur refresh token & cookie (hari) |
| `PASSWORD_MIN_LENGTH` | `8` | Panjang minimum password |
| `EMAIL_CODE_LENGTH` | `6` | Jumlah digit kode email |
| `EMAIL_CODE_TTL_MINUTES` | `10` | Masa berlaku kode verifikasi/reset (menit) |
| `EMAIL_CODE_MAX_ATTEMPTS` | `5` | Batas percobaan kode email |
| `ADMIN_VERIFY_CODE_TTL_MINUTES` | `15` | Masa berlaku kode verifikasi kirim ulang admin |
| `ADMIN_RESET_CODE_TTL_MINUTES` | `30` | Masa berlaku kode reset kirim ulang admin |
| `LOGIN_MAX_ATTEMPTS` | `5` | Salah password sebelum akun dikunci |
| `LOGIN_LOCKOUT_MINUTES` | `15` | Lama akun terkunci (menit) |
| `RATE_LIMIT_WINDOW_MINUTES` | `15` | Jendela rate limit API & auth (menit) |
| `RATE_LIMIT_MAX` | `100` | Maks permintaan API per jendela/IP |
| `AUTH_RATE_LIMIT_MAX` | `60` | Maks percobaan auth per jendela/IP |
| `CHECKOUT_RATE_LIMIT_WINDOW_SECONDS` | `60` | Jendela rate limit checkout (detik) |
| `CHECKOUT_RATE_LIMIT_MAX` | `10` | Maks percobaan checkout per jendela/pengguna |
| `AI_PROVIDER` | `gemini` | Provider AI (`gemini`, `groq`, `openrouter`, atau OpenAI-compatible) |
| `AI_API_KEY` | — | Kunci API AI |
| `AI_MODEL` | `gemini-1.5-flash` | Model AI (contoh `.env.example`: `qwen/qwen3.8-27b`) |
| `AI_BASE_URL` | kosong | Override base URL OpenAI-compatible |
| `AI_GEMINI_BASE_URL` | `https://generativelanguage.googleapis.com/v1beta/models` | Endpoint Gemini |
| `AI_GROQ_BASE_URL` | `https://api.groq.com/openai/v1` | Endpoint Groq |
| `AI_OPENROUTER_BASE_URL` | `https://openrouter.ai/api/v1` | Endpoint OpenRouter |
| `AI_TIMEOUT_MS` | `25000` | Timeout AI umum & chatbot (ms) |
| `AI_EXTRACTION_TIMEOUT_MS` | `120000` | Timeout ekstraksi dokumen (ms) |
| `AI_FOOD_TIMEOUT_MS` | `30000` | Timeout analisis makanan (ms) |
| `AI_MAX_OUTPUT_TOKENS` | `1024` | Batas token keluaran AI |
| `BREVO_API_KEY` | — | API key Brevo v3 (`xkeysib-...`) |
| `EMAIL_FROM` | — | Alamat pengirim terverifikasi Brevo |
| `SUPPORT_EMAIL` | kosong | Kontak dukungan di footer email |
| `BREVO_API_URL` | `https://api.brevo.com/v3/smtp/email` | Endpoint kirim email Brevo |
| `BREVO_TIMEOUT_MS` | `8000` | Timeout kirim Brevo (ms) |
| `UPLOAD_DIR` | `./uploads` | Direktori unggahan dokumen |
| `MAX_FILE_SIZE` | `10485760` | Ukuran berkas maksimal (byte = 10 MB) |
| `UPLOAD_DAILY_QUOTA` | `10` | Kuota unggah dokumen per pengguna per hari |
| `UPLOAD_MAX_PDF_PAGES` | `5` | Halaman PDF maksimal yang diproses |
| `CHAT_HISTORY_LIMIT` | `10` | Jumlah riwayat pesan chatbot yang dikirim ke AI |
| `CHAT_MAX_MESSAGE_LENGTH` | `1000` | Panjang maksimal pesan chatbot |
| `MEDICATION_MAX_TIMES_PER_DAY` | `6` | Jam minum maksimal per obat |
| `DASHBOARD_CHART_MONTHS` | `6` | Rentang grafik riwayat dasbor (bulan) |
| `MIDTRANS_SERVER_KEY` | kosong | Server key Midtrans |
| `MIDTRANS_CLIENT_KEY` | kosong | Client key Midtrans |
| `MIDTRANS_IS_PRODUCTION` | `false` | `true` = endpoint & Snap produksi |
| `MIDTRANS_TIMEOUT_MS` | `8000` | Timeout panggilan API Midtrans (ms) |
| `MIDTRANS_SNAP_BASE_URL` | otomatis | Override endpoint Snap (default prod/sandbox) |
| `MIDTRANS_API_BASE_URL` | otomatis | Override endpoint API Midtrans (default prod/sandbox) |
| `PREMIUM_PRICE` | `49000` | Harga langganan Premium (Rupiah) |
| `PREMIUM_DURATION_DAYS` | `30` | Durasi Premium per pembayaran (hari) |
| `PENDING_PAYMENT_TTL_HOURS` | `24` | Umur transaksi `PENDING` sebelum kedaluwarsa (jam) |
| `PAYMENT_CLEANUP_CRON` | `*/15 * * * *` | Jadwal cron pembersihan transaksi kedaluwarsa |
| `PHASE_HBA1C_CONTROLLED_MAX` | `7.0` | Batas atas HbA1c terkontrol (%) |
| `PHASE_HBA1C_NEEDS_ATTENTION_MAX` | `8.9` | Batas atas HbA1c perlu perhatian (%) |
| `PHASE_HBA1C_HIGH_RISK_MIN` | `9.0` | Batas bawah HbA1c berisiko tinggi (%) |
| `PHASE_FASTING_GLUCOSE_HIGH_RISK_MIN` | `250` | Batas gula darah puasa berisiko tinggi (mg/dL) |
| `PHASE_RANDOM_GLUCOSE_HIGH_RISK_MIN` | `300` | Batas gula darah sewaktu berisiko tinggi (mg/dL) |
| `PHASE_SYSTOLIC_HIGH_RISK_MIN` | `180` | Batas sistolik berisiko tinggi (mmHg) |
| `PHASE_DIASTOLIC_HIGH_RISK_MIN` | `120` | Batas diastolik berisiko tinggi (mmHg) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | kosong | Akun admin saat menjalankan `prisma:seed` (opsional) |

### Frontend

Sumber: `frontend/src/config.ts`; salin `frontend/.env.example` menjadi `frontend/.env` bila perlu override. Nilai `VITE_*` disematkan saat build, jadi di Docker/Railway isi sebagai **build args** (sudah dipetakan di `docker-compose.yml` dan `frontend/Dockerfile`) lalu build ulang frontend.

| Variabel | Default | Kegunaan |
|---|---|---|
| `VITE_API_BASE_URL` | kosong (same-origin) | Basis URL API; kosong = `/api/v1` di origin yang sama |
| `VITE_API_TIMEOUT_MS` | `10000` | Timeout request API umum (ms) |
| `VITE_CHAT_TIMEOUT_MS` | `45000` | Timeout request chatbot (ms) |
| `VITE_FOOD_ANALYSIS_TIMEOUT_MS` | `60000` | Timeout analisis foto makanan (ms) |
| `VITE_DOCUMENT_POLL_INTERVAL_MS` | `2000` | Interval polling status dokumen (ms) |
| `VITE_CONFIRM_POLL_INTERVAL_MS` | `2000` | Interval polling halaman konfirmasi (ms) |
| `VITE_MAX_UPLOAD_SIZE_MB` | `10` | Ukuran maksimal unggahan yang divalidasi di UI (MB) |
| `VITE_DAILY_UPLOAD_QUOTA` | `10` | Kuota unggah harian yang ditampilkan di UI |
| `VITE_FOOD_HISTORY_LIMIT` | `8` | Jumlah riwayat cek makanan yang ditampilkan |
| `VITE_RESEND_COOLDOWN_SECONDS` | `60` | Jeda kirim ulang kode (detik) |
| `VITE_EMAIL_CODE_TTL_MINUTES` | `10` | Masa berlaku kode yang ditampilkan di UI (menit) |
| `VITE_EMAIL_CODE_LENGTH` | `6` | Jumlah digit kode email di UI |
| `VITE_PASSWORD_MIN_LENGTH` | `8` | Panjang minimum password di UI |
| `VITE_PASSWORD_RECOMMENDED_LENGTH` | `12` | Panjang password yang disarankan di UI |
| `VITE_LOGIN_MAX_ATTEMPTS` | `5` | Jumlah salah password sebelum terkunci (teks kebijakan) |
| `VITE_LOGIN_LOCKOUT_MINUTES` | `15` | Lama terkunci (teks kebijakan) |
| `VITE_PREMIUM_PRICE` | `49000` | Harga Premium di halaman pembayaran (Rupiah) |
| `VITE_PREMIUM_DURATION_DAYS` | `30` | Durasi Premium (hari) |
| `VITE_SNAP_LOAD_TIMEOUT_MS` | `10000` | Batas waktu memuat `snap.js` (ms) |
| `VITE_POPUP_OPEN_TIMEOUT_MS` | `10000` | Batas waktu popup Midtrans terbuka (ms) |
| `VITE_STATUS_POLL_INTERVAL_MS` | `3000` | Interval polling status pembayaran (ms) |
| `VITE_STATUS_POLL_TIMEOUT_MS` | `180000` | Batas total polling status pembayaran (ms) |
| `VITE_MIDTRANS_VERIFY_INTERVAL_MS` | `12000` | Interval verifikasi langsung ke Midtrans (ms) |
| `VITE_MIDTRANS_SNAP_SCRIPT_URL_PRODUCTION` | `https://app.midtrans.com/snap/snap.js` | URL `snap.js` produksi |
| `VITE_MIDTRANS_SNAP_SCRIPT_URL_SANDBOX` | `https://app.sandbox.midtrans.com/snap/snap.js` | URL `snap.js` sandbox |
| `VITE_MIDTRANS_PRECONNECT_URLS_PRODUCTION` | `https://app.midtrans.com,https://snap-assets.midtrans.com` | Daftar origin preconnect produksi (pisahkan koma) |
| `VITE_MIDTRANS_PRECONNECT_URLS_SANDBOX` | `https://app.sandbox.midtrans.com,https://snap-assets.sandbox.midtrans.com` | Daftar origin preconnect sandbox (pisahkan koma) |
| `VITE_SUPPORT_EMAIL` | `dukungan@glukain.example` | Kontak dukungan di halaman Kebijakan Privasi (masih placeholder) |
| `VITE_PRIVACY_EFFECTIVE_DATE` | `25 Desember 2026` | Tanggal berlaku Kebijakan Privasi |
| `VITE_CHAT_MAX_MESSAGE_LENGTH` | `1000` | Panjang maksimal pesan chatbot di UI |
| `VITE_MEDICATION_MAX_TIMES_PER_DAY` | `6` | Jam minum maksimal per obat di UI |
| `VITE_GLUCOSE_CHART_SAFE_MAX` | `160` | Batas atas zona aman grafik glukosa (mg/dL) |
| `VITE_GLUCOSE_CHART_WARNING_MAX` | `250` | Batas atas zona waspada grafik glukosa (mg/dL) |
| `VITE_GLUCOSE_CHART_AXIS_FLOOR` | `300` | Nilai minimum skala maksimum sumbu Y grafik |
| `VITE_DEV_SERVER_PORT` | `5173` | Port dev server Vite (`npm run dev`) |
| `VITE_DEV_PROXY_TARGET` | `http://localhost:3001` | Target proxy `/api` saat pengembangan |

Catatan: konstanta yang bersifat tetap (logo/teks label UI, nilai warna, batas validasi skema, ukuran halaman pagination, frekuensi polling UI kecil, dan konstanta algoritma) sengaja tidak diekspos sebagai env agar tidak menambah variabel tanpa kebutuhan.

---

## Cara Menjalankan

Ada dua cara menjalankan Glukain: **tanpa Docker** (Node.js + MySQL lokal) atau **dengan Docker** (cukup Docker Desktop). Pilih salah satu — hasil akhirnya sama.

| Yang perlu disiapkan | Opsi 1 — Tanpa Docker | Opsi 2 — Dengan Docker |
|---|---|---|
| Node.js | ✅ perlu | ❌ tidak perlu (dipakai di dalam container) |
| MySQL | ✅ perlu (lokal) | ❌ tidak perlu (container `db` menyediakannya) |
| Docker Desktop | ❌ tidak perlu | ✅ perlu |
| Git | ✅ | ✅ |

Karena proyek masih dalam pengembangan, satu hal sengaja berperilaku "sementara":

- **Email belum dikirim.** Kode verifikasi dan reset password dicetak di **terminal backend** (tanpa Docker) atau **log container** (Docker), bukan dikirim lewat email. Isi `BREVO_API_KEY` dan `EMAIL_FROM` agar benar-benar terkirim lewat Brevo API — lihat [Email lewat Brevo](#email-lewat-brevo-cara-utama--wajib-di-railway).

Pembacaan dokumen (OCR) memakai **Groq** (provider OpenAI-compatible; set `AI_PROVIDER=groq`, `AI_API_KEY`, dan `AI_MODEL` — lihat `backend/.env.example`); isi `AI_API_KEY` di `backend/.env` agar berjalan. Tanpa kunci, unggahan dokumen akan gagal dibaca (lihat [Catatan mode pengembangan](#catatan-mode-pengembangan)).

## Opsi 1 — Tanpa Docker

### Prasyarat

| Kebutuhan | Versi |
|---|---|
| Node.js | ≥ 20 |
| MySQL | 8 (berjalan di `localhost:3306`) — hanya untuk opsi ini |
| npm | ikut Node.js |
| Git | untuk mengunduh repositori |

Tidak ada `package.json` di root — backend dan frontend adalah dua paket terpisah dan dijalankan di **dua terminal**.

### 1. Unduh repositori

```bash
git clone https://github.com/Thisyath/Glukain.git
cd Glukain
```

### 2. Siapkan database

Pastikan MySQL sudah berjalan, lalu buat database baru bernama `glukain`:

```sql
CREATE DATABASE glukain;
```

### 3. Jalankan backend

```bash
cd backend
npm install

# Salin contoh konfigurasi lalu isi. Di Windows: copy .env.example .env
cp .env.example .env
```

Isi `backend/.env` — **minimal dua baris ini**:

```env
DATABASE_URL="mysql://root:password@localhost:3306/glukain"
JWT_ACCESS_SECRET="ganti-dengan-string-acak-minimal-32-karakter"
```

> Ganti `root` dan `password` sesuai kredensial MySQL Anda. Kunci lain boleh dibiarkan kosong karena kode sudah punya nilai bawaan untuk pengembangan. **Pengecualiannya `DATABASE_URL`** — tanpa ini server tidak bisa hidup.
>
> Untuk memakai **OCR dokumen sungguhan** (Groq), isi juga `AI_API_KEY`. Tanpa key ini, unggahan dokumen akan gagal dibaca (cek makanan dan chatbot juga nonaktif).

Lalu buat tabel dan data awal:

```bash
npm run prisma:generate   # membuat klien Prisma
npm run prisma:migrate    # membuat/memperbarui tabel di database
npm run prisma:seed       # mengisi 4 aturan rekomendasi (wajib, sekali saja)
# Opsional: buat akun admin dengan ADMIN_EMAIL dan ADMIN_PASSWORD
# ADMIN_EMAIL=admin@contoh.com ADMIN_PASSWORD=... npm run prisma:seed
npm run dev               # server jalan di http://localhost:3001
```

Cek cepat: buka `http://localhost:3001/health`, harusnya muncul `{"status":"ok","db":"up",...}`.

Isi `BREVO_API_KEY` dan `EMAIL_FROM` agar email verifikasi benar-benar terkirim lewat Brevo (lihat [Email lewat Brevo](#email-lewat-brevo-cara-utama--wajib-di-railway)). Bila kosong, kodenya muncul di terminal backend.

### 4. Jalankan frontend

Di terminal kedua:

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Frontend otomatis meneruskan permintaan `/api` ke `http://localhost:3001` (lihat `vite.config.ts`), jadi tidak ada alamat backend yang perlu diubah di kode. Bila port/target berbeda, atur `VITE_DEV_SERVER_PORT` dan `VITE_DEV_PROXY_TARGET` di `frontend/.env`; konfigurasi aplikasi lain memakai `VITE_*` dari [Konfigurasi lingkungan](#konfigurasi-lingkungan).

### 5. Cara memakai (alur demo)

1. Buka `http://localhost:5173` — tampil landing page.
2. Klik **Daftar**, isi formulir, lalu setujui persetujuan.
3. Buka **terminal backend**, salin **kode** `[DEV] Verification code: …`, lalu masukkan di halaman verifikasi → muncul "Email berhasil diverifikasi".
4. **Masuk** dengan email dan password tadi.
5. **Beranda** menampilkan keadaan kosong ("belum ada laporan kesehatan") — ini benar untuk akun baru.
6. Buka **Unggah**, pilih berkas JPG/PNG/PDF (maks. 10 MB), isi tanggal pemeriksaan bila perlu.
7. Halaman proses berjalan ± 3 detik, lalu berpindah ke halaman konfirmasi.
8. Di halaman konfirmasi: periksa nilai hasil bacaan (nilai ekstraksi AI/Groq, beserta tingkat keyakinan per field) — dan ubah satu nilai untuk memperlihatkan bahwa pasien bisa mengoreksi.
9. Klik **Konfirmasi** → muncul fase beserta rekomendasi diet, aktivitas, dan catatan obat.
10. Kembali ke **Beranda** → fase terbaru, grafik, dan ringkasan nilai sudah terisi.
11. Opsional: peragakan **Lupa password** — kode `[DEV] Reset code: …` muncul di terminal.

## Opsi 2 — Dengan Docker

Cara ini paling mudah untuk teman yang ingin mencoba **tanpa memasang Node.js atau MySQL**. Keduanya sudah disediakan oleh Docker:

- **MySQL** berjalan di dalam container dari image `mysql:8` (service `db`).
- **Node.js** dipakai di dalam container backend, bukan di laptop.
- **Nginx** menyajikan frontend.

Saat pertama kali dijalankan, Docker akan **mengunduh image** secara otomatis. Itu bukan instalasi manual — teman Anda cukup memasang **Docker Desktop**.

### Prasyarat

| Kebutuhan | Versi |
|---|---|
| Docker Desktop | versi terbaru (Docker Compose sudah termasuk) |
| Git | untuk mengunduh repositori |

Pastikan **Docker Desktop sedang berjalan** sebelum menjalankan perintah.

### 1. Unduh repositori

```bash
git clone https://github.com/Thisyath/Glukain.git
cd Glukain
```

### 2. (Disarankan) Buat `.env` di root

Langkah ini **bukan syarat agar MySQL bisa jalan** — MySQL sudah disediakan container `db`. `.env` hanya berisi nilai konfigurasi:

- `MYSQL_ROOT_PASSWORD` — password untuk MySQL **di dalam container**.
- `JWT_ACCESS_SECRET` — kunci penandatangan token login.

Buat file `.env` di folder root (sejajar dengan `docker-compose.yml`):

```env
MYSQL_ROOT_PASSWORD=ganti-dengan-password-kuat
JWT_ACCESS_SECRET=ganti-dengan-string-acak-minimal-32-karakter
```

> Kalau langkah ini dilewati, Compose tetap berjalan memakai nilai default (`password` dan secret bawaan). Itu cukup untuk demo lokal, tetapi sebaiknya diganti. Variabel backend lain juga dapat ditaruh di `.env` root — `docker-compose.yml` memetakan semuanya ke container; untuk konfigurasi frontend gunakan `VITE_*` sebagai build arg (lihat [Konfigurasi lingkungan](#konfigurasi-lingkungan)).

### 3. Jalankan

Dari folder root:

```bash
docker compose up --build -d
```

Build pertama kali bisa memakan **5–15 menit**. Pantau log backend:

```bash
docker compose logs -f backend
```

Tunggu sampai muncul:

```text
Server running on http://localhost:3001
```

Tekan `Ctrl+C` untuk berhenti melihat log — container tetap berjalan.

### 4. Isi aturan rekomendasi (sekali saja)

Migrasi tabel berjalan otomatis, tetapi **seeder tidak dijalankan otomatis** oleh container. Jalankan sekali:

```bash
docker compose exec backend npx prisma db seed
```

Tanpa langkah ini, fase tetap terdeteksi tetapi **rekomendasi akan kosong**.

### 5. Buka aplikasi

| Yang dibuka | Alamat |
|---|---|
| Aplikasi Glukain | `http://localhost:8080` |
| Cek backend | `http://localhost:3001/health` |

### 6. Cara memakai (alur demo)

1. Buka `http://localhost:8080` — tampil landing page.
2. Klik **Daftar**, isi formulir, lalu setujui persetujuan.
3. Buka email dan salin kode verifikasi. Bila Brevo belum diisi, ambil kodenya dari log backend:
   ```bash
   docker compose logs -f backend
   ```
   Cari baris `[DEV] Verification code: …`.
4. Setelah kode dimasukkan, akun aktif dan Anda **langsung masuk** ke beranda. Tidak perlu login ulang.
5. Buka **Unggah**, unggah JPG/PNG/PDF (maks. 10 MB).
6. Tunggu ±3 detik → periksa/koreksi nilai → **Konfirmasi**.
7. Kembali ke **Beranda** → fase, grafik, dan ringkasan sudah terisi.

### Perintah harian

| Tujuan | Perintah |
|---|---|
| Nyalakan (latar belakang) | `docker compose up --build -d` |
| Lihat log backend | `docker compose logs -f backend` |
| Hentikan (data tetap) | `docker compose down` |
| Hentikan + hapus database | `docker compose down -v` |
| Masuk ke container backend | `docker compose exec backend sh` |
| Migrasi manual | `docker compose exec backend npx prisma migrate deploy` |
| Seed manual | `docker compose exec backend npx prisma db seed` |

### Catatan Docker

- File yang dipakai: `docker-compose.yml` (root), `backend/Dockerfile`, `backend/.dockerignore`, `frontend/Dockerfile`, `frontend/.dockerignore`, dan `frontend/nginx.conf`.
- Database disimpan di volume `db_data`; unggahan disimpan di `backend/uploads` (bind mount).
- `docker compose down -v` menghapus **database**, tetapi tidak menghapus `backend/uploads`.
- Frontend disajikan nginx dan meneruskan `/api` ke service `backend`, sehingga aplikasi dan API berada di origin yang sama dan cookie refresh tetap bekerja.
- Perubahan kode memerlukan build ulang: `docker compose up --build -d`.

## Catatan mode pengembangan

| Hal | Perilaku saat ini | Cara menggantinya |
|---|---|---|
| Verifikasi & reset email | Dikirim lewat Brevo API (HTTPS) bila `BREVO_API_KEY`/`EMAIL_FROM` diisi. Bila kosong, **kode** dicetak di terminal backend atau log container | Isi `BREVO_API_KEY` dan `EMAIL_FROM` (lihat [Email lewat Brevo](#email-lewat-brevo-cara-utama--wajib-di-railway)) |
| Pembacaan dokumen (OCR) | Memakai Groq (`AI_API_KEY`). Tanpa kunci, unggahan dokumen gagal dibaca | Isi `AI_API_KEY` (model bawaan `qwen/qwen3.8-27b`) |
| Cek Makanan & Chatbot | Butuh `AI_API_KEY`. Tanpa kunci: cek makanan menjawab 503, chatbot memakai jawaban FAQ bawaan | Isi `AI_API_KEY` |

Batasan yang perlu diingat saat mencoba berulang:

| Menguji batasan bawaan (dapat diubah lewat env — lihat [Konfigurasi lingkungan](#konfigurasi-lingkungan)) | Bawaan | Sifat |
|---|---|---|
| Kuota unggah (`UPLOAD_DAILY_QUOTA`) | 10 dokumen/hari/akun | Tersimpan di database — restart server tidak mengembalikannya |
| Batas endpoint autentikasi (`AUTH_RATE_LIMIT_MAX`) | 60 percobaan/15 menit/IP (nonaktif di mode pengembangan) | Di memori — hilang saat server di-restart |
| Kunci akun (`LOGIN_MAX_ATTEMPTS`, `LOGIN_LOCKOUT_MINUTES`) | 5 salah password → terkunci 15 menit | Tersimpan di database |

Untuk demo berulang, gunakan **akun berbeda** tiap sesi latihan, atau bersihkan data dokumen hari itu di database.

## Menguji tanpa tampilan

Semua endpoint bisa diuji langsung, misalnya dengan `curl` atau Postman:

```bash
# Status server
curl http://localhost:3001/health

# Daftar akun
curl -X POST http://localhost:3001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Budi\",\"email\":\"budi@example.com\",\"password\":\"rahasia123\",\"confirmPassword\":\"rahasia123\",\"consent\":true}"
```

Di Postman, `POST /auth/login` otomatis menyimpan cookie `refresh_token`, sehingga endpoint berbasis cookie (`/auth/refresh`, `/auth/logout`) bisa langsung dicoba.

---

## Video UTS

[![Video UTS](https://img.youtube.com/vi/oGasA37yE70/maxresdefault.jpg)](https://youtu.be/oGasA37yE70?si=z8bVJB3GrlIv9iQ8)
