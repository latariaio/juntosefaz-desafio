import { Router } from 'express'
import { createLimiter } from '../../middlewares/rateLimit.js'
import { createOrder, showOrder } from './controller.js'

const router = Router()

router.post('/', createLimiter, createOrder)
router.get('/:id', showOrder)

export default router
