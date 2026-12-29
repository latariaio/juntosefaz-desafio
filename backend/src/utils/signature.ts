import { createHmac, timingSafeEqual } from 'node:crypto'

// HMAC do horário + corpo bruto: mudar qualquer um dos dois invalida a assinatura
export function signWebhook(secret: string, timestamp: string, rawBody: Buffer) {
  return createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex')
}

export function isValidSignature(secret: string, timestamp: string, rawBody: Buffer, signature: string) {
  const expected = Buffer.from(signWebhook(secret, timestamp, rawBody))
  const received = Buffer.from(signature)

  // comparação em tempo constante
  return expected.length === received.length && timingSafeEqual(expected, received)
}
