# Deployment

## Frontend: Vercel

Create a Vercel project with the `frontend` directory as its root. Vercel detects Vite; use `npm run build` and `dist` if prompted.

The current Render backend URL is preconfigured. Set this Vercel environment variable for Production (and Preview if applicable) to override it when your Render service uses another URL:

```env
VITE_API_BASE_URL=https://<your-render-service>.onrender.com
```

Redeploy after changing environment variables.

## Backend: Render

Create a Render Blueprint from the repository using the root `render.yaml`. It creates a Node web service from `backend/`; alternatively, create a web service with `backend` as its root directory, `npm ci` as the build command, and `npm start` as the start command.

Set the Blueprint's required secret/environment values in Render:

- `MONGODB_URI`
- `JWT_SECRET`
- `BREVO_API_KEY`
- `SENDER_EMAIL` (must be a verified sender in Brevo)
- `FRONTEND_URL` (the deployed Vercel origin, without a path)
- `CORS_ORIGINS` (comma-separated allowed frontend origins; include Preview domains only if needed)

`NODE_ENV` and `BREVO_SENDER_NAME` are set by the Blueprint. Render provides `PORT`.

The backend health check is `GET /api/health`. Verify it after deployment, then test registration, invoice email, and password reset using an account you control. The password reset email link expires after one hour.

## Local development

Run the backend on port `5000` and frontend on port `3000`. Add backend configuration to `backend/.env`; set `FRONTEND_URL=http://localhost:3000`. No email secrets are required to run the frontend build, but email endpoints need valid Brevo credentials.
