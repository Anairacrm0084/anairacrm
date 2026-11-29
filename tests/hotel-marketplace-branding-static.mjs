import fs from 'node:fs';
import assert from 'node:assert/strict';

const settings = fs.readFileSync('app/super-admin/hotel-marketplace-settings/page.jsx', 'utf8');
const marketplace = fs.readFileSync('app/anaira/hotels/page.jsx', 'utf8');
const migration = fs.readFileSync('supabase/migrations/20261129160000_hotel_marketplace_brand_logos.sql', 'utf8');
const workflow = fs.readFileSync('.github/workflows/supabase-migrations.yml', 'utf8');

for (const key of ['hotel_home_header_logo', 'hotel_home_footer_logo']) {
  assert.ok(settings.includes(key), `Settings page missing ${key}`);
  assert.ok(marketplace.includes(key), `Marketplace page missing ${key}`);
  assert.ok(migration.includes(key), `Public read policy missing ${key}`);
}
assert.ok(settings.includes('MarketplaceImageUpload'), 'Logo upload control missing');
assert.ok(marketplace.includes('anaira-stays-custom-logo'), 'Header logo rendering missing');
assert.ok(marketplace.includes('hotel-pro-footer-logo'), 'Footer logo rendering missing');
assert.ok(workflow.includes('supabase db push'), 'Automatic migration workflow missing');
console.log('Hotel marketplace header/footer branding checks: PASS');
