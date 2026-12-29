import request from 'supertest'
import { afterAll, beforeEach, expect, test, vi } from 'vitest'
import { prisma } from '../../database/prisma.js'
import * as gateway from '../../gateway/juntosefaz.js'
import { app } from '../../server.js'
import { HttpError } from '../../utils/errors/HttpError.js'

// os testes não chamam o gateway de verdade
vi.mock('../../gateway/juntosefaz.js', () => ({ createPixPayment: vi.fn() }))

const createPix = vi.mocked(gateway.createPixPayment)
const orderIds: string[] = []

beforeEach(() => {
  createPix.mockReset()
  createPix.mockImplementation(async () => {
    const id = `payments_${crypto.randomUUID()}`
    return { gateway_id: id, pix_code: `SIMULATED_PIX_${id}` }
  })
})

afterAll(async () => {
  await prisma.payments.deleteMany({ where: { order_id: { in: orderIds } } })
  await prisma.orderItems.deleteMany({ where: { order_id: { in: orderIds } } })
  await prisma.orders.deleteMany({ where: { id: { in: orderIds } } })
  await prisma.$disconnect()
})

async function createOrder() {
  const res = await request(app)
    .post('/api/orders')
    .send({ product_slugs: ['ebook-node'], customer_name: 'Maria Teste', customer_email: 'maria@example.com' })
  orderIds.push(res.body.data.id)
  return res.body.data.id as string
}

const pay = (order_id: string, key: string = crypto.randomUUID()) =>
  request(app).post('/api/payments').set('Idempotency-Key', key).send({ order_id, amount_cents: 1 })

test('cria um Pix com o valor do pedido', async () => {
  const orderId = await createOrder()
  const res = await pay(orderId)

  expect(res.status).toBe(201)
  expect(res.body.data).toMatchObject({ order_id: orderId, status: 'PENDING', amount_cents: 3990 })
  expect(res.body.data.pix_code).toMatch(/^SIMULATED_PIX_/)
  expect(createPix).toHaveBeenCalledWith({ amount_cents: 3990, reference: orderId })
})

test('repetir a chave devolve o mesmo pagamento sem cobrar de novo', async () => {
  const orderId = await createOrder()
  const key = crypto.randomUUID()
  const first = await pay(orderId, key)
  const second = await pay(orderId, key)

  expect(second.status).toBe(200)
  expect(second.body.data).toEqual(first.body.data)
  expect(createPix).toHaveBeenCalledTimes(1)
})

test('outra chave no mesmo pedido pendente não gera segunda cobrança', async () => {
  const orderId = await createOrder()
  const first = await pay(orderId)
  const second = await pay(orderId)

  expect(second.body.data.id).toBe(first.body.data.id)
  expect(createPix).toHaveBeenCalledTimes(1)
})

test('cliques simultâneos geram uma única cobrança', async () => {
  const orderId = await createOrder()
  await Promise.all([pay(orderId), pay(orderId), pay(orderId)])

  expect(await prisma.payments.count({ where: { order_id: orderId } })).toBe(1)
  expect(createPix).toHaveBeenCalledTimes(1)
})

test('chave já usada em outro pedido responde 409', async () => {
  const key = crypto.randomUUID()
  await pay(await createOrder(), key)
  const res = await pay(await createOrder(), key)

  expect(res.status).toBe(409)
})

test('sem Idempotency-Key responde 400', async () => {
  const res = await request(app).post('/api/payments').send({ order_id: await createOrder() })

  expect(res.status).toBe(400)
})

test('pedido inexistente responde 404', async () => {
  expect((await pay('nao-existe')).status).toBe(404)
})

test('pedido já pago responde 409', async () => {
  const orderId = await createOrder()
  await prisma.orders.update({ where: { id: orderId }, data: { status: 'PAID' } })

  expect((await pay(orderId)).status).toBe(409)
  expect(createPix).not.toHaveBeenCalled()
})

test('falha no gateway responde 502 e permite tentar de novo', async () => {
  const orderId = await createOrder()
  const key = crypto.randomUUID()
  createPix.mockRejectedValueOnce(new HttpError(502, 'Gateway indisponível.'))

  expect((await pay(orderId, key)).status).toBe(502)
  expect((await pay(orderId, key)).status).toBe(201)
})

test('consulta o pagamento', async () => {
  const created = await pay(await createOrder())
  const res = await request(app).get(`/api/payments/${created.body.data.id}`)

  expect(res.status).toBe(200)
  expect(res.body.data).toEqual(created.body.data)
})

test('a mesma chave em dois pedidos ao mesmo tempo dá 409, não 500', async () => {
  for (let i = 0; i < 5; i++) {
    const key = crypto.randomUUID()
    const [a, b] = [await createOrder(), await createOrder()]
    const results = await Promise.all([pay(a, key), pay(b, key)])

    expect(results.map((r) => r.status).sort()).toEqual([201, 409])
  }
})

test('200 pagamentos simultâneos no mesmo pedido não dão erro 500', async () => {
  const orderId = await createOrder()
  const results = await Promise.all(Array.from({ length: 200 }, () => pay(orderId)))

  expect(results.filter((r) => r.status === 500)).toEqual([])
  expect(createPix).toHaveBeenCalledTimes(1)
}, 30_000)
