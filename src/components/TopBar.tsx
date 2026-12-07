import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { useSgxStore } from '../context/SgxStoreContext';

export const TopBar: React.FC = () => {
  const {
    merchant,
    activePanel,
    setActivePanel,
    openPassHub,
    cartCount,
    xrStatus,
  } = useSgxStore();

  if (xrStatus !== 'idle') return null;

  const navItems: Array<{
    id: string;
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'showroom',
      label: 'Showroom',
      active: activePanel === 'none',
      onClick: () => setActivePanel('none'),
    },
    {
      id: 'catalog',
      label: 'Catalog',
      active: activePanel === 'product',
      onClick: () => setActivePanel(activePanel === 'product' ? 'none' : 'product'),
    },
    {
      id: 'pass',
      label: 'SGX Pass',
      active: activePanel === 'pass',
      onClick: () =>
        activePanel === 'pass' ? setActivePanel('none') : openPassHub('holo'),
    },
    {
      id: 'merchant',
      label: 'Merchant',
      active: activePanel === 'merchant',
      onClick: () => setActivePanel(activePanel === 'merchant' ? 'none' : 'merchant'),
    },
    {
      id: 'vault',
      label: 'Vault',
      active: activePanel === 'vault',
      onClick: () => setActivePanel(activePanel === 'vault' ? 'none' : 'vault'),
    },
  ];

  return (
    <header className="fixed top-0 inset-x-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8 bg-[#080a0f]/92 border-b border-[#32527b]/55">
      {/* Zone 1: Single-line Brand Wordmark */}
      <button
        type="button"
        onClick={() => setActivePanel('none')}
        className="sgx-display text-sm sm:text-base font-bold tracking-wider text-white hover:text-[#fdcc0d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {merchant.storeName}
      </button>

      {/* Zone 2: 5 concise single-line text links */}
      <nav
        aria-label="Primary navigation"
        className="flex items-center gap-4 sm:gap-6 overflow-x-auto sgx-scroll"
      >
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`sgx-hud-label text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              item.active
                ? 'text-[#fdcc0d] border-[#fdcc0d]'
                : 'text-[#cbd5e1] border-transparent hover:text-white hover:border-[#32527b]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Zone 3: 1 Primary Action Button */}
      <div className="shrink-0">
        <button
          type="button"
          onClick={() => setActivePanel(activePanel === 'cart' ? 'none' : 'cart')}
          className={`sgx-btn sgx-btn--sm ${activePanel === 'cart' ? 'is-active' : ''}`}
        >
          <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
          <span>Bag</span>
          <span className="sgx-mono text-xs">{cartCount}</span>
        </button>
      </div>
    </header>
  );
};
