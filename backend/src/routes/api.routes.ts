import { Router } from 'express'
import { prisma } from '../database/prisma.js'
import orderRoutes from '../modules/orders/router.js'
import paymentRoutes from '../modules/payments/router.js'
import productRoutes from '../modules/products/router.js'
import simulatorRoutes from '../modules/simulator/router.js'
import webhookRoutes from '../modules/webhooks/router.js'

const apiRouter = Router()

// confirma que a API e o banco estão respondendo
apiRouter.get('/health', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`
  res.json({ data: { status: 'ok' } })
})

apiRouter.use('/products', productRoutes)
apiRouter.use('/orders', orderRoutes)
apiRouter.use('/payments', paymentRoutes)
apiRouter.use('/webhooks', webhookRoutes)
apiRouter.use('/simulator', simulatorRoutes)

export default apiRouter
