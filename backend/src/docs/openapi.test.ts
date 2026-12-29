import request from 'supertest'
import { expect, test } from 'vitest'
import { app } from '../server.js'
import { openapi } from './openapi.js'

test('serve a página do Swagger e o documento OpenAPI', async () => {
  expect((await request(app).get('/api/docs/')).text).toContain('swagger-ui')
  expect((await request(app).get('/api/docs.json')).body.openapi).toBe('3.0.3')
})

test('documenta todas as rotas da API', () => {
  const documented = Object.entries(openapi.paths).flatMap(([path, operations]) =>
    Object.keys(operations).map((method) => `${method.toUpperCase()} ${path}`),
  )

  expect(documented.sort()).toEqual([
    'GET /health',
    'GET /orders/{id}',
    'GET /payments/{id}',
    'GET /products',
    'GET /products/{slug}',
    'POST /orders',
    'POST /payments',
    'POST /simulator/payments/{id}',
    'POST /webhooks/gateway',
  ])
})
