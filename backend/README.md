# NavioBus Backend

## BMTC connector

The backend includes an **unofficial BMTC upstream connector**. It is not an official BMTC partnership or guaranteed public API. The upstream may be unavailable, change without notice, or restrict access. Verify permission and terms before using it in a public/commercial app.

Run:

```bash
npm install
copy .env.example .env   # Windows
npm run dev
```

Example:

```text
GET http://localhost:5000/api/bmtc/live?route_id=123&direction=1
```

The endpoint forwards the request to the configured upstream and returns its response. Because the upstream response format is not guaranteed, a production integration should add schema validation, normalization, caching, retries, and monitoring.
