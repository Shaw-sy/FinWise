# FinWise — Personal Finance Tracking & Budgeting

A full‑stack web application for personal finance management with AI-powered features. Built with Next.js, Prisma, PostgreSQL, and Claude API.

## Features

| Module | Capabilities |
|--------|-------------|
| **Account Management** | Create/manage cash, bank, and e‑wallet accounts with auto‑calculated balances |
| **Transaction Recording** | Income, expense, transfer, and refund entries with category tags and notes |
| **Budget Management** | Monthly budgets with real‑time progress bars (green/orange/red alerts) |
| **Reports & Analytics** | Pie charts, trend lines, category breakdowns, and month‑over‑month comparison |
| **AI Financial Analysis** | One‑click analysis of monthly bills via Claude API with actionable suggestions |
| **Receipt OCR** | Upload receipt photos — AI extracts amount, merchant, date, and auto‑matches category |
| **CSV Import/Export** | Import Alipay/WeChat bills with auto‑decoding and AI categorization; bulk export |
| **Anomaly Detection** | Flags unusual transactions by comparing against 30‑day average spending |
| **Financial Health Score** | 5‑dimensional weighted scoring (savings rate, budget adherence, daily allowance, expense stability, emergency fund) |
| **Daily Allowance** | Month/week dual‑view allowance card; budget‑based or balance‑based calculation |
| **Natural Language Input** | Type &quot;lunch 35&quot; — AI auto‑fills amount, category, and date |
| **Dark Mode** | System‑aware theme switching |

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 16, React 19, TypeScript |
| **UI** | shadcn/ui, Tailwind CSS 4, Recharts |
| **Backend** | Next.js API Routes (serverless) |
| **Auth** | NextAuth.js (JWT + bcrypt) |
| **Database** | PostgreSQL (Neon), Prisma ORM 7 |
| **AI** | Anthropic SDK (Claude Sonnet 4.6) |
| **Deployment** | Vercel (CI/CD) |

## Architecture

![Architecture](public/screenshots/architecture.png)

## Quick Start

```bash
git clone <repo-url>
cd finwise
npm install

# Set up .env (see below)
npx prisma db push
npm run dev
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string (Neon) |
| `AUTH_SECRET` | NextAuth.js JWT encryption key |
| `ANTHROPIC_API_KEY` | Claude API key for AI features |

## Screenshots

<p align="center">
  <img src="public/screenshots/dashboard_未超支1.png" width="45%" alt="Dashboard Month" />
  <img src="public/screenshots/dashboard_week.png" width="45%" alt="Dashboard Week" />
</p>
<p align="center">
  <img src="public/screenshots/transactions.png" width="45%" alt="Transactions" />
  <img src="public/screenshots/reports1.png" width="45%" alt="Reports" />
</p>
<p align="center">
  <img src="public/screenshots/transactions_bill_create.png" width="45%" alt="CSV Import" />
  <img src="public/screenshots/transactions_receipt_create.png" width="45%" alt="Receipt OCR" />
</p>
