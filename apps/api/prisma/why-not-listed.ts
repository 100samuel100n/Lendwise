/**
 * Explains, product by product, why a loan is (not) shown on the website for a country. Read-only.
 *
 *   cd apps/api
 *   npx ts-node --transpile-only prisma/why-not-listed.ts --country=LU --category=PERSONAL
 *   (omit --category to check every category; use `railway run` in front to point at production)
 *
 * The website lists a product only when ALL of these are true:
 *   1. the product status is ACTIVE
 *   2. it has a version whose status is ACTIVE
 *   3. that version's countries include the visitor's country
 *   4. the country has a compliance profile for the product's category with status ACTIVE (or RESTRICTED) and a licence that has not expired
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];

async function main() {
  const country = (arg('country') ?? '').toUpperCase(); const category = arg('category')?.toUpperCase();
  if (!country) { console.log('Usage: --country=LU [--category=PERSONAL]'); return; }
  const products = await prisma.loanProduct.findMany({ where: category ? { category: category as any } : {}, include: { versions: { orderBy: { version: 'desc' } } }, orderBy: { code: 'asc' } });
  const profiles = await prisma.complianceProfile.findMany({ where: { country } });
  console.log(`\nCompliance profiles for ${country}:`);
  if (!profiles.length) console.log('  (none) - no category can be sold here until a profile is saved AND activated');
  for (const p of profiles) { const perm = p.lendingPermission as any; const expired = perm?.validTo && new Date(perm.validTo) < new Date(); console.log(`  ${String(p.productCategory).padEnd(14)} ${String(p.status).padEnd(10)} ${p.region ? `region ${p.region} ` : ''}${expired ? 'LICENCE EXPIRED' : ''}`); }
  console.log(`\nProducts${category ? ` (${category})` : ''}:`);
  let shown = 0;
  for (const p of products) {
    const reasons: string[] = [];
    if (p.status !== 'ACTIVE') reasons.push(`product status is ${p.status} (must be ACTIVE) - publish/activate it in Admin -> Products`);
    const active = p.versions.find((v) => v.status === 'ACTIVE');
    if (!p.versions.length) reasons.push('has NO versions - edit it in Admin and save, or run repair-versionless-products + seed-products');
    else if (!active) reasons.push(`no ACTIVE version (latest is v${p.versions[0].version} ${p.versions[0].status}) - approve/publish it`);
    if (active && !((active.config as any)?.countries ?? []).includes(country)) reasons.push(`active version is not sold in ${country} (countries: ${((active.config as any)?.countries ?? []).join(', ') || 'none'}) - add ${country} in the product's countries and publish`);
    const prof = profiles.find((x) => x.productCategory === p.category && ['ACTIVE', 'RESTRICTED'].includes(String(x.status)) && !((x.lendingPermission as any)?.validTo && new Date((x.lendingPermission as any).validTo) < new Date()));
    if (!prof) reasons.push(`no ACTIVE ${p.category} compliance profile for ${country} - save it and activate it in Admin -> Countries & compliance`);
    if (!reasons.length) { shown++; console.log(`  OK    ${p.code} is listed`); } else { console.log(`  HIDDEN ${p.code}`); reasons.forEach((r) => console.log(`         - ${r}`)); }
  }
  console.log(`\n${shown} of ${products.length} product(s) are listed for ${country}.`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());