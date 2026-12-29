import { Router } from 'express'
import { receiveGatewayEvent } from './controller.js'
import { verifySignature } from './signature.middleware.js'

const router = Router()

router.post('/gateway', verifySignature, receiveGatewayEvent)

export default router
