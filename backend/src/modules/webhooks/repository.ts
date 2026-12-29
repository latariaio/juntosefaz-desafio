import { prisma } from '../../database/prisma.js'
import type { OrderStatus, PaymentStatus } from '../../generated/prisma/enums.js'

export function findPaymentByGatewayId(gatewayId: string) {
  return prisma.payments.findUnique({ where: { gateway_id: gatewayId } })
}

export function applyEvent(
  eventId: string,
  payment: { id: string; order_id: string },
  next: { payment: PaymentStatus; order: OrderStatus },
) {
  return prisma.$transaction(async (tx) => {
    // pedido primeiro, na mesma ordem da criação de pagamento: assim um espera o outro sem travar os dois
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${payment.order_id} FOR UPDATE`
    const current = await tx.payments.findUniqueOrThrow({
      where: { id: payment.id },
      select: { status: true, replaced_at: true },
    })
    const ignored = { processed: false, status: current.status }

    // evento repetido não entra de novo (o id é a chave primária)
    const { count: isNew } = await tx.webhook_events.createMany({
      data: { id: eventId, payment_id: payment.id },
      skipDuplicates: true,
    })
    if (!isNew) return ignored

    // só sai de PENDING: um pagamento finalizado nunca muda de estado
    const { count } = await tx.payments.updateMany({
      where: { id: payment.id, status: 'PENDING' },
      data: { status: next.payment },
    })
    if (!count) return ignored

    // cancelamento pedido pela própria troca de forma: encerra só a cobrança, o pedido continua
    if (!(next.order === 'CANCELLED' && current.replaced_at)) {
      await tx.orders.update({ where: { id: payment.order_id }, data: { status: next.order } })
    }
    return { processed: true, status: next.payment }
  }, { maxWait: 10_000, timeout: 10_000 })
}
