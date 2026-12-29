import { prisma } from '../../database/prisma.js'

// nome e e-mail do comprador não voltam na API: quem tiver o id só vê o andamento
const publicFields = {
  id: true,
  status: true,
  total_cents: true,
  created_at: true,
  items: {
    select: { price_cents: true, product: { select: { slug: true, name: true } } },
    orderBy: { product: { name: 'asc' as const } },
  },
}

type NewOrder = { customer_name: string; customer_email: string; total_cents: number }
type NewItem = { product_id: string; price_cents: number }

export function createOrder(data: NewOrder, items: NewItem[]) {
  return prisma.orders.create({ data: { ...data, items: { create: items } }, select: publicFields })
}

export function findOrderById(id: string) {
  return prisma.orders.findFirst({ where: { id, deleted_at: null }, select: publicFields })
}
