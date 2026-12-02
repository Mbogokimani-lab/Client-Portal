# Client Portal Frontend

## Local development

Run `npm install` and `npm run dev`. The Vite app runs on port `3000` and sends API requests to `http://localhost:5000` by default.

## Vercel deployment

Deploy this directory as the Vercel project root. Use `npm run build` and `dist` for the output directory. Set `VITE_API_BASE_URL` to the Render backend origin, for example `https://<your-render-service>.onrender.com`, and redeploy.

All API calls use `/api/...` paths through the shared Axios base URL in `src/config/api.js`.
