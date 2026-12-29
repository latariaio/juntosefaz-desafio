import { Router } from 'express'
import { prisma } from '../database/prisma.js'
import productRoutes from '../modules/products/router.js'

const apiRouter = Router()

// confirma que a API e o banco estão respondendo
apiRouter.get('/health', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`
  res.json({ data: { status: 'ok' } })
})

apiRouter.use('/products', productRoutes)

export default apiRouter
