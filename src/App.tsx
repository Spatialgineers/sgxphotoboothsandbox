import React, { useRef } from 'react';
import { SgxStoreProvider, useSgxStore } from './context/SgxStoreContext';
import { ShowroomViewport3D, ShowroomXrHandle } from './components/ShowroomViewport3D';
import { TopBar } from './components/TopBar';
import { BottomDock } from './components/BottomDock';
import { ProductDrawer } from './components/ProductDrawer';
import { SgxPassHub } from './components/SgxPassHub';
import { MerchantStudio } from './components/MerchantStudio';
import { HighbotConcierge } from './components/HighbotConcierge';

const SgxToastBanner: React.FC = () => {
  const { toast } = useSgxStore();
  if (!toast) return null;

  const borderColor =
    toast.accent === 'cyan'
      ? '#00ddff'
      : toast.accent === 'orange'
        ? '#ffbb00'
        : '#fdcc0d';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-18 right-4 sm:right-6 z-40 max-w-xs pointer-events-none"
    >
      <div className="sgx-cut" style={{ ['--sgx-edge' as string]: borderColor }}>
        <div className="sgx-cut-inner px-4 py-2.5 bg-[#0b0e14]">
          <div className="sgx-hud-label text-xs font-bold" style={{ color: borderColor }}>
            {toast.title}
          </div>
          {toast.detail && (
            <div className="text-xs text-[#cbd5e1] mt-0.5">{toast.detail}</div>
          )}
        </div>
      </div>
    </div>
  );
};

const ShowroomShell: React.FC = () => {
  const xrHandleRef = useRef<ShowroomXrHandle | null>(null);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#050505]">
      <TopBar />
      <ShowroomViewport3D xrHandleRef={xrHandleRef} />
      <BottomDock xrHandleRef={xrHandleRef} />
      <ProductDrawer />
      <SgxPassHub />
      <MerchantStudio />
      <HighbotConcierge />
      <SgxToastBanner />
    </main>
  );
};

export const App: React.FC = () => {
  return (
    <SgxStoreProvider>
      <ShowroomShell />
    </SgxStoreProvider>
  );
};

export default App;
