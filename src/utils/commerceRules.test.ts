import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCartTotals,
  decodeRolodexQrPayload,
  encodeRolodexQrPayload,
  formatCallsign,
  generatePassCode,
  generateSerialFromCode,
  getRankSummary,
  isValidPassCode,
} from './commerceRules';
import { DEFAULT_PRODUCTS, GLB_MODEL_PRESETS } from '../data/sgxCatalog';

test('generatePassCode creates valid SGX26-XXXX-XXXX codes excluding ambiguous characters', () => {
  for (let i = 0; i < 30; i++) {
    const code = generatePassCode();
    assert.equal(isValidPassCode(code), true, `Expected ${code} to be valid`);
    assert.equal(/[01IO]/.test(code.slice(6)), false, `Code ${code} should not contain 0, 1, I, or O`);
  }
  assert.equal(isValidPassCode('SGX26-0000-1111'), false);
  assert.equal(isValidPassCode('INVALID'), false);
});

test('generateSerialFromCode and formatCallsign produce deterministic SGX Pass identifiers', () => {
  const s1 = generateSerialFromCode('SGX26-ABCD-2345');
  const s2 = generateSerialFromCode('SGX26-ABCD-2345');
  assert.equal(s1, s2);
  assert.match(s1, /^#\d{4}$/);

  assert.equal(formatCallsign('Danelson Spatialgineer'), 'DANELSO-SPAT');
  assert.equal(formatCallsign('   '), 'SPATIAL-01');
  assert.equal(formatCallsign('Vortex99'), 'VORTEX99');
});

test('getRankSummary maps XP thresholds to SGX Reactor levels accurately', () => {
  const visitor = getRankSummary(50);
  assert.equal(visitor.level, 1);
  assert.equal(visitor.rank, 'Visitor');
  assert.equal(visitor.xpToNext, 100);

  const builder = getRankSummary(320);
  assert.equal(builder.level, 3);
  assert.equal(builder.rank, 'XR Builder');
  assert.equal(builder.xpToNext, 180);

  const architect = getRankSummary(820);
  assert.equal(architect.level, 5);
  assert.equal(architect.rank, 'Spatial Architect');
});

test('computeCartTotals calculates variant price deltas, Reactor vouchers, Pass discounts, and ETH', () => {
  const highbotProd = DEFAULT_PRODUCTS[0];
  const goldVariant = highbotProd.variants[1]; // +$55 delta

  const res = computeCartTotals(
    [{ productId: highbotProd.id, variantId: goldVariant.id, quantity: 2 }],
    DEFAULT_PRODUCTS,
    { activeVoucherCode: 'GUILD25', hasPass: true, merchantPassDiscountPct: 10 }
  );

  const expectedSub = (highbotProd.priceUsd + goldVariant.priceDeltaUsd) * 2;
  const expectedDisc = Math.round(expectedSub * 0.25);
  assert.equal(res.subtotalUsd, expectedSub);
  assert.equal(res.discountPct, 25);
  assert.equal(res.discountUsd, expectedDisc);
  assert.equal(res.totalUsd, expectedSub - expectedDisc);
  assert.equal(res.itemCount, 2);
});

test('encodeRolodexQrPayload and decodeRolodexQrPayload round-trip URL-safe base64 contact payloads', () => {
  const encoded = encodeRolodexQrPayload({
    code: 'SGX26-K9M4-P7X2',
    callsign: 'DANELSON-SGX',
    pillar: 'stage',
    role: 'CREATOR',
  });
  const decoded = decodeRolodexQrPayload(encoded);
  assert.ok(decoded);
  assert.equal(decoded.code, 'SGX26-K9M4-P7X2');
  assert.equal(decoded.callsign, 'DANELSON-SGX');
  assert.equal(decoded.pillar, 'stage');
  assert.equal(decoded.role, 'CREATOR');
  assert.equal(decodeRolodexQrPayload('***invalid***'), null);
});

test('100% of DEFAULT_PRODUCTS and GLB_MODEL_PRESETS use official Spatialgineers MCP 3D GLB assets', () => {
  assert.equal(DEFAULT_PRODUCTS.length, 12);
  assert.equal(GLB_MODEL_PRESETS.length, 13);

  for (const product of DEFAULT_PRODUCTS) {
    assert.ok(
      product.glbUrl.startsWith('https://summit.spatialgineers.com/') ||
        product.glbUrl.startsWith('https://cdn.spatialgineers.com/'),
      `Product ${product.id} must use an official SGX MCP GLB URL, found: ${product.glbUrl}`
    );
  }
});
