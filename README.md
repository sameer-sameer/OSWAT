# OSWAT

**Open Source Web Analysis & Threat Intelligence Platform**

Self-hosted OSINT command center for analysts. Real provider integrations (no mock data), DB-backed investigation persistence, AES-256-GCM key vault, full audit logging.

---

## Stack

- Next.js 15 + TypeScript (Node runtime)
- Tailwind + Radix UI
- Prisma + PostgreSQL
- Optional: Redis, Neo4j, Supabase Storage
- Anthropic / OpenAI (optional AI assistant)
- React Flow, Leaflet, jsPDF, docx

---

## Intelligence modules

| Module | Endpoint | Real integrations |
|---|---|---|
| Email | `GET /api/intel/email?e=` | DNS MX/SPF/DMARC/MTA-STS, Gravatar, disposable, EmailRep, HIBP, Hunter |
| Phone | `GET /api/intel/phone?p=` | libphonenumber, NumVerify, Twilio Lookup, Veriphone, AbstractAPI |
| Username | `GET /api/intel/username?u=` | 48-platform Sherlock-style probe |
| Domain | `GET /api/intel/domain?d=` | dns/promises, whoiser, crt.sh, SecurityTrails, VirusTotal, TLS handshake |
| IP | `GET /api/intel/ip?ip=` | ip-api, reverse DNS, AbuseIPDB, VirusTotal, GreyNoise, Shodan, IPInfo, OTX |
| Image | `POST /api/intel/image` (multipart) | exifr EXIF, MD5/SHA-1/SHA-256, Supabase upload, Google Vision reverse search |
| Hash | `GET /api/intel/hash?h=` | MalwareBazaar, VirusTotal, Hybrid Analysis |
| URL | `GET /api/intel/url?u=` | Redirect chain, OpenGraph, VirusTotal, urlscan.io |
| Breach | `POST /api/intel/breach` | HIBP, Intelligence X, DeHashed |
| UPI | `GET /api/intel/upi?v=` | NPCI PSP/bank mapping, merchant heuristics |
| Threats | `GET /api/intel/threats` | URLhaus, MalwareBazaar, AlienVault OTX |
| Analyze | `POST /api/intel/analyze` | Rule-based finding generator over real evidence |
| Correlate | `POST /api/intel/correlate` | Entity-to-entity link engine |
| LLM | `POST /api/intel/llm` | Optional Anthropic/OpenAI narrative |

---

## Docker setup

PostgreSQL + Redis with healthchecks and persistent volumes:

```bash
docker compose up -d
docker compose ps           # both should be "healthy"
```

Then apply migrations:

```bash
npx prisma migrate dev --name init
npx prisma generate
```

To stop without data loss:

```bash
docker compose down
```

To wipe (destroys DB volume):

```bash
docker compose down -v
```

---

## Environment setup

```bash
cp .env.example .env
```

Required values:

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Min 32 chars — app refuses to issue or verify tokens with anything shorter. Generate: `openssl rand -base64 48` |
| `DATABASE_URL` | Postgres URL. Compose default: `postgresql://oswat:oswat@localhost:5432/oswat?schema=public` |
| `VAULT_MASTER_KEY` | Min 32 chars — encrypts `ApiKeySecret` rows with AES-256-GCM |

All other keys are optional — the matching module falls back gracefully when unset (returns a `configured: false` block with a `warning`). See `.env.example` for the full inventory.

---

## API rate limits

In-memory token bucket per IP (and per user where authenticated):

| Tier | Capacity | Refill |
|---|---|---|
| `auth` (login, register, settings) | 10 | 10 / 60s |
| `intel` (email, phone, domain, ip, hash, upi, url, breach, threats, analyze, correlate, settings) | 30 | 30 / 60s |
| `expensive` (username sweep, image upload, LLM, breach search) | 5 | 5 / 60s |

Exceeded requests get `HTTP 429` with a `retryAfterSec` field.

For multi-instance deployments, swap the in-memory store for Redis (helpers in `src/lib/storage/redis.ts`).

---

## Authentication & CSRF

- Bcrypt-hashed passwords (cost 12).
- JWT (HS256, 7-day lifetime) in a `httpOnly`, `secure` (in prod), `sameSite: strict` cookie.
- **No demo bypass** — DB unreachable returns HTTP 503; no fallback token is ever issued.
- CSRF: double-submit cookie pattern. Fetch a token from `GET /api/auth/csrf`, send it as `x-csrf-token` header on all state-changing requests (`/api/cases/*`, `/api/entities/*`, `/api/notes/*`, `/api/settings`, `/api/intel/breach`).

---

## Persistence

| Resource | Storage |
|---|---|
| Users, settings | Postgres (`User`, `UserSettings`) |
| Cases (investigations) | Postgres (`Case`) |
| Entities, notes, evidence, timeline | Postgres (`Entity`, `Note`, `Evidence`, `TimelineEvent`) |
| Search history | Postgres (`SearchHistory`) — written automatically by every intel route when the user is authenticated |
| API keys | Postgres (`ApiKeySecret`), AES-256-GCM sealed |
| Audit log | Postgres (`AuditLog`) |
| Evidence files (images) | Supabase Storage (when `SUPABASE_URL` + `SUPABASE_SERVICE_KEY` are set) |
| Optional graph store | Neo4j (when `NEO4J_URI` is set) |

---

## Quick start (fresh checkout)

```bash
# 1. Bring up infrastructure
docker compose up -d

# 2. Configure
cp .env.example .env
# edit: at minimum set JWT_SECRET and VAULT_MASTER_KEY (both ≥ 32 chars)
# DATABASE_URL is already correct for the compose stack

# 3. Install
npm install

# 4. Migrate + generate
npx prisma migrate dev --name init

# 5. Run
npm run dev              # development
# or
npm run build && npm start   # production
```

Open http://localhost:3000.

---

## Folder name

The project folder is **`OSWAT`** (no spaces, no parentheses, no `&`). Windows `cmd` / `npm` / `npx` fail when the path contains `&` because `cmd` parses it as a command separator.

---

## Free deployment

- Vercel free tier for the Next.js app.
- Supabase free tier for PostgreSQL + optional Storage.
- All OSINT modules use free-tier providers or run keylessly (DNS, crt.sh, Pwned Passwords k-anonymity, MalwareBazaar, URLhaus, etc.).
