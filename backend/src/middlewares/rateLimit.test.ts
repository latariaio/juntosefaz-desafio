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

test('atrás do proxy, cada visitante tem o próprio limite', async () => {
  env.NODE_ENV = 'development'
  env.PROXY_HOST = '127.0.0.1' // o supertest chama a partir deste endereço
  const create = (ip: string) => request(app).post('/api/orders').set('X-Real-IP', ip).send({})
  for (let i = 0; i < 30; i++) await create('203.0.113.1')

  expect((await create('203.0.113.1')).status).toBe(429)
  expect((await create('203.0.113.2')).status).toBe(400)
})

test('chamada direta não escapa do limite inventando o cabeçalho', async () => {
  env.NODE_ENV = 'development'
  env.PROXY_HOST = '192.0.2.1' // o proxy é outro endereço, então o cabeçalho é ignorado
  for (let i = 0; i < 30; i++) await request(app).post('/api/orders').set('X-Real-IP', `203.0.113.${i + 10}`).send({})

  const res = await request(app).post('/api/orders').set('X-Real-IP', '203.0.113.99').set('X-Forwarded-For', '203.0.113.99').send({})
  expect(res.status).toBe(429)
})
