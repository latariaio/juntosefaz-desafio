import { z } from 'zod'
import { env } from '../config/env.js'
import { HttpError } from '../utils/errors/HttpError.js'

const PixResponseSchema = z.object({ id: z.string(), pix_code: z.string() })

// documentação: https://www.juntosefaz.com.br/gateway/docs
export async function createPixPayment({ amount_cents, reference }: { amount_cents: number; reference: string }) {
  try {
    const response = await fetch(`${env.GATEWAY_URL}/payments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.TOKEN_GATEWAY}`, 'Content-Type': 'application/json' },
      // o gateway recebe o valor em reais
      body: JSON.stringify({ amount: amount_cents / 100, currency: 'BRL', method: 'pix', reference }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error(`Gateway respondeu HTTP ${response.status}`)

    const { id, pix_code } = PixResponseSchema.parse(await response.json())
    return { gateway_id: id, pix_code }
  } catch (error) {
    // o detalhe fica no log; o cliente recebe uma mensagem genérica
    console.error('Falha ao criar pagamento no gateway:', error instanceof Error ? error.message : error)
    throw new HttpError(502, 'Não foi possível iniciar o pagamento. Tente novamente.')
  }
}
