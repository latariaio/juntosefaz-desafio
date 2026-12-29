import { HttpError } from '../../utils/errors/HttpError.js'
import * as repository from './repository.js'
import type { ProductFiltersDTO } from './schema.js'

const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

// o catálogo é pequeno: a busca sem acento é feita aqui, sem extensão no banco
export async function list({ search, category }: ProductFiltersDTO) {
  const products = await repository.findActiveProducts(category || undefined)
  const term = normalize(search)

  return products.filter((p) => normalize(`${p.name} ${p.description}`).includes(term))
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
