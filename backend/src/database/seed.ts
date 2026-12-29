import { prisma } from './prisma.js'
import { seedProducts } from './seedProducts.js'

const created = await seedProducts()

console.log(`Seed: ${created} produtos criados`)
await prisma.$disconnect()
