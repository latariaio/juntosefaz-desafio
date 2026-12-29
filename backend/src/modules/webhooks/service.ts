import { HttpError } from '../../utils/errors/HttpError.js'
import * as repository from './repository.js'
import type { GatewayEvent } from './schema.js'

// o que cada evento faz com o pagamento e com o pedido
const transitions = {
  approved: { payment: 'APPROVED', order: 'PAID' },
  declined: { payment: 'DECLINED', order: 'FAILED' },
  failed: { payment: 'FAILED', order: 'FAILED' },
  cancelled: { payment: 'CANCELLED', order: 'CANCELLED' },
} as const

export async function processEvent(event: GatewayEvent) {
  const payment = await repository.findPaymentByGatewayId(event.gateway_id)
  if (!payment) throw new HttpError(404, 'Pagamento não encontrado.')

  if (payment.amount_cents !== event.amount_cents) throw new HttpError(422, 'Valor diferente do cobrado.')

  const { processed, status } = await repository.applyEvent(event.event_id, payment, transitions[event.status])

  // cobrança substituída por outra forma de pagamento: não vale, mas alguém precisa conferir o estorno
  if (!processed && event.status === 'approved' && status === 'CANCELLED') {
    console.warn(`Aprovação atrasada ignorada no pagamento ${payment.id}: conferir estorno no gateway.`)
  }

  return { processed }
}
