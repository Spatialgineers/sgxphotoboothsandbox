import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  LayoutGrid,
  PackagePlus,
  ReceiptText,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { useSgxStore } from '../context/SgxStoreContext';
import { GLB_MODEL_PRESETS, PILLAR_LIST, SGX_PILLARS } from '../data/sgxCatalog';
import { PillarKey, ShowroomLayout, SpatialProduct } from '../types/sgx';

type MerchantTab = 'products' | 'storefront' | 'orders';

export const MerchantStudio: React.FC = () => {
  const {
    activePanel,
    setActivePanel,
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    selectProduct,
    merchant,
    updateMerchant,
    orders,
  } = useSgxStore();

  const [tab, setTab] = useState<MerchantTab>('products');
  const [newName, setNewName] = useState('');
  const [newSku, setNewSku] = useState('SGX-NEW-007');
  const [newPrice, setNewPrice] = useState('195');
  const [newStock, setNewStock] = useState('20');
  const [newPillar, setNewPillar] = useState<PillarKey>('showcase');
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [customGlbUrl, setCustomGlbUrl] = useState('');

  if (activePanel !== 'merchant') return null;

  const totalRevenue = orders.reduce((s, o) => s + o.totalUsd, 0);
  const publishedCount = products.filter((p) => p.published).length;

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const preset = GLB_MODEL_PRESETS[selectedPresetIdx] || GLB_MODEL_PRESETS[0];
    const price = Math.max(1, Number(newPrice) || 150);
    const inv = Math.max(0, Number(newStock) || 10);
    const glb = customGlbUrl.trim() || preset.url;

    const prod: SpatialProduct = {
      id: `prod-custom-${Date.now()}`,
      sku: newSku.trim().toUpperCase() || `SGX-USR-${Math.floor(100 + Math.random() * 899)}`,
      name: newName.trim(),
      subtitle: `Custom XR Listing · ${SGX_PILLARS[newPillar].label}`,
      pillar: newPillar,
      priceUsd: price,
      priceEth: Number((price / 2880).toFixed(4)),
      inventory: inv,
      published: true,
      dimensionsCm: { w: 30, h: 32, d: 28 },
      description: `Published via ${merchant.storeName} Merchant Studio with full WebXR VR inspection and 1:1 AR tabletop scale.`,
      specs: [
        { label: 'Format', value: 'GLB Spatial Twin' },
        { label: 'Stock', value: `${inv} Units` },
        { label: 'AR Ready', value: 'WebXR Passthrough' },
        { label: 'Merchant', value: merchant.merchantHandle },
      ],
      glbUrl: glb,
      archetype: preset.archetype,
      variants: [
        {
          id: `var-orig-${Date.now()}`,
          name: 'Studio Finish',
          hex: SGX_PILLARS[newPillar].color,
          metalness: 0.65,
          roughness: 0.28,
          priceDeltaUsd: 0,
        },
        {
          id: `var-gold-${Date.now()}`,
          name: 'SGX Gold Edition',
          hex: '#fdcc0d',
          metalness: 0.88,
          roughness: 0.2,
          priceDeltaUsd: 35,
        },
      ],
    };

    addProduct(prod);
    setNewName('');
    setCustomGlbUrl('');
  };

  return (
    <div className="fixed inset-0 top-14 z-30 bg-[#05070b]/92 flex items-center justify-center p-3 sm:p-6">
      <div className="sgx-cut w-full max-w-5xl max-h-[calc(100vh-88px)] flex flex-col">
        <div className="sgx-cut-inner sgx-grid-bg flex flex-col max-h-[calc(100vh-90px)] overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 border-b border-[#32527b]/60 bg-[#0a0d13] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Store className="w-6 h-6 text-[#fdcc0d]" strokeWidth={1.75} />
              <div>
                <h2 className="sgx-display text-sm sm:text-base font-bold text-white">
                  MERCHANT STUDIO — VR/AR STOREFRONT ADMIN
                </h2>
                <div className="text-xs sgx-mono text-[#00ddff]">
                  {merchant.merchantHandle} · {publishedCount} Live 3D SKUs · ${totalRevenue.toLocaleString()} Session Volume
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {(
                [
                  { id: 'products', label: '3D Catalog', icon: LayoutGrid },
                  { id: 'storefront', label: 'Storefront', icon: Store },
                  { id: 'orders', label: `Orders (${orders.length})`, icon: ReceiptText },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`sgx-hud-label text-xs font-bold pb-1 border-b-2 cursor-pointer transition-colors ${
                    tab === t.id
                      ? 'text-[#fdcc0d] border-[#fdcc0d]'
                      : 'text-[#98a2b3] border-transparent hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                className="p-1.5 text-[#98a2b3] hover:text-white cursor-pointer"
                aria-label="Close Merchant Studio"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto sgx-scroll p-5 sm:p-6">
            {tab === 'products' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Publish New 3D Product Form */}
                <form
                  onSubmit={handleCreateProduct}
                  className="lg:col-span-5 p-4 border border-[#32527b]/70 bg-[#0d1118] space-y-3.5"
                >
                  <div className="flex items-center gap-2 text-[#fdcc0d]">
                    <PackagePlus className="w-4 h-4" />
                    <h3 className="sgx-hud-label text-xs font-bold">Publish New 3D Product</h3>
                  </div>

                  <div>
                    <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                      Product Name
                    </label>
                    <input
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Spatial Holo Sneaker"
                      className="w-full px-3 py-2 bg-[#0a0d13] border border-[#32527b] text-sm text-white focus:outline-none focus:border-[#00ddff]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        Price (USD)
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        className="w-full px-3 py-2 bg-[#0a0d13] border border-[#32527b] text-sm sgx-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        Inventory
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={newStock}
                        onChange={(e) => setNewStock(e.target.value)}
                        className="w-full px-3 py-2 bg-[#0a0d13] border border-[#32527b] text-sm sgx-mono text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        SKU
                      </label>
                      <input
                        type="text"
                        value={newSku}
                        onChange={(e) => setNewSku(e.target.value)}
                        className="w-full px-3 py-2 bg-[#0a0d13] border border-[#2a3340] text-xs sgx-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        SGX Pillar
                      </label>
                      <select
                        value={newPillar}
                        onChange={(e) => setNewPillar(e.target.value as PillarKey)}
                        className="w-full px-2.5 py-2 bg-[#0a0d13] border border-[#2a3340] text-xs text-white"
                      >
                        {PILLAR_LIST.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                      Official 3D GLB Asset Preset
                    </label>
                    <select
                      value={selectedPresetIdx}
                      onChange={(e) => setSelectedPresetIdx(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#0a0d13] border border-[#32527b] text-xs text-white"
                    >
                      {GLB_MODEL_PRESETS.map((preset, idx) => (
                        <option key={preset.label} value={idx}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                      Or Custom Public GLB URL (Optional)
                    </label>
                    <input
                      type="url"
                      value={customGlbUrl}
                      onChange={(e) => setCustomGlbUrl(e.target.value)}
                      placeholder="https://.../model.glb"
                      className="w-full px-3 py-2 bg-[#0a0d13] border border-[#2a3340] text-xs text-white"
                    />
                  </div>

                  <button type="submit" className="sgx-btn sgx-btn--solid w-full">
                    Publish to 3D Showroom
                  </button>
                </form>

                {/* Live Inventory List */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="sgx-hud-label text-xs font-bold text-[#00ddff]">
                      Active Merchandising Catalog ({products.length})
                    </h3>
                    <span className="text-xs text-[#98a2b3]">
                      Changes sync instantaneously to the WebXR floor
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {products.map((prod) => (
                      <div
                        key={prod.id}
                        className="p-3.5 border border-[#242d3a] bg-[#0e131b] flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-[11px] sgx-mono">
                            <span style={{ color: SGX_PILLARS[prod.pillar].color }}>
                              {SGX_PILLARS[prod.pillar].label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#888888]">{prod.sku}</span>
                            <span aria-hidden="true">·</span>
                            <span className={prod.published ? 'text-[#00ddff]' : 'text-[#888888]'}>
                              {prod.published ? 'Live' : 'Draft'}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-white truncate">
                            {prod.name}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            value={prod.priceUsd}
                            onChange={(e) =>
                              updateProduct(prod.id, { priceUsd: Math.max(1, Number(e.target.value) || 1) })
                            }
                            aria-label={`Price for ${prod.name}`}
                            className="w-20 px-2 py-1 bg-[#090c11] border border-[#2a3340] text-xs sgx-mono text-[#fdcc0d]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              selectProduct(prod.id);
                              setActivePanel('none');
                            }}
                            className="sgx-btn sgx-btn--ground sgx-btn--sm"
                          >
                            Stage 3D
                          </button>
                          <button
                            type="button"
                            onClick={() => updateProduct(prod.id, { published: !prod.published })}
                            className="p-2 border border-[#2a3340] text-[#98a2b3] hover:text-white cursor-pointer"
                            title={prod.published ? 'Unpublish from floor' : 'Publish to floor'}
                          >
                            {prod.published ? (
                              <Eye className="w-4 h-4 text-[#00ddff]" />
                            ) : (
                              <EyeOff className="w-4 h-4" />
                            )}
                          </button>
                          {products.length > 1 && (
                            <button
                              type="button"
                              onClick={() => deleteProduct(prod.id)}
                              className="p-2 border border-[#2a3340] text-[#888888] hover:text-[#ffbb00] cursor-pointer"
                              aria-label={`Delete ${prod.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'storefront' && (
              <div className="max-w-2xl space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                      Storefront Display Name
                    </label>
                    <input
                      type="text"
                      value={merchant.storeName}
                      onChange={(e) => updateMerchant({ storeName: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#0f131a] border border-[#32527b] text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                      Spatial Domain Handle
                    </label>
                    <input
                      type="text"
                      value={merchant.merchantHandle}
                      onChange={(e) => updateMerchant({ merchantHandle: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#0f131a] border border-[#32527b] text-sm sgx-mono text-[#00ddff]"
                    />
                  </div>
                </div>

                {/* Showroom Architecture Layout */}
                <div className="space-y-2">
                  <span className="sgx-hud-label text-[11px] text-[#98a2b3] block">
                    3D Showroom Architecture
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          id: 'semicircle',
                          title: 'Gallery Semicircle',
                          desc: 'Center hero pedestal + 5 clickable surrounding bays',
                        },
                        {
                          id: 'flagship',
                          title: 'Flagship Solo',
                          desc: 'Minimalist spotlight pedestal for luxury launches',
                        },
                        {
                          id: 'tabletop',
                          title: 'AR Tabletop Focus',
                          desc: 'Streamlined staging optimized for AR scale placement',
                        },
                      ] as Array<{ id: ShowroomLayout; title: string; desc: string }>
                    ).map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => updateMerchant({ layout: l.id })}
                        className={`p-3.5 border text-left cursor-pointer ${
                          merchant.layout === l.id
                            ? 'border-[#fdcc0d] bg-[#fdcc0d]/10 text-white'
                            : 'border-[#242d3a] bg-[#0f131a] text-[#98a2b3]'
                        }`}
                      >
                        <div className="sgx-hud-label text-xs font-bold">{l.title}</div>
                        <div className="text-xs text-[#888888] mt-1">{l.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Commerce Rules */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#242d3a]">
                  <div>
                    <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                      SGX Pass Holder Discount (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={merchant.passDiscountPct}
                      onChange={(e) =>
                        updateMerchant({
                          passDiscountPct: Math.min(50, Math.max(0, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full px-3 py-2 bg-[#0f131a] border border-[#32527b] text-sm sgx-mono text-[#fdcc0d]"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="w-full p-2.5 border border-[#2a3340] bg-[#0f131a] flex items-center justify-between cursor-pointer">
                      <span className="sgx-hud-label text-xs text-white">
                        Enable Spatial Crypto Checkout
                      </span>
                      <input
                        type="checkbox"
                        checked={merchant.cryptoEnabled}
                        onChange={(e) => updateMerchant({ cryptoEnabled: e.target.checked })}
                        className="w-4 h-4 accent-[#fdcc0d]"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {tab === 'orders' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 border border-[#2a3340] bg-[#0e131b]">
                    <div className="sgx-hud-label text-[11px] text-[#98a2b3]">Session Revenue</div>
                    <div className="sgx-mono text-2xl font-bold text-[#fdcc0d] mt-1">
                      ${totalRevenue.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-4 border border-[#2a3340] bg-[#0e131b]">
                    <div className="sgx-hud-label text-[11px] text-[#98a2b3]">Completed Orders</div>
                    <div className="sgx-mono text-2xl font-bold text-[#00ddff] mt-1">
                      {orders.length}
                    </div>
                  </div>
                  <div className="p-4 border border-[#2a3340] bg-[#0e131b]">
                    <div className="sgx-hud-label text-[11px] text-[#98a2b3]">Live 3D SKUs</div>
                    <div className="sgx-mono text-2xl font-bold text-white mt-1">
                      {publishedCount}
                    </div>
                  </div>
                </div>

                {orders.length === 0 ? (
                  <div className="p-8 border border-[#242d3a] bg-[#0d1118] text-center text-sm text-[#98a2b3]">
                    No customer orders recorded in this session yet. Complete a test checkout from the showroom to see real-time fulfillment and Vault minting here.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-4 border border-[#2a3340] bg-[#0e131b] flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-xs sgx-mono">
                            <span className="text-[#00ddff] font-bold">{ord.id}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-white">{ord.customerCallsign}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#888888]">{ord.paymentMethod.toUpperCase()}</span>
                          </div>
                          <div className="text-xs text-[#98a2b3] mt-1">
                            {ord.items.map((it) => `${it.quantity}× ${it.productName}`).join(', ')}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="sgx-mono text-base font-bold text-[#fdcc0d]">
                            ${ord.totalUsd}
                          </div>
                          <div className="sgx-mono text-[11px] text-[#00ddff]">{ord.status}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
