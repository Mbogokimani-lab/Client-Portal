# Vercel deployment

Configure the Vercel project with `frontend` as its root directory and set:

- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`

The backend origin must be the Render service URL without a trailing path. Configure the matching Vercel origin in the Render service's `FRONTEND_URL` and `CORS_ORIGINS` environment variables. Redeploy after changing environment variables.

The `vercel.json` SPA rewrite serves client-side routes, including `/reset-password`.
