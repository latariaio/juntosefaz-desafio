import { z } from 'zod'
import { text } from '../../utils/text.js'

export const CreatePaymentSchema = z.object({
  order_id: text('Informe o pedido.').max(40, 'Pedido inválido.'),
})

export const IdempotencyKeySchema = z
  .string('Envie o cabeçalho Idempotency-Key.')
  .min(8, 'Idempotency-Key muito curta.')
  .max(100, 'Idempotency-Key muito longa.')

export const PaymentParamsSchema = z.object({
  id: text().max(40, 'Pagamento inválido.'),
})
