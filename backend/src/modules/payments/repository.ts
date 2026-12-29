import { prisma } from '../../database/prisma.js'
import { Prisma } from '../../generated/prisma/client.js'
import { HttpError } from '../../utils/errors/HttpError.js'

const publicFields = { id: true, order_id: true, status: true, amount_cents: true, pix_code: true, created_at: true }

// depois disso, um pagamento sem resposta do gateway é considerado abandonado
const ABANDONED_AFTER_MS = 60_000

// Reserva o pagamento antes de chamar o gateway. A trava na linha do pedido faz
// requisições simultâneas passarem uma de cada vez, evitando cobrança duplicada.
export function reservePayment(orderId: string, idempotencyKey: string) {
  // em pico, as requisições esperam a vez em vez de desistir em 2 segundos
  const options = { maxWait: 10_000, timeout: 10_000 }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`

    const order = await tx.orders.findFirst({ where: { id: orderId, deleted_at: null } })
    if (!order) throw new HttpError(404, 'Pedido não encontrado.')

    await tx.payments.deleteMany({
      where: { order_id: orderId, gateway_id: null, created_at: { lt: new Date(Date.now() - ABANDONED_AFTER_MS) } },
    })

    const sameKey = await tx.payments.findUnique({
      where: { idempotency_key: idempotencyKey },
      select: publicFields,
    })
    if (sameKey) {
      if (sameKey.order_id !== orderId) throw new HttpError(409, 'Idempotency-Key já usada em outro pedido.')
      return { payment: sameKey, isNew: false }
    }

    if (order.status === 'PAID') throw new HttpError(409, 'Pedido já foi pago.')
    if (order.status === 'CANCELLED') throw new HttpError(409, 'Pedido cancelado.')

    const pending = await tx.payments.findFirst({ where: { order_id: orderId, status: 'PENDING' }, select: publicFields })
    if (pending) return { payment: pending, isNew: false }

    // nova tentativa depois de recusa ou falha
    await tx.orders.update({ where: { id: orderId }, data: { status: 'PENDING' } })

    const payment = await tx.payments.create({
      data: { order_id: orderId, idempotency_key: idempotencyKey, amount_cents: order.total_cents },
      select: publicFields,
    })
    return { payment, isNew: true }
  }, options).catch((error) => {
    // a trava é por pedido: a mesma chave em dois pedidos só é barrada pelo índice único
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new HttpError(409, 'Idempotency-Key já usada em outro pedido.')
    }
    throw error
  })
}

export function savePix(id: string, pix: { gateway_id: string; pix_code: string }) {
  return prisma.payments.update({ where: { id }, data: pix, select: publicFields })
}

export function removePayment(id: string) {
  return prisma.payments.delete({ where: { id } })
}

export function findPaymentById(id: string) {
  return prisma.payments.findFirst({ where: { id, deleted_at: null }, select: publicFields })
}
