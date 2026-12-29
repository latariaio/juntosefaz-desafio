# Loja de produtos digitais (desafio Juntos Se Faz)

Em desenvolvimento. Por enquanto: base da API e banco de dados.

## Como rodar

O front-end (Vue 3) fica em um repositório próprio, [juntosefaz-desafio-frontend](https://github.com/latariaio/juntosefaz-desafio-frontend), clonado dentro da pasta `frontend/`:

```bash
git clone https://github.com/latariaio/juntosefaz-desafio-frontend.git frontend
```

Com o Docker, `docker compose up --build` sobe o banco e a API, e `docker compose --profile web up --build` sobe também a loja.

### Só com Docker

Antes, crie o `backend/.env` a partir do `.env.example` e preencha `TOKEN_GATEWAY` e `WEBHOOK_SECRET`.

```bash
docker compose up --build
```

Sobe o banco e a API, aplica as migrations e cadastra os produtos.

### Para desenvolver

Requisitos: Node.js 22.18+ e Docker.

```bash
docker compose up -d --wait db
cd backend
cp -n .env.example .env   # preencha TOKEN_GATEWAY e WEBHOOK_SECRET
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
| POST | /api/orders | Cria um pedido com um ou mais produtos (o preço vem do banco) |
| GET | /api/orders/:id | Andamento de um pedido |
| POST | /api/payments | Gera o Pix do pedido (cabeçalho `Idempotency-Key`) |
| GET | /api/payments/:id | Estado do pagamento |
| POST | /api/webhooks/gateway | Recebe o resultado do pagamento (assinado) |
| POST | /api/simulator/payments/:id | **Mock**: aprova, recusa ou cancela um pagamento |

```bash
curl -X POST http://localhost:3000/api/orders -H 'Content-Type: application/json' -d '{"product_slugs":["ebook-node","curso-sql"],"customer_name":"Maria Teste","customer_email":"maria@example.com"}'
```

Respostas com sucesso vêm em `{ "data": ... }` e erros em `{ "status": ..., "message": ... }`.

## Testes

Com o banco no ar e o seed aplicado:

```bash
cd backend
npm test
```

## Pagamento

Gateway: Juntos Se Faz (sandbox). O backend cria o Pix em `POST /payments` do gateway com o valor do pedido; o token fica só no servidor. O sandbox não guarda estado (a consulta sempre volta `pending`) e não envia webhooks, então o estado válido é o do nosso banco.

O webhook usa um formato próprio desta aplicação:

- Cabeçalhos `X-Webhook-Timestamp` (segundos) e `X-Webhook-Signature` (HMAC-SHA256 de `timestamp.corpo` com `WEBHOOK_SECRET`, em hexadecimal).
- Corpo `{ "event_id", "gateway_id", "status", "amount_cents" }`, com `status` igual a `approved`, `declined`, `failed` ou `cancelled`.
- Evento repetido não é processado de novo, pagamento finalizado não muda de estado e valor diferente do cobrado é recusado.

### Simulador (mock)

Como o sandbox não envia webhooks, com `ENABLE_SIMULATOR=true` a API faz esse papel: executa a ação no gateway (`approve`, `decline` ou `cancel`) e envia o webhook assinado para si mesma. Desligado por padrão, pois quem o chama consegue aprovar pagamentos.

```bash
curl -X POST http://localhost:3000/api/simulator/payments/ID_DO_PAGAMENTO -H 'Content-Type: application/json' -d '{"action":"approve"}'
```

## Pedidos

Um pedido tem um ou mais produtos, uma unidade de cada (são digitais). O preço de cada item é gravado na compra.

```json
{ "data": { "id": "...", "status": "PENDING", "total_cents": 12980, "created_at": "...",
  "items": [ { "slug": "curso-sql", "name": "Curso: SQL na prática", "price_cents": 8990 },
             { "slug": "ebook-node", "name": "E-book: APIs com Node.js", "price_cents": 3990 } ] } }
```

## Produtos de exemplo

A lista fica em `backend/src/database/seedProducts.ts`. O seed só cria o que falta (pelo `slug`), então pode rodar várias vezes sem duplicar, apagar ou desfazer edições.

- Desenvolvimento: `npm run db:seed`
- Produção, depois do `npm run build` (não precisa de dependências de desenvolvimento): `npm run db:seed:prod`
- Docker Compose: roda sozinho ao subir a API.

