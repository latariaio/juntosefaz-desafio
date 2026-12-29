import { Router } from 'express'
import { createLimiter } from '../../middlewares/rateLimit.js'
import { createPayment, showPayment } from './controller.js'

const router = Router()

router.post('/', createLimiter, createPayment)
router.get('/:id', showPayment)

export default router
