import React, { useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Scan,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useSgxStore } from '../context/SgxStoreContext';
import { SGX_PILLARS } from '../data/sgxCatalog';
import { StoreOrder } from '../types/sgx';

export const ProductDrawer: React.FC = () => {
  const {
    activePanel,
    setActivePanel,
    publishedProducts,
    products,
    activeProduct,
    activeVariantId,
    selectProduct,
    selectVariant,
    cart,
    cartSubtotalUsd,
    cartDiscountUsd,
    cartTotalUsd,
    cartTotalEth,
    appliedDiscountLabel,
    addToCart,
    updateCartQty,
    removeFromCart,
    checkout,
    vault,
    merchant,
    identity,
    openPassHub,
    setArPreviewMode,
  } = useSgxStore();

  const [paymentRail, setPaymentRail] = useState<'card' | 'crypto'>('card');
  const [checkoutEmail, setCheckoutEmail] = useState(identity.pass?.email || '');
  const [lastOrder, setLastOrder] = useState<StoreOrder | null>(null);

  if (activePanel !== 'product' && activePanel !== 'cart' && activePanel !== 'vault') {
    return null;
  }

  const activeVariant =
    activeProduct.variants.find((v) => v.id === activeVariantId) || activeProduct.variants[0];
  const unitPrice = activeProduct.priceUsd + (activeVariant?.priceDeltaUsd || 0);

  const handleCompleteOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const order = checkout(paymentRail, checkoutEmail);
    if (order) {
      setLastOrder(order);
    }
  };

  return (
    <aside
      aria-label="Commerce Panel"
      className="fixed top-14 right-0 bottom-0 z-30 w-full sm:w-[440px] bg-[#0a0d12]/96 border-l border-[#32527b]/70 flex flex-col"
    >
      {/* Drawer Header */}
      <div className="px-5 py-4 border-b border-[#32527b]/50 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {(['product', 'cart', 'vault'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setLastOrder(null);
                setActivePanel(tab);
              }}
              className={`sgx-hud-label text-xs font-bold pb-1 border-b-2 cursor-pointer transition-colors ${
                activePanel === tab
                  ? 'text-[#fdcc0d] border-[#fdcc0d]'
                  : 'text-[#888888] border-transparent hover:text-white'
              }`}
            >
              {tab === 'product' ? 'Catalog' : tab === 'cart' ? `Bag (${cart.reduce((s, i) => s + i.quantity, 0)})` : `Vault (${vault.length})`}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setActivePanel('none')}
          className="p-2 text-[#98a2b3] hover:text-white cursor-pointer"
          aria-label="Close drawer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Drawer Content */}
      <div className="flex-1 overflow-y-auto sgx-scroll p-5 space-y-6">
        {activePanel === 'product' && (
          <>
            {/* Contiguous Purchase Module (PDP) */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs sgx-mono text-[#00ddff]">
                <span>{SGX_PILLARS[activeProduct.pillar].label}</span>
                <span aria-hidden="true">·</span>
                <span>{activeProduct.sku}</span>
                <span aria-hidden="true">·</span>
                <span>{activeProduct.inventory > 0 ? `${activeProduct.inventory} In Stock` : 'Sold Out'}</span>
              </div>

              <div>
                <h2 className="sgx-display text-xl font-bold text-white leading-snug">
                  {activeProduct.name}
                </h2>
                <p className="text-sm text-[#98a2b3] mt-1">{activeProduct.subtitle}</p>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="sgx-mono text-2xl font-bold text-[#fdcc0d]">
                  ${unitPrice.toFixed(2)}
                </span>
                <span className="sgx-mono text-sm text-[#00ddff]">
                  {(unitPrice / 2880).toFixed(4)} ETH
                </span>
              </div>

              <p className="text-sm text-[#cbd5e1] leading-relaxed">
                {activeProduct.description}
              </p>

              {/* Finish / Variant Selector */}
              <div className="space-y-2">
                <span className="sgx-hud-label text-xs text-[#98a2b3] block">
                  Select Finish — {activeVariant?.name}
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {activeProduct.variants.map((v) => {
                    const selected = v.id === activeVariant?.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => selectVariant(v.id)}
                        className={`px-3 py-2.5 border flex items-center justify-between text-left cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#fdcc0d] bg-[#fdcc0d]/10 text-white'
                            : 'border-[#2a3340] bg-[#12161e] text-[#cbd5e1] hover:border-[#32527b]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 text-sm font-medium">
                          <span
                            className="w-4 h-4 border border-white/40"
                            style={{ backgroundColor: v.hex }}
                          />
                          {v.name}
                        </span>
                        <span className="sgx-mono text-xs text-[#00ddff]">
                          {v.priceDeltaUsd > 0 ? `+$${v.priceDeltaUsd}` : 'Included'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary Purchase Actions */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={activeProduct.inventory <= 0}
                  onClick={() => {
                    addToCart(activeProduct.id, activeVariant?.id || '', 1);
                    setActivePanel('cart');
                  }}
                  className="sgx-btn sgx-btn--solid w-full"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Add to Bag</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setArPreviewMode(true);
                    setActivePanel('none');
                  }}
                  className="sgx-btn sgx-btn--copper w-full"
                >
                  <Scan className="w-4 h-4" />
                  <span>AR Preview</span>
                </button>
              </div>

              {/* Technical Specifications Table */}
              <div className="pt-4 border-t border-[#2a3340] grid grid-cols-2 gap-3">
                {activeProduct.specs.map((spec) => (
                  <div key={spec.label} className="bg-[#11151d] border border-[#242d3a] p-2.5">
                    <div className="sgx-hud-label text-[10px] text-[#888888]">{spec.label}</div>
                    <div className="sgx-mono text-xs text-white mt-0.5">{spec.value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Full Showroom Floor Catalog Switcher */}
            <div className="pt-4 border-t border-[#32527b]/50 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="sgx-hud-label text-xs font-bold text-[#fdcc0d]">
                  Showroom Floor Catalog
                </h3>
                <span className="sgx-mono text-xs text-[#98a2b3]">
                  {publishedProducts.length} Active
                </span>
              </div>
              <div className="space-y-2">
                {publishedProducts.map((prod) => {
                  const isCurrent = prod.id === activeProduct.id;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => selectProduct(prod.id)}
                      className={`w-full p-3 border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isCurrent
                          ? 'border-[#fdcc0d] bg-[#fdcc0d]/10'
                          : 'border-[#242d3a] bg-[#10141c] hover:border-[#32527b]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] sgx-mono text-[#00ddff]">
                          {SGX_PILLARS[prod.pillar].label} · {prod.sku}
                        </div>
                        <div className="text-sm font-semibold text-white truncate">{prod.name}</div>
                      </div>
                      <span className="sgx-mono text-sm font-bold text-[#fdcc0d] shrink-0">
                        ${prod.priceUsd}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activePanel === 'cart' && (
          <div className="space-y-5">
            {lastOrder ? (
              <div className="sgx-cut">
                <div className="sgx-cut-inner p-5 space-y-4">
                  <div className="flex items-center gap-2.5 text-[#00ddff]">
                    <CheckCircle2 className="w-6 h-6" />
                    <div>
                      <div className="sgx-hud-label text-xs">Order Confirmed</div>
                      <div className="sgx-mono text-base font-bold text-white">{lastOrder.id}</div>
                    </div>
                  </div>
                  <p className="text-sm text-[#cbd5e1]">
                    Your 3D digital twins are now unlocked in the SGX Vault for 360° VR inspection and AR tabletop placement.
                  </p>
                  <div className="border-t border-[#2a3340] pt-3 space-y-1.5 text-xs sgx-mono">
                    {lastOrder.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between text-[#cbd5e1]">
                        <span>
                          {it.quantity}× {it.productName}
                        </span>
                        <span>${it.unitUsd * it.quantity}</span>
                      </div>
                    ))}
                    <div className="flex justify-between text-[#fdcc0d] font-bold pt-2 border-t border-[#2a3340]">
                      <span>Total Paid ({lastOrder.paymentMethod.toUpperCase()})</span>
                      <span>${lastOrder.totalUsd}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLastOrder(null);
                        setActivePanel('vault');
                      }}
                      className="sgx-btn sgx-btn--solid w-full"
                    >
                      Open SGX Vault
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLastOrder(null);
                        setActivePanel('none');
                      }}
                      className="sgx-btn sgx-btn--ground w-full"
                    >
                      Return to Floor
                    </button>
                  </div>
                </div>
              </div>
            ) : cart.length === 0 ? (
              <div className="py-12 text-center space-y-4">
                <ShoppingBag className="w-10 h-10 text-[#32527b] mx-auto" strokeWidth={1.5} />
                <div className="space-y-1">
                  <h3 className="sgx-display text-base font-bold">Your Spatial Bag is Empty</h3>
                  <p className="text-sm text-[#98a2b3]">
                    Inspect any 3D product on the showroom floor or add from the catalog.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePanel('product')}
                  className="sgx-btn"
                >
                  Browse Catalog
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {cart.map((item) => {
                    const prod = products.find((p) => p.id === item.productId);
                    if (!prod) return null;
                    const variant =
                      prod.variants.find((v) => v.id === item.variantId) || prod.variants[0];
                    const unit = prod.priceUsd + (variant?.priceDeltaUsd || 0);
                    return (
                      <div
                        key={`${item.productId}-${item.variantId}`}
                        className="p-3.5 border border-[#2a3340] bg-[#10141c] flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-sm font-semibold text-white truncate">{prod.name}</div>
                          <div className="text-xs text-[#98a2b3]">
                            {variant?.name} · <span className="sgx-mono text-[#00ddff]">${unit}</span>
                          </div>
                          <div className="flex items-center gap-2 pt-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.productId, item.variantId, item.quantity - 1)
                              }
                              className="w-7 h-7 border border-[#32527b] flex items-center justify-center hover:border-[#fdcc0d] cursor-pointer"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="sgx-mono text-sm w-6 text-center">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.productId, item.variantId, item.quantity + 1)
                              }
                              className="w-7 h-7 border border-[#32527b] flex items-center justify-center hover:border-[#fdcc0d] cursor-pointer"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-col items-end justify-between gap-3">
                          <span className="sgx-mono text-sm font-bold text-[#fdcc0d]">
                            ${unit * item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.variantId)}
                            className="text-[#888888] hover:text-[#ffbb00] cursor-pointer"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* SGX Pass Discount Banner */}
                {!identity.pass ? (
                  <div className="p-3.5 border border-[#32527b] bg-[#0e1520] flex items-center justify-between gap-3">
                    <div className="text-xs text-[#cbd5e1]">
                      Forge your free <strong className="text-[#fdcc0d]">SGX Pass</strong> to unlock{' '}
                      {merchant.passDiscountPct}% off checkout automatically.
                    </div>
                    <button
                      type="button"
                      onClick={() => openPassHub('forge')}
                      className="sgx-btn sgx-btn--sm shrink-0"
                    >
                      Forge Pass
                    </button>
                  </div>
                ) : (
                  <div className="p-3 border border-[#00ddff]/40 bg-[#071820] text-xs sgx-mono text-[#00ddff] flex items-center justify-between">
                    <span>{appliedDiscountLabel || 'SGX Pass Linked'}</span>
                    <span>-${cartDiscountUsd}</span>
                  </div>
                )}

                {/* Order Totals & Payment Rail */}
                <form onSubmit={handleCompleteOrder} className="space-y-4 pt-2 border-t border-[#2a3340]">
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between text-[#98a2b3]">
                      <span>Subtotal</span>
                      <span className="sgx-mono">${cartSubtotalUsd.toFixed(2)}</span>
                    </div>
                    {cartDiscountUsd > 0 && (
                      <div className="flex justify-between text-[#00ddff]">
                        <span>Member / Reactor Perk</span>
                        <span className="sgx-mono">-${cartDiscountUsd.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-white font-bold text-base pt-2 border-t border-[#2a3340]">
                      <span>Total Due</span>
                      <span className="sgx-mono text-[#fdcc0d]">
                        ${cartTotalUsd.toFixed(2)} · {cartTotalEth} ETH
                      </span>
                    </div>
                  </div>

                  {/* Payment Method Selector */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentRail('card')}
                      className={`p-2.5 border flex items-center justify-center gap-2 text-xs sgx-hud-label cursor-pointer ${
                        paymentRail === 'card'
                          ? 'border-[#fdcc0d] bg-[#fdcc0d]/15 text-[#fdcc0d]'
                          : 'border-[#2a3340] text-[#98a2b3]'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>Express Card</span>
                    </button>
                    {merchant.cryptoEnabled && (
                      <button
                        type="button"
                        onClick={() => setPaymentRail('crypto')}
                        className={`p-2.5 border flex items-center justify-center gap-2 text-xs sgx-hud-label cursor-pointer ${
                          paymentRail === 'crypto'
                            ? 'border-[#00ddff] bg-[#00ddff]/15 text-[#00ddff]'
                            : 'border-[#2a3340] text-[#98a2b3]'
                        }`}
                      >
                        <Wallet className="w-4 h-4" />
                        <span>Spatial Crypto</span>
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                      Receipt & Vault Delivery Email
                    </label>
                    <input
                      type="email"
                      required
                      value={checkoutEmail}
                      onChange={(e) => setCheckoutEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full px-3 py-2.5 bg-[#0f131a] border border-[#32527b] text-sm text-white focus:outline-none focus:border-[#00ddff]"
                    />
                  </div>

                  <button type="submit" className="sgx-btn sgx-btn--solid w-full">
                    {paymentRail === 'card'
                      ? `Complete Order · $${cartTotalUsd}`
                      : `Authorize ${cartTotalEth} ETH`}
                  </button>
                </form>
              </>
            )}
          </div>
        )}

        {activePanel === 'vault' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="sgx-display text-base font-bold text-white">SGX Digital Vault</h2>
                <p className="text-xs text-[#98a2b3]">
                  Verified 3D twins owned by {identity.pass?.callsign || 'this device'}
                </p>
              </div>
              <ShieldCheck className="w-6 h-6 text-[#fdcc0d]" />
            </div>

            {vault.length === 0 ? (
              <div className="py-10 text-center space-y-3 border border-[#2a3340] bg-[#0f131a] p-5">
                <p className="text-sm text-[#cbd5e1]">No assets unlocked in your Vault yet.</p>
                <p className="text-xs text-[#888888]">
                  Complete an order in the showroom to unlock persistent 3D inspection & AR placement.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePanel('product')}
                  className="sgx-btn sgx-btn--sm"
                >
                  Explore Showroom
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {vault.map((asset, idx) => {
                  const prod = products.find((p) => p.id === asset.productId);
                  if (!prod) return null;
                  const variant = prod.variants.find((v) => v.id === asset.variantId);
                  return (
                    <div
                      key={`${asset.orderId}-${idx}`}
                      className="p-4 border border-[#fdcc0d]/50 bg-[#12161f] space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-[11px] sgx-mono text-[#00ddff]">
                        <span>{asset.orderId}</span>
                        <span className="text-[#fdcc0d]">UNLOCKED</span>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">{prod.name}</div>
                        <div className="text-xs text-[#98a2b3]">
                          Finish: {variant?.name || 'Standard'} · {asset.txHash.slice(0, 12)}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            selectProduct(prod.id, asset.variantId);
                            setActivePanel('none');
                          }}
                          className="sgx-btn sgx-btn--ground sgx-btn--sm w-full"
                        >
                          Inspect 3D
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            selectProduct(prod.id, asset.variantId);
                            setArPreviewMode(true);
                            setActivePanel('none');
                          }}
                          className="sgx-btn sgx-btn--copper sgx-btn--sm w-full"
                        >
                          AR Drop
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
