import { prisma } from '../../database/prisma.js'

// só os campos que a loja pode mostrar
const publicFields = { id: true, slug: true, name: true, description: true, price_cents: true, category: true }

export function findActiveProducts(category?: string) {
  return prisma.products.findMany({
    where: { deleted_at: null, category },
    select: publicFields,
    orderBy: { name: 'asc' },
  })
}

export function findActiveProductBySlug(slug: string) {
  return prisma.products.findFirst({ where: { slug, deleted_at: null }, select: publicFields })
}

export function findActiveProductsBySlugs(slugs: string[]) {
  return prisma.products.findMany({ where: { slug: { in: slugs }, deleted_at: null }, select: publicFields })
}
