# Production Deployment Guide / คู่มือการ Deploy ขึ้น Production

- **Backend**: FastAPI (`fcc-server`) + Caddy 2 (Automatic HTTPS) on **Google Compute Engine (GCE)**
- **Frontend**: React/Vite Admin UI on **Firebase Hosting**

---

## 1. Prerequisites / สิ่งที่ต้องเตรียมก่อน

1. **Google Compute Engine (GCE) VM** (Ubuntu 24.04 recommended):
   - Allow **HTTP (80)** and **HTTPS (443)** traffic in VPC Firewall / GCE VM network tags (`http-server`, `https-server`).
   - Install **Docker** and **Docker Compose plugin** (`docker compose version`).
   - Point your domain DNS **A record** (e.g. `api.yourdomain.com`) to the GCE external IP.
   - *(ภาษาไทย)* เปิด Firewall พอร์ต `80` และ `443` บน GCE แล้วชี้ DNS A Record ของโดเมน (เช่น `api.yourdomain.com`) มาที่ External IP ของเครื่อง VM
2. **Local machine (for Frontend deploy)**:
   - **Node.js 22+** and **Firebase CLI** (`npm install -g firebase-tools`).

---

## 2. Deploy Backend to Google Compute Engine (GCE)

Copy the repo to your GCE VM and configure `.env`:

```bash
cd fcc-app
cp .env.example .env
nano .env
```

Update these values in `.env` (แก้ค่าสำคัญต่อไปนี้):
- `DOMAIN=api.yourdomain.com` — your API domain pointing to the GCE VM
- `ANTHROPIC_AUTH_TOKEN=...` — strong secret token for `/v1/*` proxy clients
- `ADMIN_AUTH_TOKEN=...` — strong secret token for `/admin/api/*` Admin UI login
- `ADMIN_CORS_ORIGINS=https://<your-project>.web.app,https://<your-project>.firebaseapp.com` — exact Firebase Hosting origins

Build and start the containers:

```bash
docker compose up -d --build
```

Verify / ตรวจสอบการทำงาน:

```bash
docker compose ps
docker compose logs -f fcc-backend caddy
curl https://api.yourdomain.com/health
# Expected: {"status":"healthy"}
```

> **Persistent Data / ข้อมูลถาวร**: Config, SQLite database (`fcc.db`), provider auth, and logs are stored in `/data/.fcc` inside the `fcc_data` Docker volume (`fcc_data:/data` with `HOME=/data`).

---

## 3. Deploy Frontend to Firebase Hosting

On your machine (or CI), build with `VITE_API_BASE_URL` pointing to your HTTPS backend domain, then deploy:

```bash
cd fcc-app/frontend
npm ci
VITE_API_BASE_URL=https://api.yourdomain.com npm run build
```

Sign in and select your Firebase project (ทำครั้งแรกครั้งเดียว):

```bash
firebase login
firebase use --add   # select your Firebase project ID
```

Deploy to Firebase Hosting:

```bash
firebase deploy --only hosting
```

> **Note / หมายเหตุ**: `frontend/firebase.json` is configured to serve `dist/client` with SPA fallback rewrite (`** -> /index.html`). Make sure your Firebase Hosting URL (`https://<project>.web.app`) is listed in `ADMIN_CORS_ORIGINS` in the backend `.env` and restart backend if changed (`docker compose up -d`).

---

## 4. Common Operations / คำสั่งใช้งานทั่วไป

- **Restart after editing `.env` / รีสตาร์ทหลังแก้ `.env`**:
  ```bash
  docker compose up -d --force-recreate
  ```
- **Update backend image / อัปเดตโค้ด Backend**:
  ```bash
  git pull
  docker compose up -d --build
  ```
