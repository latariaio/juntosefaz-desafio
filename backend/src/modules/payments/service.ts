import * as gateway from '../../gateway/juntosefaz.js'
import { HttpError } from '../../utils/errors/HttpError.js'
import * as repository from './repository.js'

export async function create(orderId: string, idempotencyKey: string) {
  const { payment, isNew } = await repository.reservePayment(orderId, idempotencyKey)

  if (!isNew) {
    // outra requisição ainda está falando com o gateway
    if (!payment.pix_code) throw new HttpError(409, 'Pagamento em processamento. Aguarde.')
    return { payment, created: false }
  }

  try {
    const pix = await gateway.createPixPayment({ amount_cents: payment.amount_cents, reference: orderId })
    return { payment: await repository.savePix(payment.id, pix), created: true }
  } catch (error) {
    // nada foi cobrado: libera a chave para uma nova tentativa
    await repository.removePayment(payment.id)
    throw error
  }
}

export async function findById(id: string) {
  const payment = await repository.findPaymentById(id)
  if (!payment) throw new HttpError(404, 'Pagamento não encontrado.')

  return payment
}
