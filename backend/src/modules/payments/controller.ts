import type { Request, Response } from 'express'
import { CreatePaymentSchema, IdempotencyKeySchema, PaymentParamsSchema } from './schema.js'
import * as service from './service.js'

export async function createPayment(req: Request, res: Response) {
  const idempotencyKey = IdempotencyKeySchema.parse(req.get('Idempotency-Key'))
  const data = CreatePaymentSchema.parse(req.body ?? {})

  const { payment, created } = await service.create(data, idempotencyKey)

  res.status(created ? 201 : 200).json({ data: payment })
}

export async function showPayment(req: Request, res: Response) {
  const { id } = PaymentParamsSchema.parse(req.params)

  res.json({ data: await service.findById(id) })
}
