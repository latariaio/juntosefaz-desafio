import { HttpError } from '../../utils/errors/HttpError.js'
import * as productService from '../products/service.js'
import * as repository from './repository.js'
import type { CreateOrderDTO } from './schema.js'

export async function create({ product_slug, ...customer }: CreateOrderDTO) {
  const product = await productService.findBySlug(product_slug)

  // o valor sempre vem do banco, nunca do cliente
  return repository.createOrder({ ...customer, product_id: product.id, total_cents: product.price_cents })
}

export async function findById(id: string) {
  const order = await repository.findOrderById(id)
  if (!order) throw new HttpError(404, 'Pedido não encontrado.')

  return order
}
