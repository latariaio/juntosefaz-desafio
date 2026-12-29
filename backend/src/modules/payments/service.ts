import * as gateway from '../../gateway/juntosefaz.js'
import { HttpError } from '../../utils/errors/HttpError.js'
import * as repository from './repository.js'
import type { CreatePaymentDTO } from './schema.js'

export async function create(data: CreatePaymentDTO, idempotencyKey: string) {
  const replaceId = await cancelOtherMethod(data, idempotencyKey)
  const { payment, isNew } = await repository.reservePayment(data, idempotencyKey, replaceId)
  const { gateway_id, ...publicPayment } = payment

  if (!isNew) {
    // outra requisição ainda está falando com o gateway
    if (!gateway_id) throw new HttpError(409, 'Pagamento em processamento. Aguarde.')
    return { payment: publicPayment, created: false }
  }

  try {
    const charge = { amount_cents: payment.amount_cents, reference: data.order_id }
    const result =
      data.method === 'PIX'
        ? await gateway.createPixPayment(charge)
        : await gateway.createCardPayment({ ...charge, method: data.method })
    return { payment: await repository.saveCharge(payment.id, result), created: true }
  } catch (error) {
    // nada foi cobrado: libera a chave para uma nova tentativa
    await repository.removePayment(payment.id)
    throw error
  }
}

// troca de forma de pagamento: o anterior é cancelado no gateway antes de criar o novo
async function cancelOtherMethod({ order_id, method }: CreatePaymentDTO, idempotencyKey: string) {
  const pending = await repository.findPendingPayment(order_id)
  if (!pending?.gateway_id || pending.method === method) return
  // chave repetida não troca nada: a reserva decide o que responder
  if (await repository.findPaymentByKey(idempotencyKey)) return

  // marcado antes: o aviso de cancelamento do gateway pode chegar durante a chamada
  await repository.markReplaced(pending.id, new Date())
  try {
    await gateway.sendPaymentAction(pending.gateway_id, 'cancel', pending.method)
  } catch (error) {
    await repository.markReplaced(pending.id, null)
    throw error
  }
  return pending.id
}

export async function findById(id: string) {
  const payment = await repository.findPaymentById(id)
  if (!payment) throw new HttpError(404, 'Pagamento não encontrado.')

  return payment
}
