# Restaurant POS System

React + Vite frontend for the restaurant POS and management console.

## Structure

```text
src/                 application source
public/              static assets
themes/              DaisyUI theme overrides
scripts/             production helper scripts
ecosystem.config.cjs PM2 process definition
```

The backend API now lives in the separate `restaurant-v2-backend` repo and defaults to `http://127.0.0.1:7634`.

## Development

```bash
npm install
cp .env.example .env
npm run dev
```

The dev server runs on `127.0.0.1:4829`.

## Production

```bash
npm run prod:check
npm run pm2:start
```

PM2 serves the built frontend on `127.0.0.1:4829`.
