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
    // evento repetido não entra de novo (o id é a chave primária)
    const { count: isNew } = await tx.webhook_events.createMany({
      data: { id: eventId, payment_id: payment.id },
      skipDuplicates: true,
    })
    if (!isNew) return false

    // só sai de PENDING: um pagamento finalizado nunca muda de estado
    const { count } = await tx.payments.updateMany({
      where: { id: payment.id, status: 'PENDING' },
      data: { status: next.payment },
    })
    if (!count) return false

    await tx.orders.update({ where: { id: payment.order_id }, data: { status: next.order } })
    return true
  })
}
