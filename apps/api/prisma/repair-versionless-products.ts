/**
 * Finds loan products that have NO saved version (they show "vundefined" in Admin and never appear on the website, because the website only
 * lists a product that has an ACTIVE version). Products nobody has used are deleted so that seed-products can recreate them properly.
 *
 *   cd apps/api
 *   npx ts-node --transpile-only prisma/repair-versionless-products.ts            # preview only, changes nothing
 *   npx ts-node --transpile-only prisma/repair-versionless-products.ts --apply    # delete the unused version-less products
 *   npx ts-node --transpile-only prisma/seed-products.ts --activate               # recreate them (existing codes are skipped)
 *
 * Products that already have applications or loans are never deleted; they are listed so you can fix them by editing them in Admin.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const APPLY = process.argv.includes('--apply');

async function main() {
  const products = await prisma.loanProduct.findMany({ where: { versions: { none: {} } }, select: { id: true, code: true, category: true, status: true } });
  if (!products.length) { console.log('Every product has at least one version. Nothing to repair.'); return; }
  let removed = 0, kept = 0;
  for (const p of products) {
    const [apps, loans] = await Promise.all([prisma.application.count({ where: { productId: p.id } }), prisma.loan.count({ where: { productId: p.id } })]);
    if (apps || loans) { kept++; console.log(`KEEP    ${p.code} (${apps} applications, ${loans} loans) - edit it in Admin and save to create its version`); continue; }
    console.log(`${APPLY ? 'DELETE ' : 'WOULD DELETE'} ${p.code} (${p.category}, ${p.status}, unused)`);
    if (APPLY) { await prisma.$transaction([prisma.pricingPolicy.deleteMany({ where: { productId: p.id } }), prisma.productCountry.deleteMany({ where: { productId: p.id } }), prisma.loanProduct.delete({ where: { id: p.id } })]); removed++; }
  }
  console.log(`\n${APPLY ? `Deleted ${removed}` : 'Preview only'}; kept ${kept}. ${APPLY ? 'Now run: npx ts-node --transpile-only prisma/seed-products.ts --activate' : 'Re-run with --apply to delete.'}`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());