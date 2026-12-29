import request from 'supertest'
import { afterAll, expect, test } from 'vitest'
import { prisma } from '../../database/prisma.js'
import { app } from '../../server.js'

const createdIds: string[] = []

// apaga só os pedidos criados pelos testes
afterAll(async () => {
  await prisma.orders.deleteMany({ where: { id: { in: createdIds } } })
  await prisma.$disconnect()
})

const validOrder = { product_slug: 'ebook-node', customer_name: 'Maria Teste', customer_email: 'maria@example.com' }

async function createOrder(body: object) {
  const res = await request(app).post('/api/orders').send(body)
  if (res.body.data?.id) createdIds.push(res.body.data.id)
  return res
}

test('cria um pedido pendente com o preço do banco', async () => {
  // o preço e o status enviados pelo cliente têm que ser ignorados
  const res = await createOrder({ ...validOrder, total_cents: 1, status: 'PAID' })

  expect(res.status).toBe(201)
  expect(res.body.data).toMatchObject({
    status: 'PENDING',
    total_cents: 3990,
    product: { slug: 'ebook-node', name: 'E-book: APIs com Node.js' },
  })
})

test('consulta um pedido sem expor os dados do comprador', async () => {
  const created = await createOrder(validOrder)
  const res = await request(app).get(`/api/orders/${created.body.data.id}`)

  expect(res.status).toBe(200)
  expect(res.body.data).toEqual(created.body.data)
  expect(Object.keys(res.body.data).sort()).toEqual(['created_at', 'id', 'product', 'status', 'total_cents'])
})

test('recusa dados inválidos apontando os campos', async () => {
  const res = await createOrder({ product_slug: 'ebook-node', customer_name: '  a ', customer_email: 'nao-e-email' })

  expect(res.status).toBe(400)
  expect(res.body.errors.map((e: { field: string }) => e.field).sort()).toEqual(['customer_email', 'customer_name'])
})

test('requisição sem corpo responde 400', async () => {
  const res = await request(app).post('/api/orders')

  expect(res.status).toBe(400)
})

test('produto inexistente responde 404', async () => {
  const res = await createOrder({ ...validOrder, product_slug: 'nao-existe' })

  expect(res.status).toBe(404)
  expect(res.body.message).toBe('Produto não encontrado.')
})

test('pedido inexistente responde 404', async () => {
  const res = await request(app).get('/api/orders/nao-existe')

  expect(res.status).toBe(404)
  expect(res.body.message).toBe('Pedido não encontrado.')
})
