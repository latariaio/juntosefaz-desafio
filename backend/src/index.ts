import { env } from './config/env.js'
import { app } from './server.js'

app.listen(env.PORT, () => console.log(`API em http://localhost:${env.PORT}`))
