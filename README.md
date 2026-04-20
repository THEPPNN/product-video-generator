# Product-on-Model Video Generator

AI pipeline that turns a person photo + a product photo + a text prompt into a 9:16 short-form video with voiceover.

**Pipeline per generation:**
1. **Compose** — Gemini 2.5 Flash Image (Nano Banana) places the product on the person.
2. **Script** — Gemini 2.5 Flash writes a short spoken script from the composed image.
3. **Render** — Veo 3.1 Fast generates an 8-second 9:16 video with audio.

## Stack

- **Backend:** Node.js 22 + Express + TypeScript + Prisma + BullMQ + `@google/genai`
- **Frontend:** React 19 + Vite + TypeScript + Tailwind + TanStack Query
- **Data:** PostgreSQL 16 + Redis 7
- **Storage:** S3-compatible (Cloudflare R2 recommended; works with AWS S3 or MinIO locally)
- **Auth:** Email/password with JWT (access + rotating refresh tokens)

## Quick start (local dev)

### 1. Prerequisites

- Node.js 22+
- Docker (for Postgres + Redis + MinIO)
- A Gemini API key from Google AI Studio

### 2. Start infrastructure

```bash
docker compose up -d
```

This boots Postgres on `5432`, Redis on `6379`, MinIO on `9000` (console `9001`).

### 3. Configure environment

```bash
cp .env.example backend/.env
# Edit backend/.env and set GEMINI_API_KEY
```

### 4. Install and run backend

```bash
cd backend
npm install
npx prisma migrate dev --name init
npm run dev        # API on :4000

# In another terminal:
npm run worker     # BullMQ worker
```

### 5. Install and run frontend

```bash
cd frontend
npm install
npm run dev        # UI on :5173
```

Open http://localhost:5173, register a user, upload a person + product photo, hit Generate.

## Project layout

```
.
├── backend/
│   ├── prisma/schema.prisma
│   └── src/
│       ├── index.ts              # API server entry
│       ├── worker.ts             # BullMQ worker entry
│       ├── config.ts
│       ├── db.ts
│       ├── redis.ts
│       ├── auth/                 # JWT, bcrypt, refresh rotation
│       ├── uploads/              # signed S3 PUT URLs
│       ├── jobs/                 # create, get, SSE stream
│       ├── storage/              # S3 helpers
│       ├── worker/
│       │   ├── pipeline.ts
│       │   └── stages/{compose,script,video}.ts
│       └── lib/
│           └── ai.ts             # Gemini client + model IDs
├── frontend/
│   └── src/
│       ├── pages/                # Login, Register, Generate, History
│       ├── components/           # Uploader, JobProgress, Layout
│       ├── hooks/                # useAuth, useJob (SSE)
│       └── lib/                  # api client, query client
├── docker-compose.yml
└── .env.example
```

## Costs (as of April 2026)

Per 8-second generation with audio:

| Step | Model | Cost |
|---|---|---|
| Compose | gemini-2.5-flash-image | $0.039 |
| Script | gemini-2.5-flash | ~$0.002 |
| Video | veo-3.1-fast | $1.200 |
| **Total** | | **~$1.24** |

Disable audio to drop to ~$0.84. See the architecture doc for pricing tiers, utilization math, and recommendations.

## Production notes

- Swap MinIO → Cloudflare R2 (zero egress) or AWS S3.
- Split `API` and `WORKER` into separate processes/deployments. Scale workers on queue depth.
- Apply for a Gemini API quota increase once you exceed 60 RPM.
- Add Stripe for metered billing (`credits` column on `users` is already there).
- Put the API behind a WAF with rate limits on `/auth/*`.

## License

MIT (or whatever your business needs — this is starter code).
