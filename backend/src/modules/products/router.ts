import { Router } from 'express'
import { listProducts, showProduct } from './controller.js'

const router = Router()

router.get('/', listProducts)
router.get('/:slug', showProduct)

export default router
