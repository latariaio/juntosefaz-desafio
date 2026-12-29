import { HttpError } from '../../utils/errors/HttpError.js'
import * as repository from './repository.js'

export function listAll() {
  return repository.findActiveProducts()
}

export async function findBySlug(slug: string) {
  const product = await repository.findActiveProductBySlug(slug)
  if (!product) throw new HttpError(404, 'Produto não encontrado.')

  return product
}

// todos precisam existir e estar ativos
export async function findManyBySlugs(slugs: string[]) {
  const products = await repository.findActiveProductsBySlugs(slugs)
  if (products.length !== slugs.length) throw new HttpError(404, 'Produto não encontrado.')

  return products
}
