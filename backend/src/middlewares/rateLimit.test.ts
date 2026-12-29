import request from 'supertest'
import { afterEach, expect, test } from 'vitest'
import { env } from '../config/env.js'
import { app } from '../server.js'

// o limite fica desligado nos demais testes; aqui é ligado de propósito
afterEach(() => void (env.NODE_ENV = 'test'))

test('criar pedidos demais em um minuto responde 429', async () => {
  env.NODE_ENV = 'development'
  const statuses = []
  for (let i = 0; i < 31; i++) statuses.push((await request(app).post('/api/orders').send({})).status)

  expect(statuses.slice(0, 30)).toEqual(Array(30).fill(400))
  expect(statuses[30]).toBe(429)

  // consultas têm um limite separado, bem maior
  expect((await request(app).get('/api/products')).status).toBe(200)
})
