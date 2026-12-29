import request from 'supertest'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { prisma } from '../../database/prisma.js'
import { app } from '../../server.js'

// produtos próprios do teste, com um termo que não existe no catálogo
const mark = `zz${Date.now()}`
const create = (suffix: string, name: string, category: string) =>
  prisma.products.create({ data: { slug: `${mark}-${suffix}`, name, description: `${mark} teste`, price_cents: 1000, category } })

beforeAll(async () => {
  await create('a', 'Curso de Introdução', 'Cursos')
  await create('b', 'Livro', 'E-books')
})
afterAll(async () => {
  await prisma.products.deleteMany({ where: { slug: { startsWith: mark } } })
})

const slugs = async (query: Record<string, string>) =>
  (await request(app).get('/api/products').query(query)).body.data.map((p: { slug: string }) => p.slug)

test('busca ignora acento e maiúsculas e olha nome e descrição', async () => {
  expect(await slugs({ search: mark.toUpperCase() })).toEqual([`${mark}-a`, `${mark}-b`])
  expect(await slugs({ search: 'INTRODUCAO' })).toContain(`${mark}-a`)
})

test('filtra por categoria, sozinha ou junto com a busca', async () => {
  expect(await slugs({ search: mark, category: 'E-books' })).toEqual([`${mark}-b`])
  expect(await slugs({ category: 'Cursos' })).not.toContain(`${mark}-b`)
  expect(await slugs({ category: 'Nada' })).toEqual([])
})

test('devolve a categoria no detalhe do produto', async () => {
  expect((await request(app).get(`/api/products/${mark}-a`)).body.data.category).toBe('Cursos')
})

test('recusa filtro inválido', async () => {
  for (const query of ['search=a&search=b', `search=${'a'.repeat(101)}`, 'category=%00']) {
    expect((await request(app).get(`/api/products?${query}`)).status).toBe(400)
  }
})
