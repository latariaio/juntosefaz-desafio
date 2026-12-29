import cors from 'cors'
import express from 'express'
import morgan from 'morgan'
import { env } from './config/env.js'
import { errorHandler } from './middlewares/errorHandler.js'
import apiRouter from './routes/api.routes.js'

export const app = express()

app.use(cors({ origin: env.CORS_ORIGIN }))
if (env.NODE_ENV !== 'test') app.use(morgan('dev'))
app.use(express.json({ limit: '32kb' }))

app.use('/api', apiRouter)

app.use((_req, res) => {
  res.status(404).json({ status: 404, message: 'Rota não encontrada.' })
})

// sempre por último, para receber os erros das rotas
app.use(errorHandler)
