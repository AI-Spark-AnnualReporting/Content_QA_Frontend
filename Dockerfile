# Content QA - Frontend (Next.js)
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Fixed at build time: the browser's API base and the backend the /api/v1 rewrite forwards to
ARG NEXT_PUBLIC_API_BASE_URL=
ARG BACKEND_URL=http://backend:8020
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL BACKEND_URL=$BACKEND_URL NEXT_TELEMETRY_DISABLED=1
RUN npm run build
EXPOSE 5180
CMD ["npm", "start"]
