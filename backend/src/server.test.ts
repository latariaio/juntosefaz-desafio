import request from 'supertest'
import { afterAll, afterEach, describe, expect, test } from 'vitest'
import { env } from './config/env.js'
import { prisma } from './database/prisma.js'
import { app } from './server.js'

afterAll(() => prisma.$disconnect())
// o limite fica desligado nos testes; um deles liga de propósito
afterEach(() => void (env.NODE_ENV = 'test'))

test('health responde ok quando o banco está no ar', async () => {
  const res = await request(app).get('/api/health')

  expect(res.status).toBe(200)
  expect(res.body).toEqual({ data: { status: 'ok' } })
})

test('rota inexistente responde 404 em JSON', async () => {
  const res = await request(app).get('/api/nada')

  expect(res.status).toBe(404)
  expect(res.body).toEqual({ status: 404, message: 'Rota não encontrada.' })
})

test('JSON inválido responde 400 sem detalhes internos', async () => {
  const res = await request(app).post('/api/products').set('Content-Type', 'application/json').send('{')

  expect(res.status).toBe(400)
  expect(res.body).toEqual({ status: 400, message: 'Requisição inválida.' })
})

test('envia cabeçalhos de segurança e não anuncia o Express', async () => {
  const { headers } = await request(app).get('/api/products')

  expect(headers['content-security-policy']).toContain("default-src 'self'")
  expect(headers['content-security-policy']).not.toContain('upgrade-insecure-requests')
  expect(headers['strict-transport-security']).toBeDefined()
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['x-powered-by']).toBeUndefined()
})

test('a checagem de saúde não conta no limite de requisições', async () => {
  env.NODE_ENV = 'development'

  expect((await request(app).get('/api/health')).headers['ratelimit']).toBeUndefined()
  expect((await request(app).get('/api/products')).headers['ratelimit']).toBeDefined()
})

test('o preflight da loja é aceito e não conta no limite de requisições', async () => {
  env.NODE_ENV = 'development'
  const preflight = () =>
    request(app)
      .options('/api/payments')
      .set('Origin', env.CORS_ORIGIN)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,idempotency-key')
  for (let i = 0; i < 40; i++) await preflight()
  const res = await preflight()

  expect(res.status).toBe(204)
  expect(res.headers['access-control-allow-origin']).toBe(env.CORS_ORIGIN)
  expect(res.headers['access-control-allow-headers']).toBe('content-type,idempotency-key')
  expect(res.headers['ratelimit']).toBeUndefined()
})

describe('produtos (usa os dados do seed)', () => {
  test('lista os produtos ativos sem campos internos', async () => {
    const res = await request(app).get('/api/products')

    expect(res.status).toBe(200)
    expect(res.body.data.length).toBeGreaterThanOrEqual(12)
    expect(Object.keys(res.body.data[0]).sort()).toEqual(['category', 'description', 'id', 'name', 'price_cents', 'slug'])
  })

  test('mostra um produto pelo slug', async () => {
    const res = await request(app).get('/api/products/ebook-node')

    expect(res.status).toBe(200)
    expect(res.body.data).toMatchObject({ slug: 'ebook-node', price_cents: 3990 })
  })

  test('produto que não existe responde 404', async () => {
    const res = await request(app).get('/api/products/nao-existe')

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ status: 404, message: 'Produto não encontrado.' })
  })

  test('slug com formato inválido responde 400', async () => {
    const res = await request(app).get('/api/products/Ebook_Node!')

    expect(res.status).toBe(400)
    expect(res.body.message).toBe('Dados inválidos.')
    expect(res.body.errors[0].field).toBe('slug')
  })
})
