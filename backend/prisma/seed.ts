import { prisma } from '../src/database/prisma.js'

const products = [
  { slug: 'ebook-node', name: 'E-book: APIs com Node.js', description: 'Guia prático de APIs REST com Express.', price_cents: 3990 },
  { slug: 'curso-sql', name: 'Curso: SQL na prática', description: 'Modelagem e consultas com PostgreSQL.', price_cents: 8990 },
  { slug: 'templates-ui', name: 'Pacote de templates de interface', description: 'Telas prontas para loja e checkout.', price_cents: 5990 },
]

// upsert: rodar o seed de novo não duplica os produtos
for (const product of products) {
  await prisma.products.upsert({ where: { slug: product.slug }, update: product, create: product })
}

console.log(`${products.length} produtos cadastrados`)
await prisma.$disconnect()
