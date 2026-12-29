import request from 'supertest'
import { expect, test } from 'vitest'
import { app } from '../server.js'

const order = { product_slugs: ['ebook-node'], customer_name: 'Maria\u0000', customer_email: 'maria@example.com' }

test.each([
  ['nome do pedido', () => request(app).post('/api/orders').send(order)],
  ['order_id', () => request(app).post('/api/payments').set('Idempotency-Key', 'chave-teste').send({ order_id: 'a\u0000' })],
  ['id do pedido na URL', () => request(app).get('/api/orders/%00')],
  ['id do pagamento na URL', () => request(app).get('/api/payments/%00')],
])('caractere nulo em %s responde 400', async (_caso, send) => {
  expect((await send()).status).toBe(400)
})
