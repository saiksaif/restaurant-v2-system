# Restaurant POS System

React + Vite frontend for the restaurant POS and management console.

## Structure

```text
src/                 application source
public/              static assets
themes/              DaisyUI theme overrides
scripts/             production helper scripts
Dockerfile           Docker image definition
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

Build the Docker image with the public API URL as a Vite build argument because Vite embeds it in the frontend bundle:

```bash
docker build --build-arg VITE_API_BASE_URL=https://devtest.api.heerachargha.com -t restaurant-v2-system .
```

The container serves the built frontend on port `4829`. Set `VITE_PROTO_MAPS_KEY` as a build argument if map previews are needed.
