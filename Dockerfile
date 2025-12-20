# Build stage
FROM node:20-slim AS build
WORKDIR /app
ARG VITE_API_URL="/api/v1"
ENV VITE_API_URL=$VITE_API_URL

COPY package*.json ./
RUN npm ci --legacy-peer-deps
COPY . .
RUN npm run build

# Serve stage
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
RUN printf "server {\n\
    listen 8080;\n\
    client_max_body_size 100M;\n\
    location /api/v1/ {\n\
    resolver 8.8.8.8;\n\
    proxy_pass https://dreambees-backend-142624787797.us-central1.run.app/api/v1/;\n\
    proxy_ssl_server_name on;\n\
    proxy_set_header Host dreambees-backend-142624787797.us-central1.run.app;\n\
    proxy_set_header X-Real-IP \$remote_addr;\n\
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;\n\
    proxy_set_header X-Request-ID \$request_id;\n\
    proxy_read_timeout 300;\n\
    proxy_connect_timeout 300;\n\
    proxy_send_timeout 300;\n\
    }\n\
    location / {\n\
    root /usr/share/nginx/html;\n\
    index index.html;\n\
    try_files \$uri \$uri/ /index.html;\n\
    add_header Cross-Origin-Opener-Policy unsafe-none;\n\
    add_header X-Frame-Options SAMEORIGIN;\n\
    add_header X-Content-Type-Options nosniff;\n\
    add_header X-XSS-Protection '1; mode=block';\n\
    }\n\
    }\n" > /etc/nginx/conf.d/default.conf

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
