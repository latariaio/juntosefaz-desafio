import { prisma } from '../../database/prisma.js'
import { Prisma } from '../../generated/prisma/client.js'
import { HttpError } from '../../utils/errors/HttpError.js'
import type { CreatePaymentDTO } from './schema.js'

const publicFields = {
  id: true,
  order_id: true,
  status: true,
  amount_cents: true,
  method: true,
  card_brand: true,
  card_last4: true,
  pix_code: true,
  created_at: true,
}
// gateway_id é de uso interno: o service retira antes de responder
const internalFields = { ...publicFields, gateway_id: true }

// depois disso, um pagamento sem resposta do gateway é considerado abandonado
const ABANDONED_AFTER_MS = 60_000

// Reserva o pagamento antes de chamar o gateway. A trava na linha do pedido faz
// requisições simultâneas passarem uma de cada vez, evitando cobrança duplicada.
export function reservePayment(
  { order_id: orderId, method, card }: CreatePaymentDTO,
  idempotencyKey: string,
  // pagamento de outra forma já cancelado no gateway, que este vai substituir
  replaceId?: string,
) {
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
      select: internalFields,
    })
    if (sameKey) {
      if (sameKey.order_id !== orderId) throw new HttpError(409, 'Idempotency-Key já usada em outro pedido.')
      if (sameKey.method !== method) throw new HttpError(409, 'Idempotency-Key já usada em outra forma de pagamento.')
      return { payment: sameKey, isNew: false }
    }

    if (order.status === 'PAID') throw new HttpError(409, 'Pedido já foi pago.')
    if (order.status === 'CANCELLED') throw new HttpError(409, 'Pedido cancelado.')

    const pending = await tx.payments.findFirst({ where: { order_id: orderId, status: 'PENDING' }, select: internalFields })
    if (pending) {
      if (pending.method === method) return { payment: pending, isNew: false }
      if (pending.id !== replaceId) throw new HttpError(409, 'Pagamento em processamento. Aguarde.')

      // o webhook pode ter finalizado o anterior neste meio-tempo: nesse caso, não cobra de novo
      const { count } = await tx.payments.updateMany({
        where: { id: pending.id, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      })
      if (!count) throw new HttpError(409, 'O pagamento anterior acabou de ser finalizado. Atualize a página.')
    }

    // nova tentativa depois de recusa ou falha
    await tx.orders.update({ where: { id: orderId }, data: { status: 'PENDING' } })

    const payment = await tx.payments.create({
      data: {
        order_id: orderId,
        idempotency_key: idempotencyKey,
        amount_cents: order.total_cents,
        method,
        // no Pix, um cartão enviado por engano não é guardado
        ...(method !== 'PIX' && { card_brand: card?.brand, card_last4: card?.last4 }),
      },
      select: internalFields,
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

export function saveCharge(id: string, charge: { gateway_id: string; pix_code?: string }) {
  return prisma.payments.update({ where: { id }, data: charge, select: publicFields })
}

export function findPendingPayment(orderId: string) {
  return prisma.payments.findFirst({
    where: { order_id: orderId, status: 'PENDING' },
    select: { id: true, method: true, gateway_id: true },
  })
}

export function markReplaced(id: string, replaced_at: Date | null) {
  return prisma.payments.update({ where: { id }, data: { replaced_at } })
}

export function findPaymentByKey(idempotencyKey: string) {
  return prisma.payments.findUnique({ where: { idempotency_key: idempotencyKey }, select: { id: true } })
}

export function removePayment(id: string) {
  return prisma.payments.delete({ where: { id } })
}

export function findPaymentById(id: string) {
  return prisma.payments.findFirst({ where: { id, deleted_at: null }, select: publicFields })
}
