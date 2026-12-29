import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import swaggerUi from 'swagger-ui-express'
import { env } from './config/env.js'
import { openapi } from './docs/openapi.js'
import { errorHandler } from './middlewares/errorHandler.js'
import { apiLimiter } from './middlewares/rateLimit.js'
import apiRouter from './routes/api.routes.js'

export const app = express()

// cabeçalhos de segurança. O HTTPS é do proxy, então não forçamos a troca de http para https
app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }))
app.use(cors({ origin: env.CORS_ORIGIN }))
if (env.NODE_ENV !== 'test') app.use(morgan('dev'))
// guarda o corpo original, necessário para conferir a assinatura do webhook
app.use(express.json({ limit: '32kb', verify: (req, _res, body) => void ((req as express.Request).rawBody = body) }))

// documentação da API
app.get('/api/docs.json', (_req, res) => void res.json(openapi))
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi))

app.use('/api', apiLimiter, apiRouter)

app.use((_req, res) => {
  res.status(404).json({ status: 404, message: 'Rota não encontrada.' })
})

// sempre por último, para receber os erros das rotas
app.use(errorHandler)
