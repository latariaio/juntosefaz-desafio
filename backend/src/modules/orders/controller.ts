import type { Request, Response } from 'express'
import { CreateOrderSchema, OrderParamsSchema } from './schema.js'
import * as service from './service.js'

export async function createOrder(req: Request, res: Response) {
  const data = CreateOrderSchema.parse(req.body ?? {})

  res.status(201).json({ data: await service.create(data) })
}

export async function showOrder(req: Request, res: Response) {
  const { id } = OrderParamsSchema.parse(req.params)

  res.json({ data: await service.findById(id) })
}
