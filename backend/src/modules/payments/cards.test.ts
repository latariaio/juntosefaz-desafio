import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { env } from '../../config/env.js'
import { prisma } from '../../database/prisma.js'
import * as gateway from '../../gateway/juntosefaz.js'
import { app } from '../../server.js'
import { HttpError } from '../../utils/errors/HttpError.js'
import { signWebhook } from '../../utils/signature.js'

// os testes não chamam o gateway de verdade
vi.mock('../../gateway/juntosefaz.js', () => ({
  createPixPayment: vi.fn(),
  createCardPayment: vi.fn(),
  sendPaymentAction: vi.fn(),
}))

const createPix = vi.mocked(gateway.createPixPayment)
const createCard = vi.mocked(gateway.createCardPayment)
const sendAction = vi.mocked(gateway.sendPaymentAction)
const orderIds: string[] = []
const card = { brand: 'visa', last4: '4242' }
let server: Server

beforeAll(() => {
  // o simulador entrega o webhook por HTTP, então a API precisa estar ouvindo
  server = app.listen(0)
  env.WEBHOOK_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/webhooks/gateway`
  env.ENABLE_SIMULATOR = true
})

beforeEach(() => {
  vi.resetAllMocks()
  createPix.mockImplementation(async () => {
    const id = `payments_${crypto.randomUUID()}`
    return { gateway_id: id, pix_code: `SIMULATED_PIX_${id}` }
  })
  createCard.mockImplementation(async () => ({ gateway_id: `cards_${crypto.randomUUID()}` }))
})

afterAll(async () => {
  server.close()
  const where = { order_id: { in: orderIds } }
  await prisma.webhook_events.deleteMany({ where: { payment: where } })
  await prisma.payments.deleteMany({ where })
  await prisma.orderItems.deleteMany({ where })
  await prisma.orders.deleteMany({ where: { id: { in: orderIds } } })
})

async function createOrder() {
  const res = await request(app)
    .post('/api/orders')
    .send({ product_slugs: ['ebook-node'], customer_name: 'Maria Teste', customer_email: 'maria@example.com' })
  orderIds.push(res.body.data.id)
  return res.body.data.id as string
}

const pay = (order_id: string, body: object = {}, key: string = crypto.randomUUID()) =>
  request(app).post('/api/payments').set('Idempotency-Key', key).send({ order_id, ...body })
const credit = { method: 'CREDIT_CARD', card }
const orderStatus = async (id: string) => (await request(app).get(`/api/orders/${id}`)).body.data.status
const paymentStatus = async (id: string) => (await request(app).get(`/api/payments/${id}`)).body.data.status

async function webhook(paymentId: string, status: string) {
  const { gateway_id } = await prisma.payments.findUniqueOrThrow({ where: { id: paymentId } })
  const body = JSON.stringify({ event_id: `evt_${crypto.randomUUID()}`, gateway_id, status, amount_cents: 3990 })
  const timestamp = String(Math.floor(Date.now() / 1000))

  return request(app)
    .post('/api/webhooks/gateway')
    .set('Content-Type', 'application/json')
    .set('X-Webhook-Timestamp', timestamp)
    .set('X-Webhook-Signature', signWebhook(env.WEBHOOK_SECRET, timestamp, Buffer.from(body)))
    .send(body)
}

test.each(['CREDIT_CARD', 'DEBIT_CARD'])('cria um pagamento com %s', async (method) => {
  const orderId = await createOrder()
  const res = await pay(orderId, { method, card })

  expect(res.status).toBe(201)
  expect(res.body.data).toMatchObject({ method, card_brand: 'visa', card_last4: '4242', pix_code: null, status: 'PENDING' })
  expect(res.body.data).not.toHaveProperty('gateway_id')
  expect(createCard).toHaveBeenCalledWith({ method, amount_cents: 3990, reference: orderId })
  expect(createPix).not.toHaveBeenCalled()
})

test('sem method o pagamento continua sendo Pix', async () => {
  const res = await pay(await createOrder())

  expect(res.body.data).toMatchObject({ method: 'PIX', card_brand: null, card_last4: null })
})

test.each([
  ['cartão sem os dados de exibição', { method: 'CREDIT_CARD' }],
  ['número completo', { method: 'CREDIT_CARD', card: { ...card, number: '4111111111111111' } }],
  ['CVV', { method: 'DEBIT_CARD', card: { ...card, cvv: '123' } }],
  ['número no lugar dos 4 dígitos', { method: 'CREDIT_CARD', card: { ...card, last4: '4111111111111111' } }],
  ['bandeira desconhecida', { method: 'CREDIT_CARD', card: { ...card, brand: 'x' } }],
  ['forma desconhecida', { method: 'BOLETO' }],
])('recusa %s', async (_name, body) => {
  const orderId = await createOrder()
  const res = await pay(orderId, body)

  expect(res.status).toBe(400)
  expect(JSON.stringify(res.body)).not.toContain('4111111111111111')
  expect(await prisma.payments.count({ where: { order_id: orderId } })).toBe(0)
})

test('a mesma chave devolve o mesmo pagamento com cartão, sem cobrar de novo', async () => {
  const orderId = await createOrder()
  const key = crypto.randomUUID()
  const first = await pay(orderId, credit, key)
  const second = await pay(orderId, credit, key)

  expect(second.status).toBe(200)
  expect(second.body.data).toEqual(first.body.data)
  expect(createCard).toHaveBeenCalledTimes(1)
})

test('a mesma chave com outra forma de pagamento responde 409 e não cancela nada', async () => {
  const orderId = await createOrder()
  const key = crypto.randomUUID()
  await pay(orderId, {}, key)

  expect((await pay(orderId, credit, key)).status).toBe(409)
  expect(sendAction).not.toHaveBeenCalled()
})

test('trocar a forma cancela o anterior, e uma aprovação atrasada dele é ignorada', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const orderId = await createOrder()
  const pix = (await pay(orderId)).body.data
  const { gateway_id } = await prisma.payments.findUniqueOrThrow({ where: { id: pix.id } })
  const res = await pay(orderId, credit)

  expect(res.status).toBe(201)
  expect(sendAction).toHaveBeenCalledWith(gateway_id, 'cancel', 'PIX')
  expect(await paymentStatus(pix.id)).toBe('CANCELLED')

  expect((await webhook(pix.id, 'approved')).body.data).toEqual({ processed: false })
  expect(await orderStatus(orderId)).toBe('PENDING')
  expect(warn).toHaveBeenCalledWith(expect.stringContaining(pix.id))

  await webhook(res.body.data.id, 'approved')
  expect(await orderStatus(orderId)).toBe('PAID')
  expect(await prisma.payments.count({ where: { order_id: orderId, status: 'APPROVED' } })).toBe(1)
})

test('se o gateway não cancelar o anterior, a forma não muda', async () => {
  const orderId = await createOrder()
  const pix = (await pay(orderId)).body.data
  sendAction.mockRejectedValue(new HttpError(502, 'Falha no gateway.'))

  expect((await pay(orderId, credit)).status).toBe(502)
  expect(await paymentStatus(pix.id)).toBe('PENDING')
  expect(createCard).not.toHaveBeenCalled()
})

test('não troca enquanto o anterior ainda está sendo criado', async () => {
  const orderId = await createOrder()
  await prisma.payments.create({ data: { order_id: orderId, idempotency_key: crypto.randomUUID(), amount_cents: 3990 } })

  expect((await pay(orderId, credit)).status).toBe(409)
  expect(createCard).not.toHaveBeenCalled()
})

test('trocas simultâneas deixam um único pagamento pendente', async () => {
  const orderId = await createOrder()
  await pay(orderId)
  await Promise.all([pay(orderId, credit), pay(orderId, { method: 'DEBIT_CARD', card }), pay(orderId, credit)])

  expect(await prisma.payments.count({ where: { order_id: orderId, status: 'PENDING' } })).toBe(1)
})

test('depois de uma recusa dá para pagar de outra forma', async () => {
  const orderId = await createOrder()
  const first = (await pay(orderId, credit)).body.data
  await webhook(first.id, 'declined')

  expect((await pay(orderId)).status).toBe(201)
  expect(sendAction).not.toHaveBeenCalled()
  expect(await orderStatus(orderId)).toBe('PENDING')
})

test('o simulador aprova um pagamento com cartão', async () => {
  const orderId = await createOrder()
  const payment = (await pay(orderId, credit)).body.data
  const res = await request(app).post(`/api/simulator/payments/${payment.id}`).send({ action: 'approve' })

  expect(res.body.data.status).toBe('APPROVED')
  expect(sendAction).toHaveBeenCalledWith(expect.stringMatching(/^cards_/), 'approve', 'CREDIT_CARD')
  expect(await orderStatus(orderId)).toBe('PAID')
})

test('webhook chegando junto com a troca de forma não trava o banco', async () => {
  for (let round = 0; round < 30; round++) {
    const orderId = await createOrder()
    const pix = (await pay(orderId)).body.data
    const [hook, change] = await Promise.all([webhook(pix.id, 'declined'), pay(orderId, credit)])

    expect([hook.status, change.status]).not.toContain(500)
  }
}, 30_000)

test('o aviso de cancelamento da cobrança trocada não cancela o pedido', async () => {
  const orderId = await createOrder()
  const pix = (await pay(orderId)).body.data
  // um gateway real avisaria o cancelamento antes de a troca terminar
  sendAction.mockImplementation(async () => void (await webhook(pix.id, 'cancelled')))

  expect((await pay(orderId, credit)).status).toBe(201)
  expect(await paymentStatus(pix.id)).toBe('CANCELLED')
  expect(await orderStatus(orderId)).toBe('PENDING')
})

test('aprovação que chega durante a troca vale, e nada novo é cobrado', async () => {
  const orderId = await createOrder()
  const pix = (await pay(orderId)).body.data
  sendAction.mockImplementation(async () => void (await webhook(pix.id, 'approved')))

  expect((await pay(orderId, credit)).status).toBe(409)
  expect(await orderStatus(orderId)).toBe('PAID')
  expect(createCard).not.toHaveBeenCalled()
})

test('se a troca falhar no gateway, um cancelamento posterior ainda cancela o pedido', async () => {
  const orderId = await createOrder()
  const pix = (await pay(orderId)).body.data
  sendAction.mockRejectedValue(new HttpError(502, 'Falha no gateway.'))
  await pay(orderId, credit)
  await webhook(pix.id, 'cancelled')

  expect(await orderStatus(orderId)).toBe('CANCELLED')
})
