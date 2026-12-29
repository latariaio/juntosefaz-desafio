import { z } from 'zod'

// campos fora daqui (preço, status) são descartados pelo Zod
export const CreateOrderSchema = z.object({
  product_slug: z.string('Informe o produto.').regex(/^[a-z0-9-]+$/, 'Produto inválido.'),
  customer_name: z
    .string('Informe o nome.')
    .trim()
    .min(3, 'Informe o nome completo.')
    .max(100, 'Nome muito longo.'),
  customer_email: z.string('Informe o e-mail.').trim().toLowerCase().pipe(z.email('E-mail inválido.').max(254)),
})

export type CreateOrderDTO = z.infer<typeof CreateOrderSchema>

export const OrderParamsSchema = z.object({
  id: z.string().max(40, 'Pedido inválido.'),
})
