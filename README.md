# Loja Digital: checkout com Pix (desafio Juntos Se Faz)

Loja de produtos digitais (e-books, cursos, templates) feita para o desafio de Desenvolvedor Fullstack Pleno. A pessoa escolhe um ou mais produtos, informa nome e e-mail, recebe um Pix e acompanha o pedido até ser aprovado, recusado ou cancelado.

**Ambiente de testes:** nenhum valor é cobrado. Use apenas dados fictícios.

| Repositório | Conteúdo |
| --- | --- |
| este | API, banco de dados e Docker Compose |
| [juntosefaz-desafio-frontend](https://github.com/latariaio/juntosefaz-desafio-frontend) | loja em Vue |

Não há versão hospedada: o projeto roda localmente.

## Tecnologias e por que

| Escolha | Motivo |
| --- | --- |
| Node.js, Express 5 e TypeScript | stack da vaga; o Express 5 leva erros de funções `async` ao tratamento central sem `try/catch` |
| PostgreSQL | pedidos e pagamentos precisam de transações, chaves únicas e trava de linha |
| Prisma 7 | schema e migrations versionados e consultas tipadas |
| Zod | valida tudo o que chega na API |
| Vue 3, Tailwind CSS e shadcn-vue | telas responsivas com componentes acessíveis e pouco CSS próprio |
| Vitest e Supertest | testes da API contra um PostgreSQL real |
| Docker Compose | sobe o projeto sem instalar o banco |

## Arquitetura

```
loja (Vue)  ->  API (Express)  ->  PostgreSQL
                     |
                     +->  gateway Juntos Se Faz (sandbox)
```

```
backend/src/
  routes/        junta as rotas em /api
  modules/       um por assunto: products, orders, payments, webhooks, simulator
                 (router, controller, service, repository, schema)
  gateway/       única parte que conhece a API do gateway
  middlewares/   tratamento central de erros
  database/      Prisma e seed
  docs/          OpenAPI
```

## Como rodar

Requisitos: Docker e Git. Para desenvolver, também Node.js 22.22.2 ou mais novo na linha 22 (ou 24.15+, ou 26+): os testes da loja pedem essa versão. Os contêineres e o GitHub Actions usam o Node 22.

### 1. Baixar os dois repositórios

O front-end fica dentro da pasta `frontend/`:

```bash
git clone https://github.com/latariaio/juntosefaz-desafio.git
cd juntosefaz-desafio
git clone https://github.com/latariaio/juntosefaz-desafio-frontend.git frontend
```

### 2. Configurar

```bash
cp backend/.env.example backend/.env
```

No `backend/.env`, preencha:

- `TOKEN_GATEWAY`: crie uma conta no [gateway](https://www.juntosefaz.com.br/gateway/conta?tab=cadastro), ative o acesso e copie o token de staging.
- `WEBHOOK_SECRET`: pelo menos 32 caracteres, por exemplo o resultado de `openssl rand -hex 32`. A API não sobe com o valor de exemplo.
- `ENABLE_SIMULATOR=true`: necessário para aprovar, recusar e cancelar o Pix durante o teste (**mock**). Use só no seu computador.

| Variável | Para que serve | Obrigatória |
| --- | --- | --- |
| `DATABASE_URL` | conexão com o PostgreSQL (o Docker Compose define a dele) | sim |
| `TOKEN_GATEWAY` | token do gateway, usado só no servidor | sim |
| `WEBHOOK_SECRET` | assina e confere o webhook | sim |
| `PORT` | porta da API (padrão 3000) | não |
| `CORS_ORIGIN` | origem autorizada a chamar a API (padrão `http://localhost:5173`) | não |
| `ENABLE_SIMULATOR` | liga o simulador de pagamento (**mock**). Desligado por padrão | não |
| `GATEWAY_URL` | endereço da API do gateway | não |
| `PROXY_HOST` | proxy à frente da API, de quem se aceita o IP do visitante (o Docker Compose define) | não |

### 3a. Tudo com Docker

```bash
docker compose --profile web up --build
```

- Loja: http://localhost:5173
- API: http://localhost:3000/api
- Documentação (Swagger): http://localhost:3000/api/docs

As migrations e o seed rodam sozinhos. Sem `--profile web`, sobem só o banco e a API.

### 3b. Para desenvolver

API:

```bash
docker compose up -d --wait db
cd backend
npm install
npm run db:deploy     # aplica as migrations
npm run db:generate   # gera o cliente do Prisma
npm run db:seed
npm run dev
```

Loja, em outro terminal, a partir da raiz:

```bash
cd frontend
cp -n .env.example .env
npm install
npm run dev
```

O banco do Docker fica em `localhost:5433` (usuário, senha e banco: `loja`). Para criar uma migration nova, use `npm run db:migrate`.

### Portas ocupadas

O projeto usa as portas 3000 (API), 5173 (loja) e 5433 (banco). Para mudar no Docker, informe as variáveis antes do comando:

```bash
API_PORT=3001 WEB_PORT=5174 DB_PORT=5434 docker compose --profile web up --build
```

Ao desenvolver:

- **banco:** suba com `DB_PORT=5434 docker compose up -d --wait db` e use a mesma porta em `DATABASE_URL`, no `backend/.env`;
- **API:** mude `PORT` no `backend/.env` e inicie a loja com `API_PROXY=http://localhost:3001 npm run dev`;
- **loja:** `npm run dev -- --port 5174`.

Se você rodou antes o passo 3a, encerre-o (`Ctrl+C` ou `docker compose --profile web down`) para liberar as portas.

## Documentação da API

O Swagger em `/api/docs` traz todas as rotas com exemplos de requisição e resposta (o JSON está em `/api/docs.json`).

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | /api/health | API e banco no ar |
| GET | /api/products | Lista os produtos |
| GET | /api/products/:slug | Detalhe de um produto |
| POST | /api/orders | Cria um pedido (o preço vem do banco) |
| GET | /api/orders/:id | Andamento de um pedido |
| POST | /api/payments | Gera o Pix do pedido (cabeçalho `Idempotency-Key`) |
| GET | /api/payments/:id | Estado do pagamento |
| POST | /api/webhooks/gateway | Recebe o resultado do pagamento (assinado) |
| POST | /api/simulator/payments/:id | **Mock**: aprova, recusa ou cancela |

Exemplo:

```bash
curl -X POST http://localhost:3000/api/orders -H 'Content-Type: application/json' \
  -d '{"product_slugs":["ebook-node","curso-sql"],"customer_name":"Maria Teste","customer_email":"maria@example.com"}'
```

```json
{ "data": { "id": "cmy8maj3y0000eyrnbv1u8v10", "status": "PENDING", "total_cents": 12980,
  "created_at": "2026-12-29T11:23:01.822Z",
  "items": [ { "slug": "curso-sql", "name": "Curso: SQL na prática", "price_cents": 8990 },
             { "slug": "ebook-node", "name": "E-book: APIs com Node.js", "price_cents": 3990 } ] } }
```

Sucesso vem em `{ "data": ... }` e erro em `{ "status": ..., "message": ... }` (com `errors` na validação).

## Fluxo de pagamento

Gateway escolhido: **Juntos Se Faz** (staging), por ser o gateway da própria empresa e ter documentação aberta.

1. `POST /api/orders` cria o pedido (`PENDING`) com os preços do banco.
2. `POST /api/payments` reserva o pagamento no banco e chama `POST /payments` do gateway, que devolve o código Pix.
3. O resultado chega por `POST /api/webhooks/gateway`, assinado.
4. A loja consulta o pedido até ele sair de `PENDING`.

| Evento | Pagamento | Pedido |
| --- | --- | --- |
| `approved` | `APPROVED` | `PAID` |
| `declined` | `DECLINED` | `FAILED` (pode tentar de novo) |
| `failed` | `FAILED` | `FAILED` (pode tentar de novo) |
| `cancelled` | `CANCELLED` | `CANCELLED` |

### O que é simulado (mock)

O sandbox do gateway **não guarda estado** (a consulta sempre volta `pending`), **não envia webhooks** e o Pix **não pode ser pago**. Por isso:

- o estado válido é o do nosso banco;
- o **formato do webhook** é desta aplicação, não do gateway;
- o **simulador** (`ENABLE_SIMULATOR=true`) faz o papel do gateway: executa `approve`, `decline` ou `cancel` nele e envia o webhook assinado para a própria API. Os botões "Aprovar", "Recusar" e "Cancelar" da loja usam essa rota. Quem chama o simulador consegue aprovar pagamentos, então ele não deve ser ligado em produção;
- as categorias e as listas "O que você recebe" da loja são textos de exemplo.

## Segurança

- O token do gateway e o segredo do webhook ficam só no servidor, em variáveis de ambiente.
- O preço nunca vem do navegador.
- `Idempotency-Key` e trava de linha no pedido evitam cobrança duplicada.
- Webhook com HMAC, limite de 5 minutos, evento processado uma vez, valor conferido, e pagamento finalizado não muda.
- Limite por IP e por minuto: 300 requisições, e 30 para criar pedidos ou pagamentos. A contagem fica em memória. No Docker, o nginx da loja informa o IP do visitante, e a API só aceita essa informação quando a chamada vem dele.
- Entradas validadas, corpo limitado a 32 KB e erros internos não vão para o cliente.
- A consulta do pedido não devolve nome nem e-mail.

### Limitações conhecidas

Sem login, sem cabeçalhos de segurança (como os do Helmet) e sem histórico de pedidos.

### Alertas do `npm install`

- **API:** o `npm audit` aponta 4 alertas altos, todos vindos de dependências do pacote `prisma`. A correção automática exigiria o Prisma 8.
- **Loja:** 17 alertas (7 moderados e 10 altos), vindos de dependências de `shadcn-vue`, `@vue/test-utils` e do Vite, usadas para gerar componentes, testar e compilar. O nginx entrega só os arquivos já compilados.
- O npm 11 também avisa que bloqueou scripts de instalação. O projeto funciona mesmo assim.

Esses números são de 29/12/2026 e podem mudar. Não é preciso rodar `npm audit fix --force`.

## Testes

Com o banco no ar, as migrations aplicadas e o seed feito:

```bash
cd backend
npm test
```

```bash
cd frontend
npm test
```

Os testes da API não chamam o gateway real: a integração é substituída por um mock.

O GitHub Actions (`.github/workflows/ci.yml`) roda o build e os testes da API a cada push na `main` e em pull requests.

## Produtos de exemplo

A lista fica em `backend/src/database/seedProducts.ts`. O seed só cria o que falta (pelo `slug`), sem duplicar, apagar ou desfazer edições.

- Desenvolvimento: `npm run db:seed`
- Depois do `npm run build`, sem dependências de desenvolvimento: `npm run db:seed:prod`

## Uso de inteligência artificial

**Ferramenta:** Claude Code (Anthropic).

**Onde foi usada:** em todas as etapas. Ela leu o desafio e a documentação do gateway, propôs o plano, escreveu o código da API e da loja, os testes, o seed, a configuração do Docker e esta documentação.

**O que eu decidi:** as tecnologias (Prisma, Tailwind e shadcn-vue), manter o código simples e organizado por módulos, tomando como referência projetos meus, o carrinho com vários produtos, o visual de loja e o catálogo com pelo menos 12 produtos.

**Como foi validado:**

- testes automatizados da API e das regras da loja, e verificação de tipos no build;
- chamadas reais ao sandbox do gateway;
- testes no navegador feitos com a ferramenta;
- meus testes e minha aprovação antes dos commits.
