/**
 * One-off clean-up for databases that already contain state-specific loan products (e.g. US_CA_PERSONAL) or country products limited to some states.
 * Makes every product country-wide and sets the personal-loan minimum.
 *
 *   cd apps/api
 *   npx ts-node --transpile-only prisma/make-country-wide.ts                  # preview only, changes nothing
 *   npx ts-node --transpile-only prisma/make-country-wide.ts --apply          # do it
 *   npx ts-node --transpile-only prisma/make-country-wide.ts --apply --personal-min-usd=10
 *
 * What --apply does
 *  1. State-specific products (code like US_CA_PERSONAL): deleted if nobody has applied for / borrowed on them, otherwise RETIRED (hidden, history kept).
 *  2. Every other product: any `regions` limit is removed from all of its versions and its markets become country-wide.
 *  3. Personal loans in USD get the minimum set by --personal-min-usd (default 10) on every non-retired version and on the product row.
 *  Then run:  npx ts-node --transpile-only prisma/seed-products.ts --countries=US --activate   (creates anything still missing, e.g. a USA personal loan)
 *  and press "Publish loan products" for the country in Admin → Countries & compliance if some are still drafts.
 *
 * Note: versions are normally immutable. This script edits them in place on purpose (to remove a state limit / fix the minimum); each change is logged below.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const arg = (n: string) => process.argv.find((a) => a === `--${n}` || a.startsWith(`--${n}=`));
const APPLY = !!arg('apply');
const MIN_USD = Number(arg('personal-min-usd')?.split('=')[1] ?? 10);

async function main() {
  console.log(APPLY ? 'APPLYING changes' : 'PREVIEW only (add --apply to make the changes)');
  const products = await prisma.loanProduct.findMany({ include: { versions: true, countries: true } });
  const variantRe = /^[A-Z]{2}_([A-Z0-9]{2,3})_(PERSONAL|BUSINESS|MORTGAGE|ASSET_BACKED|EDUCATION|INSTITUTIONAL)$/;
  let deleted = 0, retired = 0, widened = 0, minFixed = 0;
  for (const p of products) {
    const m = variantRe.exec(p.code);
    const cfgs = p.versions.map((v) => ({ v, cfg: v.config as any }));
    const limited = cfgs.some(({ cfg }) => Object.values(cfg.regions ?? {}).some((a: any) => a?.length));
    const isVariant = !!m && cfgs.some(({ cfg }) => (cfg.regions?.[cfg.countries?.[0]] ?? []).includes(m[1]));
    if (isVariant) {
      const [apps, loans] = await Promise.all([prisma.application.count({ where: { productId: p.id } }), prisma.loan.count({ where: { productId: p.id } })]);
      if (!apps && !loans) { console.log(`DELETE  ${p.code} (state-specific, unused)`); if (APPLY) await prisma.$transaction([prisma.pricingPolicy.deleteMany({ where: { productId: p.id } }), prisma.productCountry.deleteMany({ where: { productId: p.id } }), prisma.productVersion.deleteMany({ where: { productId: p.id } }), prisma.loanProduct.delete({ where: { id: p.id } })]); deleted++; }
      else { console.log(`RETIRE  ${p.code} (state-specific, ${apps} application(s), ${loans} loan(s))`); if (APPLY) await prisma.loanProduct.update({ where: { id: p.id }, data: { status: 'RETIRED' } }); retired++; }
      continue;
    }
    if (limited || p.countries.some((c) => c.region !== '*')) {
      console.log(`WIDEN   ${p.code} -> whole country`);
      if (APPLY) {
        for (const { v, cfg } of cfgs) { if (!cfg.regions) continue; const { regions: _r, ...rest } = cfg; await prisma.productVersion.update({ where: { id: v.id }, data: { config: rest } }); }
        const anyEnabled = p.countries.some((c) => c.enabled);
        const countries = [...new Set(p.countries.map((c) => c.country))];
        await prisma.productCountry.deleteMany({ where: { productId: p.id } });
        for (const country of countries) await prisma.productCountry.create({ data: { productId: p.id, country, region: '*', enabled: anyEnabled } });
      }
      widened++;
    }
    if (p.category === 'PERSONAL' && p.currency === 'USD' && p.status !== 'RETIRED') {
      const target = MIN_USD * 100;
      for (const { v, cfg } of cfgs) {
        if (v.status === 'RETIRED' || cfg.minAmountMinor === target) continue;
        console.log(`MIN     ${p.code} v${v.version}: ${cfg.minAmountMinor / 100} -> ${MIN_USD} USD`);
        if (APPLY) await prisma.productVersion.update({ where: { id: v.id }, data: { config: { ...cfg, minAmountMinor: target } } });
        minFixed++;
      }
      if (APPLY && Number(p.minAmountMinor) !== target) await prisma.loanProduct.update({ where: { id: p.id }, data: { minAmountMinor: BigInt(target) } });
    }
  }
  console.log(`\n${deleted} deleted, ${retired} retired, ${widened} made country-wide, ${minFixed} personal-loan minimums set.`);
  if (!APPLY) console.log('Nothing was changed. Re-run with --apply.');
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());