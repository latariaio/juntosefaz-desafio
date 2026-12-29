import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { env } from '../../config/env.js'
import { prisma } from '../../database/prisma.js'
import * as gateway from '../../gateway/juntosefaz.js'
import { app } from '../../server.js'
import { HttpError } from '../../utils/errors/HttpError.js'

vi.mock('../../gateway/juntosefaz.js', () => ({ createPixPayment: vi.fn(), sendPaymentAction: vi.fn() }))

const sendAction = vi.mocked(gateway.sendPaymentAction)
const orderIds: string[] = []
let server: Server

// o simulador envia o webhook por HTTP, então a API precisa estar escutando
beforeAll(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  env.WEBHOOK_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/webhooks/gateway`
})

beforeEach(() => {
  env.ENABLE_SIMULATOR = true
  sendAction.mockReset()
})

afterAll(async () => {
  server.close()
  const payments = { order_id: { in: orderIds } }
  await prisma.webhook_events.deleteMany({ where: { payment: payments } })
  await prisma.payments.deleteMany({ where: payments })
  await prisma.orderItems.deleteMany({ where: { order_id: { in: orderIds } } })
  await prisma.orders.deleteMany({ where: { id: { in: orderIds } } })
  await prisma.$disconnect()
})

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

const simulate = (paymentId: string, action: string) =>
  request(app).post(`/api/simulator/payments/${paymentId}`).send({ action })

test.each([
  ['approve', 'APPROVED', 'PAID'],
  ['decline', 'DECLINED', 'FAILED'],
  ['cancel', 'CANCELLED', 'CANCELLED'],
])('%s chama o gateway e o webhook atualiza os estados', async (action, paymentStatus, orderStatus) => {
  const payment = await createPayment()
  const res = await simulate(payment.id, action)

  expect(res.status).toBe(200)
  expect(res.body.data.status).toBe(paymentStatus)
  expect(sendAction).toHaveBeenCalledWith(payment.gateway_id, action, 'PIX')
  const order = await prisma.orders.findUniqueOrThrow({ where: { id: payment.order_id } })
  expect(order.status).toBe(orderStatus)
})

test('pagamento já finalizado responde 409', async () => {
  const payment = await createPayment()
  await simulate(payment.id, 'approve')

  expect((await simulate(payment.id, 'decline')).status).toBe(409)
  expect(sendAction).toHaveBeenCalledTimes(1)
})

test('falha no gateway não muda o pagamento', async () => {
  const payment = await createPayment()
  sendAction.mockRejectedValueOnce(new HttpError(502, 'Gateway indisponível.'))

  expect((await simulate(payment.id, 'approve')).status).toBe(502)
  expect((await prisma.payments.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('PENDING')
})

test('ação desconhecida responde 400', async () => {
  expect((await simulate((await createPayment()).id, 'refund')).status).toBe(400)
})

test('pagamento inexistente responde 404', async () => {
  expect((await simulate('nao-existe', 'approve')).status).toBe(404)
})

test('desligado, o simulador não existe', async () => {
  const payment = await createPayment()
  env.ENABLE_SIMULATOR = false

  expect((await simulate(payment.id, 'approve')).status).toBe(404)
  expect(sendAction).not.toHaveBeenCalled()
})
