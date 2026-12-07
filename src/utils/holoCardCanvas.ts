import QRCode from 'qrcode';
import {
  OFFICIAL_SGX_URLS,
  PILLAR_LIST,
  SGX_ASSET_PROXY,
  SGX_PILLAR_HOLO_ICONS,
  SGX_PILLARS,
} from '../data/sgxCatalog';
import { PillarKey, PilotConfig, SgxIdentity, SgxPass } from '../types/sgx';

export type HoloExportFormat = 'card' | 'post45' | 'story916';

const holoImageCache = new Map<string, HTMLImageElement>();

function loadHoloImage(rawUrl: string): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const proxied = SGX_ASSET_PROXY(rawUrl);
  const cached = holoImageCache.get(proxied);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      holoImageCache.set(proxied, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = proxied;
  });
}

/**
 * Draws the official Spatialgineers Corporate Seal (`sgx-sello` MCP skill:
 * 40-tooth gear border, concentric inner rings, radial arc text, and center year/bolt emblem).
 */
export function drawSgxCorporateSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  ringColor = '#FDCC0D',
  accentColor = '#00DDFF',
  serial = '#0000',
) {
  ctx.save();
  ctx.translate(cx, cy);
  const scale = radius / 500;
  ctx.scale(scale, scale);

  // 40-tooth gear border (470..494 outer teeth, 458 inner ring)
  const teeth = 40;
  ctx.fillStyle = ringColor;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const r = i % 2 === 0 ? 494 : 468;
    const a1 = (i / (teeth * 2)) * Math.PI * 2;
    const a2 = ((i + 0.5) / (teeth * 2)) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a1) * r, Math.sin(a1) * r);
    else ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r);
  }
  ctx.closePath();
  ctx.arc(0, 0, 446, 0, Math.PI * 2, true);
  ctx.fill('evenodd');

  // Inner concentric accent rings (337 and 322 per `sgx-sello`)
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 337, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 320, 0, Math.PI * 2);
  ctx.stroke();

  // Top & Bottom Arc Text at radius 393
  const topText = 'SPATIALGINEERS LLC · SGX GUILD';
  ctx.fillStyle = ringColor;
  ctx.font = '900 44px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const topSpan = 2.45;
  for (let i = 0; i < topText.length; i++) {
    const frac = i / Math.max(1, topText.length - 1) - 0.5;
    const ang = -Math.PI / 2 + frac * topSpan;
    ctx.save();
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillText(topText[i], 0, -393);
    ctx.restore();
  }

  const botText = 'VERIFIED XR SEAL · 2026';
  const botSpan = 1.85;
  ctx.fillStyle = accentColor;
  ctx.font = '700 40px "Chakra Petch", sans-serif';
  for (let i = 0; i < botText.length; i++) {
    const frac = i / Math.max(1, botText.length - 1) - 0.5;
    const ang = Math.PI / 2 - frac * botSpan;
    ctx.save();
    ctx.rotate(ang - Math.PI / 2);
    ctx.fillText(botText[i], 0, 393);
    ctx.restore();
  }

  // Center stack: Year, SGX Bolt, Accent Rule, Serial
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 48px "Chakra Petch", sans-serif';
  ctx.fillText('2026', 0, -175);

  // Center Lightning Bolt
  ctx.fillStyle = ringColor;
  ctx.beginPath();
  ctx.moveTo(22, -120);
  ctx.lineTo(-48, 8);
  ctx.lineTo(6, 8);
  ctx.lineTo(-22, 120);
  ctx.lineTo(54, -14);
  ctx.lineTo(-4, -14);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-170, 148);
  ctx.lineTo(170, 148);
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.font = '700 52px "Share Tech Mono", monospace';
  ctx.fillText(serial, 0, 205);

  ctx.restore();
}

export function buildPassQrUrl(pass: SgxPass): string {
  const payload = {
    c: pass.code,
    n: pass.callsign,
    p: pass.pillar,
    r: pass.role,
  };
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://summit.spatialgineers.com';
  return `${origin}/?pase=${encoded}`;
}

function drawChamferRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

/** Draws a crisp 2D Toon Highbot portrait directly onto a Canvas context */
export function drawHighbotPortrait(
  ctx: CanvasRenderingContext2D,
  pilot: PilotConfig,
  cx: number,
  cy: number,
  size: number,
) {
  const s = size / 220;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);

  const shell = pilot.colors.shell;
  const trim = pilot.colors.trim;
  const joints = pilot.colors.joints;
  const eyes = pilot.colors.eyes;

  // Aura ring behind Highbot
  const grad = ctx.createRadialGradient(0, -10, 12, 0, -10, 108);
  grad.addColorStop(0, `${trim}44`);
  grad.addColorStop(1, 'rgba(5,5,5,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, -10, 108, 0, Math.PI * 2);
  ctx.fill();

  // Optional orbital relic
  if (pilot.relic === 'orbit') {
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -12, 92, 26, -0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = eyes;
    ctx.beginPath();
    ctx.arc(82, -26, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shoulders / torso
  ctx.fillStyle = shell;
  ctx.strokeStyle = '#050505';
  ctx.lineWidth = 4;
  drawChamferRect(ctx, -64, 48, 128, 60, 14);
  ctx.fill();
  ctx.stroke();

  // Chest trim & plate
  ctx.fillStyle = joints;
  drawChamferRect(ctx, -38, 58, 76, 38, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = trim;
  if (pilot.chestStyle === 'gear') {
    ctx.beginPath();
    ctx.arc(0, 77, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#050505';
    ctx.beginPath();
    ctx.arc(0, 77, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.lineTo(14, 77);
    ctx.lineTo(0, 92);
    ctx.lineTo(-14, 77);
    ctx.closePath();
    ctx.fill();
  }

  // Neck joint
  ctx.fillStyle = joints;
  ctx.fillRect(-16, 34, 32, 18);
  ctx.strokeRect(-16, 34, 32, 18);

  // Raccoon Highcoon Robot Ears
  if (pilot.parts.ears) {
    // Left ear
    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.moveTo(-54, -46);
    ctx.lineTo(-70, -96);
    ctx.lineTo(-18, -68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(-48, -54);
    ctx.lineTo(-60, -83);
    ctx.lineTo(-28, -66);
    ctx.closePath();
    ctx.fill();

    // Right ear
    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.moveTo(54, -46);
    ctx.lineTo(70, -96);
    ctx.lineTo(18, -68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(48, -54);
    ctx.lineTo(60, -83);
    ctx.lineTo(28, -66);
    ctx.closePath();
    ctx.fill();
  }

  // Headgear
  if (pilot.headgear === 3) {
    // Bolt antenna
    ctx.strokeStyle = trim;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -70);
    ctx.lineTo(6, -104);
    ctx.lineTo(-6, -100);
    ctx.lineTo(2, -124);
    ctx.stroke();
  } else if (pilot.headgear === 4) {
    // Signal Halo
    ctx.strokeStyle = eyes;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -98, 42, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Main Head Chassis
  ctx.fillStyle = shell;
  ctx.strokeStyle = '#050505';
  ctx.lineWidth = 4.5;
  drawChamferRect(ctx, -64, -70, 128, 106, 20);
  ctx.fill();
  ctx.stroke();

  // Headband trim
  if (pilot.parts.band) {
    ctx.fillStyle = trim;
    ctx.fillRect(-62, -62, 124, 12);
    ctx.strokeRect(-62, -62, 124, 12);
  }

  // Side ear discs / headphones
  if (pilot.parts.discs || pilot.headgear === 1) {
    ctx.fillStyle = pilot.headgear === 1 ? trim : joints;
    ctx.fillRect(-76, -34, 14, 42);
    ctx.strokeRect(-76, -34, 14, 42);
    ctx.fillRect(62, -34, 14, 42);
    ctx.strokeRect(62, -34, 14, 42);
  }

  // Raccoon Bandit Mask
  ctx.fillStyle = '#0c0f14';
  drawChamferRect(ctx, -52, -36, 104, 44, 10);
  ctx.fill();

  // Glowing Eyes
  ctx.fillStyle = eyes;
  const eyeH =
    pilot.eyelid === 'focused'
      ? 11
      : pilot.eyelid === 'visor_slit'
        ? 7
        : pilot.eyelid === 'wide'
          ? 20
          : 15;
  ctx.fillRect(-35, -22, 22, eyeH);
  ctx.fillRect(13, -22, 22, eyeH);

  // Visor overlay
  if (pilot.visor > 0) {
    ctx.fillStyle = `${eyes}33`;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3;
    const vh = pilot.visor === 2 || pilot.visor === 3 ? 24 : 38;
    drawChamferRect(ctx, -58, -34, 116, vh, 8);
    ctx.fill();
    ctx.stroke();
  }

  // Highcoon snout / nose + whiskers
  ctx.fillStyle = '#10141b';
  ctx.beginPath();
  ctx.moveTo(-10, 14);
  ctx.lineTo(10, 14);
  ctx.lineTo(0, 24);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = trim;
  ctx.lineWidth = 2.5;
  [-1, 1].forEach((dir) => {
    ctx.beginPath();
    ctx.moveTo(dir * 32, 14);
    ctx.lineTo(dir * 56, 10);
    ctx.moveTo(dir * 32, 22);
    ctx.lineTo(dir * 54, 24);
    ctx.stroke();
  });

  ctx.restore();
}

export async function renderHoloCardFace(
  canvas: HTMLCanvasElement,
  identity: SgxIdentity,
  side: 'front' | 'back',
  storeName: string,
  sweepPhase = 0.35,
): Promise<void> {
  const W = 1050;
  const H = 660;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const pass = identity.pass;
  const pillarKey: PillarKey = pass?.pillar || 'stage';
  const pillar = SGX_PILLARS[pillarKey];
  const accent = pillar.color === '#FFFFFF' ? '#00DDFF' : pillar.color;

  // Base Obsidian Surface
  ctx.fillStyle = '#06080c';
  ctx.fillRect(0, 0, W, H);

  // Engineering 40px technical grid
  ctx.strokeStyle = 'rgba(50, 82, 123, 0.24)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 35) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 35) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Pillar corner energy glow
  const glow = ctx.createRadialGradient(W * 0.82, H * 0.25, 30, W * 0.82, H * 0.25, 420);
  glow.addColorStop(0, `${accent}35`);
  glow.addColorStop(1, 'rgba(6,8,12,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer 45-degree SGX Chamfer Frame
  drawChamferRect(ctx, 22, 22, W - 44, H - 44, 28);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  drawChamferRect(ctx, 34, 34, W - 68, H - 68, 20);
  ctx.strokeStyle = 'rgba(50, 82, 123, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Holographic specular light sweep
  const sx = -260 + sweepPhase * (W + 520);
  const sweep = ctx.createLinearGradient(sx - 120, 0, sx + 120, H);
  sweep.addColorStop(0, 'rgba(255,255,255,0)');
  sweep.addColorStop(0.5, 'rgba(253,204,13,0.11)');
  sweep.addColorStop(0.62, 'rgba(0,221,255,0.14)');
  sweep.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sweep;
  ctx.fillRect(22, 22, W - 44, H - 44);

  if (side === 'front') {
    const [sgxLogoImg, pillarHoloImg] = await Promise.all([
      loadHoloImage(OFFICIAL_SGX_URLS.holoSgxLogo),
      loadHoloImage(SGX_PILLAR_HOLO_ICONS[pillarKey]),
    ]);

    // Top Header Band with official /holo/sgxLogo.png emblem
    if (sgxLogoImg) {
      ctx.drawImage(sgxLogoImg, 64, 62, 54, 54);
    }
    const headerX = sgxLogoImg ? 132 : 64;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 28px Orbitron, sans-serif';
    ctx.fillText('SGX PASS', headerX, 92);

    ctx.fillStyle = '#00DDFF';
    ctx.font = '600 18px "Share Tech Mono", monospace';
    ctx.fillText(storeName.toUpperCase(), headerX, 124);

    // Role & Pillar tag on top right + official /holo/<pillar>.png watermark
    if (pillarHoloImg) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.drawImage(pillarHoloImg, W - 220, 165, 150, 150);
      ctx.restore();
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = accent;
    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.fillText(pass ? pass.role : 'GUEST PREVIEW', W - 64, 88);
    ctx.fillStyle = '#98A2B3';
    ctx.font = '600 18px "Share Tech Mono", monospace';
    ctx.fillText(pillar.label.toUpperCase(), W - 64, 118);
    ctx.textAlign = 'left';

    // Horizontal hairline divider
    ctx.strokeStyle = 'rgba(50, 82, 123, 0.7)';
    ctx.beginPath();
    ctx.moveTo(64, 146);
    ctx.lineTo(W - 64, 146);
    ctx.stroke();

    // Left Highbot Portrait Frame
    drawChamferRect(ctx, 64, 178, 300, 324, 18);
    ctx.fillStyle = 'rgba(14, 18, 24, 0.9)';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    drawHighbotPortrait(ctx, identity.pilot, 214, 344, 240);

    // Right Identity Metadata
    ctx.fillStyle = '#98A2B3';
    ctx.font = '600 16px "Chakra Petch", sans-serif';
    ctx.fillText('CALLSIGN', 404, 212);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 46px Orbitron, sans-serif';
    ctx.fillText((pass?.callsign || 'UNFORGED').slice(0, 16), 404, 268);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 24px "Exo 2", sans-serif';
    ctx.fillText(pass?.name || 'Forge your pass to claim identity', 404, 314);

    if (pass?.organization) {
      ctx.fillStyle = '#98A2B3';
      ctx.font = '500 20px "Exo 2", sans-serif';
      ctx.fillText(pass.organization, 404, 350);
    }

    // Telemetry grid inside card
    const statsY = 415;
    const cols = [
      { k: 'PASS CODE', v: pass?.code || 'SGX26-DEMO-0000' },
      { k: 'SERIAL', v: pass?.serial || '#0000' },
      { k: 'REACTOR XP', v: `${identity.xp.toLocaleString()} XP` },
    ];
    cols.forEach((col, i) => {
      const bx = 404 + i * 200;
      ctx.fillStyle = '#888888';
      ctx.font = '600 14px "Chakra Petch", sans-serif';
      ctx.fillText(col.k, bx, statsY);
      ctx.fillStyle = i === 2 ? '#FDCC0D' : '#00DDFF';
      ctx.font = '700 20px "Share Tech Mono", monospace';
      ctx.fillText(col.v, bx, statsY + 30);
    });

    // Bottom Seal Bar
    ctx.fillStyle = '#888888';
    ctx.font = '600 14px "Chakra Petch", sans-serif';
    ctx.fillText('PILLAR SEALS', 404, 495);

    PILLAR_LIST.forEach((p, idx) => {
      const sxPos = 404 + idx * 96;
      const unlocked = identity.seals.includes(p.key);
      drawChamferRect(ctx, sxPos, 510, 86, 32, 7);
      ctx.fillStyle = unlocked ? `${p.color}33` : 'rgba(26,26,26,0.6)';
      ctx.fill();
      ctx.strokeStyle = unlocked ? p.color : '#333333';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = unlocked ? '#FFFFFF' : '#666666';
      ctx.font = '600 12px "Share Tech Mono", monospace';
      ctx.fillText(p.key.slice(0, 5).toUpperCase(), sxPos + 14, 530);
    });

    // Official Sello Corporativo Spatialgineers (`sgx-sello`) holographic stamp on bottom-right corner
    drawSgxCorporateSeal(
      ctx,
      W - 120,
      360,
      68,
      '#FDCC0D',
      '#00DDFF',
      pass?.serial || '#0000',
    );

    // Footer Signature
    ctx.fillStyle = '#888888';
    ctx.font = '600 15px "Share Tech Mono", monospace';
    ctx.fillText('SPATIALGINEERS · VR/AR COMMERCE CREDENTIAL', 64, H - 56);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FDCC0D';
    ctx.fillText('SPATIALGINEERS.COM', W - 64, H - 56);
    ctx.textAlign = 'left';
  } else {
    // BACK SIDE: QR Code + Official Sello Spatialgineers (`sgx-sello`) + Vault Info
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 26px Orbitron, sans-serif';
    ctx.fillText('VERIFIED SPATIAL CREDENTIAL', 64, 92);

    ctx.fillStyle = '#00DDFF';
    ctx.font = '600 16px "Share Tech Mono", monospace';
    ctx.fillText('SCAN QR TO CONNECT ROLODEX OR VERIFY VAULT PERKS', 64, 124);

    // Real scannable QR code on left
    const qrUrl = pass
      ? buildPassQrUrl(pass)
      : 'https://summit.spatialgineers.com/?pase=preview';

    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, qrUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#050505', light: '#FFFFFF' },
    });

    drawChamferRect(ctx, 64, 168, 316, 316, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.drawImage(qrCanvas, 82, 186, 280, 280);

    // Right column: V-Commerce Privileges & Official Sello Corporativo Spatialgineers (`sgx-sello`)
    ctx.fillStyle = '#FDCC0D';
    ctx.font = '700 20px "Chakra Petch", sans-serif';
    ctx.fillText('ACTIVE SGX V-COMMERCE PRIVILEGES', 424, 198);

    const perks = [
      '01. 10% Automatic SGX Pass Holder Checkout Discount',
      '02. Unlimited WebXR VR Showroom & AR Tabletop Drops',
      '03. Highbot PilotConfig v2 Synced Across Devices',
      '04. Reactor XP Mission Seals & Redeemable Vouchers',
      '05. Digital Vault 360° Asset Ownership Ledger',
    ];
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '500 19px "Exo 2", sans-serif';
    perks.forEach((line, i) => {
      ctx.fillText(line, 424, 246 + i * 42);
    });

    // Stamp prominent Sello Corporativo Spatialgineers (`sgx-sello`) on the bottom-right of back face
    drawSgxCorporateSeal(
      ctx,
      W - 135,
      495,
      82,
      '#FDCC0D',
      '#00DDFF',
      pass?.serial || '#2026',
    );

    ctx.fillStyle = '#98A2B3';
    ctx.font = '600 16px "Share Tech Mono", monospace';
    ctx.fillText(`CODE: ${pass?.code || 'SGX26-DEMO-0000'}`, 64, 536);
    ctx.fillText(`SEALS: ${identity.seals.length}/6   ·   XP: ${identity.xp}`, 424, 536);
    ctx.fillStyle = '#FDCC0D';
    ctx.fillText('SPATIALGINEERS SUMMIT 2026 · 11–13 DIC 2026', 64, H - 56);
  }
}

export async function renderHoloFormatExport(
  identity: SgxIdentity,
  format: HoloExportFormat,
  storeName: string,
): Promise<HTMLCanvasElement> {
  const cardCanvas = document.createElement('canvas');
  await renderHoloCardFace(cardCanvas, identity, 'front', storeName, 0.45);

  if (format === 'card') {
    return cardCanvas;
  }

  const out = document.createElement('canvas');
  out.width = 1080;
  out.height = format === 'post45' ? 1350 : 1920;
  const ctx = out.getContext('2d')!;
  const pillarKey: PillarKey = identity.pass?.pillar || 'stage';
  const accent = SGX_PILLARS[pillarKey].color;

  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, out.width, out.height);

  // Subtle technical grid
  ctx.strokeStyle = 'rgba(50,82,123,0.22)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= out.width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, out.height);
    ctx.stroke();
  }
  for (let y = 0; y <= out.height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(out.width, y);
    ctx.stroke();
  }

  // Pillar glow
  const g = ctx.createRadialGradient(
    out.width / 2,
    out.height * 0.48,
    40,
    out.width / 2,
    out.height * 0.48,
    560,
  );
  g.addColorStop(0, `${accent}33`);
  g.addColorStop(1, 'rgba(5,5,5,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, out.width, out.height);

  // Top Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDCC0D';
  ctx.font = '700 26px "Chakra Petch", sans-serif';
  ctx.fillText(storeName.toUpperCase(), out.width / 2, format === 'story916' ? 240 : 140);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 54px Orbitron, sans-serif';
  ctx.fillText('SGX HOLO PASS', out.width / 2, format === 'story916' ? 315 : 215);

  // Place card centered
  const cw = 960;
  const ch = Math.round((cw * 660) / 1050);
  const cy = Math.round((out.height - ch) / 2);
  ctx.drawImage(cardCanvas, (out.width - cw) / 2, cy, cw, ch);

  // Bottom tags
  ctx.fillStyle = '#00DDFF';
  ctx.font = '600 24px "Share Tech Mono", monospace';
  ctx.fillText(
    `${identity.pass?.callsign || 'CREATOR'} · ${SGX_PILLARS[pillarKey].label.toUpperCase()}`,
    out.width / 2,
    cy + ch + 90,
  );
  ctx.fillStyle = '#98A2B3';
  ctx.font = '500 22px "Exo 2", sans-serif';
  ctx.fillText(
    '#Spatialgineers  #SGXVCommerce  #SGXPass',
    out.width / 2,
    cy + ch + 140,
  );

  return out;
}

/** Records a 6-second 9:16 Holo Story Video directly on device using MediaRecorder */
export async function recordHoloStoryVideo(
  identity: SgxIdentity,
  storeName: string,
  onProgress?: (pct: number) => void,
): Promise<Blob> {
  const W = 720;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const cardCanvas = document.createElement('canvas');
  await renderHoloCardFace(cardCanvas, identity, 'front', storeName, 0.3);

  const mimeType = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1')
    ? 'video/mp4;codecs=avc1'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const pillarKey: PillarKey = identity.pass?.pillar || 'stage';
  const accent = SGX_PILLARS[pillarKey].color;

  return new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => reject(new Error('Video recording failed.'));
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    recorder.start();

    const durationMs = 6000;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      onProgress?.(Math.round(t * 100));

      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, W, H);

      // Animated subtle grid drift
      ctx.strokeStyle = 'rgba(50,82,123,0.26)';
      ctx.lineWidth = 1;
      const drift = (elapsed * 0.025) % 40;
      for (let x = -40; x <= W + 40; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x + drift, 0);
        ctx.lineTo(x + drift, H);
        ctx.stroke();
      }
      for (let y = 0; y <= H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Glow frame
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, W - 36, H - 36);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#FDCC0D';
      ctx.font = '700 22px "Chakra Petch", sans-serif';
      ctx.fillText(storeName.toUpperCase(), W / 2, 160);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 38px Orbitron, sans-serif';
      ctx.fillText('SGX HOLO PASS', W / 2, 215);

      // Slow zoom push + subtle tilt
      const scale = 0.94 + t * 0.08;
      const cw = 640 * scale;
      const ch = ((640 * 660) / 1050) * scale;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      ctx.save();
      ctx.drawImage(cardCanvas, cx, cy, cw, ch);

      // Two holographic specular sweeps across the card
      const sweepPhase = (t * 2) % 1;
      const sx = cx - 120 + sweepPhase * (cw + 240);
      const sw = ctx.createLinearGradient(sx - 60, cy, sx + 60, cy + ch);
      sw.addColorStop(0, 'rgba(255,255,255,0)');
      sw.addColorStop(0.5, 'rgba(253,204,13,0.28)');
      sw.addColorStop(0.65, 'rgba(0,221,255,0.28)');
      sw.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sw;
      ctx.fillRect(cx, cy, cw, ch);
      ctx.restore();

      ctx.fillStyle = '#00DDFF';
      ctx.font = '600 18px "Share Tech Mono", monospace';
      ctx.fillText(
        `${identity.pass?.callsign || 'SPATIALGINEER'} · ${SGX_PILLARS[pillarKey].label.toUpperCase()}`,
        W / 2,
        H - 180,
      );
      ctx.fillStyle = '#98A2B3';
      ctx.font = '500 16px "Exo 2", sans-serif';
      ctx.fillText('#Spatialgineers  #SGXVCommerce', W / 2, H - 140);

      if (elapsed < durationMs) {
        requestAnimationFrame(step);
      } else {
        recorder.stop();
      }
    };

    requestAnimationFrame(step);
  });
}
