import { z } from 'zod'

// o PostgreSQL não aceita o caractere nulo em texto: melhor recusar na validação
export const text = (message?: string) => z.string(message).regex(/^[^\u0000]*$/, 'Caractere inválido.')
