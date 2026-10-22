# Stage 1: build the React app
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL=/api
ARG VITE_API_TOKEN
ENV VITE_API_URL=$VITE_API_URL VITE_API_TOKEN=$VITE_API_TOKEN
RUN npm run build

# Stage 2: serve it with nginx, and proxy /api to the Express server
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
