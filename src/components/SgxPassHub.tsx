import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  Film,
  Flame,
  QrCode,
  RefreshCw,
  RotateCw,
  Shuffle,
  UserPlus,
  X,
} from 'lucide-react';
import { useSgxStore } from '../context/SgxStoreContext';
import {
  calculateRank,
  HEADGEAR_LABELS,
  HIGHBOT_PRESETS,
  PILLAR_LIST,
  REACTOR_MISSIONS,
  SGX_PILLARS,
  VISOR_LABELS,
  XP_VOUCHERS,
} from '../data/sgxCatalog';
import { EyelidStyle, PassTab, PillarKey, RelicStyle, SgxRole } from '../types/sgx';
import { SgxPilotGlyph } from './SgxPilotGlyph';
import {
  buildPassQrUrl,
  drawSgxCorporateSeal,
  HoloExportFormat,
  recordHoloStoryVideo,
  renderHoloCardFace,
  renderHoloFormatExport,
} from '../utils/holoCardCanvas';

export const SgxPassHub: React.FC = () => {
  const {
    activePanel,
    setActivePanel,
    passTab,
    setPassTab,
    identity,
    availableXp,
    forgePass,
    updatePilot,
    setPilotConfig,
    markHoloExported,
    redeemVoucher,
    addRolodexContact,
    merchant,
    notify,
  } = useSgxStore();

  // Forge Form State
  const [name, setName] = useState(identity.pass?.name || '');
  const [email, setEmail] = useState(identity.pass?.email || '');
  const [organization, setOrganization] = useState(identity.pass?.organization || '');
  const [role, setRole] = useState<SgxRole>(identity.pass?.role || 'CREATOR');
  const [pillar, setPillar] = useState<PillarKey>(identity.pass?.pillar || 'stage');
  const [experienceMode, setExperienceMode] = useState<'DIGITAL' | 'VR_AR_FLAGSHIP'>(
    identity.pass?.experienceMode || 'VR_AR_FLAGSHIP',
  );

  // Holo Card Interactive 3D Tilt & Flip State
  const holoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cardSide, setCardSide] = useState<'front' | 'back'>('front');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, sweep: 0.35 });
  const [recordingPct, setRecordingPct] = useState<number | null>(null);

  // Rolodex manual code connect
  const [peerCode, setPeerCode] = useState('');

  // Render live Holo Card canvas whenever identity, side, or sweep changes
  useEffect(() => {
    if (activePanel !== 'pass' || passTab !== 'holo') return;
    const canvas = holoCanvasRef.current;
    if (!canvas) return;
    renderHoloCardFace(canvas, identity, cardSide, merchant.storeName, tilt.sweep);
  }, [activePanel, passTab, identity, cardSide, merchant.storeName, tilt.sweep]);

  if (activePanel !== 'pass') return null;

  const rankInfo = calculateRank(identity.xp);

  const handleForgeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    forgePass({ name, email, organization, role, pillar, experienceMode });
    setPassTab('holo');
  };

  const handleDownloadFormat = async (fmt: HoloExportFormat) => {
    const outCanvas = await renderHoloFormatExport(identity, fmt, merchant.storeName);
    const url = outCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `sgx-holo-${fmt}-${identity.pass?.callsign || 'pass'}.png`;
    a.click();
    markHoloExported();
    notify('Holo Card Exported', `Saved ${fmt.toUpperCase()} PNG to your device`, 'yellow');
  };

  const handleDownloadSelloSgx = () => {
    const sealCanvas = document.createElement('canvas');
    sealCanvas.width = 1000;
    sealCanvas.height = 1000;
    const sCtx = sealCanvas.getContext('2d');
    if (!sCtx) return;
    drawSgxCorporateSeal(
      sCtx,
      500,
      500,
      460,
      '#FDCC0D',
      '#00DDFF',
      identity.pass?.serial || '#2026',
    );
    const url = sealCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `sello-spatialgineers-${identity.pass?.callsign || '2026'}.png`;
    a.click();
    markHoloExported();
    notify('Sello Spatialgineers Exported', '1000×1000 transparent corporate seal PNG saved', 'yellow');
  };

  const handleRecordStoryVideo = async () => {
    if (recordingPct !== null) return;
    try {
      setRecordingPct(1);
      const blob = await recordHoloStoryVideo(identity, merchant.storeName, (p) =>
        setRecordingPct(p),
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      a.download = `sgx-holo-story-${identity.pass?.callsign || 'pass'}.${ext}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      markHoloExported();
      notify('6s Story Video Ready', 'Recorded locally on device — zero upload required', 'cyan');
    } catch {
      notify('Video Export Unsupported', 'Use PNG Story 9:16 export on this browser', 'orange');
    } finally {
      setRecordingPct(null);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!identity.pass) {
      setPassTab('forge');
      notify('Forge Your Pass First', 'Create your SGX Pass to generate a personal QR link', 'orange');
      return;
    }
    const url = buildPassQrUrl(identity.pass);
    try {
      await navigator.clipboard.writeText(url);
      notify('Pass Link Copied', 'Share to connect directly into another Rolodex', 'cyan');
    } catch {
      notify('Share Link Ready', url, 'cyan');
    }
  };

  const handleRandomizeHighbot = () => {
    const shells = ['#1c2430', '#14202b', '#261d14', '#24272c', '#e6ebf2', '#fdcc0d'];
    const trims = ['#fdcc0d', '#00ddff', '#b87000', '#32527b', '#ffffff', '#ffbb00'];
    const eyes = ['#00ddff', '#fdcc0d', '#ffbb00', '#ffffff'];
    const eyelids: EyelidStyle[] = ['neutral', 'focused', 'happy', 'visor_slit', 'wide'];
    const patterns: Array<'' | 'grid' | 'circuit' | 'chevron' | 'hex'> = [
      '',
      'grid',
      'circuit',
      'chevron',
      'hex',
    ];
    const relics: RelicStyle[] = ['none', 'back', 'orbit', 'antenna'];

    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    updatePilot({
      eyelid: pick(eyelids),
      colors: {
        shell: pick(shells),
        trim: pick(trims),
        joints: pick(['#32527b', '#49505a', '#5e4324', '#1a1a1a']),
        eyes: pick(eyes),
      },
      pattern: pick(patterns),
      headgear: Math.floor(Math.random() * HEADGEAR_LABELS.length),
      visor: Math.floor(Math.random() * VISOR_LABELS.length),
      chestStyle: Math.random() > 0.5 ? 'gear' : 'pillar',
      relic: pick(relics),
    });
  };

  const handleMissionGo = (target: string) => {
    if (target === 'forge') setPassTab('forge');
    else if (target === 'highbot') setPassTab('highbot');
    else if (target === 'holo') setPassTab('holo');
    else if (target === 'merchant') setActivePanel('merchant');
    else if (target === 'checkout') setActivePanel('cart');
    else setActivePanel('none');
  };

  const handleConnectPeer = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = peerCode.trim().toUpperCase();
    if (!clean) return;
    addRolodexContact(
      clean.startsWith('SGX') ? clean : `SGX26-${clean.slice(0, 4)}-PEER`,
      clean.replace(/^SGX26-/, '').slice(0, 12) || 'PEER-XR',
      'showcase',
      'CREATOR',
    );
    setPeerCode('');
  };

  const tabs: Array<{ id: PassTab; label: string }> = [
    { id: 'holo', label: 'Holo Card' },
    { id: 'forge', label: identity.pass ? 'My SGX Pass' : 'Forge Pass' },
    { id: 'highbot', label: 'Highbot Studio' },
    { id: 'reactor', label: `Reactor · ${identity.xp} XP` },
  ];

  return (
    <div className="fixed inset-0 top-14 z-30 bg-[#05070b]/92 flex items-center justify-center p-3 sm:p-6">
      <div className="sgx-cut w-full max-w-5xl max-h-[calc(100vh-88px)] flex flex-col">
        <div className="sgx-cut-inner sgx-grid-bg flex flex-col max-h-[calc(100vh-90px)] overflow-hidden">
          {/* Modal Header & Tabs */}
          <div className="px-5 py-4 border-b border-[#32527b]/60 flex flex-wrap items-center justify-between gap-4 bg-[#0a0d13]">
            <div className="flex items-center gap-3">
              <SgxPilotGlyph pilot={identity.pilot} size={36} />
              <div>
                <h2 className="sgx-display text-sm sm:text-base font-bold text-white">
                  SGX PASS & HIGHBOT SYSTEM
                </h2>
                <div className="text-xs sgx-mono text-[#00ddff]">
                  {identity.pass
                    ? `${identity.pass.callsign} · ${identity.pass.code} · LVL ${rankInfo.level}`
                    : `Local-First Identity · ${rankInfo.rank} · ${identity.xp} XP`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPassTab(t.id)}
                  className={`sgx-hud-label text-xs font-bold pb-1 border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                    passTab === t.id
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
                className="p-1.5 text-[#98a2b3] hover:text-white cursor-pointer ml-2"
                aria-label="Close SGX Pass Hub"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto sgx-scroll p-5 sm:p-6">
            {/* TAB 1: HOLO CARD STUDIO */}
            {passTab === 'holo' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-4">
                  {/* 3D Tilt Interactive Holo Card Stage */}
                  <div
                    onPointerMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const nx = (e.clientX - rect.left) / rect.width - 0.5;
                      const ny = (e.clientY - rect.top) / rect.height - 0.5;
                      setTilt({ rx: -ny * 14, ry: nx * 18, sweep: (nx + 0.5) });
                    }}
                    onPointerLeave={() => setTilt({ rx: 0, ry: 0, sweep: 0.35 })}
                    className="perspective-[1100px] cursor-pointer select-none"
                    onClick={() => setCardSide((s) => (s === 'front' ? 'back' : 'front'))}
                  >
                    <canvas
                      ref={holoCanvasRef}
                      className="w-full h-auto border border-[#32527b]/70 shadow-2xl transition-transform duration-150 ease-out"
                      style={{
                        transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#98a2b3]">
                    <span>Move pointer to tilt holographic foil · Click card to flip front/back</span>
                    <button
                      type="button"
                      onClick={() => setCardSide((s) => (s === 'front' ? 'back' : 'front'))}
                      className="sgx-btn sgx-btn--ground sgx-btn--sm"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>Flip to {cardSide === 'front' ? 'QR Back' : 'Front'}</span>
                    </button>
                  </div>
                </div>

                {/* Export & Rolodex Actions */}
                <div className="lg:col-span-5 space-y-5">
                  {!identity.pass && (
                    <div className="p-4 border border-[#fdcc0d] bg-[#fdcc0d]/10 space-y-2.5">
                      <div className="sgx-hud-label text-xs font-bold text-[#fdcc0d]">
                        Preview Mode — Pass Not Forged
                      </div>
                      <p className="text-xs text-[#e2e8f0]">
                        Forge your free SGX Pass in 30 seconds to stamp your callsign, unlock a scannable QR code, and activate {merchant.passDiscountPct}% off checkout.
                      </p>
                      <button
                        type="button"
                        onClick={() => setPassTab('forge')}
                        className="sgx-btn sgx-btn--solid sgx-btn--sm w-full"
                      >
                        <Flame className="w-4 h-4" />
                        <span>Forge My SGX Pass</span>
                      </button>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <h3 className="sgx-hud-label text-xs font-bold text-[#00ddff]">
                      Export Holo Card Formats
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadFormat('card')}
                        className="sgx-btn sgx-btn--sm w-full"
                      >
                        <Download className="w-4 h-4" />
                        <span>Card PNG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadFormat('post45')}
                        className="sgx-btn sgx-btn--ground sgx-btn--sm w-full"
                      >
                        <Download className="w-4 h-4" />
                        <span>Post 4:5</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadFormat('story916')}
                        className="sgx-btn sgx-btn--ground sgx-btn--sm w-full"
                      >
                        <Download className="w-4 h-4" />
                        <span>Story 9:16</span>
                      </button>
                      <button
                        type="button"
                        disabled={recordingPct !== null}
                        onClick={handleRecordStoryVideo}
                        className="sgx-btn sgx-btn--copper sgx-btn--sm w-full"
                      >
                        <Film className="w-4 h-4" />
                        <span>
                          {recordingPct !== null ? `Recording ${recordingPct}%` : '6s Story Video'}
                        </span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadSelloSgx}
                        className="sgx-btn sgx-btn--ground sgx-btn--sm w-full"
                        title="Descargar Sello Corporativo Spatialgineers LLC (1000×1000 PNG transparente)"
                      >
                        <Award className="w-4 h-4 text-[#fdcc0d]" />
                        <span>Sello SGX PNG</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyShareUrl}
                        className="sgx-btn sgx-btn--ground sgx-btn--sm w-full"
                      >
                        <Copy className="w-4 h-4" />
                        <span>Copy QR Share Link</span>
                      </button>
                    </div>
                  </div>

                  {/* Rolodex Network Connections */}
                  <div className="pt-4 border-t border-[#2a3340] space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="sgx-hud-label text-xs font-bold text-white">
                        Rolodex Network ({identity.contacts.length})
                      </h3>
                      <QrCode className="w-4 h-4 text-[#00ddff]" />
                    </div>
                    <form onSubmit={handleConnectPeer} className="flex gap-2">
                      <input
                        type="text"
                        value={peerCode}
                        onChange={(e) => setPeerCode(e.target.value)}
                        placeholder="Enter SGX26-XXXX code"
                        className="flex-1 px-3 py-2 bg-[#0f131a] border border-[#32527b] text-xs sgx-mono text-white focus:outline-none focus:border-[#00ddff]"
                      />
                      <button type="submit" className="sgx-btn sgx-btn--sm" aria-label="Add Rolodex contact">
                        <UserPlus className="w-4 h-4" />
                      </button>
                    </form>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto sgx-scroll">
                      {identity.contacts.map((c) => (
                        <div
                          key={c.code}
                          className="px-3 py-2 border border-[#242d3a] bg-[#0f131a] flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">{c.callsign}</span>
                            <span className="text-[#888888] sgx-mono">{c.code}</span>
                          </div>
                          <span
                            className="sgx-mono text-[11px]"
                            style={{ color: SGX_PILLARS[c.pillar].color }}
                          >
                            {SGX_PILLARS[c.pillar].label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: SGX PASS FORGE */}
            {passTab === 'forge' && (
              <form
                onSubmit={handleForgeSubmit}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
              >
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <h3 className="sgx-display text-lg font-bold text-white">
                      {identity.pass ? 'Update Your SGX Pass' : 'Forge Your SGX Pass in 60 Seconds'}
                    </h3>
                    <p className="text-sm text-[#98a2b3] mt-1">
                      Stored local-first on your device (`sgx_identity_v1`). Editing preserves your Pass Code and Reactor XP.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        Full Name / Alias
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="w-full px-3 py-2.5 bg-[#0f131a] border border-[#32527b] text-sm text-white focus:outline-none focus:border-[#00ddff]"
                      />
                    </div>
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="alex@studio.com"
                        className="w-full px-3 py-2.5 bg-[#0f131a] border border-[#32527b] text-sm text-white focus:outline-none focus:border-[#00ddff]"
                      />
                    </div>
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        Organization / Brand (Optional)
                      </label>
                      <input
                        type="text"
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        placeholder="Spatialgineers Lab"
                        className="w-full px-3 py-2.5 bg-[#0f131a] border border-[#32527b] text-sm text-white focus:outline-none focus:border-[#00ddff]"
                      />
                    </div>
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        Storefront Role
                      </label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value as SgxRole)}
                        className="w-full px-3 py-2.5 bg-[#0f131a] border border-[#32527b] text-sm text-white focus:outline-none focus:border-[#00ddff]"
                      >
                        <option value="CREATOR">CREATOR (Visitor)</option>
                        <option value="MERCHANT">MERCHANT (Store Owner)</option>
                        <option value="COLLECTOR">COLLECTOR (Vault VIP)</option>
                        <option value="INITIATE">INITIATE (SGX Guild)</option>
                      </select>
                    </div>
                  </div>

                  {/* 6 Pillar Affinity Selector */}
                  <div className="space-y-2">
                    <label className="sgx-hud-label text-[11px] text-[#98a2b3] block">
                      Select Your Pillar Affinity (Colors Pass, Highbot & Holo Card)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {PILLAR_LIST.map((p) => {
                        const active = pillar === p.key;
                        return (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() => setPillar(p.key)}
                            className={`p-3 border text-left cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#161d29] text-white'
                                : 'border-[#242d3a] bg-[#0f131a] text-[#98a2b3] hover:text-white'
                            }`}
                            style={{ borderColor: active ? p.color : undefined }}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className="sgx-hud-label text-xs font-bold"
                                style={{ color: p.color }}
                              >
                                {p.label}
                              </span>
                              {active && <Check className="w-3.5 h-3.5 text-[#fdcc0d]" />}
                            </div>
                            <div className="text-[11px] text-[#888888] mt-0.5">{p.guildTitle}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Experience Mode */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['VR_AR_FLAGSHIP', 'DIGITAL'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setExperienceMode(m)}
                        className={`p-3 border text-left cursor-pointer ${
                          experienceMode === m
                            ? 'border-[#fdcc0d] bg-[#fdcc0d]/10 text-white'
                            : 'border-[#242d3a] bg-[#0f131a] text-[#98a2b3]'
                        }`}
                      >
                        <div className="sgx-hud-label text-xs font-bold">
                          {m === 'VR_AR_FLAGSHIP' ? 'VR / AR Flagship' : 'Digital Mobile/Web'}
                        </div>
                        <div className="text-[11px] text-[#888888] mt-0.5">
                          {m === 'VR_AR_FLAGSHIP'
                            ? 'Full WebXR showroom + Vault'
                            : 'Instant browser & mobile pass'}
                        </div>
                      </button>
                    ))}
                  </div>

                  <button type="submit" className="sgx-btn sgx-btn--solid w-full sm:w-auto">
                    <Flame className="w-4 h-4" />
                    <span>{identity.pass ? 'Save Pass Changes' : 'Forge SGX Pass (+150 XP)'}</span>
                  </button>
                </div>

                {/* Live Pass Summary Sidebar */}
                <div className="lg:col-span-5 p-5 border border-[#32527b]/70 bg-[#0d1118] space-y-4">
                  <div className="flex items-center gap-4">
                    <SgxPilotGlyph pilot={identity.pilot} size={78} />
                    <div>
                      <div className="sgx-hud-label text-xs text-[#00ddff]">
                        {SGX_PILLARS[pillar].label} · {role}
                      </div>
                      <div className="sgx-display text-lg font-bold text-white">
                        {name.trim() || 'Your Callsign'}
                      </div>
                      <div className="sgx-mono text-xs text-[#fdcc0d] mt-1">
                        {identity.pass?.code || 'SGX26-AUTO-MINT'}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-[#98a2b3] space-y-2 border-t border-[#242d3a] pt-3">
                    <p>Included immediately upon forging:</p>
                    <ul className="space-y-1 text-[#cbd5e1]">
                      <li>· Automatic {merchant.passDiscountPct}% V-Commerce Holder Discount</li>
                      <li>· Scannable Holo Card (PNG, 4:5 Post, 9:16 Story & 6s Video)</li>
                      <li>· Persistent Highbot PilotConfig v2 synced to the 3D showroom</li>
                      <li>· Unlocks SGX.Story Pillar Seal (+150 Reactor XP)</li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPassTab('highbot')}
                    className="sgx-btn sgx-btn--ground sgx-btn--sm w-full"
                  >
                    Customize Highbot Avatar
                  </button>
                </div>
              </form>
            )}

            {/* TAB 3: HIGHBOT STUDIO (PilotConfig v2) */}
            {passTab === 'highbot' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Live 2D Toon Highbot Preview */}
                <div className="lg:col-span-5 p-5 border border-[#32527b]/70 bg-[#0c1017] flex flex-col items-center space-y-4">
                  <div className="w-full flex items-center justify-between text-xs sgx-mono text-[#00ddff]">
                    <span>PILOT CONFIG V2</span>
                    <span>SYNCED TO 3D HOST</span>
                  </div>
                  <SgxPilotGlyph pilot={identity.pilot} size={230} />
                  <div className="grid grid-cols-2 gap-2 w-full">
                    <button
                      type="button"
                      onClick={handleRandomizeHighbot}
                      className="sgx-btn sgx-btn--sm w-full"
                    >
                      <Shuffle className="w-4 h-4" />
                      <span>Randomize</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPassTab('holo')}
                      className="sgx-btn sgx-btn--solid sgx-btn--sm w-full"
                    >
                      <span>View Holo Card</span>
                    </button>
                  </div>
                </div>

                {/* Highbot Customizer Controls */}
                <div className="lg:col-span-7 space-y-5">
                  {/* Pillar Presets */}
                  <div className="space-y-2">
                    <span className="sgx-hud-label text-xs text-[#fdcc0d]">Pillar Presets</span>
                    <div className="flex flex-wrap gap-1.5">
                      {HIGHBOT_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setPilotConfig(preset.config)}
                          className="px-2.5 py-1.5 border border-[#32527b]/70 bg-[#10151f] hover:border-[#fdcc0d] text-xs sgx-hud-label text-white cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Colors */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {(
                      [
                        { key: 'shell', label: 'Shell' },
                        { key: 'trim', label: 'Trim' },
                        { key: 'joints', label: 'Joints' },
                        { key: 'eyes', label: 'Eyes' },
                      ] as const
                    ).map((c) => (
                      <label
                        key={c.key}
                        className="p-2.5 border border-[#242d3a] bg-[#0f131a] flex items-center justify-between cursor-pointer"
                      >
                        <span className="sgx-hud-label text-[11px] text-[#cbd5e1]">{c.label}</span>
                        <input
                          type="color"
                          value={identity.pilot.colors[c.key]}
                          onChange={(e) =>
                            updatePilot({
                              colors: { ...identity.pilot.colors, [c.key]: e.target.value },
                            })
                          }
                          className="w-7 h-7 bg-transparent border-0 cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>

                  {/* XR Visors & Headgear */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1.5">
                        XR Visor
                      </label>
                      <select
                        value={identity.pilot.visor}
                        onChange={(e) => updatePilot({ visor: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-[#0f131a] border border-[#32527b] text-sm text-white"
                      >
                        {VISOR_LABELS.map((lbl, idx) => (
                          <option key={lbl} value={idx}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1.5">
                        Headgear
                      </label>
                      <select
                        value={identity.pilot.headgear}
                        onChange={(e) => updatePilot({ headgear: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-[#0f131a] border border-[#32527b] text-sm text-white"
                      >
                        {HEADGEAR_LABELS.map((lbl, idx) => (
                          <option key={lbl} value={idx}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Face, Pattern, Chest Plate, Relic */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        Expression
                      </label>
                      <select
                        value={identity.pilot.eyelid}
                        onChange={(e) => updatePilot({ eyelid: e.target.value as EyelidStyle })}
                        className="w-full px-2.5 py-2 bg-[#0f131a] border border-[#2a3340] text-xs text-white"
                      >
                        <option value="neutral">Neutral</option>
                        <option value="focused">Focused</option>
                        <option value="happy">Happy</option>
                        <option value="visor_slit">Slit</option>
                        <option value="wide">Wide</option>
                      </select>
                    </div>
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        Pattern
                      </label>
                      <select
                        value={identity.pilot.pattern}
                        onChange={(e) =>
                          updatePilot({
                            pattern: e.target.value as '' | 'grid' | 'circuit' | 'chevron' | 'hex',
                          })
                        }
                        className="w-full px-2.5 py-2 bg-[#0f131a] border border-[#2a3340] text-xs text-white"
                      >
                        <option value="">Smooth</option>
                        <option value="grid">Grid</option>
                        <option value="chevron">Chevron</option>
                        <option value="circuit">Circuit</option>
                        <option value="hex">Hex</option>
                      </select>
                    </div>
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        Chest Emblem
                      </label>
                      <select
                        value={identity.pilot.chestStyle}
                        onChange={(e) =>
                          updatePilot({ chestStyle: e.target.value as 'gear' | 'pillar' })
                        }
                        className="w-full px-2.5 py-2 bg-[#0f131a] border border-[#2a3340] text-xs text-white"
                      >
                        <option value="gear">SGX Gear</option>
                        <option value="pillar">Pillar Core</option>
                      </select>
                    </div>
                    <div>
                      <label className="sgx-hud-label text-[11px] text-[#98a2b3] block mb-1">
                        Relic
                      </label>
                      <select
                        value={identity.pilot.relic}
                        onChange={(e) => updatePilot({ relic: e.target.value as RelicStyle })}
                        className="w-full px-2.5 py-2 bg-[#0f131a] border border-[#2a3340] text-xs text-white"
                      >
                        <option value="none">None</option>
                        <option value="orbit">Orbit Ring</option>
                        <option value="back">Back Crest</option>
                        <option value="antenna">Signal Node</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: REACTOR MISSIONS, SEALS & XP SHOP */}
            {passTab === 'reactor' && (
              <div className="space-y-6">
                {/* Rank & Pillar Seal Strip */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 border border-[#32527b] bg-[#0e131b]">
                    <div className="sgx-hud-label text-[11px] text-[#98a2b3]">Current Rank</div>
                    <div className="sgx-display text-lg font-bold text-white mt-1">
                      Level {rankInfo.level} · {rankInfo.rank}
                    </div>
                    <div className="sgx-mono text-xs text-[#00ddff] mt-1">
                      {identity.xp} Total XP · {availableXp} Spendable XP
                    </div>
                  </div>
                  <div className="md:col-span-2 p-4 border border-[#242d3a] bg-[#0e131b]">
                    <div className="sgx-hud-label text-[11px] text-[#98a2b3] mb-2">
                      Pillar Seals Unlocked ({identity.seals.length}/6)
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {PILLAR_LIST.map((p) => {
                        const unlocked = identity.seals.includes(p.key);
                        return (
                          <div
                            key={p.key}
                            className="p-2 border text-center"
                            style={{
                              borderColor: unlocked ? p.color : '#242d3a',
                              backgroundColor: unlocked ? `${p.color}22` : '#090c11',
                            }}
                          >
                            <div
                              className="sgx-mono text-[11px] font-bold"
                              style={{ color: unlocked ? p.color : '#666666' }}
                            >
                              {p.key.toUpperCase().slice(0, 5)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Mission List */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {REACTOR_MISSIONS.map((m) => {
                    const done = identity.completedMissions.includes(m.id);
                    const p = SGX_PILLARS[m.pillar];
                    return (
                      <div
                        key={m.id}
                        className={`p-4 border flex items-center justify-between gap-3 ${
                          done
                            ? 'border-[#00ddff]/50 bg-[#08161d]'
                            : 'border-[#242d3a] bg-[#0f131a]'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-[11px] sgx-mono">
                            <span style={{ color: p.color }}>{p.label}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#fdcc0d]">+{m.xp} XP</span>
                          </div>
                          <div className="text-sm font-semibold text-white">{m.title}</div>
                          <div className="text-xs text-[#98a2b3]">{m.hint}</div>
                        </div>
                        {done ? (
                          <span className="sgx-mono text-xs text-[#00ddff] shrink-0 flex items-center gap-1">
                            <Check className="w-4 h-4" /> Sealed
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleMissionGo(m.actionTarget)}
                            className="sgx-btn sgx-btn--sm shrink-0"
                          >
                            {m.actionLabel}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Reactor XP Voucher Shop */}
                <div className="pt-4 border-t border-[#32527b]/50 space-y-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#fdcc0d]" />
                    <h3 className="sgx-hud-label text-xs font-bold text-white">
                      Reactor Checkout Rewards (Spend XP)
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {XP_VOUCHERS.map((v) => {
                      const owned = identity.redeemedVouchers.includes(v.code);
                      const active = identity.activeVoucherCode === v.code;
                      return (
                        <div
                          key={v.id}
                          className="p-4 border border-[#32527b]/60 bg-[#0f141d] flex items-center justify-between gap-4"
                        >
                          <div>
                            <div className="sgx-mono text-xs text-[#fdcc0d]">
                              {v.code} · {v.costXp} XP
                            </div>
                            <div className="text-sm font-semibold text-white mt-0.5">{v.title}</div>
                            <div className="text-xs text-[#98a2b3] mt-0.5">{v.description}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => redeemVoucher(v.id)}
                            className={`sgx-btn sgx-btn--sm shrink-0 ${
                              active ? 'sgx-btn--solid' : ''
                            }`}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>{active ? 'Active' : owned ? 'Apply' : `Redeem`}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
