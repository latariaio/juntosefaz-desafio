import type { NextFunction, Request, Response } from 'express'
import { env } from '../../config/env.js'
import { HttpError } from '../../utils/errors/HttpError.js'
import { isValidSignature } from '../../utils/signature.js'

const TOLERANCE_SECONDS = 300

export function verifySignature(req: Request, _res: Response, next: NextFunction) {
  const timestamp = req.get('X-Webhook-Timestamp') ?? ''
  const signature = req.get('X-Webhook-Signature') ?? ''
  const age = Math.abs(Date.now() / 1000 - Number(timestamp))

  // horário ausente, inválido ou antigo (alguém reenviando uma mensagem capturada)
  const fresh = timestamp !== '' && age <= TOLERANCE_SECONDS

  if (!fresh || !req.rawBody || !isValidSignature(env.WEBHOOK_SECRET, timestamp, req.rawBody, signature)) {
    throw new HttpError(401, 'Assinatura inválida.')
  }

  next()
}
