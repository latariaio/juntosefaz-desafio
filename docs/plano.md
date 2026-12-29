# Plano

Objetivo: loja pequena de produtos digitais com checkout e Pix no gateway Juntos Se Faz (sandbox), para o desafio Fullstack Pleno. Entrega até 31/12/2026 23h59 (Brasília).

Decisões: Express + TypeScript, PostgreSQL + Prisma, Vue 3 + Tailwind + shadcn-vue, Docker Compose. Código simples, um módulo por assunto (router, controller, service, repository, schema). Sem login e sem i18n, que o desafio não exige. O pedido aceita um ou mais produtos (carrinho), uma unidade de cada. Commits convencionais em português.

Alternativas consideradas: SQL direto (trocado por Prisma, mais produtivo); Pagsmile (cadastro pode atrasar a entrega).

Cuidado com o gateway: o sandbox não guarda estado e não envia webhooks. O nosso banco é a fonte da verdade, o preço vem do servidor e o simulador de aprovação/recusa (webhook assinado) será identificado como mock.

Etapas:
1. Base e banco
2. Catálogo e pedidos
3. Pagamento no gateway, com idempotência
4. Webhook assinado, estados e simulador
5. Telas da loja e do checkout
6. Testes
7. README, Swagger e uso de IA
