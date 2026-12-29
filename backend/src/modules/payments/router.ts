import { Router } from 'express'
import { createPayment, showPayment } from './controller.js'

const router = Router()

router.post('/', createPayment)
router.get('/:id', showPayment)

export default router
