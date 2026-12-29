import { z } from 'zod'

export const CreatePaymentSchema = z.object({
  order_id: z.string('Informe o pedido.').max(40, 'Pedido inválido.'),
})

export const IdempotencyKeySchema = z
  .string('Envie o cabeçalho Idempotency-Key.')
  .min(8, 'Idempotency-Key muito curta.')
  .max(100, 'Idempotency-Key muito longa.')

export const PaymentParamsSchema = z.object({
  id: z.string().max(40, 'Pagamento inválido.'),
})
