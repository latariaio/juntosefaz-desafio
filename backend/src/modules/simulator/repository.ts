import { prisma } from '../../database/prisma.js'

export function findPayment(id: string) {
  return prisma.payments.findFirst({ where: { id, deleted_at: null } })
}
