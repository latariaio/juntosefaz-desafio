# Loja Digital: checkout com Pix e cartão (desafio Juntos Se Faz)

Loja de produtos digitais (e-books, cursos, templates) feita para o desafio de Desenvolvedor Fullstack Pleno. A pessoa escolhe um ou mais produtos, informa nome e e-mail, paga com Pix, cartão de crédito ou débito e acompanha o pedido até ser aprovado, recusado ou cancelado.

**Ambiente de testes:** nenhum valor é cobrado. Use apenas dados fictícios.

| Repositório | Conteúdo |
| --- | --- |
| este | API, banco de dados e Docker Compose |
| [juntosefaz-desafio-frontend](https://github.com/latariaio/juntosefaz-desafio-frontend) | loja em Vue |

## Projeto no ar

| O quê | Endereço |
| --- | --- |
| Loja | https://demo.juntosefazdesafio.mtths.com.br |
| API | https://demo-api.juntosefazdesafio.mtths.com.br/api |
| Documentação (Swagger) | https://demo-api.juntosefazdesafio.mtths.com.br/api/docs |

**É uma demonstração: use apenas dados fictícios. Nenhum valor é cobrado.** Para rodar na sua máquina, veja [Como rodar](#como-rodar); para publicar, [Publicação](#publicação-ambiente-de-testes).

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
  middlewares/   tratamento central de erros e limite de requisições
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
- `ENABLE_SIMULATOR=true`: necessário para aprovar, recusar e cancelar o pagamento durante o teste (**mock**). Use só no seu computador.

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
| GET | /api/products | Lista os produtos (`?search=` e `?category=` são opcionais) |
| GET | /api/products/:slug | Detalhe de um produto |
| POST | /api/orders | Cria um pedido (o preço vem do banco) |
| GET | /api/orders/:id | Andamento de um pedido |
| POST | /api/payments | Cria o pagamento: Pix, crédito ou débito (cabeçalho `Idempotency-Key`) |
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
2. `POST /api/payments` reserva o pagamento no banco e chama o gateway: `POST /payments` para Pix, que devolve o código, ou `POST /cards` para crédito e débito.
3. O resultado chega por `POST /api/webhooks/gateway`, assinado.
4. A loja consulta o pedido até ele sair de `PENDING`.

| Evento | Pagamento | Pedido |
| --- | --- | --- |
| `approved` | `APPROVED` | `PAID` |
| `declined` | `DECLINED` | `FAILED` (pode tentar de novo) |
| `failed` | `FAILED` | `FAILED` (pode tentar de novo) |
| `cancelled` | `CANCELLED` | `CANCELLED` |

### Formas de pagamento

O corpo de `POST /api/payments` aceita `method` (`PIX`, que é o padrão, `CREDIT_CARD` ou `DEBIT_CARD`) e, no cartão, `card` com a bandeira e os 4 últimos dígitos:

```json
{ "order_id": "...", "method": "CREDIT_CARD", "card": { "brand": "visa", "last4": "4242" } }
```

- O número completo, a validade e o CVV ficam no navegador. A API recusa campos a mais em `card` e não guarda esses dados.
- Um pedido tem no máximo um pagamento pendente. Ao trocar a forma, o anterior é cancelado no gateway antes. Uma aprovação atrasada dele é ignorada e registrada no log, para conferência de estorno, e um aviso de cancelamento dele não cancela o pedido.
- Não há parcelamento.

### O que é simulado (mock)

O sandbox do gateway **não guarda estado** (a consulta sempre volta `pending`), **não envia webhooks** e o Pix **não pode ser pago**. No cartão é igual: o recurso `/cards` não recebe número, validade ou CVV, não diferencia crédito de débito e não faz cobrança. Por isso:

- **o pagamento com cartão é uma simulação**: nenhum cartão é validado nem cobrado, e a escolha entre crédito e débito é registrada por esta aplicação (e enviada no campo `method`);
- o estado válido é o do nosso banco;
- o **formato do webhook** é desta aplicação, não do gateway;
- o **simulador** (`ENABLE_SIMULATOR=true`) faz o papel do gateway: executa `approve`, `decline` ou `cancel` nele e envia o webhook assinado para a própria API. Os botões "Aprovar", "Recusar" e "Cancelar" da loja usam essa rota, no Pix e no cartão. Quem chama o simulador consegue aprovar pagamentos, então ele só fica ligado em ambiente local ou de demonstração, nunca com cobrança real;
- as listas "O que você recebe" e as capas da loja são textos e desenhos de exemplo.

## Segurança

- O token do gateway e o segredo do webhook ficam só no servidor, em variáveis de ambiente.
- O preço nunca vem do navegador.
- Do cartão, a API só recebe e guarda a bandeira e os 4 últimos dígitos.
- `Idempotency-Key` e trava de linha no pedido evitam cobrança duplicada.
- Webhook com HMAC, limite de 5 minutos, evento processado uma vez, valor conferido, e pagamento finalizado não muda.
- Limite por IP e por minuto: 300 requisições, e 30 para criar pedidos ou pagamentos (o `/api/health` não conta). A contagem fica em memória. No Docker, o nginx da loja informa o IP do visitante, e a API só aceita essa informação quando a chamada vem dele.
- Cabeçalhos de segurança com Helmet, e CORS liberado só para o endereço da loja (`CORS_ORIGIN`).
- Entradas validadas, corpo limitado a 32 KB e erros internos não vão para o cliente.
- A consulta do pedido não devolve nome nem e-mail.

### Limitações conhecidas

Sem login e sem histórico de pedidos.

- Se um produto for retirado da loja com o checkout aberto, o pedido é recusado até a página ser recarregada.
- Se o pagamento for recusado ou cancelado, o carrinho já foi esvaziado: é preciso escolher os produtos de novo.
- Fora do `localhost`, a loja precisa de HTTPS para criar o pagamento (o navegador só libera a geração da chave de idempotência em endereço seguro).

### Alertas do `npm install`

- **API:** o `npm audit` aponta 4 alertas altos, todos vindos de dependências do pacote `prisma`. A correção automática exigiria o Prisma 8.
- **Loja:** 17 alertas (7 moderados e 10 altos), vindos de dependências de `shadcn-vue`, `@vue/test-utils` e do Vite, usadas para gerar componentes, testar e compilar. O nginx entrega só os arquivos já compilados.
- O npm 11 também avisa que bloqueou scripts de instalação. O projeto funciona mesmo assim.

Esses números são de 29/12/2026 e podem mudar. Não é preciso rodar `npm audit fix --force`.

## Publicação (ambiente de testes)

A loja vai para o Cloudflare Workers e a API, com o banco, para um servidor AWS Lightsail. O passo a passo da loja está no [README do front-end](https://github.com/latariaio/juntosefaz-desafio-frontend). Aqui fica a API.

```
navegador -> loja (Cloudflare Workers)
          -> API (HTTPS, Caddy já existente) -> Express -> PostgreSQL   (docker-compose.prod.yml)
```

### No servidor (uma vez)

1. Instalar o Docker com o plugin Compose, e dar ao usuário do deploy permissão para usá-lo (grupo `docker`). O build roda no servidor, então reserve ao menos 1 GB de memória livre ou crie swap.
2. No firewall do Lightsail, liberar as portas 80 e 443. O banco e a API não publicam porta.
3. Apontar o domínio da API para o IP fixo do servidor. Se o DNS for no Cloudflare, deixe o registro como **DNS only**: com o proxy ligado, o limite de requisições passaria a contar o IP do Cloudflare.
4. Criar a pasta `/opt/app/juntosefaz-desafio`, com o usuário do deploy como dono (`sudo install -d -o $USER -g $USER /opt/app/juntosefaz-desafio`), e nela o arquivo `.env`, a partir de [`deploy/.env.example`](deploy/.env.example). Nele ficam o nome do contêiner do Caddy (`PROXY_HOST`), o endereço da loja (`CORS_ORIGIN`), a senha do banco, o token do gateway e o segredo do webhook.
5. Acrescentar o bloco de [`deploy/Caddyfile`](deploy/Caddyfile), com o seu domínio, ao Caddyfile do Caddy e recarregá-lo.

O servidor precisa ter um Caddy em contêiner, ligado a uma rede do Docker chamada `proxy`. A API entra nessa rede como `loja-api`.

### No GitHub

Em Settings > Secrets and variables > Actions, criar os segredos:

| Segredo | Valor |
| --- | --- |
| `DEPLOY_HOST` | IP ou domínio do servidor |
| `DEPLOY_USER` | usuário do SSH |
| `DEPLOY_SSH_KEY` | chave privada criada só para o deploy (a pública vai em `~/.ssh/authorized_keys` no servidor) |
| `DEPLOY_KNOWN_HOSTS` | saída de `ssh-keyscan SEU_SERVIDOR`, conferida com a chave do servidor |

Com os quatro configurados, cada push na `main` que passar no CI envia o código e sobe a API, aplicando as migrations e o seed (`.github/workflows/deploy.yml`). Sem eles, o deploy é pulado sem erro. O primeiro deploy acontece no push seguinte à configuração (ou reexecutando o CI da `main`).

### Simulador no ambiente publicado

**O ambiente publicado é uma demonstração: use apenas dados fictícios. Nenhum valor é cobrado.**

O sandbox do gateway não permite pagar o Pix nem cobrar um cartão, então o simulador fica **ligado** na demonstração (`ENABLE_SIMULATOR=true` no [`deploy/.env.example`](deploy/.env.example)). Sem ele, nenhum pedido chegaria a "pago". Com ele, qualquer visitante aprova ou recusa pagamentos de teste, por isso ele nunca deve ser ligado onde houver cobrança real. Para os botões aparecerem, a loja também precisa da variável `VITE_ENABLE_SIMULATOR=true` no GitHub do front-end.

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

O GitHub Actions (`.github/workflows/ci.yml`) roda o build e os testes da API a cada push na `main` e em pull requests. O deploy só roda depois dele (veja [Publicação](#publicação-ambiente-de-testes)).

## Produtos de exemplo

A lista fica em `backend/src/database/seedProducts.ts`. O seed só cria o que falta (pelo `slug`), sem duplicar, apagar ou desfazer edições.

- Desenvolvimento: `npm run db:seed`
- Depois do `npm run build`, sem dependências de desenvolvimento: `npm run db:seed:prod`

## Uso de inteligência artificial

Conduzi este projeto de ponta a ponta: defini a stack e a arquitetura, direcionei o desenvolvimento, testei, decidi o que corrigir e coloquei o sistema no ar. Usei o **Claude Code** (Anthropic) como assistente de programação.

### Meu papel

**Stack e arquitetura**

- Decidi por Node.js com **Express** e **PostgreSQL** na API, com **Prisma** como ORM, e por **Vue** com Tailwind e shadcn-vue na loja.
- Defini a organização do código por módulos, com base em projetos meus, e a regra de manter tudo simples.
- Separei o front-end e a API em dois repositórios, com commits pequenos e por módulo.
- Desenhei a publicação: loja no Cloudflare Workers, API e banco no meu servidor na AWS Lightsail e CI/CD nos dois.

**Produto**

- Li a documentação do gateway, identifiquei o recurso de Pix (`/payments`) e o de cartão (`/cards`) e defini o pagamento por Pix, crédito ou débito.
- Defini o fluxo do cartão: depois de enviar os dados, a tela mostra só aprovar, recusar e cancelar.
- Defini o carrinho com vários produtos, o catálogo com pelo menos 12 itens, a busca e as categorias no servidor e o simulador ligado na demonstração.

**Qualidade**

- Li o código depois de cada ajuste ou revisão e pedi as correções necessárias.
- Testei a loja e encontrei problemas, como o QR Code do Pix aparecendo no pagamento com cartão.
- Criei agentes revisores para o back-end, o front-end e a avaliação geral.
- Organizei três rodadas de testes e, a cada uma, avaliei o projeto por pontos (nota de 1 a 10) e por nível de gravidade dos problemas, decidindo o que corrigir.
- Depois das rodadas de testes, decidi reforçar a proteção contra cobrança duplicada e incluir o limite de requisições.
- Aprovei os commits.

**Infraestrutura**

- Configurei o servidor, com o Caddy em Docker na rede `proxy`, o DNS e os subdomínios.
- Criei uma chave SSH exclusiva para o deploy, cadastrei os segredos no GitHub e as variáveis de build no Cloudflare.

### Papel da IA

A partir dessas definições, a IA escreveu o código, os testes, o seed, a configuração do Docker e do deploy e a documentação, e apoiou as revisões de qualidade e os testes no navegador. A validação inclui testes automatizados, verificação de tipos no build, chamadas reais ao sandbox do gateway e meus testes na loja.
