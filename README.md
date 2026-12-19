# CloudWise — Cloud Service and Cost Advisor

## 1. Project overview
- **Name:** Varuni Rai
- **University roll number:** 2500320101304
- **Section:** CSE-36
- **Problem chosen:** 2 — Cloudwise
- **Summary (12 words):** Recommends cloud models, compares costs, simulates elasticity, and saves workload scenarios.

CloudWise is an educational simulation of the fictional ABES Cloud provider. No real compute resources are created or billed. Users enter workload characteristics, get a service/deployment recommendation, inspect itemized costs, simulate scaling, save a scenario and compare saved scenarios.

## 2. System parameters
All the numeric settings below are defined in `lib/config.js` (the rates displayed on the rules page are explanatory labels).

| Parameter | Value |
|---|---|
| Target utilization | 70% |
| Minimum instances | 1 every hour |
| Scale-up delay | 1 hour |
| Month length | 30 days / 720 hours |
| Small VM | 2 vCPU, 4 GB RAM, ₹4/h, 100 req/s |
| Medium VM | 4 vCPU, 8 GB RAM, ₹8/h, 200 req/s |
| Large VM | 8 vCPU, 16 GB RAM, ₹16/h, 400 req/s |
| Reserved IaaS | 40% off; paid for all 720h |
| PaaS | ₹6/h, 150 req/s, max one new instance requested per hour |
| SaaS | ₹150 per user per month; unlimited capacity |
| On-premise | ₹240,000 per server amortized over 36 months + ₹3,000/month upkeep; 400 req/s |
| Storage | ₹2 per GB-month |
| Data transfer out | ₹5 per GB |

Required instances at hour h = max(1, ceil(RPS[h] / (capacity × 0.70))).

## 3. Technical architecture
![Proposed cloud architecture](docs/Architecture_Diagram.png)

- **Frontend:** semantic HTML, CSS and vanilla JavaScript served through Vercel Hobby CDN (managed PaaS/static hosting). Canvas charts and responsive UI call the same-origin API.
- **Backend:** stateless Node.js serverless functions on Vercel Hobby (PaaS/FaaS), validated REST requests, all costs computed from one configuration file.
- **Database:** Supabase Free managed PostgreSQL (PaaS/DBaaS); stores workload JSON, UUID, name, creation time. API access via HTTPS PostgREST and server-only secret key. RLS enabled, anonymous/authenticated database permissions revoked. Application scenarios are deliberately public for sharing; no personal data should be entered.
- **Storage:** not required for this problem; browser print works without storing files.
- **Source:** public GitHub repo (SaaS), deployment triggered from student's own commit. /health includes roll number, problem and Vercel Git commit SHA.
- **Deployment model:** public cloud for this project. This is separate from the recommended deployment model returned for a simulated workload.

The server does not persist production application data in RAM or local disk. The local demonstration explicitly uses an isolated JSON file solely when Supabase is not configured.

## 4. Proof of zero cost
Intended platforms: GitHub Free, Vercel Hobby, Supabase Free. Check that all three remain on free plans and no card is requested. If a card or paid upgrade is requested, stop.
**To confirm after deployment:** GitHub Free, Vercel Hobby, and Supabase Free are used with no payment card entered and no paid plan started.

## 5. Scaling to 800 users
The frontend is static and delivered by CDN; each estimate is stateless and small, so serverless functions can handle requests concurrently and scale horizontally. The first bottleneck would likely be the free-tier request/concurrency limit or database write throughput if 800 users save simultaneously. A cold start may add latency. Reads of saved scenarios can be cached selectively; paginate listing, add rate limiting, connection pooling where needed, retry with backoff, and add a queue for burst writes. Increase function concurrency and database capacity only if the approved free-tier limits allow it. The API handles errors without inventing results. The actual 800-user load has not been tested.

## 6. Setup and API

### Local demo
Install Node.js 20 or later. From the extracted project directory:
```sh
npm test
npm run dev
```
Open http://localhost:3000. Node has no package dependencies. When no cloud DB is configured, the local-only demo writes `.cloudwise-dev.json` (gitignored). It is NOT accepted as persistent cloud storage for evaluation. Configure the production database as described in `docs/DEPLOYMENT.md`.

If using cloud database locally, export the variables listed in `.env.example` or use the Node --env-file flag:
```sh
node --env-file=.env.local scripts/dev-server.js
```
Variables:
- SUPABASE_URL — project API URL.
- SUPABASE_SECRET_KEY — server-only secret key (preferred).
- SUPABASE_SERVICE_ROLE_KEY — legacy server-only key alternative.
- ROLL_NO — student's actual university roll number.
- COMMIT_SHA — local only; Vercel automatically sets VERCEL_GIT_COMMIT_SHA from deployed repo.
Never commit actual keys or `.env.local`.

### REST endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | /api/estimate | Validate workload; return recommendation, five cost options, hourly scaling, mixed plan and break-even |
| POST | /api/scenarios | Persist validated workload; returns saved UUID and share URL |
| GET | /api/scenarios | Return latest 100 saved names, IDs and timestamps |
| GET | /api/scenarios/{id} | Return saved workload and freshly calculated comparison |
| GET | /health | Required JSON roll_no, problem: 2 and seven-character commit |
| GET | /scenario/{id} | Browser-friendly share link |

Example payload for POST /api/estimate and POST /api/scenarios:
```json
{"name":"College ERP","users":800,"traffic":[12,9,8,7,8,14,30,70,150,260,290,230,180,245,265,230,170,100,55,35,25,20,15,12],"storageGB":100,"dataOutGB":250,"osControl":false,"campusData":false}
```
Responses: 200 estimate/list/read, 201 save, 400 invalid data, 404 nonexistent UUID, 405 wrong method, 503 dependency failure. No evaluator login is needed. Scenario links and recent scenarios are openly readable and writable through the app; add authentication/rate limiting before any real production use.

### Rules and cost assumptions
- IaaS if OS control required; otherwise SaaS if 1–25 users and peak ≤100 req/s (provided suitable SaaS exists), otherwise PaaS. Private if campus data + OS control, hybrid if campus data without OS control, public otherwise. Community deployment is explained but not chosen because the form lacks consortium-membership input.
- On-demand compute sums required instance-hours across the 24-hour curve × 30 days; choose lowest-priced single VM size. Reserved compute provisions peak requirement ×720h ×60% of rate, independently selecting the cheapest size. PaaS compute uses ideal required hours ×30. SaaS uses users ×150. On-premise uses Large-capacity peak servers ×(240000/36+3000). Storage and transfer applied to every option as the supplied common fictional rates.
- Actual elasticity starts at the midnight requirement; scale-down happens immediately, scale-up arrives one hour later. PaaS requests at most one new instance per hour; IaaS can request several. A breach hour is when actual instances are fewer than required at 70% target. Ideal and delayed savings are separately displayed, because reduced spending can reflect underservice.
- Fixed provisioning is peak required instance count ×24 hours. Waste = (fixed instance-hours − ideal required instance-hours)/fixed hours ×100%. Compute-only savings = fixed cost − scaled cost. The daily pattern repeats for 30 days.
- Mixed optimization enumerates every base reservation count for each VM size and adds on-demand compute for residual traffic; picks minimum compute. Break-even compares cumulative cash spend for one-time on-premise CAPEX, upkeep, storage and transfer against the lowest modeled cloud monthly option over 60 months, without replacement costs.
- Print/report uses the browser Print → Save as PDF option.

## 7. Important links
Update these AFTER you deploy (do not submit placeholders).
- Live demo: https://cloudwise-rho.vercel.app
- Backend health: https://cloudwise-rho.vercel.app/health
- Public GitHub repository: https://github.com/VaruniRai/Cloudwise
- Demo video: https://drive.google.com/file/d/1MQRmz5bwz-glfDjeBHa1hlt68VqJ4HUu/view?usp=sharing
- Architecture diagram: Arch_diag.png

## 8. Declaration
AI tools used: ChatGPT for initial project design, code generation, calculation tests, diagram, documentation, and demo preparation. I must personally review and understand the code, customize it if necessary, deploy from my own account, verify the 48-hour rules, and be able to explain and alter it in the viva. Only confirm the individual-work declaration if it is true and accepted under the course's AI-use rules.
