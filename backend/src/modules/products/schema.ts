import { z } from 'zod'

export const ProductParamsSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/, 'Slug inválido.'),
})
