import request from 'supertest'
import { afterAll, expect, test } from 'vitest'
import { env } from '../../config/env.js'
import { prisma } from '../../database/prisma.js'
import { app } from '../../server.js'
import { signWebhook } from '../../utils/signature.js'

const orderIds: string[] = []
const eventIds: string[] = []

afterAll(async () => {
  await prisma.webhook_events.deleteMany({ where: { id: { in: eventIds } } })
  await prisma.payments.deleteMany({ where: { order_id: { in: orderIds } } })
  await prisma.orderItems.deleteMany({ where: { order_id: { in: orderIds } } })
  await prisma.orders.deleteMany({ where: { id: { in: orderIds } } })
  await prisma.$disconnect()
})

// cria direto no banco um pedido com pagamento pendente
async function createPayment() {
  const product = await prisma.products.findUniqueOrThrow({ where: { slug: 'ebook-node' } })
  const order = await prisma.orders.create({
    data: { items: { create: { product_id: product.id, price_cents: 3990 } }, customer_name: 'Maria Teste', customer_email: 'maria@example.com', total_cents: 3990 },
  })
  orderIds.push(order.id)

  return prisma.payments.create({
    data: { order_id: order.id, idempotency_key: crypto.randomUUID(), gateway_id: `payments_${crypto.randomUUID()}`, amount_cents: 3990 },
  })
}

function event(gateway_id: string | null, status: string, amount_cents = 3990) {
  const event_id = `evt_${crypto.randomUUID()}`
  eventIds.push(event_id)
  return { event_id, gateway_id, status, amount_cents }
}

function send(body: object, { secret = env.WEBHOOK_SECRET, timestamp = Math.floor(Date.now() / 1000) } = {}) {
  const raw = JSON.stringify(body)
  return request(app)
    .post('/api/webhooks/gateway')
    .set('Content-Type', 'application/json')
    .set('X-Webhook-Timestamp', String(timestamp))
    .set('X-Webhook-Signature', signWebhook(secret, String(timestamp), Buffer.from(raw)))
    .send(raw)
}

async function statuses(paymentId: string) {
  const payment = await prisma.payments.findUniqueOrThrow({ where: { id: paymentId }, include: { order: true } })
  return [payment.status, payment.order.status]
}

test.each([
  ['approved', 'APPROVED', 'PAID'],
  ['declined', 'DECLINED', 'FAILED'],
  ['failed', 'FAILED', 'FAILED'],
  ['cancelled', 'CANCELLED', 'CANCELLED'],
])('evento %s atualiza pagamento e pedido', async (status, paymentStatus, orderStatus) => {
  const payment = await createPayment()
  const res = await send(event(payment.gateway_id, status))

  expect(res.status).toBe(200)
  expect(await statuses(payment.id)).toEqual([paymentStatus, orderStatus])
})

test('assinatura errada responde 401 e não muda nada', async () => {
  const payment = await createPayment()
  const res = await send(event(payment.gateway_id, 'approved'), { secret: 'outro-segredo' })

  expect(res.status).toBe(401)
  expect(await statuses(payment.id)).toEqual(['PENDING', 'PENDING'])
})

test('requisição sem assinatura responde 401', async () => {
  const res = await request(app).post('/api/webhooks/gateway').send({})

  expect(res.status).toBe(401)
})

test('evento antigo (replay) responde 401', async () => {
  const payment = await createPayment()
  const res = await send(event(payment.gateway_id, 'approved'), { timestamp: Math.floor(Date.now() / 1000) - 600 })

  expect(res.status).toBe(401)
})

test('o mesmo evento duas vezes só é processado uma vez', async () => {
  const payment = await createPayment()
  const body = event(payment.gateway_id, 'approved')

  expect((await send(body)).body.data).toEqual({ processed: true })
  expect((await send(body)).body.data).toEqual({ processed: false })
})

test('pagamento já finalizado não muda de estado', async () => {
  const payment = await createPayment()
  await send(event(payment.gateway_id, 'declined'))
  const res = await send(event(payment.gateway_id, 'approved'))

  expect(res.body.data).toEqual({ processed: false })
  expect(await statuses(payment.id)).toEqual(['DECLINED', 'FAILED'])
})

test('valor diferente do cobrado não aprova', async () => {
  const payment = await createPayment()
  const res = await send(event(payment.gateway_id, 'approved', 1))

  expect(res.status).toBe(422)
  expect(await statuses(payment.id)).toEqual(['PENDING', 'PENDING'])
})

test('pagamento desconhecido responde 404', async () => {
  expect((await send(event('payments_nao_existe', 'approved'))).status).toBe(404)
})
