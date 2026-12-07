import React, { useState } from 'react';
import { ArrowUpRight, Send, X } from 'lucide-react';
import { useSgxStore } from '../context/SgxStoreContext';
import { SgxPilotGlyph } from './SgxPilotGlyph';
import { SGX_PILLARS } from '../data/sgxCatalog';

interface ChatMessage {
  id: string;
  sender: 'highbot' | 'user';
  text: string;
  actions?: Array<{ label: string; run: () => void }>;
}

export const HighbotConcierge: React.FC = () => {
  const {
    activePanel,
    setActivePanel,
    identity,
    publishedProducts,
    activeProduct,
    selectProduct,
    addToCart,
    activeVariantId,
    setArPreviewMode,
    openPassHub,
    triggerHighbotWave,
    triggerHoopShot,
    setCameraPreset,
    merchant,
  } = useSgxStore();

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'highbot',
      text: `Ready on the ${merchant.storeName} floor. Every single 3D asset in this arena is an official Spatialgineers MCP GLB. I can stage any of our 12 official GLB products, shoot the High Vibes Ball (+25 XP), reveal the Orbital Guild Easter Egg (+50 XP), or help you forge your SGX Pass.`,
      actions: [
        { label: 'Shoot High Vibes Ball', run: () => { triggerHoopShot(); setActivePanel('none'); } },
        { label: 'Inspect Orbital Core', run: () => { setCameraPreset('orbital'); setActivePanel('none'); } },
        { label: 'Forge SGX Pass', run: () => openPassHub('forge') },
      ],
    },
  ]);

  if (activePanel !== 'concierge') return null;

  const replyToPrompt = (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    const lower = q.toLowerCase();

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: q,
    };

    let botText = '';
    let actions: Array<{ label: string; run: () => void }> = [];

    // Match specific catalog items
    const matchedProd = publishedProducts.find(
      (p) =>
        lower.includes(p.name.toLowerCase().split(' ')[0]) ||
        lower.includes(p.pillar) ||
        (lower.includes('drone') && p.archetype === 'drone') ||
        (lower.includes('wrench') && p.archetype === 'wrench') ||
        (lower.includes('ball') && p.archetype === 'vibes_orb') ||
        (lower.includes('orb') && p.archetype === 'vibes_orb') ||
        (lower.includes('highbot') && p.id === 'prod-highbot-rig'),
    );

    if (lower.includes('easter') || lower.includes('secret') || lower.includes('guild') || lower.includes('core')) {
      botText =
        'Look up at the Overhead Orbital Core (`sgx-icon.glb`)! Orbiting around the upper ring is the official SGX Guild Crest (`Sgxgs 1.glb`). Switch to the Core camera view and click the orbiting Guild Crest to unlock +50 Reactor XP, or launch the High Vibes Ball (`high-vibes-ball.glb`) into the SGX Hoop for +25 XP!';
      actions = [
        { label: 'View Orbital Core', run: () => { setCameraPreset('orbital'); setActivePanel('none'); } },
        { label: 'Shoot High Vibes Ball', run: () => { triggerHoopShot(); setActivePanel('none'); } },
      ];
    } else if (matchedProd) {
      botText = `${matchedProd.name} (${SGX_PILLARS[matchedProd.pillar].label}) is $${matchedProd.priceUsd} with ${matchedProd.variants.length} live 3D finishes and ${matchedProd.inventory} units in stock. Want me to stage it on the hero pedestal?`;
      actions = [
        {
          label: `Stage ${matchedProd.name.split(' ')[0]}`,
          run: () => {
            selectProduct(matchedProd.id);
            setActivePanel('none');
          },
        },
        {
          label: 'Add to Bag',
          run: () => addToCart(matchedProd.id, matchedProd.variants[0]?.id || '', 1),
        },
      ];
    } else if (lower.includes('vr') || lower.includes('ar') || lower.includes('quest') || lower.includes('mobile')) {
      botText =
        'Use the VR button in the bottom dock on Quest/Pico/Vision headsets for full dual-controller laser commerce, thumbstick locomotion, and hand-grab product inspection. Tap AR on mobile or desktop for 1:1 passthrough / tabletop scale preview, or enable Walk Stick to roam on phones.';
      actions = [
        {
          label: 'Toggle AR Preview',
          run: () => {
            setArPreviewMode(true);
            setActivePanel('none');
          },
        },
      ];
    } else if (lower.includes('pass') || lower.includes('holo') || lower.includes('discount') || lower.includes('xp')) {
      botText = `Your SGX Pass is stored local-first, generates a scannable Holo Card (PNG + 6s Story Video), and unlocks ${merchant.passDiscountPct}% off checkout automatically. Complete Reactor missions to earn XP vouchers up to 25% off.`;
      actions = [
        { label: 'Open Holo Card', run: () => openPassHub('holo') },
        { label: 'View Reactor Missions', run: () => openPassHub('reactor') },
      ];
    } else if (lower.includes('shopify') || lower.includes('merchant') || lower.includes('sell') || lower.includes('add product')) {
      botText =
        'Merchant Studio lets you run this showroom like Shopify in VR/AR: publish any of the 13 official Spatialgineers MCP 3D GLB models, adjust pricing and stock live, switch showroom architecture (Semicircle / Flagship / AR Tabletop), and track orders.';
      actions = [{ label: 'Open Merchant Studio', run: () => setActivePanel('merchant') }];
    } else {
      botText = `Currently showcasing ${activeProduct.name} ($${activeProduct.priceUsd}). Ask me about any official SGX 3D GLB, the Orbital Guild Easter Egg, VR/AR controls, or Merchant Studio.`;
      actions = [
        { label: 'Add Active Item to Bag', run: () => addToCart(activeProduct.id, activeVariantId, 1) },
        { label: 'Customize Highbot', run: () => openPassHub('highbot') },
      ];
    }

    triggerHighbotWave();
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: `b-${Date.now() + 1}`, sender: 'highbot', text: botText, actions },
    ]);
    setInput('');
  };

  const quickChips = [
    'Show me the Apex Drone',
    'Where is the Guild Easter Egg?',
    'How do VR & AR modes work?',
    'How do I publish a 3D product?',
  ];

  return (
    <aside
      aria-label="Highbot Spatial Concierge"
      className="fixed top-14 right-0 bottom-0 z-30 w-full sm:w-[400px] bg-[#0a0d13]/96 border-l border-[#32527b]/70 flex flex-col"
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-[#32527b]/55 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <SgxPilotGlyph pilot={identity.pilot} size={38} />
          <div>
            <h2 className="sgx-display text-sm font-bold text-white">HIGHBOT GUIDE</h2>
            <p className="sgx-mono text-[11px] text-[#00ddff]">
              Spatial Showroom Concierge
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActivePanel('none')}
          className="p-1.5 text-[#98a2b3] hover:text-white cursor-pointer"
          aria-label="Close Highbot Guide"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Chat Transcript */}
      <div className="flex-1 overflow-y-auto sgx-scroll p-4 space-y-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col gap-2 ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] px-3.5 py-2.5 text-sm leading-relaxed border ${
                m.sender === 'user'
                  ? 'border-[#fdcc0d] bg-[#fdcc0d]/15 text-white'
                  : 'border-[#32527b]/70 bg-[#111620] text-[#e2e8f0]'
              }`}
            >
              {m.text}
            </div>
            {m.actions && m.actions.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {m.actions.map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    onClick={act.run}
                    className="px-2.5 py-1.5 border border-[#00ddff]/60 bg-[#071921] text-[11px] sgx-hud-label text-[#00ddff] hover:bg-[#00ddff] hover:text-[#050505] flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>{act.label}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Quick Prompt Chips & Input */}
      <div className="p-3.5 border-t border-[#32527b]/55 bg-[#0d1118] space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {quickChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => replyToPrompt(chip)}
              className="px-2 py-1 border border-[#2a3340] bg-[#121721] text-[11px] text-[#98a2b3] hover:text-white hover:border-[#fdcc0d] cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            replyToPrompt(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Highbot to stage or explain..."
            className="flex-1 px-3 py-2 bg-[#090c11] border border-[#32527b] text-sm text-white focus:outline-none focus:border-[#00ddff]"
          />
          <button type="submit" className="sgx-btn sgx-btn--solid sgx-btn--sm px-3" aria-label="Send">
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </aside>
  );
};
