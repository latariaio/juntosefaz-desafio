import { env } from '../../config/env.js'
import * as gateway from '../../gateway/juntosefaz.js'
import { HttpError } from '../../utils/errors/HttpError.js'
import { signWebhook } from '../../utils/signature.js'
import * as paymentService from '../payments/service.js'
import * as repository from './repository.js'
import type { SimulatorAction } from './schema.js'

const statusByAction = { approve: 'approved', decline: 'declined', cancel: 'cancelled' } as const

// MOCK: o sandbox não envia webhooks, então fazemos o papel do gateway aqui
export async function simulate(paymentId: string, action: SimulatorAction) {
  const payment = await repository.findPayment(paymentId)
  if (!payment?.gateway_id) throw new HttpError(404, 'Pagamento não encontrado.')
  if (payment.status !== 'PENDING') throw new HttpError(409, 'Pagamento já finalizado.')

  await gateway.sendPaymentAction(payment.gateway_id, action, payment.method)
  await deliverWebhook({
    event_id: `evt_${crypto.randomUUID()}`,
    gateway_id: payment.gateway_id,
    status: statusByAction[action],
    amount_cents: payment.amount_cents,
  })

  return paymentService.findById(paymentId)
}

// envia por HTTP e assinado, passando pelas mesmas verificações de um webhook real
async function deliverWebhook(event: object) {
  const body = JSON.stringify(event)
  const timestamp = String(Math.floor(Date.now() / 1000))

  const response = await fetch(env.WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Webhook-Timestamp': timestamp,
      'X-Webhook-Signature': signWebhook(env.WEBHOOK_SECRET, timestamp, Buffer.from(body)),
    },
    body,
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`Webhook respondeu HTTP ${response.status}`)
}
