# Hidup Terpadu — SPA Vite + Supabase self-hosted (nginx front + reverse proxy)
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .

# Env publik (anon key memang publik: ikut terkirim di bundle browser).
ARG VITE_SUPABASE_URL=https://hidupterpadu.maulanacorp.my.id
ARG VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InByb2R1a3RpZm1heGltYWwiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTc5Njg4NjA2OCwiZXhwIjoyMTEyMjQ2MDY4fQ.3wt_zkLkGVw4JwA41jA8t7PYUtGoRj0ymPjKXdv3__c
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]
