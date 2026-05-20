# PolicyEngine Section 8 Calculator

Section 8 (Housing Choice Voucher) household calculator and microsimulation viewer, powered by [policyengine.py](https://github.com/PolicyEngine/policyengine).

**Live:** https://policyengine-section-8.vercel.app
**API:** https://policyengine--policyengine-section-8-api-fastapi-app.modal.run

## Architecture

- **Frontend** (`frontend/`) — Vite + React, deployed on Vercel. Uses PolicyEngine design tokens. Two main views:
  - **Household calculator** — user enters state/county, household composition, income, rent → eligibility + voucher amount (live, calls Modal API)
  - **Microsimulation** — aggregate cost, distribution by decile, poverty impact, state breakdown (static, pre-computed JSON)
- **API** (`api/`) — FastAPI on Modal serving `/calculate` for household calls
- **Microsim** (`microsim/`) — One-off Python script that runs the US Enhanced CPS simulation and writes JSON to `frontend/public/data/`

## Local dev

```bash
# Frontend
cd frontend && npm install && npm run dev

# API (locally, serve the Modal app)
cd api && pip install -r requirements.txt && modal serve app.py

# Microsim precompute (one-time, regenerate when policyengine-us updates)
cd microsim && pip install -r requirements.txt && python precompute.py
```

## Deploy

```bash
# Deploy API to Modal
cd api && modal deploy app.py

# Deploy frontend to Vercel
cd frontend && vercel --prod
```

Set `VITE_API_URL` in Vercel to the deployed Modal URL.
