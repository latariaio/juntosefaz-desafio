import { z } from 'zod'
import { text } from '../../utils/text.js'

// o gateway não define um formato de webhook: este é o formato desta aplicação
export const GatewayEventSchema = z.object({
  event_id: text().min(1).max(100),
  gateway_id: text().min(1).max(100),
  status: z.enum(['approved', 'declined', 'failed', 'cancelled']),
  amount_cents: z.number().int().positive(),
})

export type GatewayEvent = z.infer<typeof GatewayEventSchema>
