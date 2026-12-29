// documentação da API (OpenAPI 3), servida em /api/docs

const product = {
  id: 'cmy8301bd0001sfrngk7xvo11',
  slug: 'ebook-node',
  name: 'E-book: APIs com Node.js',
  description: 'Guia prático de APIs REST com Express.',
  price_cents: 3990,
  category: 'E-books',
}

const order = {
  id: 'cmy8maj3y0000eyrnbv1u8v10',
  status: 'PENDING',
  total_cents: 12980,
  created_at: '2026-12-29T11:23:01.822Z',
  items: [
    { slug: 'curso-sql', name: 'Curso: SQL na prática', price_cents: 8990 },
    { slug: 'ebook-node', name: 'E-book: APIs com Node.js', price_cents: 3990 },
  ],
}

const payment = {
  id: 'cmy8maj7m0001eyrng9y1cfjb',
  order_id: order.id,
  status: 'PENDING',
  amount_cents: 12980,
  method: 'PIX',
  card_brand: null,
  card_last4: null,
  pix_code: 'SIMULATED_PIX_NOT_PAYABLE_payments_49c7ac8c8433d3fb',
  created_at: '2026-12-29T11:23:01.954Z',
}

const json = (example: unknown, schema: object = { type: 'object' }) => ({
  'application/json': { schema, example },
})
const ok = (description: string, data: unknown) => ({ description, content: json({ data }) })
const fail = (status: number, message: string) => ({ description: message, content: json({ status, message }) })
const invalid = (field: string, message: string) => ({
  description: 'Dados inválidos',
  content: json({ status: 400, message: 'Dados inválidos.', errors: [{ field, message }] }),
})

const path = (name: string, example: string) => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'string' },
  example,
})
const query = (name: string, description: string, example: string) => ({
  name,
  in: 'query',
  required: false,
  description,
  schema: { type: 'string' },
  example,
})
const header = (name: string, description: string, example: string) => ({
  name,
  in: 'header',
  required: true,
  description,
  schema: { type: 'string' },
  example,
})
const body = (example: object, properties: object) => ({
  required: true,
  content: json(example, { type: 'object', required: Object.keys(properties), properties }),
})

const text = { type: 'string' }

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'Loja Digital - API',
    version: '1.0.0',
    description:
      'Loja de produtos digitais com pagamento Pix no gateway Juntos Se Faz (sandbox). Valores em centavos. Sucesso: `{ data }`. Erro: `{ status, message }`. Limite por IP e por minuto: 300 requisições, e 30 para criar pedidos ou pagamentos (resposta 429).',
  },
  servers: [{ url: '/api' }],
  paths: {
    '/health': {
      get: { tags: ['Saúde'], summary: 'API e banco no ar', responses: { 200: ok('No ar', { status: 'ok' }) } },
    },
    '/products': {
      get: {
        tags: ['Produtos'],
        summary: 'Lista os produtos, com busca e filtro por categoria',
        parameters: [
          query('search', 'Parte do nome ou da descrição, sem diferenciar acento e maiúsculas.', 'node'),
          query('category', 'Nome exato da categoria.', 'E-books'),
        ],
        responses: { 200: ok('Produtos ativos', [product]), 400: invalid('search', 'Busca muito longa.') },
      },
    },
    '/products/{slug}': {
      get: {
        tags: ['Produtos'],
        summary: 'Detalhe de um produto',
        parameters: [path('slug', product.slug)],
        responses: {
          200: ok('Produto', product),
          400: invalid('slug', 'Slug inválido.'),
          404: fail(404, 'Produto não encontrado.'),
        },
      },
    },
    '/orders': {
      post: {
        tags: ['Pedidos'],
        summary: 'Cria um pedido (o preço vem sempre do banco)',
        requestBody: body(
          {
            product_slugs: ['ebook-node', 'curso-sql'],
            customer_name: 'Maria Teste',
            customer_email: 'maria@example.com',
          },
          {
            product_slugs: { type: 'array', items: text, minItems: 1, maxItems: 20, uniqueItems: true },
            customer_name: { type: 'string', minLength: 3, maxLength: 100 },
            customer_email: { type: 'string', format: 'email', maxLength: 254 },
          },
        ),
        responses: {
          201: ok('Pedido criado', order),
          400: invalid('customer_email', 'E-mail inválido.'),
          404: fail(404, 'Produto não encontrado.'),
        },
      },
    },
    '/orders/{id}': {
      get: {
        tags: ['Pedidos'],
        summary: 'Andamento de um pedido (não expõe dados do comprador)',
        parameters: [path('id', order.id)],
        responses: {
          200: ok('PENDING, PAID, FAILED ou CANCELLED', order),
          400: invalid('id', 'Pedido inválido.'),
          404: fail(404, 'Pedido não encontrado.'),
        },
      },
    },
    '/payments': {
      post: {
        tags: ['Pagamentos'],
        summary: 'Cria o pagamento do pedido no gateway: Pix, crédito ou débito',
        description:
          'Sem `method`, vale PIX. No cartão, envie em `card` só a bandeira e os 4 últimos dígitos: número e CVV não são aceitos. Com chave nova e outra forma, o pagamento pendente anterior é cancelado.',
        parameters: [
          header('Idempotency-Key', 'Repetir a chave devolve o mesmo pagamento, sem nova cobrança', crypto.randomUUID()),
        ],
        requestBody: {
          required: true,
          content: json(
            { order_id: order.id, method: 'CREDIT_CARD', card: { brand: 'visa', last4: '4242' } },
            {
              type: 'object',
              required: ['order_id'],
              properties: {
                order_id: text,
                method: { type: 'string', enum: ['PIX', 'CREDIT_CARD', 'DEBIT_CARD'], default: 'PIX' },
                card: {
                  type: 'object',
                  description: 'Obrigatório no cartão',
                  required: ['brand', 'last4'],
                  additionalProperties: false,
                  properties: {
                    brand: { type: 'string', enum: ['visa', 'mastercard', 'amex', 'elo', 'hipercard', 'other'] },
                    last4: { type: 'string', pattern: '^\\d{4}$' },
                  },
                },
              },
            },
          ),
        },
        responses: {
          201: ok('Pagamento criado', payment),
          200: ok('Pagamento que já existia', payment),
          400: invalid('', 'Envie o cabeçalho Idempotency-Key.'),
          404: fail(404, 'Pedido não encontrado.'),
          409: fail(409, 'Pedido já foi pago.'),
          502: fail(502, 'Não foi possível iniciar o pagamento. Tente novamente.'),
          503: fail(503, 'Serviço ocupado. Tente novamente.'),
        },
      },
    },
    '/payments/{id}': {
      get: {
        tags: ['Pagamentos'],
        summary: 'Estado do pagamento (o do nosso banco)',
        parameters: [path('id', payment.id)],
        responses: {
          200: ok('PENDING, APPROVED, DECLINED, FAILED ou CANCELLED', payment),
          404: fail(404, 'Pagamento não encontrado.'),
        },
      },
    },
    '/webhooks/gateway': {
      post: {
        tags: ['Webhook'],
        summary: 'Recebe o resultado do pagamento (formato desta aplicação)',
        parameters: [
          header('X-Webhook-Timestamp', 'Horário em segundos, com tolerância de 5 minutos', '1798543381'),
          header('X-Webhook-Signature', 'HMAC-SHA256 de `timestamp.corpo` com WEBHOOK_SECRET, em hexadecimal', 'a3f1...'),
        ],
        requestBody: body(
          { event_id: 'evt_1', gateway_id: 'payments_49c7ac8c8433d3fb', status: 'approved', amount_cents: 12980 },
          {
            event_id: text,
            gateway_id: text,
            status: { type: 'string', enum: ['approved', 'declined', 'failed', 'cancelled'] },
            amount_cents: { type: 'integer' },
          },
        ),
        responses: {
          200: ok('processed é false para evento repetido ou pagamento já finalizado', { processed: true }),
          400: invalid('status', 'Status inválido.'),
          401: fail(401, 'Assinatura inválida.'),
          404: fail(404, 'Pagamento não encontrado.'),
          422: fail(422, 'Valor diferente do cobrado.'),
          503: fail(503, 'Serviço ocupado. Tente novamente.'),
        },
      },
    },
    '/simulator/payments/{id}': {
      post: {
        tags: ['Simulador (mock)'],
        summary: 'MOCK: aprova, recusa ou cancela um pagamento',
        description: 'Só existe com ENABLE_SIMULATOR=true. Faz o papel do gateway, que não envia webhooks no sandbox.',
        parameters: [path('id', payment.id)],
        requestBody: body({ action: 'approve' }, { action: { type: 'string', enum: ['approve', 'decline', 'cancel'] } }),
        responses: {
          200: ok('Pagamento atualizado', { ...payment, status: 'APPROVED' }),
          404: fail(404, 'Pagamento não encontrado.'),
          409: fail(409, 'Pagamento já finalizado.'),
          502: fail(502, 'Não foi possível atualizar o pagamento no gateway.'),
        },
      },
    },
  },
}
