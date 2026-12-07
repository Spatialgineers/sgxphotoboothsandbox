import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_MERCHANT_CONFIG,
  DEFAULT_PRODUCTS,
  HIGHBOT_PRESETS,
  REACTOR_MISSIONS,
  SGX_PILLARS,
  XP_VOUCHERS,
} from '../data/sgxCatalog';
import {
  ActivePanel,
  CameraPreset,
  CartItem,
  MerchantStoreConfig,
  PassTab,
  PillarKey,
  PilotConfig,
  SgxIdentity,
  SgxPass,
  SgxRole,
  SpatialProduct,
  StoreOrder,
  VaultAsset,
} from '../types/sgx';
import { playPillarHighcoonVoice, playSgxSfx } from '../utils/sgxAudio';

const IDENTITY_KEY = 'sgx_identity_v1';
const PRODUCTS_KEY = 'sgx_vcommerce_products_v4';
const MERCHANT_KEY = 'sgx_vcommerce_merchant_v3';
const CART_KEY = 'sgx_vcommerce_cart_v3';
const ORDERS_KEY = 'sgx_vcommerce_orders_v3';
const VAULT_KEY = 'sgx_vcommerce_vault_v3';

function generatePassCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seg = () =>
    Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `SGX26-${seg()}-${seg()}`;
}

function generateSerial(code: string): string {
  let hash = 0;
  for (let i = 0; i < code.length; i++) {
    hash = (hash * 31 + code.charCodeAt(i)) % 9000;
  }
  return `#${String(1000 + Math.abs(hash)).padStart(4, '0')}`;
}

function makeCallsign(name: string): string {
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

const DEFAULT_IDENTITY: SgxIdentity = {
  version: 1,
  pass: null,
  pilot: HIGHBOT_PRESETS[0].config,
  xp: 50,
  xpSpent: 0,
  completedMissions: [],
  seals: [],
  redeemedVouchers: [],
  activeVoucherCode: null,
  inspectedProductIds: [DEFAULT_PRODUCTS[0].id],
  holoExported: false,
  guildOrbFound: false,
  hoopScore: 0,
  contacts: [
    {
      code: 'SGX26-DANE-0001',
      callsign: 'DANELSON-SGX',
      pillar: 'stage',
      role: 'INITIATE',
      connectedAt: '2026-11-10T14:00:00Z',
    },
    {
      code: 'SGX26-RICA-0002',
      callsign: 'RICARDO-XR',
      pillar: 'system',
      role: 'INITIATE',
      connectedAt: '2026-11-10T14:05:00Z',
    },
  ],
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface ToastNotice {
  id: number;
  title: string;
  detail?: string;
  accent?: 'yellow' | 'cyan' | 'orange';
}

interface SgxStoreContextValue {
  // Catalog & Active Selection
  products: SpatialProduct[];
  publishedProducts: SpatialProduct[];
  activeProduct: SpatialProduct;
  activeVariantId: string;
  selectProduct: (productId: string, variantId?: string) => void;
  selectVariant: (variantId: string) => void;
  stepProduct: (delta: 1 | -1) => void;

  // Cart, Checkout, Vault & Orders
  cart: CartItem[];
  cartCount: number;
  cartSubtotalUsd: number;
  cartDiscountUsd: number;
  cartTotalUsd: number;
  cartTotalEth: number;
  appliedDiscountLabel: string | null;
  addToCart: (productId: string, variantId: string, qty?: number) => void;
  updateCartQty: (productId: string, variantId: string, qty: number) => void;
  removeFromCart: (productId: string, variantId: string) => void;
  clearCart: () => void;
  checkout: (paymentMethod: 'card' | 'crypto', customerEmail?: string) => StoreOrder | null;
  vault: VaultAsset[];
  orders: StoreOrder[];

  // Merchant Studio (Shopify-style admin)
  merchant: MerchantStoreConfig;
  updateMerchant: (patch: Partial<MerchantStoreConfig>) => void;
  addProduct: (product: SpatialProduct) => void;
  updateProduct: (productId: string, patch: Partial<SpatialProduct>) => void;
  deleteProduct: (productId: string) => void;

  // SGX Pass, Highbot & Reactor
  identity: SgxIdentity;
  availableXp: number;
  forgePass: (input: {
    name: string;
    email: string;
    organization: string;
    role: SgxRole;
    pillar: PillarKey;
    experienceMode: 'DIGITAL' | 'VR_AR_FLAGSHIP';
  }) => SgxPass;
  updatePilot: (patch: Partial<PilotConfig>) => void;
  setPilotConfig: (config: PilotConfig) => void;
  markHoloExported: () => void;
  redeemVoucher: (voucherId: string) => boolean;
  setActiveVoucherCode: (code: string | null) => void;
  addRolodexContact: (code: string, callsign: string, pillar: PillarKey, role: SgxRole) => void;
  claimGuildOrbEasterEgg: () => void;
  scoreHoopBasket: () => void;

  // 3D Viewport, VR/AR & UI State
  activePanel: ActivePanel;
  setActivePanel: (panel: ActivePanel) => void;
  passTab: PassTab;
  setPassTab: (tab: PassTab) => void;
  openPassHub: (tab: PassTab) => void;
  cameraPreset: CameraPreset;
  setCameraPreset: (preset: CameraPreset) => void;
  arPreviewMode: boolean;
  setArPreviewMode: (v: boolean) => void;
  showDimensions: boolean;
  setShowDimensions: (v: boolean) => void;
  mobileWalkMode: boolean;
  setMobileWalkMode: (v: boolean) => void;
  liteMode: boolean;
  setLiteMode: (v: boolean) => void;
  xrStatus: 'idle' | 'vr' | 'ar';
  setXrStatus: (s: 'idle' | 'vr' | 'ar') => void;
  xrSupported: { vr: boolean; ar: boolean };
  setXrSupported: (s: { vr: boolean; ar: boolean }) => void;
  rippleSignal: { count: number; color: string };
  triggerRipple: (color?: string) => void;
  highbotWaveSignal: number;
  triggerHighbotWave: () => void;
  hoopShotSignal: number;
  triggerHoopShot: () => void;
  audioMuted: boolean;
  setAudioMuted: (v: boolean) => void;
  playPillarVoice: (pillar?: PillarKey) => void;
  toast: ToastNotice | null;
  notify: (title: string, detail?: string, accent?: 'yellow' | 'cyan' | 'orange') => void;
}

const SgxStoreContext = createContext<SgxStoreContextValue | null>(null);

export const SgxStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<SpatialProduct[]>(() =>
    loadJson(PRODUCTS_KEY, DEFAULT_PRODUCTS),
  );
  const [merchant, setMerchant] = useState<MerchantStoreConfig>(() =>
    loadJson(MERCHANT_KEY, DEFAULT_MERCHANT_CONFIG),
  );
  const [cart, setCart] = useState<CartItem[]>(() => loadJson(CART_KEY, []));
  const [orders, setOrders] = useState<StoreOrder[]>(() => loadJson(ORDERS_KEY, []));
  const [vault, setVault] = useState<VaultAsset[]>(() => loadJson(VAULT_KEY, []));
  const [identity, setIdentity] = useState<SgxIdentity>(() =>
    loadJson(IDENTITY_KEY, DEFAULT_IDENTITY),
  );

  const publishedProducts = useMemo(
    () => products.filter((p) => p.published),
    [products],
  );

  const [activeProductId, setActiveProductId] = useState<string>(
    () => (publishedProducts[0] || DEFAULT_PRODUCTS[0]).id,
  );
  const activeProduct = useMemo(
    () =>
      products.find((p) => p.id === activeProductId) ||
      publishedProducts[0] ||
      DEFAULT_PRODUCTS[0],
    [products, publishedProducts, activeProductId],
  );
  const [activeVariantId, setActiveVariantId] = useState<string>(
    () => activeProduct.variants[0]?.id || '',
  );

  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [passTab, setPassTab] = useState<PassTab>('forge');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [arPreviewMode, setArPreviewMode] = useState(false);
  const [showDimensions, setShowDimensions] = useState(false);
  const [mobileWalkMode, setMobileWalkMode] = useState(false);
  const [liteMode, setLiteMode] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);
  const [xrStatus, setXrStatus] = useState<'idle' | 'vr' | 'ar'>('idle');
  const [xrSupported, setXrSupported] = useState({ vr: false, ar: false });
  const [rippleSignal, setRippleSignal] = useState({ count: 0, color: '#00ddff' });
  const [highbotWaveSignal, setHighbotWaveSignal] = useState(0);
  const [hoopShotSignal, setHoopShotSignal] = useState(0);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const notify = useCallback(
    (title: string, detail?: string, accent: 'yellow' | 'cyan' | 'orange' = 'yellow') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToast({ id, title, detail, accent });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((curr) => (curr?.id === toast.id ? null : curr));
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const triggerRipple = useCallback((color = '#00ddff') => {
    setRippleSignal((prev) => ({ count: prev.count + 1, color }));
  }, []);

  const triggerHighbotWave = useCallback(() => {
    setHighbotWaveSignal((prev) => prev + 1);
  }, []);

  const triggerHoopShot = useCallback(() => {
    playSgxSfx('transicion', audioMuted);
    setHoopShotSignal((prev) => prev + 1);
  }, [audioMuted]);

  const playPillarVoice = useCallback(
    (pillar?: PillarKey) => {
      const targetPillar = pillar || activeProduct.pillar;
      playPillarHighcoonVoice(targetPillar, audioMuted);
      triggerHighbotWave();
      notify(
        `Voz Highcoon · ${SGX_PILLARS[targetPillar].label}`,
        SGX_PILLARS[targetPillar].tagline,
        'cyan',
      );
    },
    [activeProduct.pillar, audioMuted, notify, triggerHighbotWave],
  );

  // Persist state locally (Local-first contract from MCP)
  useEffect(() => {
    try {
      localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
    } catch {}
  }, [identity]);

  useEffect(() => {
    try {
      localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
    } catch {}
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem(MERCHANT_KEY, JSON.stringify(merchant));
    } catch {}
  }, [merchant]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {}
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    } catch {}
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
    } catch {}
  }, [vault]);

  // Parse incoming ?pase=... QR Rolodex link if visited via shared SGX Pass URL
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get('pase');
      if (!raw || raw === 'preview') return;
      const padded = raw.replace(/-/g, '+').replace(/_/g, '/');
      const decoded = JSON.parse(decodeURIComponent(escape(atob(padded))));
      if (decoded?.c && decoded?.n) {
        setIdentity((prev) => {
          if (prev.contacts.some((c) => c.code === decoded.c)) return prev;
          return {
            ...prev,
            contacts: [
              {
                code: String(decoded.c),
                callsign: String(decoded.n),
                pillar: (decoded.p as PillarKey) || 'stage',
                role: (decoded.r as SgxRole) || 'CREATOR',
                connectedAt: new Date().toISOString(),
              },
              ...prev.contacts,
            ],
          };
        });
        notify('Rolodex Contact Added', `${decoded.n} connected via SGX Pass QR`, 'cyan');
      }
    } catch {
      // ignore invalid query payload
    }
  }, [notify]);

  const completeMission = useCallback(
    (missionId: string) => {
      const mission = REACTOR_MISSIONS.find((m) => m.id === missionId);
      if (!mission) return;
      setIdentity((prev) => {
        if (prev.completedMissions.includes(missionId)) return prev;
        const nextSeals = prev.seals.includes(mission.pillar)
          ? prev.seals
          : [...prev.seals, mission.pillar];
        return {
          ...prev,
          xp: prev.xp + mission.xp,
          completedMissions: [...prev.completedMissions, missionId],
          seals: nextSeals,
        };
      });
      const pillarColor = SGX_PILLARS[mission.pillar].color;
      triggerRipple(pillarColor);
      triggerHighbotWave();
      notify(`Reactor Seal: ${SGX_PILLARS[mission.pillar].label}`, `+${mission.xp} XP — ${mission.title}`, 'cyan');
    },
    [notify, triggerHighbotWave, triggerRipple],
  );

  // Sync activeVariantId when activeProduct changes
  useEffect(() => {
    if (!activeProduct.variants.some((v) => v.id === activeVariantId)) {
      setActiveVariantId(activeProduct.variants[0]?.id || '');
    }
  }, [activeProduct, activeVariantId]);

  const selectProduct = useCallback(
    (productId: string, variantId?: string) => {
      const target = products.find((p) => p.id === productId);
      if (!target) return;
      setActiveProductId(target.id);
      setActiveVariantId(variantId || target.variants[0]?.id || '');
      triggerRipple(SGX_PILLARS[target.pillar].color);

      setIdentity((prev) => {
        if (prev.inspectedProductIds.includes(target.id)) return prev;
        const nextList = [...prev.inspectedProductIds, target.id];
        if (nextList.length >= 3 && !prev.completedMissions.includes('mission-inspect-three')) {
          window.setTimeout(() => completeMission('mission-inspect-three'), 250);
        }
        return { ...prev, inspectedProductIds: nextList };
      });
    },
    [products, triggerRipple, completeMission],
  );

  const selectVariant = useCallback((variantId: string) => {
    setActiveVariantId(variantId);
  }, []);

  const stepProduct = useCallback(
    (delta: 1 | -1) => {
      const list = publishedProducts.length > 0 ? publishedProducts : products;
      const idx = list.findIndex((p) => p.id === activeProduct.id);
      const nextIdx = (idx + delta + list.length) % list.length;
      selectProduct(list[nextIdx].id);
    },
    [publishedProducts, products, activeProduct.id, selectProduct],
  );

  // Cart & Pricing math
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const cartSubtotalUsd = useMemo(() => {
    return cart.reduce((sum, item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod) return sum;
      const variant = prod.variants.find((v) => v.id === item.variantId) || prod.variants[0];
      const unit = prod.priceUsd + (variant?.priceDeltaUsd || 0);
      return sum + unit * item.quantity;
    }, 0);
  }, [cart, products]);

  const activeVoucher = useMemo(
    () => XP_VOUCHERS.find((v) => v.code === identity.activeVoucherCode) || null,
    [identity.activeVoucherCode],
  );

  const discountPct = useMemo(() => {
    if (activeVoucher) return activeVoucher.discountPct;
    if (identity.pass && merchant.passDiscountPct > 0) return merchant.passDiscountPct;
    return 0;
  }, [activeVoucher, identity.pass, merchant.passDiscountPct]);

  const appliedDiscountLabel = useMemo(() => {
    if (activeVoucher) return `Reactor Voucher ${activeVoucher.code} (-${activeVoucher.discountPct}%)`;
    if (identity.pass && merchant.passDiscountPct > 0)
      return `SGX Pass Holder (-${merchant.passDiscountPct}%)`;
    return null;
  }, [activeVoucher, identity.pass, merchant.passDiscountPct]);

  const cartDiscountUsd = useMemo(
    () => Math.round((cartSubtotalUsd * discountPct) / 100),
    [cartSubtotalUsd, discountPct],
  );

  const cartTotalUsd = Math.max(0, cartSubtotalUsd - cartDiscountUsd);
  const cartTotalEth = Number((cartTotalUsd / 2880).toFixed(4));

  const addToCart = useCallback(
    (productId: string, variantId: string, qty = 1) => {
      const prod = products.find((p) => p.id === productId);
      if (!prod) return;
      const vId = variantId || prod.variants[0]?.id || '';
      setCart((prev) => {
        const existing = prev.find((c) => c.productId === productId && c.variantId === vId);
        if (existing) {
          return prev.map((c) =>
            c.productId === productId && c.variantId === vId
              ? { ...c, quantity: c.quantity + qty }
              : c,
          );
        }
        return [...prev, { productId, variantId: vId, quantity: qty }];
      });
      triggerRipple('#fdcc0d');
      notify('Added to Spatial Bag', `${prod.name}`, 'yellow');
    },
    [products, triggerRipple, notify],
  );

  const updateCartQty = useCallback((productId: string, variantId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((c) => !(c.productId === productId && c.variantId === variantId)));
      return;
    }
    setCart((prev) =>
      prev.map((c) =>
        c.productId === productId && c.variantId === variantId ? { ...c, quantity: qty } : c,
      ),
    );
  }, []);

  const removeFromCart = useCallback((productId: string, variantId: string) => {
    setCart((prev) => prev.filter((c) => !(c.productId === productId && c.variantId === variantId)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const checkout = useCallback(
    (paymentMethod: 'card' | 'crypto', customerEmail?: string): StoreOrder | null => {
      if (cart.length === 0) return null;
      const orderId = `SGX-ORD-${Math.floor(1000 + Math.random() * 9000)}`;
      const now = new Date().toISOString();
      const txHash = `0x${Array.from({ length: 16 }, () =>
        Math.floor(Math.random() * 16).toString(16),
      ).join('')}`;

      const lineItems = cart.map((item) => {
        const prod = products.find((p) => p.id === item.productId)!;
        const variant = prod.variants.find((v) => v.id === item.variantId) || prod.variants[0];
        return {
          productId: prod.id,
          productName: prod.name,
          variantName: variant?.name || 'Standard',
          quantity: item.quantity,
          unitUsd: prod.priceUsd + (variant?.priceDeltaUsd || 0),
        };
      });

      const newOrder: StoreOrder = {
        id: orderId,
        createdAt: now,
        customerCallsign: identity.pass?.callsign || 'GUEST-SHOPPER',
        customerEmail: customerEmail || identity.pass?.email || 'guest@spatialgineers.com',
        items: lineItems,
        subtotalUsd: cartSubtotalUsd,
        discountUsd: cartDiscountUsd,
        totalUsd: cartTotalUsd,
        paymentMethod,
        status: 'Vault Unlocked',
      };

      const newVaultAssets: VaultAsset[] = cart.map((item) => ({
        orderId,
        productId: item.productId,
        variantId: item.variantId,
        acquiredAt: now,
        txHash,
        paymentMethod,
      }));

      // Decrement inventory
      setProducts((prev) =>
        prev.map((p) => {
          const orderedQty = cart
            .filter((c) => c.productId === p.id)
            .reduce((s, c) => s + c.quantity, 0);
          return orderedQty > 0 ? { ...p, inventory: Math.max(0, p.inventory - orderedQty) } : p;
        }),
      );

      setOrders((prev) => [newOrder, ...prev]);
      setVault((prev) => [...newVaultAssets, ...prev]);
      setCart([]);
      setIdentity((prev) => ({ ...prev, activeVoucherCode: null }));
      triggerRipple('#fdcc0d');
      triggerHighbotWave();
      completeMission('mission-vault-purchase');
      notify(`Order ${orderId} Confirmed`, '3D digital twins unlocked in SGX Vault', 'yellow');
      return newOrder;
    },
    [
      cart,
      products,
      identity.pass,
      cartSubtotalUsd,
      cartDiscountUsd,
      cartTotalUsd,
      triggerRipple,
      triggerHighbotWave,
      completeMission,
      notify,
    ],
  );

  // Merchant Studio CRUD
  const updateMerchant = useCallback(
    (patch: Partial<MerchantStoreConfig>) => {
      setMerchant((prev) => ({ ...prev, ...patch }));
      completeMission('mission-merchant-publish');
    },
    [completeMission],
  );

  const addProduct = useCallback(
    (product: SpatialProduct) => {
      setProducts((prev) => [product, ...prev]);
      setActiveProductId(product.id);
      setActiveVariantId(product.variants[0]?.id || '');
      completeMission('mission-merchant-publish');
      notify('Product Published to 3D Floor', product.name, 'cyan');
    },
    [completeMission, notify],
  );

  const updateProduct = useCallback(
    (productId: string, patch: Partial<SpatialProduct>) => {
      setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...patch } : p)));
      completeMission('mission-merchant-publish');
    },
    [completeMission],
  );

  const deleteProduct = useCallback(
    (productId: string) => {
      setProducts((prev) => {
        if (prev.length <= 1) return prev;
        return prev.filter((p) => p.id !== productId);
      });
    },
    [],
  );

  // SGX Pass & Highbot
  const forgePass = useCallback(
    (input: {
      name: string;
      email: string;
      organization: string;
      role: SgxRole;
      pillar: PillarKey;
      experienceMode: 'DIGITAL' | 'VR_AR_FLAGSHIP';
    }): SgxPass => {
      const existingCode = identity.pass?.code;
      const code = existingCode || generatePassCode();
      const pass: SgxPass = {
        code,
        serial: identity.pass?.serial || generateSerial(code),
        name: input.name.trim() || 'Spatial Builder',
        callsign: makeCallsign(input.name),
        email: input.email.trim() || 'builder@spatialgineers.com',
        organization: input.organization.trim(),
        role: input.role,
        pillar: input.pillar,
        forgedAt: identity.pass?.forgedAt || new Date().toISOString(),
        experienceMode: input.experienceMode,
      };
      setIdentity((prev) => ({ ...prev, pass }));
      completeMission('mission-forge-pass');
      return pass;
    },
    [identity.pass, completeMission],
  );

  const updatePilot = useCallback(
    (patch: Partial<PilotConfig>) => {
      setIdentity((prev) => ({
        ...prev,
        pilot: {
          ...prev.pilot,
          ...patch,
          colors: patch.colors ? { ...prev.pilot.colors, ...patch.colors } : prev.pilot.colors,
          parts: patch.parts ? { ...prev.pilot.parts, ...patch.parts } : prev.pilot.parts,
        },
      }));
      completeMission('mission-customize-highbot');
    },
    [completeMission],
  );

  const setPilotConfig = useCallback(
    (config: PilotConfig) => {
      setIdentity((prev) => ({ ...prev, pilot: config }));
      completeMission('mission-customize-highbot');
    },
    [completeMission],
  );

  const markHoloExported = useCallback(() => {
    setIdentity((prev) => ({ ...prev, holoExported: true }));
    completeMission('mission-export-holo');
  }, [completeMission]);

  const availableXp = Math.max(0, identity.xp - identity.xpSpent);

  const redeemVoucher = useCallback(
    (voucherId: string): boolean => {
      const voucher = XP_VOUCHERS.find((v) => v.id === voucherId);
      if (!voucher) return false;
      if (identity.redeemedVouchers.includes(voucher.code)) {
        setIdentity((prev) => ({ ...prev, activeVoucherCode: voucher.code }));
        notify('Voucher Applied', `${voucher.code} active in your Shopping Bag`, 'yellow');
        return true;
      }
      if (availableXp < voucher.costXp) {
        notify('Insufficient Reactor XP', `Earn ${voucher.costXp - availableXp} more XP to unlock`, 'orange');
        return false;
      }
      setIdentity((prev) => ({
        ...prev,
        xpSpent: prev.xpSpent + voucher.costXp,
        redeemedVouchers: [...prev.redeemedVouchers, voucher.code],
        activeVoucherCode: voucher.code,
      }));
      triggerRipple('#fdcc0d');
      notify('Voucher Redeemed', `${voucher.code} (-${voucher.discountPct}%) ready at checkout`, 'yellow');
      return true;
    },
    [availableXp, identity.redeemedVouchers, notify, triggerRipple],
  );

  const setActiveVoucherCode = useCallback((code: string | null) => {
    setIdentity((prev) => ({ ...prev, activeVoucherCode: code }));
  }, []);

  const addRolodexContact = useCallback(
    (code: string, callsign: string, pillar: PillarKey, role: SgxRole) => {
      setIdentity((prev) => {
        if (prev.contacts.some((c) => c.code === code)) return prev;
        return {
          ...prev,
          contacts: [
            { code, callsign, pillar, role, connectedAt: new Date().toISOString() },
            ...prev.contacts,
          ],
        };
      });
      notify('Connected to Rolodex', `${callsign} added to your SGX Pass network`, 'cyan');
    },
    [notify],
  );

  const claimGuildOrbEasterEgg = useCallback(() => {
    playSgxSfx('premio', audioMuted);
    setIdentity((prev) => {
      if (prev.guildOrbFound) {
        notify('SGX Guild Crest (`Sgxgs 1.glb`)', 'Orbital Guild emblem already synchronized (+50 XP claimed)', 'cyan');
        return prev;
      }
      notify('SGX Guild Easter Egg Unlocked!', '+50 Reactor XP — High-Orbit Sgxgs 1.glb discovered', 'yellow');
      return {
        ...prev,
        xp: prev.xp + 50,
        guildOrbFound: true,
      };
    });
    triggerRipple('#fdcc0d');
    triggerHighbotWave();
  }, [audioMuted, notify, triggerRipple, triggerHighbotWave]);

  const scoreHoopBasket = useCallback(() => {
    playSgxSfx('premio', audioMuted);
    setIdentity((prev) => {
      const nextScore = (prev.hoopScore || 0) + 1;
      notify(
        `High Vibes Basket #${nextScore}!`,
        '+25 Reactor XP — Official high-vibes-ball.glb swish!',
        'cyan',
      );
      return {
        ...prev,
        xp: prev.xp + 25,
        hoopScore: nextScore,
      };
    });
    triggerRipple('#00ddff');
    triggerHighbotWave();
  }, [audioMuted, notify, triggerRipple, triggerHighbotWave]);

  const openPassHub = useCallback((tab: PassTab) => {
    playSgxSfx('click', audioMuted);
    setPassTab(tab);
    setActivePanel('pass');
  }, [audioMuted]);

  const value: SgxStoreContextValue = {
    products,
    publishedProducts,
    activeProduct,
    activeVariantId,
    selectProduct,
    selectVariant,
    stepProduct,
    cart,
    cartCount,
    cartSubtotalUsd,
    cartDiscountUsd,
    cartTotalUsd,
    cartTotalEth,
    appliedDiscountLabel,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    checkout,
    vault,
    orders,
    merchant,
    updateMerchant,
    addProduct,
    updateProduct,
    deleteProduct,
    identity,
    availableXp,
    forgePass,
    updatePilot,
    setPilotConfig,
    markHoloExported,
    redeemVoucher,
    setActiveVoucherCode,
    addRolodexContact,
    claimGuildOrbEasterEgg,
    scoreHoopBasket,
    activePanel,
    setActivePanel,
    passTab,
    setPassTab,
    openPassHub,
    cameraPreset,
    setCameraPreset,
    arPreviewMode,
    setArPreviewMode,
    showDimensions,
    setShowDimensions,
    mobileWalkMode,
    setMobileWalkMode,
    liteMode,
    setLiteMode,
    xrStatus,
    setXrStatus,
    xrSupported,
    setXrSupported,
    rippleSignal,
    triggerRipple,
    highbotWaveSignal,
    triggerHighbotWave,
    hoopShotSignal,
    triggerHoopShot,
    audioMuted,
    setAudioMuted,
    playPillarVoice,
    toast,
    notify,
  };

  return <SgxStoreContext.Provider value={value}>{children}</SgxStoreContext.Provider>;
};

export function useSgxStore(): SgxStoreContextValue {
  const ctx = useContext(SgxStoreContext);
  if (!ctx) throw new Error('useSgxStore must be used inside SgxStoreProvider');
  return ctx;
}
