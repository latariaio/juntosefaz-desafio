import type { Request, Response } from 'express'
import { PaymentParamsSchema } from '../payments/schema.js'
import { SimulateSchema } from './schema.js'
import * as service from './service.js'

export async function simulatePayment(req: Request, res: Response) {
  const { id } = PaymentParamsSchema.parse(req.params)
  const { action } = SimulateSchema.parse(req.body ?? {})

  res.json({ data: await service.simulate(id, action) })
}
