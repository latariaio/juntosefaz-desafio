import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import { HttpError } from '../utils/errors/HttpError.js'

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  // erros de validação do Zod
  if (err instanceof ZodError) {
    return res.status(400).json({
      status: 400,
      message: 'Dados inválidos.',
      errors: err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
    })
  }

  if (err instanceof HttpError) {
    return res.status(err.status).json({ status: err.status, message: err.message })
  }

  // fila do banco cheia (P2028): é temporário, o cliente pode tentar de novo
  if ((err as { code?: string }).code === 'P2028') {
    res.set('Retry-After', '2')
    return res.status(503).json({ status: 503, message: 'Serviço ocupado. Tente novamente.' })
  }

  // erros do próprio Express, como JSON inválido (400) ou corpo grande demais (413)
  const status = (err as { status?: number }).status
  if (status && status >= 400 && status < 500) {
    return res.status(status).json({ status, message: 'Requisição inválida.' })
  }

  // erro inesperado: fica no log do servidor e não vai para o cliente
  console.error(err)
  return res.status(500).json({ status: 500, message: 'Erro interno. Tente novamente mais tarde.' })
}
