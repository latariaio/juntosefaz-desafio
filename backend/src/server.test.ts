import request from 'supertest'
import { afterAll, describe, expect, test } from 'vitest'
import { prisma } from './database/prisma.js'
import { app } from './server.js'

afterAll(() => prisma.$disconnect())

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

describe('produtos (usa os dados do seed)', () => {
  test('lista os produtos ativos sem campos internos', async () => {
    const res = await request(app).get('/api/products')

    expect(res.status).toBe(200)
    expect(res.body.data.length).toBeGreaterThanOrEqual(12)
    expect(Object.keys(res.body.data[0]).sort()).toEqual(['description', 'id', 'name', 'price_cents', 'slug'])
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
