import 'dotenv/config'

// variável obrigatória: a API não sobe sem ela, em vez de usar um valor padrão inseguro
function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`)
  return value
}

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: Number(process.env.PORT ?? 3000),
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  DATABASE_URL: required('DATABASE_URL'),
  GATEWAY_URL: process.env.GATEWAY_URL ?? 'https://www.juntosefaz.com.br/gateway/api/v1',
  TOKEN_GATEWAY: required('TOKEN_GATEWAY'),
  WEBHOOK_SECRET: required('WEBHOOK_SECRET'),
}
