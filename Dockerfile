FROM node:22-bookworm-slim

WORKDIR /app

ARG VITE_API_BASE_URL
ARG VITE_PROTO_MAPS_KEY

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_PROTO_MAPS_KEY=$VITE_PROTO_MAPS_KEY

COPY package*.json ./
RUN npm ci --include=dev --include=optional

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV POS_FRONTEND_HOST=0.0.0.0
ENV POS_FRONTEND_PORT=3000

EXPOSE 3000

CMD ["node", "scripts/serve-frontend.js"]
