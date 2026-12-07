export type PillarKey = 'story' | 'showcase' | 'spark' | 'stage' | 'system' | 'synthesize';

export interface PillarMeta {
  key: PillarKey;
  label: string;
  guildTitle: string;
  color: string;
  textColor: string;
  secondaryColor: string;
  tagline: string;
  covers: string;
  text: string;
  niches: string[];
  glbUrl: string;
}

export type ProceduralArchetype =
  | 'highcoon'
  | 'drone'
  | 'highbot'
  | 'wrench'
  | 'vibes_orb'
  | 'pillar_monument';

export interface ProductVariant {
  id: string;
  name: string;
  hex: string;
  metalness: number;
  roughness: number;
  emissiveHex?: string;
  priceDeltaUsd: number;
  scaleMultiplier?: number;
}

export interface SpatialProduct {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  pillar: PillarKey;
  priceUsd: number;
  priceEth: number;
  inventory: number;
  published: boolean;
  dimensionsCm: { w: number; h: number; d: number };
  description: string;
  specs: Array<{ label: string; value: string }>;
  glbUrl: string;
  archetype: ProceduralArchetype;
  variants: ProductVariant[];
  featured?: boolean;
}

export interface CartItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface VaultAsset {
  orderId: string;
  productId: string;
  variantId: string;
  acquiredAt: string;
  txHash: string;
  paymentMethod: 'card' | 'crypto' | 'xp';
}

export interface StoreOrder {
  id: string;
  createdAt: string;
  customerCallsign: string;
  customerEmail: string;
  items: Array<{
    productId: string;
    productName: string;
    variantName: string;
    quantity: number;
    unitUsd: number;
  }>;
  subtotalUsd: number;
  discountUsd: number;
  totalUsd: number;
  paymentMethod: 'card' | 'crypto';
  status: 'Confirmed' | 'Vault Unlocked';
}

export type ShowroomLayout = 'semicircle' | 'flagship' | 'tabletop';

export interface MerchantStoreConfig {
  storeName: string;
  merchantHandle: string;
  tagline: string;
  accentPillar: PillarKey;
  layout: ShowroomLayout;
  cryptoEnabled: boolean;
  passDiscountPct: number;
}

/* Official Highbot PilotConfig v2 (from Spatialgineers MCP) */
export type EyelidStyle = 'neutral' | 'focused' | 'happy' | 'visor_slit' | 'wide';
export type ChestStyle = 'gear' | 'pillar';
export type RelicStyle = 'none' | 'back' | 'orbit' | 'antenna';
export type InkStyle = 'tone' | 'trim' | 'glow';

export interface PilotConfig {
  v: 2;
  eyelid: EyelidStyle;
  chest: PillarKey | 'sgx';
  back: PillarKey | 'sgx';
  colors: {
    shell: string;
    trim: string;
    joints: string;
    eyes: string;
  };
  pattern: '' | 'grid' | 'circuit' | 'chevron' | 'hex';
  ink: InkStyle;
  tile: 0 | 1 | 2 | 3;
  parts: {
    ears: boolean;
    band: boolean;
    discs: boolean;
    chestDecor: boolean;
  };
  headgear: number; // 0: None, 1: Studio Headphones, 2: Comms Mic, 3: Bolt Antenna, 4: Signal Halo
  visor: number; // 0: None, 1: VR Classic, 2: VR Slim, 3: AR Glasses, 4: MR Visor, 5: Tactical Goggles
  chestStyle: ChestStyle;
  relic: RelicStyle;
}

export type SgxRole = 'CREATOR' | 'MERCHANT' | 'COLLECTOR' | 'INITIATE';

export interface SgxPass {
  code: string; // SGX26-XXXX-XXXX
  serial: string; // #0428
  name: string;
  callsign: string;
  email: string;
  organization: string;
  role: SgxRole;
  pillar: PillarKey;
  forgedAt: string;
  experienceMode: 'DIGITAL' | 'VR_AR_FLAGSHIP';
}

export interface ReactorMission {
  id: string;
  pillar: PillarKey;
  xp: number;
  title: string;
  hint: string;
  actionLabel: string;
  actionTarget: 'forge' | 'inspect' | 'highbot' | 'holo' | 'merchant' | 'checkout';
}

export interface XpVoucher {
  id: string;
  code: string;
  title: string;
  description: string;
  costXp: number;
  discountPct: number;
}

export interface SgxIdentity {
  version: 1;
  pass: SgxPass | null;
  pilot: PilotConfig;
  xp: number;
  xpSpent: number;
  completedMissions: string[];
  seals: PillarKey[];
  redeemedVouchers: string[];
  activeVoucherCode: string | null;
  inspectedProductIds: string[];
  holoExported: boolean;
  guildOrbFound?: boolean;
  hoopScore?: number;
  contacts: Array<{
    code: string;
    callsign: string;
    pillar: PillarKey;
    role: SgxRole;
    connectedAt: string;
  }>;
}

export type ActivePanel = 'none' | 'product' | 'cart' | 'vault' | 'pass' | 'merchant' | 'concierge';
export type PassTab = 'forge' | 'holo' | 'highbot' | 'reactor';
export type CameraPreset = 'hero' | 'showroom' | 'pillars' | 'closeup' | 'highbot' | 'orbital';
