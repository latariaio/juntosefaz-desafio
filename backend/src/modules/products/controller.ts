import type { Request, Response } from 'express'
import { ProductParamsSchema } from './schema.js'
import * as service from './service.js'

export async function listProducts(_req: Request, res: Response) {
  res.json({ data: await service.listAll() })
}

export async function showProduct(req: Request, res: Response) {
  const { slug } = ProductParamsSchema.parse(req.params)

  res.json({ data: await service.findBySlug(slug) })
}
