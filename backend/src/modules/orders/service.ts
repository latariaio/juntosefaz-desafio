import { HttpError } from '../../utils/errors/HttpError.js'
import * as productService from '../products/service.js'
import * as repository from './repository.js'
import type { CreateOrderDTO } from './schema.js'

export async function create({ product_slugs, ...customer }: CreateOrderDTO) {
  const products = await productService.findManyBySlugs(product_slugs)

  // os valores sempre vêm do banco, nunca do cliente
  const items = products.map((product) => ({ product_id: product.id, price_cents: product.price_cents }))
  const total_cents = items.reduce((total, item) => total + item.price_cents, 0)

  return toResponse(await repository.createOrder({ ...customer, total_cents }, items))
}

export async function findById(id: string) {
  const order = await repository.findOrderById(id)
  if (!order) throw new HttpError(404, 'Pedido não encontrado.')

  return toResponse(order)
}

type Order = Awaited<ReturnType<typeof repository.createOrder>>

function toResponse({ items, ...order }: Order) {
  return {
    ...order,
    items: items.map(({ price_cents, product }) => ({ slug: product.slug, name: product.name, price_cents })),
  }
}
