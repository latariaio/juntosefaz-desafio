import { prisma } from '../../database/prisma.js'

// nome e e-mail do comprador não voltam na API: quem tiver o id só vê o andamento
const publicFields = {
  id: true,
  status: true,
  total_cents: true,
  created_at: true,
  product: { select: { slug: true, name: true } },
}

type NewOrder = { product_id: string; customer_name: string; customer_email: string; total_cents: number }

export function createOrder(data: NewOrder) {
  return prisma.orders.create({ data, select: publicFields })
}

export function findOrderById(id: string) {
  return prisma.orders.findFirst({ where: { id, deleted_at: null }, select: publicFields })
}
