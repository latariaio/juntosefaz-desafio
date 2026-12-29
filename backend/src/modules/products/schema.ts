import { z } from 'zod'
import { text } from '../../utils/text.js'

export const ProductFiltersSchema = z.object({
  search: text('Busca inválida.').trim().max(100, 'Busca muito longa.').default(''),
  category: text('Categoria inválida.').trim().max(50, 'Categoria inválida.').default(''),
})

export type ProductFiltersDTO = z.infer<typeof ProductFiltersSchema>

export const ProductParamsSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/, 'Slug inválido.'),
})
