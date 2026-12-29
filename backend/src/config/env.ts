import 'dotenv/config'

// variável obrigatória: a API não sobe sem ela, em vez de usar um valor padrão inseguro
function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`)
  return value
}

// um segredo conhecido ou curto deixaria qualquer pessoa assinar um "pagamento aprovado"
function secret(name: string): string {
  const value = required(name)
  if (value.length < 32) throw new Error(`${name} precisa ter pelo menos 32 caracteres (gere com: openssl rand -hex 32)`)
  return value
}

const PORT = Number(process.env.PORT ?? 3000)

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT,
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  DATABASE_URL: required('DATABASE_URL'),
  GATEWAY_URL: process.env.GATEWAY_URL ?? 'https://www.juntosefaz.com.br/gateway/api/v1',
  TOKEN_GATEWAY: required('TOKEN_GATEWAY'),
  WEBHOOK_SECRET: secret('WEBHOOK_SECRET'),
  // nome do proxy à frente da API (o nginx da loja no Docker). Vazio: não há proxy
  PROXY_HOST: process.env.PROXY_HOST,
  // desligado por padrão: quem pode chamar o simulador consegue aprovar pagamentos
  ENABLE_SIMULATOR: process.env.ENABLE_SIMULATOR === 'true',
  WEBHOOK_URL: process.env.WEBHOOK_URL ?? `http://127.0.0.1:${PORT}/api/webhooks/gateway`,
}
