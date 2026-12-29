import { rateLimit } from 'express-rate-limit'
import { env } from '../config/env.js'

// limite por IP, por minuto. Guardado em memória: vale para uma instância da API
const limiter = (limit: number) =>
  rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { status: 429, message: 'Muitas requisições. Aguarde um minuto.' },
    skip: () => env.NODE_ENV === 'test',
  })

// geral: folgado, porque a loja consulta o pedido a cada poucos segundos
export const apiLimiter = limiter(300)

// criação de pedidos e de pagamentos (esta chama o gateway)
export const createLimiter = limiter(30)
