import type { Request, Response } from 'express'
import { ProductFiltersSchema, ProductParamsSchema } from './schema.js'
import * as service from './service.js'

export async function listProducts(req: Request, res: Response) {
  const filters = ProductFiltersSchema.parse(req.query)

  res.json({ data: await service.list(filters) })
}

export async function showProduct(req: Request, res: Response) {
  const { slug } = ProductParamsSchema.parse(req.params)

  res.json({ data: await service.findBySlug(slug) })
}
