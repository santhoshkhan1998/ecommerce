FROM node:22-alpine

WORKDIR /app

COPY backend/package*.json ./backend/
RUN npm ci --omit=dev --prefix ./backend

COPY backend ./backend
COPY frontend ./frontend

ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

CMD ["node", "backend/server.js"]
