# Frontend demo setup

This is a frontend-only property demo with sample listings and browser-session demo accounts. Sign-up and login work only in the current browser tab session; passwords are hashed locally, but this is not secure authentication and accounts are not shared across devices. Do not use a real or reused password.

The admin dashboard is available at `/admin/login` on localhost with `admin@habixaproperties.com` / `admin`. The dashboard uses browser-only/sample data and is not secure or suitable for production; real admin access requires a backend with server-side authorization. Password reset, messaging, viewing requests, and payments are unavailable without a backend.

Property edits and uploads are temporary and can be lost on refresh. Firebase is not configured or used by the app.

## Run locally

From the `project` directory:

```powershell
npm install
npm run dev
```

Build the static frontend with:

```powershell
npm run build
```
