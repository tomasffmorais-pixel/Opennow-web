# PlayNOW Cloud API

Small Node.js control-plane service.

Routes:
- `GET /healthz`: service health.
- `GET /api/v1/capacity`: current GPU capacity (zero until workers exist).
- `POST /api/v1/sessions`: deliberately returns HTTP 503 until a GPU worker and secure streaming gateway are configured.

Security defaults:
- Exact-origin CORS allowlist.
- No wildcard CORS.
- No credential handling.
- No browser-to-worker direct connection.
- No session start while infrastructure is absent.
- Session endpoint deliberately refuses requests until a real worker and secure stream gateway are configured.

Render:
- Build: `npm run check && npm test`
- Start: `npm start`
- Health check: `/healthz`
- Set `PLAYNOW_WEB_ORIGINS` to the exact public web origin.