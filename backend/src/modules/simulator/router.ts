import { Router } from 'express'
import { env } from '../../config/env.js'
import { HttpError } from '../../utils/errors/HttpError.js'
import { simulatePayment } from './controller.js'

const router = Router()

// só existe quando ENABLE_SIMULATOR=true (desenvolvimento e demonstração)
router.use((_req, _res, next) => {
  if (!env.ENABLE_SIMULATOR) throw new HttpError(404, 'Rota não encontrada.')
  next()
})

router.post('/payments/:id', simulatePayment)

export default router
