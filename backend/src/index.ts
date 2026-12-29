import { env } from './config/env.js'
import { app } from './server.js'

app.listen(env.PORT, (error) => {
  // porta ocupada, por exemplo: avisa e sai com erro em vez de fingir que subiu
  if (error) {
    console.error(`Não foi possível iniciar a API: ${error.message}`)
    process.exit(1)
  }

  console.log(`API em http://localhost:${env.PORT}`)
})
