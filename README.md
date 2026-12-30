# FileSure CIN & LLPIN Checker
Structural validator and decoder. **It does not check the MCA database.**

    React (Vite) --JSON/REST--> Flask routes --> Python validators

Stack: Python 3.11+, Flask, Gunicorn, Pytest; React, TypeScript, Vite, Tailwind, Lucide.
Folders: `backend/{routes,validators,utils,tests}`, `frontend/src`.

## API
- `GET /api/health` → `{status, version}`
- `POST /api/validate` `{"identifiers": [...]}` (max 500, 64 KB body) → counts and `results`
- `POST /api/validate-single` `{"identifier": "..."}` → one result
- Errors: `{"error": "..."}` with 400, 404, 405, 413 or 500

## Formats
CIN (21): listing L/U (1), industry (5), state (2), year (4), classification (3), registration (6).
LLPIN: 3 letters + 4 digits (AAA-1234). Nothing else is encoded.

Status is `decoded`, `unknown_code` (structure fine, code not in our lists) or `invalid`.

## Assumptions and limits
- The hyphen is optional on LLPIN input and added on output (our choice, not a documented MCA rule).
- Spaces are removed and letters uppercased.
- Code tables come from secondary guides and may be incomplete. Industry codes are not looked up.
- Year range 1850 to current year is a sanity check, not an MCA rule.

## Run
    cd backend && pip install -r requirements.txt && flask run
    pytest            # from backend/
    cd frontend && npm install && cp .env.example .env && npm run dev

## Deploy
1. Push to a public GitHub repo.
2. Render: New > Blueprint (uses `render.yaml`).
3. Vercel: import repo, root `frontend`, set `VITE_API_BASE_URL` to the Render URL, deploy.
4. Set Render `ALLOWED_ORIGINS` to the Vercel URL (no trailing slash), redeploy, then test the public site.

## References (secondary guides)
- https://razorpay.com/rize/blogs/corporate-identification-number
- https://www.indiafilings.com/learn/cin-number-meaning
- https://www.bajajfinserv.in/what-is-cin
- https://www.indiafilings.com/llp-registration/registration-number
