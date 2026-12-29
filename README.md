# Loja de produtos digitais (desafio Juntos Se Faz)

Em desenvolvimento. Por enquanto: base da API e banco de dados.

## Como rodar

### Só com Docker

```bash
docker compose up --build
```

Sobe o banco e a API, aplica as migrations e cadastra os produtos.

### Para desenvolver

Requisitos: Node.js 22.18+ e Docker.

```bash
docker compose up -d --wait db
cd backend
cp -n .env.example .env
npm install
npm run db:migrate
npm run db:generate
npm run db:seed
npm run dev
```

## Endpoints

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | /api/health | API e banco no ar |
| GET | /api/products | Lista os produtos |
| GET | /api/products/:slug | Detalhe de um produto |
| POST | /api/orders | Cria um pedido (o preço vem do banco) |
| GET | /api/orders/:id | Andamento de um pedido |

```bash
curl -X POST http://localhost:3000/api/orders -H 'Content-Type: application/json' -d '{"product_slug":"ebook-node","customer_name":"Maria Teste","customer_email":"maria@example.com"}'
```

Respostas com sucesso vêm em `{ "data": ... }` e erros em `{ "status": ..., "message": ... }`.

## Testes

Com o banco no ar e o seed aplicado:

```bash
cd backend
npm test
```
