# BORDER — Global Immigration, Visa Consultancy & Agent Management Platform

Enterprise-grade Global Immigration, Visa Services, Passport Verification, Agent Marketplace, Subscription Billing, and Dynamic CMS platform built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **Three.js / React Three Fiber**, **GSAP + ScrollTrigger**, **Framer Motion**, **Recharts**, and **MySQL (`border`)** via `mysql2/promise`.

---

## 1. Architecture & Core Modules

- **Public Luxury Website (`app/(website)/`)**: Interactive 3D Globe with animated international flight corridors, GSAP ScrollTrigger animations, 197 configurable destination countries, dynamic country detail pages, visa services, verified agent marketplace & comparison, eligibility questionnaire, application submission wizard, consultation booking, live application tracker, blogs/news, FAQs, and CMS policy pages.
- **Super Admin Panel (`app/admin/`)**: Real-time MySQL KPIs & Recharts revenue trends, Agent KYC & license approval desk, Passport verification desk (OCR consistency + manual review + authorized external API adapter), 197 countries & visa fee verification manager, Lead & Application CRM, dynamic annual subscription packages, payments/invoices/commissions/settlements, dynamic Website CMS, CSV/Excel report exports, Staff RBAC management, and immutable Audit Logs.
- **Agent CRM Dashboard (`app/agent/`)**: Profile & company branding, KYC & license document uploads, permitted countries & service fee configuration, assigned leads & applications CRM, authorized customer document review, consultation calendar, encrypted chat, earnings & commission history, and annual subscription checkout/renewal.
- **Customer Dashboard (`app/customer/`)**: Unique Customer ID (`CUS-000001`), encrypted passport submission & status tracking, private encrypted document vault with signed time-limited access URLs, visa applications & Razorpay fee checkout, consultation bookings, encrypted agent chat, PDF tax invoices, support tickets, and GDPR/data deletion requests.

---

## 2. Prerequisites

- **Node.js** 20+ (tested on Node 24)
- **MySQL** 8.0+ (database name: `border`)
- **npm** 10+

---

## 3. Environment Setup

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Fill in required values:
   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=border`
   - `AUTH_SECRET` (minimum 32 random characters; e.g. `openssl rand -hex 32`)
   - `ENCRYPTION_KEY` (64-char hex key for AES-256-GCM passport & document encryption)
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12+ characters, used once by `db:create-admin`)
   - Optional external integrations:
     - **Razorpay**: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
     - **SMTP Email**: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`
     - **WhatsApp Business API**: `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`
     - **SMS Provider**: `SMS_API_KEY`
     - **Passport Verification API**: `PASSPORT_VERIFICATION_API_URL`, `PASSPORT_VERIFICATION_API_KEY`
     - **S3-Compatible Storage**: `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_REGION`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY` (falls back to encrypted local private storage `.private_storage/` outside `public/` when unconfigured).

---

## 4. Database Setup (`border`)

You can initialize the MySQL database either with our Node migration scripts or directly via the `mysql` CLI:

### Option A: Using Project Scripts
```bash
npm install
npm run db:migrate
npm run db:seed
npm run db:create-admin
```

### Option B: Direct SQL Import
```bash
mysql -u root -p < database/schema.sql
mysql -u root -p border < database/seed.sql
npm run db:seed        # seeds all 197 countries & baseline visa mappings
npm run db:create-admin
```

---

## 5. Development, Testing & Production Build

```bash
# Typecheck
npm run typecheck

# Lint
npm run lint

# Run automated test suite
npm test

# Start development server
npm run dev

# Build for production
npm run build
npm run start
```

---

## 6. Production VPS / Node.js Hosting Guide

1. Provision a Node.js 20+ VPS (Ubuntu 24.04 LTS recommended) with MySQL 8.0 and Nginx.
2. Run `npm ci --omit=dev` and `npm run build`.
3. Use **PM2** (`pm2 start npm --name border -- start`) behind an **Nginx** reverse proxy on port `3000`.
4. Enable **SSL/TLS** via Certbot (`certbot --nginx -d yourdomain.com`).
5. Configure Razorpay webhook URL to `https://yourdomain.com/api/webhooks/razorpay` with `payment.captured`, `order.paid`, and `payment.failed` events.
6. Schedule automated encrypted MySQL backups (`mysqldump --single-transaction border | gzip > backup.sql.gz`) and private `.private_storage/` or S3 bucket replication.

---

Website Design and Development by https://provisioningtech.com/
