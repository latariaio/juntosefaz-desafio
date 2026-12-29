import type { Request, Response } from 'express'
import { GatewayEventSchema } from './schema.js'
import * as service from './service.js'

export async function receiveGatewayEvent(req: Request, res: Response) {
  const event = GatewayEventSchema.parse(req.body)

  res.json({ data: await service.processEvent(event) })
}
