import { z } from 'zod'
import { text } from '../../utils/text.js'

// só o necessário para exibir: qualquer campo a mais (número, CVV) é recusado
const CardSchema = z.strictObject(
  {
    brand: z.enum(['visa', 'mastercard', 'amex', 'elo', 'hipercard', 'other'], 'Bandeira inválida.'),
    last4: z.string('Informe os 4 últimos dígitos.').regex(/^\d{4}$/, 'Informe os 4 últimos dígitos.'),
  },
  'Envie só a bandeira e os 4 últimos dígitos do cartão.',
)

export const CreatePaymentSchema = z
  .object({
    order_id: text('Informe o pedido.').max(40, 'Pedido inválido.'),
    method: z.enum(['PIX', 'CREDIT_CARD', 'DEBIT_CARD'], 'Use PIX, CREDIT_CARD ou DEBIT_CARD.').default('PIX'),
    card: CardSchema.optional(),
  })
  .refine((data) => data.method === 'PIX' || data.card, {
    path: ['card'],
    message: 'Informe a bandeira e os 4 últimos dígitos do cartão.',
  })

export type CreatePaymentDTO = z.infer<typeof CreatePaymentSchema>

export const IdempotencyKeySchema = z
  .string('Envie o cabeçalho Idempotency-Key.')
  .min(8, 'Idempotency-Key muito curta.')
  .max(100, 'Idempotency-Key muito longa.')

export const PaymentParamsSchema = z.object({
  id: text().max(40, 'Pagamento inválido.'),
})
