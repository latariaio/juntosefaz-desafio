import { afterAll, expect, test } from 'vitest'
import { prisma } from './prisma.js'
import { products, seedProducts } from './seedProducts.js'

afterAll(() => prisma.$disconnect())

test('tem pelo menos 12 produtos, com slugs únicos', () => {
  expect(products.length).toBeGreaterThanOrEqual(12)
  expect(new Set(products.map((p) => p.slug)).size).toBe(products.length)
})

test('rodar de novo não duplica nem sobrescreve o que foi alterado', async () => {
  await seedProducts()
  const total = await prisma.products.count()
  const original = await prisma.products.findUniqueOrThrow({ where: { slug: 'curso-git' } })
  await prisma.products.update({ where: { slug: 'curso-git' }, data: { name: 'Nome editado' } })

  try {
    expect(await seedProducts()).toBe(0)
    expect(await prisma.products.count()).toBe(total)
    expect((await prisma.products.findUniqueOrThrow({ where: { slug: 'curso-git' } })).name).toBe('Nome editado')
  } finally {
    await prisma.products.update({ where: { slug: 'curso-git' }, data: { name: original.name } })
  }
})
