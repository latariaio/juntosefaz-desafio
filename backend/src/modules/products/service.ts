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
