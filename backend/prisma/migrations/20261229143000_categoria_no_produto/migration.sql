-- AlterTable
ALTER TABLE "products" ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'Outros';

-- produtos do seed que já existiam no banco
UPDATE "products" SET "category" = 'E-books' WHERE "slug" IN ('ebook-node', 'ebook-typescript', 'ebook-docker', 'ebook-seguranca-api');
UPDATE "products" SET "category" = 'Cursos' WHERE "slug" IN ('curso-sql', 'curso-git', 'curso-vue', 'curso-testes');
UPDATE "products" SET "category" = 'Templates' WHERE "slug" IN ('templates-ui', 'template-landing');
UPDATE "products" SET "category" = 'Recursos' WHERE "slug" IN ('pacote-icones', 'planilha-financeira');
