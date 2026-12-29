import { z } from 'zod'
import { text } from '../../utils/text.js'

// campos fora daqui (preço, status) são descartados pelo Zod
export const CreateOrderSchema = z.object({
  product_slugs: z
    .array(z.string().regex(/^[a-z0-9-]+$/, 'Produto inválido.'), 'Informe os produtos.')
    .min(1, 'Escolha pelo menos um produto.')
    .max(20, 'Produtos demais.')
    // produto digital: uma unidade de cada
    .refine((slugs) => new Set(slugs).size === slugs.length, 'Produto repetido.'),
  customer_name: text('Informe o nome.')
    .trim()
    .min(3, 'Informe o nome completo.')
    .max(100, 'Nome muito longo.'),
  customer_email: z.string('Informe o e-mail.').trim().toLowerCase().pipe(z.email('E-mail inválido.').max(254)),
})

export type CreateOrderDTO = z.infer<typeof CreateOrderSchema>

export const OrderParamsSchema = z.object({
  id: text().max(40, 'Pedido inválido.'),
})
