import React, { useEffect, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  Eye,
  Gamepad2,
  Glasses,
  Info,
  Plus,
  Ruler,
  Scan,
  Volume2,
} from 'lucide-react';
import { useSgxStore } from '../context/SgxStoreContext';
import { ShowroomXrHandle } from './ShowroomViewport3D';
import { SgxPilotGlyph } from './SgxPilotGlyph';
import { CameraPreset } from '../types/sgx';

interface BottomDockProps {
  xrHandleRef: React.MutableRefObject<ShowroomXrHandle | null>;
}

export const BottomDock: React.FC<BottomDockProps> = ({ xrHandleRef }) => {
  const {
    activeProduct,
    activeVariantId,
    selectVariant,
    stepProduct,
    addToCart,
    activePanel,
    setActivePanel,
    cameraPreset,
    setCameraPreset,
    arPreviewMode,
    showDimensions,
    setShowDimensions,
    mobileWalkMode,
    setMobileWalkMode,
    xrStatus,
    identity,
    triggerHoopShot,
    playPillarVoice,
  } = useSgxStore();

  const [collapsed, setCollapsed] = useState(false);

  // Keyboard shortcut H to collapse/expand Zen Mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.tagName === 'SELECT'
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (xrStatus !== 'idle') {
    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30">
        <button
          type="button"
          onClick={() => xrHandleRef.current?.exitXR()}
          className="sgx-btn sgx-btn--solid"
        >
          Exit {xrStatus.toUpperCase()} Session
        </button>
      </div>
    );
  }

  const activeVariant =
    activeProduct.variants.find((v) => v.id === activeVariantId) || activeProduct.variants[0];
  const displayPrice = activeProduct.priceUsd + (activeVariant?.priceDeltaUsd || 0);

  const presets: Array<{ id: CameraPreset; label: string }> = [
    { id: 'hero', label: 'Hero' },
    { id: 'pillars', label: 'Pilares' },
    { id: 'showroom', label: 'Floor' },
    { id: 'closeup', label: 'Macro' },
    { id: 'highbot', label: 'Highbot' },
    { id: 'orbital', label: 'Core' },
  ];

  return (
    <div
      className={`fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(1080px,96vw)] transition-transform duration-200 ${
        collapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
      }`}
    >
      {/* Zen Mode Collapse Tab */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="px-3.5 py-1 bg-[#0d1118] border border-b-0 border-[#32527b]/70 text-[11px] sgx-hud-label text-[#98a2b3] hover:text-[#fdcc0d] flex items-center gap-1.5 cursor-pointer"
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{collapsed ? 'Show Controls' : 'Hide Controls'}</span>
        </button>
      </div>

      {/* Unified Chamfered Bottom Control Dock */}
      <div className="sgx-cut">
        <div className="sgx-cut-inner px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col gap-2.5">
          {/* Primary Row: Product Stepper, Variant Swatches, Buy Action, XR Triggers */}
          <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2">
            {/* Product Switcher & Quick Price */}
            <div className="flex items-center gap-1.5 min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => stepProduct(-1)}
                className="sgx-btn sgx-btn--ground sgx-btn--sm px-2"
                aria-label="Previous product"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => stepProduct(1)}
                className="sgx-btn sgx-btn--ground sgx-btn--sm px-2"
                aria-label="Next product"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActivePanel(activePanel === 'product' ? 'none' : 'product')}
                className="sgx-btn sgx-btn--ground sgx-btn--sm"
              >
                <Info className="w-3.5 h-3.5" />
                <span>Specs</span>
              </button>
              <div className="hidden sm:flex items-baseline gap-2 pl-2">
                <span className="sgx-mono text-base font-bold text-[#fdcc0d]">
                  ${displayPrice}
                </span>
                <span className="sgx-mono text-xs text-[#00ddff]">
                  {(displayPrice / 2880).toFixed(3)} ETH
                </span>
              </div>
            </div>

            {/* Live 3D Material Finish Swatches */}
            <div className="flex items-center gap-1.5 min-w-0" role="group" aria-label="Finish variants">
              {activeProduct.variants.map((v) => {
                const selected = v.id === activeVariant?.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => selectVariant(v.id)}
                    title={`${v.name}${v.priceDeltaUsd > 0 ? ` (+$${v.priceDeltaUsd})` : ''}`}
                    className={`h-8 px-2 flex items-center gap-1.5 border text-xs sgx-hud-label cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#fdcc0d] bg-[#fdcc0d]/15 text-white'
                        : 'border-[#32527b]/60 bg-[#12161e] text-[#98a2b3] hover:text-white'
                    }`}
                  >
                    <span
                      className="w-3 h-3 border border-white/40 shrink-0"
                      style={{ backgroundColor: v.hex }}
                    />
                    <span className="hidden md:inline max-w-[104px] truncate">{v.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Primary Add to Bag + VR / AR Launchers */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => addToCart(activeProduct.id, activeVariant?.id || '', 1)}
                className="sgx-btn sgx-btn--solid sgx-btn--sm"
              >
                <Plus className="w-4 h-4" />
                <span>Add · ${displayPrice}</span>
              </button>

              <button
                type="button"
                onClick={() => xrHandleRef.current?.enterVR()}
                className="sgx-btn sgx-btn--ground sgx-btn--sm"
                title="Launch Immersive WebXR VR Showroom"
              >
                <Glasses className="w-4 h-4 text-[#00ddff]" />
                <span>VR</span>
              </button>

              <button
                type="button"
                onClick={() => xrHandleRef.current?.enterAR()}
                className={`sgx-btn sgx-btn--copper sgx-btn--sm ${arPreviewMode ? 'is-active' : ''}`}
                title="Launch AR Passthrough / Tabletop Preview"
              >
                <Scan className="w-4 h-4" />
                <span>AR</span>
              </button>
            </div>
          </div>

          {/* Secondary Utility Row: Camera Presets, Scale Ruler, Mobile Joystick, Highbot Guide */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#32527b]/40">
            <div className="flex items-center gap-1" role="group" aria-label="Camera views">
              <Eye className="w-3.5 h-3.5 text-[#00ddff] mr-1 hidden sm:block" />
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setCameraPreset(p.id)}
                  className={`px-2.5 py-1 text-[11px] sgx-hud-label border transition-colors cursor-pointer ${
                    cameraPreset === p.id
                      ? 'border-[#00ddff] bg-[#00ddff]/15 text-[#00ddff]'
                      : 'border-[#2a3340] text-[#98a2b3] hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => playPillarVoice(activeProduct.pillar)}
                title="Reproducir Voz Oficial Highcoon del Pilar (MCP Audio)"
                className="px-2.5 py-1 text-[11px] sgx-hud-label border border-[#00ddff]/65 bg-[#00ddff]/12 text-[#00ddff] hover:bg-[#00ddff] hover:text-[#050505] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Voz</span>
              </button>

              <button
                type="button"
                onClick={() => triggerHoopShot()}
                title="Launch Official high-vibes-ball.glb into SGX Hoop (+25 XP)"
                className="px-2.5 py-1 text-[11px] sgx-hud-label border border-[#b87000] bg-[#b87000]/15 text-[#fdcc0d] hover:bg-[#fdcc0d] hover:text-[#050505] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <CircleDot className="w-3.5 h-3.5" />
                <span>Hoop{identity.hoopScore ? ` (${identity.hoopScore})` : ''}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowDimensions(!showDimensions)}
                className={`px-2.5 py-1 text-[11px] sgx-hud-label border flex items-center gap-1 cursor-pointer ${
                  showDimensions
                    ? 'border-[#fdcc0d] bg-[#fdcc0d]/15 text-[#fdcc0d]'
                    : 'border-[#2a3340] text-[#98a2b3] hover:text-white'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Scale</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileWalkMode(!mobileWalkMode)}
                className={`px-2.5 py-1 text-[11px] sgx-hud-label border flex items-center gap-1 cursor-pointer ${
                  mobileWalkMode
                    ? 'border-[#fdcc0d] bg-[#fdcc0d]/15 text-[#fdcc0d]'
                    : 'border-[#2a3340] text-[#98a2b3] hover:text-white'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Walk Stick</span>
                <span className="sm:hidden">Walk</span>
              </button>

              <button
                type="button"
                onClick={() => setActivePanel(activePanel === 'concierge' ? 'none' : 'concierge')}
                className={`px-2.5 py-1 text-[11px] sgx-hud-label border flex items-center gap-1.5 cursor-pointer ${
                  activePanel === 'concierge'
                    ? 'border-[#fdcc0d] bg-[#fdcc0d] text-[#050505]'
                    : 'border-[#32527b] bg-[#12161e] text-white hover:border-[#fdcc0d]'
                }`}
              >
                <SgxPilotGlyph pilot={identity.pilot} size={18} className="shrink-0" />
                <span>Highbot</span>
              </button>

              <span className="hidden lg:inline-flex items-center gap-1 pl-2 text-[11px] sgx-mono text-[#00ddff]">
                <Box className="w-3.5 h-3.5" />
                {identity.xp} XP
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
