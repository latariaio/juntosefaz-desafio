import { prisma } from './prisma.js'

export const products = [
  { slug: 'ebook-node', name: 'E-book: APIs com Node.js', description: 'Guia prático de APIs REST com Express.', price_cents: 3990, category: 'E-books' },
  { slug: 'curso-sql', name: 'Curso: SQL na prática', description: 'Modelagem e consultas com PostgreSQL.', price_cents: 8990, category: 'Cursos' },
  { slug: 'templates-ui', name: 'Pacote de templates de interface', description: 'Telas prontas para loja e checkout.', price_cents: 5990, category: 'Templates' },
  { slug: 'ebook-typescript', name: 'E-book: TypeScript sem mistério', description: 'Tipos, generics e boas práticas com exemplos curtos.', price_cents: 3490, category: 'E-books' },
  { slug: 'ebook-docker', name: 'E-book: Docker para desenvolvedores', description: 'Imagens, volumes e Docker Compose no dia a dia.', price_cents: 2990, category: 'E-books' },
  { slug: 'ebook-seguranca-api', name: 'E-book: Segurança em APIs', description: 'Validação, autenticação e proteção de dados.', price_cents: 4490, category: 'E-books' },
  { slug: 'curso-git', name: 'Curso: Git e GitHub', description: 'Commits, branches e trabalho em equipe.', price_cents: 4990, category: 'Cursos' },
  { slug: 'curso-vue', name: 'Curso: Vue 3 do zero', description: 'Composition API, rotas e consumo de APIs.', price_cents: 12990, category: 'Cursos' },
  { slug: 'curso-testes', name: 'Curso: Testes automatizados', description: 'Testes unitários e de integração com Vitest.', price_cents: 9990, category: 'Cursos' },
  { slug: 'template-landing', name: 'Template de landing page', description: 'Página de vendas responsiva, pronta para editar.', price_cents: 6990, category: 'Templates' },
  { slug: 'pacote-icones', name: 'Pacote de ícones', description: '300 ícones em SVG para interfaces web.', price_cents: 1990, category: 'Recursos' },
  { slug: 'planilha-financeira', name: 'Planilha de controle financeiro', description: 'Receitas, despesas e metas em um só lugar.', price_cents: 2490, category: 'Recursos' },
]

// só cria o que falta (pelo slug): não duplica, não apaga e não desfaz edições
export async function seedProducts() {
  const { count } = await prisma.products.createMany({ data: products, skipDuplicates: true })

  return count
}
