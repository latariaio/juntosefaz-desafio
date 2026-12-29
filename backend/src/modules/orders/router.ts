import { Router } from 'express'
import { createOrder, showOrder } from './controller.js'

const router = Router()

router.post('/', createOrder)
router.get('/:id', showOrder)

export default router
