FROM node:22-slim

# o Prisma precisa do openssl para aplicar as migrations
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
# o build só gera o código do Prisma e compila, não conecta no banco
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm run db:generate && npx tsc

USER node
EXPOSE 3000

# aplica as migrations, cadastra os produtos e sobe a API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/database/seed.js && node dist/index.js"]
