import { lookup } from 'node:dns/promises'
import type { Request } from 'express'
import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import { env } from '../config/env.js'

// atrás do nginx da loja, o IP do visitante chega em X-Real-IP. O cabeçalho só vale
// quando quem chamou a API foi o próprio proxy: numa chamada direta ele poderia ser inventado
async function clientIp(req: Request) {
  const peer = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '')
  const realIp = req.get('x-real-ip')
  if (!env.PROXY_HOST || !realIp) return peer

  const proxy = await lookup(env.PROXY_HOST, { all: true }).catch(() => [])
  return proxy.some(({ address }) => address === peer) ? realIp : peer
}

// limite por IP, por minuto. Guardado em memória: vale para uma instância da API
const limiter = (limit: number) =>
  rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { status: 429, message: 'Muitas requisições. Aguarde um minuto.' },
    keyGenerator: async (req) => ipKeyGenerator(await clientIp(req)),
    // a checagem de saúde fica de fora: monitoramento não pode receber 429
    skip: (req) => env.NODE_ENV === 'test' || req.path === '/health',
  })

// geral: folgado, porque a loja consulta o pedido a cada poucos segundos
export const apiLimiter = limiter(300)

// criação de pedidos e de pagamentos (esta chama o gateway)
export const createLimiter = limiter(30)
