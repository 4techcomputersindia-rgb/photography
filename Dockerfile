# Stage 1: Build the Vite + React + TypeScript static application
FROM node:22-alpine AS builder

WORKDIR /app

# Install dependencies first for optimal Docker layer caching
COPY package.json package-lock.json ./
RUN npm ci

# Optional Vite build-time environment variables (override in Easypanel Build Args)
ARG VITE_API_BASE_URL=/api
ARG VITE_STUDIO_INSTAGRAM_URL=https://www.instagram.com/gauravbhalerao.studios/
ARG VITE_STUDIO_GOOGLE_REVIEW_URL=https://g.page/r/your-studio-review-link/review
ARG VITE_STUDIO_WHATSAPP_NUMBER=917020877411

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_STUDIO_INSTAGRAM_URL=$VITE_STUDIO_INSTAGRAM_URL
ENV VITE_STUDIO_GOOGLE_REVIEW_URL=$VITE_STUDIO_GOOGLE_REVIEW_URL
ENV VITE_STUDIO_WHATSAPP_NUMBER=$VITE_STUDIO_WHATSAPP_NUMBER

# Copy application source and compile static production bundle to /app/dist
COPY . .
RUN npm run build

# Stage 2: Serve static files via lightweight Nginx Alpine with SPA fallback
FROM nginx:alpine

# Remove default Nginx site config and copy custom SPA config
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy compiled Vite build output
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
