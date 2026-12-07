import { CartItem, PillarKey, SgxRole, SpatialProduct } from '../types/sgx';
import { calculateRank, XP_VOUCHERS } from '../data/sgxCatalog';

const PASS_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generatePassCode(randomFn: () => number = Math.random): string {
  const seg = () =>
    Array.from({ length: 4 }, () =>
      PASS_CHARS[Math.floor(randomFn() * PASS_CHARS.length)]
    ).join('');
  return `SGX26-${seg()}-${seg()}`;
}

export function isValidPassCode(code: string): boolean {
  return /^SGX26-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(code.trim().toUpperCase());
}

export function generateSerialFromCode(code: string): string {
  let hash = 0;
  for (let i = 0; i < code.length; i++) {
    hash = (hash * 31 + code.charCodeAt(i)) % 9000;
  }
  return `#${String(1000 + Math.abs(hash)).padStart(4, '0')}`;
}

export function formatCallsign(name: string): string {
  const clean = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (clean.length === 0) return 'SPATIAL-01';
  if (clean.length === 1) return clean[0].slice(0, 12);
  return `${clean[0].slice(0, 7)}-${clean[1].slice(0, 4)}`;
}

export function computeCartTotals(
  cart: CartItem[],
  products: SpatialProduct[],
  options: {
    activeVoucherCode?: string | null;
    hasPass?: boolean;
    merchantPassDiscountPct?: number;
  } = {}
): {
  subtotalUsd: number;
  discountPct: number;
  discountUsd: number;
  totalUsd: number;
  totalEth: number;
  itemCount: number;
  appliedDiscountLabel: string | null;
} {
  let subtotalUsd = 0;
  let itemCount = 0;

  for (const item of cart) {
    const prod = products.find((p) => p.id === item.productId);
    if (!prod || item.quantity <= 0) continue;
    const variant = prod.variants.find((v) => v.id === item.variantId) || prod.variants[0];
    const unit = prod.priceUsd + (variant?.priceDeltaUsd || 0);
    subtotalUsd += unit * item.quantity;
    itemCount += item.quantity;
  }

  const activeVoucher =
    XP_VOUCHERS.find((v) => v.code === options.activeVoucherCode) || null;
  const passDiscountPct = options.merchantPassDiscountPct ?? 0;

  let discountPct = 0;
  let appliedDiscountLabel: string | null = null;

  if (activeVoucher) {
    discountPct = activeVoucher.discountPct;
    appliedDiscountLabel = `Reactor Voucher ${activeVoucher.code} (-${activeVoucher.discountPct}%)`;
  } else if (options.hasPass && passDiscountPct > 0) {
    discountPct = passDiscountPct;
    appliedDiscountLabel = `SGX Pass Holder (-${passDiscountPct}%)`;
  }

  const discountUsd = Math.round((subtotalUsd * discountPct) / 100);
  const totalUsd = Math.max(0, subtotalUsd - discountUsd);
  const totalEth = Number((totalUsd / 2880).toFixed(4));

  return {
    subtotalUsd,
    discountPct,
    discountUsd,
    totalUsd,
    totalEth,
    itemCount,
    appliedDiscountLabel,
  };
}

export function getRankSummary(xp: number): {
  level: number;
  rank: string;
  nextLevelXp: number;
  xpToNext: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const { level, rank, nextLevelXp } = calculateRank(safeXp);
  return {
    level,
    rank,
    nextLevelXp,
    xpToNext: Math.max(0, nextLevelXp - safeXp),
  };
}

export function encodeRolodexQrPayload(contact: {
  code: string;
  callsign: string;
  pillar: PillarKey;
  role: SgxRole;
}): string {
  const json = JSON.stringify({
    c: contact.code,
    n: contact.callsign,
    p: contact.pillar,
    r: contact.role,
  });
  return Buffer.from(json, 'utf-8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function decodeRolodexQrPayload(token: string): {
  code: string;
  callsign: string;
  pillar: PillarKey;
  role: SgxRole;
} | null {
  try {
    const trimmed = token.trim();
    if (!trimmed) return null;
    const padded = trimmed.replace(/-/g, '+').replace(/_/g, '/');
    const json = Buffer.from(padded, 'base64').toString('utf-8');
    const parsed = JSON.parse(json);
    if (parsed && typeof parsed.c === 'string' && typeof parsed.n === 'string') {
      return {
        code: parsed.c,
        callsign: parsed.n,
        pillar: (parsed.p as PillarKey) || 'stage',
        role: (parsed.r as SgxRole) || 'CREATOR',
      };
    }
    return null;
  } catch {
    return null;
  }
}
