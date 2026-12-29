import { z } from 'zod'
import { env } from '../config/env.js'
import { HttpError } from '../utils/errors/HttpError.js'

const PixResponseSchema = z.object({ id: z.string(), pix_code: z.string() })

// documentação: https://www.juntosefaz.com.br/gateway/docs
async function post(path: string, body?: object) {
  const response = await fetch(`${env.GATEWAY_URL}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.TOKEN_GATEWAY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`Gateway respondeu HTTP ${response.status}`)

  return response.json()
}

// o detalhe fica no log; o cliente recebe uma mensagem genérica
function gatewayError(error: unknown, message: string) {
  console.error('Falha no gateway:', error instanceof Error ? error.message : error)
  return new HttpError(502, message)
}

export async function createPixPayment({ amount_cents, reference }: { amount_cents: number; reference: string }) {
  try {
    // o gateway recebe o valor em reais
    const data = await post('/payments', { amount: amount_cents / 100, currency: 'BRL', method: 'pix', reference })

    const { id, pix_code } = PixResponseSchema.parse(data)
    return { gateway_id: id, pix_code }
  } catch (error) {
    throw gatewayError(error, 'Não foi possível iniciar o pagamento. Tente novamente.')
  }
}

export async function sendPaymentAction(gatewayId: string, action: 'approve' | 'decline' | 'cancel') {
  try {
    await post(`/payments/${encodeURIComponent(gatewayId)}/${action}`)
  } catch (error) {
    throw gatewayError(error, 'Não foi possível atualizar o pagamento no gateway.')
  }
}
