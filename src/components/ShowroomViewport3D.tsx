import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import {
  OFFICIAL_SGX_URLS,
  PILLAR_LIST,
  SGX_ASSET_PROXY,
  SGX_ETCH_TEXTURES,
  SGX_PILLARS,
  SGX_PILLAR_HOLO_ICONS,
} from '../data/sgxCatalog';
import { useSgxStore } from '../context/SgxStoreContext';
import { finishColor, hallFinish } from '../lib/sgxPillars3d';
import { PillarKey, PillarMeta, ProductVariant, SpatialProduct } from '../types/sgx';

export interface ShowroomXrHandle {
  enterVR: () => Promise<void>;
  enterAR: () => Promise<void>;
  exitXR: () => Promise<void>;
}

interface ShowroomViewport3DProps {
  xrHandleRef: React.MutableRefObject<ShowroomXrHandle | null>;
}

// Reusable scratch math objects (zero GC inside animation loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _pointer = new THREE.Vector2();

const FLOOR_VERT = `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FLOOR_FRAG = `
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uRippleTime;
  uniform vec3 uRippleColor;

  void main() {
    float dist = length(vWorldPos.xz);
    float fade = smoothstep(22.0, 2.0, dist);

    // Dual-scale technical engineering grid (sgx-shaders)
    vec2 g1 = abs(fract(vWorldPos.xz * 1.0 - 0.5) - 0.5) / fwidth(vWorldPos.xz * 1.0);
    float line1 = 1.0 - min(min(g1.x, g1.y), 1.0);

    vec2 g2 = abs(fract(vWorldPos.xz * 0.25 - 0.5) - 0.5) / fwidth(vWorldPos.xz * 0.25);
    float line2 = 1.0 - min(min(g2.x, g2.y), 1.0);

    float radialPulse = 0.5 + 0.5 * sin(dist * 0.65 - uTime * 1.3);
    vec3 col = mix(vec3(0.02, 0.025, 0.035), uColorA * 0.42, line1 * 0.55);
    col += uColorB * line2 * (0.28 + 0.14 * radialPulse);

    // Expanding energy ripple on XP / purchase / product dock / basket
    float rippleRadius = uRippleTime * 8.5;
    float rippleBand = exp(-abs(dist - rippleRadius) * 2.2) * smoothstep(2.4, 0.0, uRippleTime);
    col += uRippleColor * rippleBand * 0.85;

    float alpha = clamp((line1 * 0.45 + line2 * 0.75 + rippleBand * 0.7 + 0.12) * fade, 0.0, 0.95);
    gl_FragColor = vec4(col, alpha);
  }
`;

const FRESNEL_VERT = `
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRESNEL_FRAG = `
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  uniform vec3 uColor;
  uniform float uTime;
  void main() {
    float fresnel = pow(1.0 - abs(dot(vNormalW, vViewDirW)), 2.3);
    float pulse = 0.78 + 0.22 * sin(uTime * 2.4);
    gl_FragColor = vec4(uColor * pulse, fresnel * 0.72);
  }
`;

/** Detects software WebGL renderers (SwiftShader, llvmpipe, WARP) for adaptive render cost */
function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function drawSpatialKioskTexture(
  product: SpatialProduct,
  variant: ProductVariant | undefined,
  hoveredZone: 'prev' | 'next' | 'add' | 'checkout' | null,
  inVault: boolean,
  cartCount: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 460;
  const ctx = canvas.getContext('2d')!;
  const pillar = SGX_PILLARS[product.pillar];
  const price = product.priceUsd + (variant?.priceDeltaUsd || 0);

  ctx.fillStyle = 'rgba(8, 11, 16, 0.94)';
  ctx.fillRect(0, 0, 1024, 460);

  // Chamfered SGX Frame
  ctx.strokeStyle = inVault ? '#FDCC0D' : pillar.color;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(32, 10);
  ctx.lineTo(1014, 10);
  ctx.lineTo(1014, 428);
  ctx.lineTo(982, 450);
  ctx.lineTo(10, 450);
  ctx.lineTo(10, 32);
  ctx.closePath();
  ctx.stroke();

  // Header metadata
  ctx.fillStyle = '#00DDFF';
  ctx.font = '700 22px monospace';
  ctx.fillText(`${pillar.label.toUpperCase()}  ·  ${product.sku}  ·  100% SGX MCP GLB`, 48, 56);

  ctx.textAlign = 'right';
  ctx.fillStyle = inVault ? '#FDCC0D' : '#98A2B3';
  ctx.fillText(inVault ? 'VAULT OWNED' : `BAG: ${cartCount}`, 976, 56);
  ctx.textAlign = 'left';

  // Product Name & Price
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 42px sans-serif';
  ctx.fillText(product.name.slice(0, 30), 48, 126);

  ctx.fillStyle = '#98A2B3';
  ctx.font = '600 24px sans-serif';
  ctx.fillText(
    `Finish: ${variant?.name || 'Standard'}  ·  ${product.dimensionsCm.w}×${product.dimensionsCm.h}×${product.dimensionsCm.d} cm`,
    48,
    174,
  );

  ctx.fillStyle = '#FDCC0D';
  ctx.font = '900 54px monospace';
  ctx.fillText(`$${price.toFixed(0)}`, 48, 250);

  ctx.fillStyle = '#00DDFF';
  ctx.font = '700 26px monospace';
  ctx.fillText(`${(price / 2880).toFixed(3)} ETH`, 260, 246);

  // Interactive 3D Kiosk Buttons (Left-to-Right UV Zones)
  const buttons: Array<{
    id: 'prev' | 'next' | 'add' | 'checkout';
    x: number;
    w: number;
    label: string;
    primary?: boolean;
  }> = [
    { id: 'prev', x: 48, w: 140, label: '< PREV' },
    { id: 'next', x: 204, w: 140, label: 'NEXT >' },
    { id: 'add', x: 368, w: 300, label: 'ADD TO BAG', primary: true },
    { id: 'checkout', x: 688, w: 288, label: 'OPEN CHECKOUT' },
  ];

  buttons.forEach((b) => {
    const active = hoveredZone === b.id;
    ctx.fillStyle = active
      ? '#FDCC0D'
      : b.primary
        ? 'rgba(253, 204, 13, 0.16)'
        : 'rgba(50, 82, 123, 0.25)';
    ctx.strokeStyle = b.primary || active ? '#FDCC0D' : '#32527B';
    ctx.lineWidth = 4;
    ctx.fillRect(b.x, 310, b.w, 96);
    ctx.strokeRect(b.x, 310, b.w, 96);

    ctx.fillStyle = active ? '#050505' : b.primary ? '#FDCC0D' : '#FFFFFF';
    ctx.font = '700 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, 368);
    ctx.textAlign = 'left';
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Official Guild Hall Pillar Station Screen (sgx-guild-hall + sgx-pilares):
 * Navy #05080F panel with accent bar, title in Orbitron, role & covers in Share Tech Mono
 */
function drawGuildHallPillarPlaque(pillar: PillarMeta, isActive: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 280;
  const ctx = canvas.getContext('2d')!;
  const accent = finishColor(pillar);

  // Guild Hall Navy Panel Background (#05080F)
  ctx.fillStyle = isActive ? 'rgba(9, 15, 28, 0.97)' : 'rgba(5, 8, 15, 0.94)';
  ctx.fillRect(0, 0, 640, 280);

  // Top Accent Bar in Pillar Color
  ctx.fillStyle = accent;
  ctx.fillRect(12, 10, 616, 12);

  // Chamfered 45° Frame
  ctx.strokeStyle = isActive ? '#FDCC0D' : accent;
  ctx.lineWidth = isActive ? 5 : 3;
  ctx.beginPath();
  ctx.moveTo(26, 10);
  ctx.lineTo(628, 10);
  ctx.lineTo(628, 252);
  ctx.lineTo(610, 270);
  ctx.lineTo(12, 270);
  ctx.lineTo(12, 24);
  ctx.closePath();
  ctx.stroke();

  // Official Brand Pillar Name in Orbitron
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 38px Orbitron, sans-serif';
  ctx.fillText(pillar.label, 32, 76);

  // Active indicator tag on right
  ctx.textAlign = 'right';
  ctx.fillStyle = isActive ? '#FDCC0D' : pillar.textColor;
  ctx.font = '700 20px "Share Tech Mono", monospace';
  ctx.fillText(isActive ? '● ACTIVO' : 'GUILD HALL', 604, 72);
  ctx.textAlign = 'left';

  // Official Guild Role (Storytellers, Showcasers, Sparkers, Stagers, Systematizers, Synthesizers)
  ctx.fillStyle = pillar.textColor;
  ctx.font = '700 24px "Share Tech Mono", monospace';
  ctx.fillText(`${pillar.guildTitle.toUpperCase()}  ·  PILAR OFICIAL`, 32, 118);

  // Official Covers text from sgx-pilares
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 21px sans-serif';
  ctx.fillText(pillar.covers.slice(0, 46), 32, 166);

  // Niches preview line in Share Tech Mono
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 18px "Share Tech Mono", monospace';
  ctx.fillText(pillar.niches.slice(0, 4).join(' · '), 32, 204);

  // Footer CTA bar
  ctx.fillStyle = isActive ? 'rgba(253, 204, 13, 0.16)' : 'rgba(20, 28, 40, 0.85)';
  ctx.fillRect(28, 222, 584, 34);
  ctx.fillStyle = isActive ? '#FDCC0D' : pillar.textColor;
  ctx.font = '700 18px "Share Tech Mono", monospace';
  ctx.fillText(
    isActive ? '▸ ESTACIÓN SELECCIONADA · TOCA PARA VOZ HIGHCOON' : '▸ TOCA ESTACIÓN PARA ABRIR PILAR',
    40,
    245,
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp 3D Price & Product Name Holo-Tag mounted on every buyable showroom bay pedestal */
function drawBayPriceTag(product: SpatialProduct): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 200;
  const ctx = canvas.getContext('2d')!;
  const pillarMeta = SGX_PILLARS[product.pillar];
  const accent = finishColor(pillarMeta);

  // Dark SGX Navy plate
  ctx.fillStyle = 'rgba(5, 9, 18, 0.96)';
  ctx.fillRect(0, 0, 512, 200);

  // Top accent strip
  ctx.fillStyle = accent;
  ctx.fillRect(10, 8, 492, 10);

  // Chamfered 45° frame
  ctx.strokeStyle = '#FDCC0D';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(22, 8);
  ctx.lineTo(502, 8);
  ctx.lineTo(502, 178);
  ctx.lineTo(486, 192);
  ctx.lineTo(10, 192);
  ctx.lineTo(10, 20);
  ctx.closePath();
  ctx.stroke();

  // Pillar / Store badge + Price in Signature Yellow
  ctx.fillStyle = pillarMeta.textColor;
  ctx.font = '700 18px "Share Tech Mono", monospace';
  ctx.fillText(`EN VENTA · ${pillarMeta.label.toUpperCase()}`, 26, 48);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FDCC0D';
  ctx.font = '900 38px Orbitron, sans-serif';
  ctx.fillText(`$${product.priceUsd}`, 486, 56);
  ctx.textAlign = 'left';

  // Product Name (2-line safe truncation)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px Orbitron, sans-serif';
  ctx.fillText(product.name.slice(0, 22), 26, 110);

  // Subtitle / Action CTA bar
  ctx.fillStyle = 'rgba(253, 204, 13, 0.16)';
  ctx.fillRect(24, 136, 464, 38);
  ctx.fillStyle = '#FDCC0D';
  ctx.font = '700 20px "Share Tech Mono", monospace';
  ctx.fillText('▸ CLIC PARA INSPECCIONAR Y COMPRAR', 38, 162);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const ShowroomViewport3D: React.FC<ShowroomViewport3DProps> = ({ xrHandleRef }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const store = useSgxStore();
  const storeRef = useRef(store);
  storeRef.current = store;

  const [webglError, setWebglError] = useState(false);
  const [loadingGlb, setLoadingGlb] = useState(false);
  const [selectedHallPillar, setSelectedHallPillar] = useState<PillarKey | null>(null);

  // Mobile Virtual Joystick state
  const joyDeltaRef = useRef({ x: 0, y: 0 });
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);

  // Imperative refs to update Three.js scene without tearing down WebGLRenderer
  const sceneSyncRef = useRef<{
    syncHeroProduct: () => void;
    syncHighbot: () => void;
    syncLayoutAndEnv: () => void;
    syncKiosk: () => void;
    triggerRipple: (hex: string) => void;
    triggerWave: () => void;
    launchHoopBall: () => void;
    applyCameraPreset: (preset: string) => void;
  } | null>(null);

  // Mount Three.js + WebXR once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Official SGX Guild Hall Tone Mapping (sgx-guild-hall + sgx-pilares: NeutralToneMapping, exposure 1.0)
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.xr.enabled = true;

    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Check WebXR VR & AR support
    if ('xr' in navigator && navigator.xr) {
      Promise.all([
        navigator.xr.isSessionSupported('immersive-vr').catch(() => false),
        navigator.xr.isSessionSupported('immersive-ar').catch(() => false),
      ]).then(([vr, ar]) => {
        storeRef.current.setXrSupported({ vr, ar });
      });
    }

    // Scene & Studio Environment (Official Guild Hall Look: Navy #05080F, Fog(navy, 22, 48), envIntensity 0.35)
    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0x05080f);
    scene.background = bgColor;
    scene.fog = new THREE.Fog(0x05080f, 22, 48);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.35; // Dark gunmetal, like the Guild Hall (a bright room washes the metal out)
    pmremGenerator.dispose();

    // Player Rig for VR Locomotion & Camera
    // Keep at world origin (0, 0, 0) on desktop/mobile so OrbitControls operates cleanly in true world space;
    // shifted forward to z = 3.6 exclusively when an immersive-vr session starts.
    const playerRig = new THREE.Group();
    playerRig.position.set(0, 0, 0);
    scene.add(playerRig);

    const camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.08,
      90,
    );
    camera.position.set(0, 2.75, 6.2);
    playerRig.add(camera);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.35, -1.8);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.0;
    controls.maxDistance = 18.0;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    // Official Guild Hall Lighting (sgx-guild-hall: HemisphereLight(0xbcd6ff, 0x0a0f18, 0.55) + Stage SpotLight)
    const hemiLight = new THREE.HemisphereLight(0xbcd6ff, 0x0a0f18, 0.68);
    scene.add(hemiLight);

    const stageSpotLight = new THREE.SpotLight(0xfff1c2, 65, 26, Math.PI / 4.5, 0.5, 1.35);
    stageSpotLight.position.set(0, 6.8, 1.0);
    stageSpotLight.target.position.set(0, 1.0, -2.0);
    scene.add(stageSpotLight);
    scene.add(stageSpotLight.target);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
    keyLight.position.set(4.0, 7.5, 4.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 24;
      keyLight.shadow.camera.left = -8;
      keyLight.shadow.camera.right = 8;
      keyLight.shadow.camera.top = 8;
      keyLight.shadow.camera.bottom = -8;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimCyanLight = new THREE.PointLight(0x00ddff, 14, 18);
    rimCyanLight.position.set(-4.2, 3.6, -4.5);
    scene.add(rimCyanLight);

    const accentGoldLight = new THREE.PointLight(0xfdcc0d, 12, 18);
    accentGoldLight.position.set(4.2, 3.2, -4.5);
    scene.add(accentGoldLight);

    // Showroom Environment Group (hidden cleanly in AR Passthrough)
    const showroomEnvGroup = new THREE.Group();
    scene.add(showroomEnvGroup);

    // Official Guild Hall Cyan Dust Particles (sgx-guild-hall: 320 particles #9FE9FF, additive, opacity 0.4; 120 on light devices)
    const dustCount = isSoftwareGl ? 120 : 320;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 20;
      dustPositions[i * 3 + 1] = 0.35 + Math.random() * 5.8;
      dustPositions[i * 3 + 2] = -9.0 + Math.random() * 14;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0x9fe9ff,
        size: 0.045,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    showroomEnvGroup.add(dustPoints);

    // Official Guild Hall Backdrop Neon Strips & Twin SGX Lightning Bolts (placed cleanly on back wall behind the 6 pillars)
    const makeSgxBoltPoints = (cx: number, cy: number, cz: number, scale: number) => [
      new THREE.Vector3(cx + 0.22 * scale, cy + 0.95 * scale, cz),
      new THREE.Vector3(cx - 0.28 * scale, cy + 0.12 * scale, cz),
      new THREE.Vector3(cx + 0.04 * scale, cy + 0.12 * scale, cz),
      new THREE.Vector3(cx - 0.24 * scale, cy - 0.95 * scale, cz),
      new THREE.Vector3(cx + 0.32 * scale, cy - 0.08 * scale, cz),
      new THREE.Vector3(cx - 0.02 * scale, cy - 0.08 * scale, cz),
      new THREE.Vector3(cx + 0.22 * scale, cy + 0.95 * scale, cz),
    ];
    const boltMatGold = new THREE.LineBasicMaterial({ color: 0xfdcc0d, transparent: true, opacity: 0.72 });
    const boltMatCyan = new THREE.LineBasicMaterial({ color: 0x00ddff, transparent: true, opacity: 0.72 });
    const leftHallBolt = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(makeSgxBoltPoints(-4.0, 4.2, -8.4, 1.25)),
      boltMatCyan,
    );
    const rightHallBolt = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(makeSgxBoltPoints(4.0, 4.2, -8.4, 1.25)),
      boltMatGold,
    );
    showroomEnvGroup.add(leftHallBolt, rightHallBolt);

    // Official SGX Energy Grid Shader Floor
    const floorUniforms = {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(0x32527b) },
      uColorB: { value: new THREE.Color(0x00ddff) },
      uRippleTime: { value: 10.0 },
      uRippleColor: { value: new THREE.Color(0xfdcc0d) },
    };
    const floorMat = new THREE.ShaderMaterial({
      uniforms: floorUniforms,
      vertexShader: FLOOR_VERT,
      fragmentShader: FLOOR_FRAG,
      transparent: true,
      depthWrite: false,
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0.0;
    showroomEnvGroup.add(floorMesh);

    // Dark base slab under grid so shadows receive cleanly
    const floorBase = new THREE.Mesh(
      new THREE.CircleGeometry(22, 48),
      new THREE.MeshStandardMaterial({ color: 0x06080d, roughness: 0.85, metalness: 0.15 }),
    );
    floorBase.rotation.x = -Math.PI / 2;
    floorBase.position.y = -0.02;
    floorBase.receiveShadow = !isSoftwareGl;
    showroomEnvGroup.add(floorBase);

    // Architectural Showroom Overhead Halo Ring (elevated cleanly into upper airspace at y = 4.95)
    const overheadRing = new THREE.Mesh(
      new THREE.TorusGeometry(5.4, 0.038, 12, 72),
      new THREE.MeshStandardMaterial({
        color: 0x32527b,
        emissive: 0x00ddff,
        emissiveIntensity: 0.35,
        metalness: 0.8,
        roughness: 0.25,
      }),
    );
    overheadRing.rotation.x = Math.PI / 2;
    overheadRing.position.set(0, 4.95, -2.6);
    showroomEnvGroup.add(overheadRing);

    // Center Hero Pedestal Assembly (cleanly anchored at (0, 0, -1.2), 0.90m high)
    const heroPedestalGroup = new THREE.Group();
    heroPedestalGroup.position.set(0, 0, -1.2);
    showroomEnvGroup.add(heroPedestalGroup);

    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.96, 1.14, 0.20, 8),
      new THREE.MeshStandardMaterial({ color: 0x12161e, metalness: 0.88, roughness: 0.24 }),
    );
    pedBase.position.y = 0.10;
    pedBase.receiveShadow = !isSoftwareGl;
    heroPedestalGroup.add(pedBase);

    const pedStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.64, 0.78, 0.62, 8),
      new THREE.MeshStandardMaterial({ color: 0x19202b, metalness: 0.82, roughness: 0.28 }),
    );
    pedStem.position.y = 0.51;
    heroPedestalGroup.add(pedStem);

    const pedTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.82, 0.08, 32),
      new THREE.MeshStandardMaterial({ color: 0x0c1016, metalness: 0.92, roughness: 0.16 }),
    );
    pedTop.position.y = 0.86;
    heroPedestalGroup.add(pedTop);

    const holoRingMat = new THREE.MeshBasicMaterial({ color: 0xfdcc0d });
    const holoRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.018, 12, 64), holoRingMat);
    holoRing.rotation.x = Math.PI / 2;
    holoRing.position.y = 0.91;
    heroPedestalGroup.add(holoRing);

    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0x00ddff,
      transparent: true,
      opacity: 0.75,
    });
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.01, 10, 48), innerRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.94;
    heroPedestalGroup.add(innerRing);

    // Secondary Side Gallery Merchandising Bays (Left & Right Wings — zero overlap with Back Pillars)
    const bayGroup = new THREE.Group();
    showroomEnvGroup.add(bayGroup);
    const bayHitMeshes: THREE.Mesh[] = [];

    // 6 Official SGX Guild Hall Pillar Stations (`Pilares/Opt/*.glb` + `hallFinish` + Station Screens)
    const perimeterPillarGroup = new THREE.Group();
    showroomEnvGroup.add(perimeterPillarGroup);
    const pillarHitMeshes: THREE.Mesh[] = [];
    const pillarEnergyBeams: Array<{
      pillarKey: PillarKey;
      pillarMeta: PillarMeta;
      line: THREE.Line;
      mat: THREE.LineDashedMaterial;
      monumentAnchor: THREE.Group;
      ringMat: THREE.MeshBasicMaterial;
      plaqueMat: THREE.MeshBasicMaterial;
      setHallGlow?: (g: number) => void;
    }> = [];

    // Central Overhead Orbital Core (`sgx-icon.glb`) + Fresnel Energy Shell (`sgx-shaders`) at y = 4.95
    const orbitalCoreGroup = new THREE.Group();
    orbitalCoreGroup.position.set(0, 4.95, -2.6);
    showroomEnvGroup.add(orbitalCoreGroup);

    const fresnelUniforms = {
      uColor: { value: new THREE.Color(0x00ddff) },
      uTime: { value: 0 },
    };
    const fresnelShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.84, 24, 24),
      new THREE.ShaderMaterial({
        uniforms: fresnelUniforms,
        vertexShader: FRESNEL_VERT,
        fragmentShader: FRESNEL_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    orbitalCoreGroup.add(fresnelShell);

    const orbitalCoreModelAnchor = new THREE.Group();
    orbitalCoreGroup.add(orbitalCoreModelAnchor);

    // High-Orbit SGX Guild Crest Easter Egg (`Sgxgs 1.glb` — elevated safely at y = 4.65)
    const guildEasterEggGroup = new THREE.Group();
    guildEasterEggGroup.position.set(3.2, 4.65, -2.6);
    showroomEnvGroup.add(guildEasterEggGroup);

    const guildOrbHitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    guildEasterEggGroup.add(guildOrbHitMesh);

    const guildOrbRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.012, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xfdcc0d }),
    );
    guildEasterEggGroup.add(guildOrbRing);

    // Autonomous Patrol Recon Drone (`apex-drone.glb` — high upper airspace y = 3.75, >1.5m above all pillars/bays)
    const patrolDroneGroup = new THREE.Group();
    patrolDroneGroup.position.set(-3.2, 3.75, -1.6);
    showroomEnvGroup.add(patrolDroneGroup);

    const droneScanCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 1.1, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x00ddff,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    droneScanCone.position.y = -0.62;
    patrolDroneGroup.add(droneScanCone);

    // Tu Estudio 3D High Vibes Ball Hoop Station (`high-vibes-ball.glb`) — Clean Left Front Flank (mirrors Highbot!)
    const hoopStationGroup = new THREE.Group();
    showroomEnvGroup.add(hoopStationGroup);

    // Symmetric Left Front Flank Launch Pad (-2.55, 0.56, 1.05) shooting outward-left to unobstructed Hoop (-4.35, 2.25, 2.45)
    const ballPadPos = new THREE.Vector3(-2.55, 0.56, 1.05);
    const hoopTargetPos = new THREE.Vector3(-4.35, 2.25, 2.45);

    const ballLaunchPedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.30, 0.38, 0.52, 8),
      new THREE.MeshStandardMaterial({ color: 0x151a22, metalness: 0.85, roughness: 0.25 }),
    );
    ballLaunchPedestal.position.set(ballPadPos.x, 0.26, ballPadPos.z);
    hoopStationGroup.add(ballLaunchPedestal);

    const ballLaunchRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.012, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xb87000 }),
    );
    ballLaunchRing.rotation.x = Math.PI / 2;
    ballLaunchRing.position.set(ballPadPos.x, 0.53, ballPadPos.z);
    hoopStationGroup.add(ballLaunchRing);

    const vibesBallAnchor = new THREE.Group();
    vibesBallAnchor.position.copy(ballPadPos);
    hoopStationGroup.add(vibesBallAnchor);

    const vibesBallHitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    vibesBallAnchor.add(vibesBallHitMesh);

    // Oriented SGX Energy Hoop Assembly facing the Launch Pad cleanly
    const hoopAssembly = new THREE.Group();
    hoopAssembly.position.set(hoopTargetPos.x, 0, hoopTargetPos.z);
    hoopAssembly.lookAt(ballPadPos.x, 0, ballPadPos.z);
    hoopStationGroup.add(hoopAssembly);

    const hoopPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.065, 2.45, 8),
      new THREE.MeshStandardMaterial({ color: 0x18202c, metalness: 0.88, roughness: 0.22 }),
    );
    hoopPost.position.set(0, 1.22, -0.36);
    hoopAssembly.add(hoopPost);

    const hoopBackboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.62, 0.04),
      new THREE.MeshStandardMaterial({
        color: 0x0d131c,
        metalness: 0.7,
        roughness: 0.2,
        transparent: true,
        opacity: 0.82,
      }),
    );
    hoopBackboard.position.set(0, hoopTargetPos.y + 0.18, -0.32);
    hoopAssembly.add(hoopBackboard);

    const hoopBackboardBorder = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.92, 0.62, 0.04)),
      new THREE.LineBasicMaterial({ color: 0x00ddff }),
    );
    hoopBackboard.add(hoopBackboardBorder);

    const hoopRimMat = new THREE.MeshBasicMaterial({ color: 0xfdcc0d });
    const hoopRim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 12, 36), hoopRimMat);
    hoopRim.rotation.x = Math.PI / 2;
    hoopRim.position.set(0, hoopTargetPos.y, 0);
    hoopAssembly.add(hoopRim);

    // AR Tabletop Mat (visible in AR Preview Mode)
    const arTableMatGroup = new THREE.Group();
    arTableMatGroup.position.set(0, 0.9, -1.2);
    arTableMatGroup.visible = false;
    scene.add(arTableMatGroup);

    const arSurface = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.05, 0.02, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1c2430,
        transparent: true,
        opacity: 0.45,
        roughness: 0.7,
      }),
    );
    arTableMatGroup.add(arSurface);

    const arReticle = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.76, 48),
      new THREE.MeshBasicMaterial({ color: 0xfdcc0d, side: THREE.DoubleSide }),
    );
    arReticle.rotation.x = -Math.PI / 2;
    arReticle.position.y = 0.015;
    arTableMatGroup.add(arReticle);

    // Hero Product Mount + Bounding Box Dimensions Cage (centered at y = 1.62 above 0.90m pedestal)
    const productMount = new THREE.Group();
    productMount.position.set(0, 1.62, -1.2);
    scene.add(productMount);

    const dimCage = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.18, 1.18, 1.18)),
      new THREE.LineBasicMaterial({ color: 0x00ddff, transparent: true, opacity: 0.75 }),
    );
    dimCage.visible = false;
    productMount.add(dimCage);

    // 3D Spatial Kiosk Panel (compact and low at z = +0.45 so Hero & Buyable Bays stay 100% unobstructed)
    const kioskMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.24, 0.56),
      new THREE.MeshBasicMaterial({ transparent: true }),
    );
    kioskMesh.position.set(0, 0.66, 0.45);
    kioskMesh.rotation.x = -Math.PI * 0.22;
    scene.add(kioskMesh);

    // Live 3D Highbot Showroom Host Mount (`highbot.glb` — symmetric Right Front Flank at +2.55, +1.05)
    const highbotHostGroup = new THREE.Group();
    highbotHostGroup.position.set(2.55, 0.02, 1.05);
    highbotHostGroup.rotation.y = -0.62;
    scene.add(highbotHostGroup);

    const highbotPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.54, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: 0x151a22, metalness: 0.85, roughness: 0.25 }),
    );
    highbotPad.position.y = 0.04;
    highbotHostGroup.add(highbotPad);

    const highbotPadRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.012, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x00ddff }),
    );
    highbotPadRing.rotation.x = Math.PI / 2;
    highbotPadRing.position.y = 0.09;
    highbotHostGroup.add(highbotPadRing);

    const highbotAvatarAnchor = new THREE.Group();
    highbotAvatarAnchor.position.y = 0.08;
    highbotHostGroup.add(highbotAvatarAnchor);

    // GLTF + Draco + Meshopt Loader with Unified Promise Cache (100% Real Official SGX GLBs)
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(
      'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/',
    );
    const gltfLoader = new GLTFLoader();
    gltfLoader.setCrossOrigin('anonymous');
    gltfLoader.setDRACOLoader(dracoLoader);
    gltfLoader.setMeshoptDecoder(MeshoptDecoder);

    const glbCache = new Map<string, THREE.Group>();
    const glbPending = new Map<string, Promise<THREE.Group>>();
    let activeHeroModel: THREE.Object3D | null = null;
    let currentLoadToken = 0;

    function resolveLoadUrl(rawUrl: string): string {
      if (
        rawUrl.startsWith('https://summit.spatialgineers.com/') ||
        rawUrl.startsWith('https://cdn.spatialgineers.com/')
      ) {
        return SGX_ASSET_PROXY(rawUrl);
      }
      return rawUrl;
    }

    /** Strips or clamps excessively bright embedded KHR_lights_punctual lights inside Blender GLBs */
    function sanitizeLoadedGlbScene(root: THREE.Group): THREE.Group {
      const lightsToRemove: THREE.Object3D[] = [];
      root.traverse((child) => {
        if ((child as THREE.Light).isLight) {
          lightsToRemove.push(child);
        }
      });
      lightsToRemove.forEach((l) => l.parent?.remove(l));
      return root;
    }

    function loadOfficialGlb(rawUrl: string): Promise<THREE.Group> {
      const url = resolveLoadUrl(rawUrl);
      const cached = glbCache.get(url);
      if (cached) return Promise.resolve(cached);

      const pending = glbPending.get(url);
      if (pending) return pending;

      const promise = new Promise<THREE.Group>((resolve, reject) => {
        gltfLoader.load(
          url,
          (gltf) => {
            const clean = sanitizeLoadedGlbScene(gltf.scene);
            glbCache.set(url, clean);
            glbPending.delete(url);
            resolve(clean);
          },
          undefined,
          (err) => {
            glbPending.delete(url);
            reject(err);
          },
        );
      });
      glbPending.set(url, promise);
      return promise;
    }

    function cloneNormalizedGlb(
      sourceObj: THREE.Object3D,
      targetSize: number,
      scaleMult = 1.0,
      exactMaxDim = false,
    ): THREE.Group {
      const clone = sourceObj.clone(true);
      clone.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.material = Array.isArray(mesh.material)
            ? mesh.material.map((m) => m.clone())
            : mesh.material.clone();
          if (!isSoftwareGl) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        }
      });

      const box = new THREE.Box3().setFromObject(clone);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      // Equalize perceived visual volume for elongated models (wrench, drone) while capping footprint cleanly
      const volDim = Math.cbrt(
        Math.max(size.x, 0.001) * Math.max(size.y, 0.001) * Math.max(size.z, 0.001),
      );
      const blendedDim = exactMaxDim ? maxDim : maxDim * 0.72 + volDim * 0.28;
      const rawScale = (targetSize / Math.max(blendedDim, 0.001)) * scaleMult;
      const maxAllowedScale = (targetSize * 1.18 * scaleMult) / maxDim;
      const scale = exactMaxDim ? (targetSize / maxDim) * scaleMult : Math.min(rawScale, maxAllowedScale);

      clone.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
      clone.scale.setScalar(scale);

      const wrapper = new THREE.Group();
      wrapper.add(clone);
      return wrapper;
    }

    function applyVariantFinish(obj: THREE.Object3D, variant: ProductVariant | undefined) {
      if (!variant) return;
      const isDefaultOriginal =
        variant.id.endsWith('-original') ||
        variant.id.endsWith('-factory') ||
        variant.id.endsWith('-std') ||
        variant.id.endsWith('-studio');

      const tintColor = new THREE.Color(variant.hex);
      const emissiveColor = variant.emissiveHex ? new THREE.Color(variant.emissiveHex) : null;

      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
              if (!m.userData._origColor) {
                m.userData._origColor = m.color.clone();
                m.userData._origMetalness = m.metalness;
                m.userData._origRoughness = m.roughness;
                m.userData._origEmissive = m.emissive.clone();
              }
              if (isDefaultOriginal) {
                m.color.copy(m.userData._origColor);
                m.metalness = m.userData._origMetalness;
                m.roughness = m.userData._origRoughness;
                m.emissive.copy(m.userData._origEmissive);
              } else {
                m.color.copy(m.userData._origColor).lerp(tintColor, 0.72);
                m.metalness = variant.metalness;
                m.roughness = variant.roughness;
                if (emissiveColor) m.emissive.copy(emissiveColor);
              }
              m.needsUpdate = true;
            }
          });
        }
      });
    }

    function normalizeAndMountHero(
      sourceObj: THREE.Object3D,
      variant: ProductVariant | undefined,
      targetSize = 1.12,
    ) {
      if (activeHeroModel) {
        productMount.remove(activeHeroModel);
      }
      const activeProd = storeRef.current.activeProduct;
      const isPillar = activeProd.archetype === 'pillar_monument';
      const wrapper = cloneNormalizedGlb(
        sourceObj,
        isPillar ? 1.05 : targetSize,
        variant?.scaleMultiplier || 1.0,
        isPillar,
      );
      if (isPillar) {
        // Official Guild Hall finish for brand/pillar sculptures (sgx-pilares + sgx-guild-hall)
        const pMeta = SGX_PILLARS[activeProd.pillar];
        const accentHex = variant ? variant.hex : finishColor(pMeta);
        hallFinish(wrapper, accentHex, 0.34);
      } else {
        applyVariantFinish(wrapper, variant);
      }
      productMount.add(wrapper);
      activeHeroModel = wrapper;
    }

    // --- 1. Populate 6 Official Guild Hall Pillar Pedestal Stations (`sgx-guild-hall` + `sgx-pilares`) ---
    // Spacious Back Sanctuary Arc with 1.88m–2.0m spacing and zero intervening objects:
    // Story, Showcase, Spark on Left Wing; Stage, System, Synthesize on Right Wing
    const guildHallPillarCoords: Array<{ x: number; z: number }> = [
      { x: -5.40, z: -5.60 }, // 0: SGX.Story (Left outer)
      { x: -3.65, z: -6.35 }, // 1: SGX.Showcase (Left mid)
      { x: -1.90, z: -6.85 }, // 2: SGX.Spark (Left inner)
      { x: 1.90, z: -6.85 },  // 3: SGX.Stage (Right inner)
      { x: 3.65, z: -6.35 },  // 4: SGX.System (Right mid)
      { x: 5.40, z: -5.60 },  // 5: SGX.Synthesize (Right outer)
    ];

    PILLAR_LIST.forEach((pillarMeta, i) => {
      const coord = guildHallPillarCoords[i] || { x: (i - 2.5) * 1.9, z: -6.0 };
      const px = coord.x;
      const pz = coord.z;
      const fColor = finishColor(pillarMeta);

      const station = new THREE.Group();
      station.position.set(px, 0, pz);
      // Face toward the Hall center-front so every Orbitron / Share Tech Mono station plaque reads clearly
      station.lookAt(px * 0.28, 0, 2.5);
      perimeterPillarGroup.add(station);

      // Guild Hall Dark Gunmetal Pedestal Base & Octagonal Column (uniform 0.96m height)
      const pedFoot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.66, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: 0x0b1018, metalness: 0.92, roughness: 0.25 }),
      );
      pedFoot.position.y = 0.07;
      station.add(pedFoot);

      const pedCol = new THREE.Mesh(
        new THREE.CylinderGeometry(0.44, 0.50, 0.72, 8),
        new THREE.MeshStandardMaterial({ color: 0x111824, metalness: 0.9, roughness: 0.28 }),
      );
      pedCol.position.y = 0.50;
      station.add(pedCol);

      const pedCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.46, 0.10, 16),
        new THREE.MeshStandardMaterial({ color: 0x141c28, metalness: 0.94, roughness: 0.22 }),
      );
      pedCap.position.y = 0.91;
      station.add(pedCap);

      // Lit Neon Edge Rings on Guild Hall Pedestal in finishColor(pillarMeta)
      const ringMat = new THREE.MeshBasicMaterial({ color: fColor });
      const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.016, 10, 36), ringMat);
      topRing.rotation.x = Math.PI / 2;
      topRing.position.y = 0.96;
      station.add(topRing);

      const bottomRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.012, 8, 32),
        new THREE.MeshBasicMaterial({ color: fColor, transparent: true, opacity: 0.65 }),
      );
      bottomRing.rotation.x = Math.PI / 2;
      bottomRing.position.y = 0.14;
      station.add(bottomRing);

      // Guild Hall Station Holo Screen (Orbitron title + Share Tech Mono role & covers)
      const plaqueTex = drawGuildHallPillarPlaque(pillarMeta, false);
      const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true });
      const plaqueMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.45), plaqueMat);
      plaqueMesh.position.set(0, 0.52, 0.54);
      plaqueMesh.rotation.x = -0.18;
      station.add(plaqueMesh);

      // Subtle Volumetric Hall Spotlight Column above Pedestal
      const beamCol = new THREE.Mesh(
        new THREE.CylinderGeometry(0.40, 0.50, 3.2, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: fColor,
          transparent: true,
          opacity: 0.05,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beamCol.position.y = 2.55;
      station.add(beamCol);

      // Sculpture Holder at y = 1.56 (exact 0.95 m normalized sculpture floating cleanly above the 0.96 m pedestal)
      const monumentAnchor = new THREE.Group();
      monumentAnchor.position.y = 1.56;
      station.add(monumentAnchor);

      // Clickable raycast volume covering both the pedestal screen and the 0.95m pillar sculpture
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.70, 0.70, 2.4, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.y = 1.20;
      hitMesh.userData.pillarKey = pillarMeta.key;
      station.add(hitMesh);
      pillarHitMeshes.push(hitMesh);

      // Energy Beam connecting Overhead Orbital Core `(0, 4.95, -2.6)` cleanly to this Guild Hall Pillar Pedestal
      const beamGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 4.95, -2.6),
        new THREE.Vector3(px, 2.20, pz),
      ]);
      const beamMat = new THREE.LineDashedMaterial({
        color: fColor,
        dashSize: 0.38,
        gapSize: 0.22,
        transparent: true,
        opacity: 0.42,
      });
      const beamLine = new THREE.Line(beamGeo, beamMat);
      beamLine.computeLineDistances();
      perimeterPillarGroup.add(beamLine);

      const stationRecord: (typeof pillarEnergyBeams)[number] = {
        pillarKey: pillarMeta.key,
        pillarMeta,
        line: beamLine,
        mat: beamMat,
        monumentAnchor,
        ringMat,
        plaqueMat,
      };
      pillarEnergyBeams.push(stationRecord);

      // Load the official Spatialgineers Pillar GLB (`Story opt.glb`, `Showcase opt.glb`, `Spark Opt.glb`, etc.)
      // Normalized to exact 0.95 m (official Guild Hall size) with the exact `hallFinish`!
      loadOfficialGlb(pillarMeta.glbUrl)
        .then((glbScene) => {
          const model = cloneNormalizedGlb(glbScene, 0.95, 1.0, true);
          const isCurrent = storeRef.current.activeProduct.pillar === pillarMeta.key;
          const finish = hallFinish(model, fColor, isCurrent ? 0.52 : 0.30);
          stationRecord.setHallGlow = finish.setGlow;
          monumentAnchor.add(model);
        })
        .catch(() => {});
    });

    // --- 2. Load Central Overhead SGX Orbital Core (`sgx-icon.glb`) with Guild Hall finish ---
    loadOfficialGlb(OFFICIAL_SGX_URLS.sgxIconGlb)
      .then((glbScene) => {
        const coreModel = cloneNormalizedGlb(glbScene, 1.05, 1.0, true);
        hallFinish(coreModel, '#FDCC0D', 0.35);
        orbitalCoreModelAnchor.add(coreModel);
      })
      .catch(() => {});

    // --- 3. Load High-Orbit SGX Guild Crest Easter Egg (`Sgxgs 1.glb`) with Guild Hall finish ---
    loadOfficialGlb(OFFICIAL_SGX_URLS.guildOrbGlb)
      .then((glbScene) => {
        const guildModel = cloneNormalizedGlb(glbScene, 0.68, 1.0, true);
        hallFinish(guildModel, '#00DDFF', 0.35);
        guildEasterEggGroup.add(guildModel);
      })
      .catch(() => {});

    // --- 4. Load Autonomous Patrol Recon Drone (`apex-drone.glb`) ---
    let patrolDroneModel: THREE.Group | null = null;
    loadOfficialGlb(OFFICIAL_SGX_URLS.apexDroneGlb)
      .then((glbScene) => {
        patrolDroneModel = cloneNormalizedGlb(glbScene, 0.68);
        patrolDroneGroup.add(patrolDroneModel);
      })
      .catch(() => {});

    // --- 5. Load Official High Vibes Ball (`high-vibes-ball.glb`) + MCP Ball Textures for Hoop Station ---
    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin('anonymous');
    const texCache = new Map<string, THREE.Texture>();

    function loadOfficialTexture(rawUrl: string, repeat = 1): Promise<THREE.Texture> {
      const url = resolveLoadUrl(rawUrl);
      const cached = texCache.get(`${url}#${repeat}`);
      if (cached) return Promise.resolve(cached);
      return new Promise((resolve, reject) => {
        textureLoader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(repeat, repeat);
            texCache.set(`${url}#${repeat}`, tex);
            resolve(tex);
          },
          undefined,
          reject,
        );
      });
    }

    let hoopBallModel: THREE.Group | null = null;
    let ballFlightProgress = -1; // -1 = resting on launch pad, 0..1 = in flight toward hoop
    let ballTexIdx = 0;
    const ballTexUrls = [
      OFFICIAL_SGX_URLS.texBallCircuit,
      OFFICIAL_SGX_URLS.texBallGears,
      OFFICIAL_SGX_URLS.texBallHex,
    ];

    loadOfficialGlb(OFFICIAL_SGX_URLS.highVibesBallGlb)
      .then((glbScene) => {
        hoopBallModel = cloneNormalizedGlb(glbScene, 0.38, 1.0, true);
        vibesBallAnchor.add(hoopBallModel);
      })
      .catch(() => {});

    function launchHoopBall() {
      if (ballFlightProgress >= 0) return; // already mid-flight
      ballFlightProgress = 0;
      // Cycle official MCP ball texture (`ball-circuit.jpg`, `ball-gears.jpg`, `ball-hex.jpg`) on shot
      const nextTexUrl = ballTexUrls[ballTexIdx % ballTexUrls.length];
      ballTexIdx++;
      loadOfficialTexture(nextTexUrl, 1)
        .then((tex) => {
          if (!hoopBallModel) return;
          hoopBallModel.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) {
              const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
              if (m && 'roughnessMap' in m) {
                m.emissiveMap = tex;
                m.needsUpdate = true;
              }
            }
          });
        })
        .catch(() => {});
    }

    // --- 6. Build Real 3D Highbot Showroom Host (`highbot.glb`) with Official Etching Textures ---
    let loadedHighbotGlb: THREE.Group | null = null;
    let activeHighbotObj: THREE.Object3D | null = null;
    let waveTimer = 0;

    function configureOfficialHighbotNodes(obj: THREE.Object3D) {
      const pilot = storeRef.current.identity.pilot;
      const shellCol = new THREE.Color(pilot.colors.shell);
      const trimCol = new THREE.Color(pilot.colors.trim);
      const jointCol = new THREE.Color(pilot.colors.joints);
      const eyeCol = new THREE.Color(pilot.colors.eyes);

      // Map PilotConfig v2 eyelid style to official `highbot.glb` Eyelid variants child nodes
      const eyelidMap: Record<string, string> = {
        neutral: 'Mid',
        focused: 'Low',
        happy: 'Chill',
        visor_slit: 'Sus',
        wide: 'HIGH',
      };
      const targetEyelidNode = eyelidMap[pilot.eyelid] || 'Mid';

      const eyelidGroup = obj.getObjectByName('Eyelid variants');
      if (eyelidGroup) {
        eyelidGroup.children.forEach((c) => {
          c.visible = c.name.toLowerCase() === targetEyelidNode.toLowerCase();
        });
      }

      const mouthGroup = obj.getObjectByName('Mouth variants');
      if (mouthGroup) {
        const targetMouth =
          pilot.eyelid === 'happy' ? 'Happy' : pilot.eyelid === 'wide' ? 'Woah' : 'Normal';
        mouthGroup.children.forEach((c) => {
          c.visible = c.name.toLowerCase() === targetMouth.toLowerCase();
        });
      }

      const earsNode = obj.getObjectByName('Ears and Whiskers');
      if (earsNode) earsNode.visible = pilot.parts.ears;

      const headDecorNode = obj.getObjectByName('Head decor');
      if (headDecorNode) headDecorNode.visible = pilot.parts.band;

      const gearFrontNode = obj.getObjectByName('Gear front');
      if (gearFrontNode) gearFrontNode.visible = pilot.parts.chestDecor;

      const gearBackNode = obj.getObjectByName('Gear back');
      if (gearBackNode) gearBackNode.visible = pilot.relic !== 'none';

      const shellMaterials: THREE.MeshStandardMaterial[] = [];

      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat && mat.color) {
            const name = (mesh.name + ' ' + (mat.name || '')).toLowerCase();
            if (
              name.includes('eye') ||
              name.includes('iris') ||
              name.includes('pupil') ||
              name.includes('glow') ||
              name.includes('visor')
            ) {
              mat.color.copy(eyeCol);
              if (mat.emissive) {
                mat.emissive.copy(eyeCol);
                mat.emissiveIntensity = 0.65;
              }
            } else if (
              name.includes('yellow') ||
              name.includes('trim') ||
              name.includes('accent') ||
              name.includes('gold') ||
              name.includes('gear')
            ) {
              mat.color.copy(trimCol);
            } else if (name.includes('joint') || name.includes('neck') || name.includes('hip')) {
              mat.color.copy(jointCol);
            } else if (
              name.includes('blue') ||
              name.includes('body') ||
              name.includes('shell') ||
              name.includes('head')
            ) {
              mat.color.copy(shellCol);
              shellMaterials.push(mat);
            }
          }
        }
      });

      // Apply official Spatialgineers MCP Pilot Etching Texture (`/pilot/tex/etch/*.png`)
      const etchRawUrl = pilot.pattern ? SGX_ETCH_TEXTURES[pilot.pattern] : undefined;
      if (etchRawUrl && shellMaterials.length > 0) {
        const repeatCount = [1, 2, 3, 4][pilot.tile] || 2;
        loadOfficialTexture(etchRawUrl, repeatCount)
          .then((etchTex) => {
            shellMaterials.forEach((m) => {
              if (pilot.ink === 'glow') {
                m.emissive.copy(eyeCol);
                m.emissiveMap = etchTex;
                m.emissiveIntensity = 0.45;
              } else if (pilot.ink === 'trim') {
                m.emissive.copy(trimCol);
                m.emissiveMap = etchTex;
                m.emissiveIntensity = 0.32;
              } else {
                m.roughnessMap = etchTex;
              }
              m.needsUpdate = true;
            });
          })
          .catch(() => {});
      }
    }

    function syncHighbot() {
      const pilot = storeRef.current.identity.pilot;
      highbotPadRing.material.color.set(pilot.colors.trim);

      if (!loadedHighbotGlb) return;
      if (activeHighbotObj) {
        highbotAvatarAnchor.remove(activeHighbotObj);
      }
      const clone = loadedHighbotGlb.clone(true);
      clone.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          const m = c as THREE.Mesh;
          m.material = Array.isArray(m.material)
            ? m.material.map((x) => x.clone())
            : m.material.clone();
          if (!isSoftwareGl) {
            m.castShadow = true;
            m.receiveShadow = true;
          }
        }
      });
      const box = new THREE.Box3().setFromObject(clone);
      const size = box.getSize(new THREE.Vector3());
      // Official Guild Hall Highbot height: 1.35 m, feet on pedestal
      const scale = 1.35 / Math.max(size.y, 0.001);
      clone.scale.setScalar(scale);
      const box2 = new THREE.Box3().setFromObject(clone);
      clone.position.y -= box2.min.y;
      configureOfficialHighbotNodes(clone);
      highbotAvatarAnchor.add(clone);
      activeHighbotObj = clone;
    }

    loadOfficialGlb(OFFICIAL_SGX_URLS.highbotGlb)
      .then((glbScene) => {
        loadedHighbotGlb = glbScene;
        syncHighbot();
      })
      .catch(() => {});

    // --- 7. Sync Shoppable Front-Mid Merchandising Bays (All 4 Buyable Products Clearly Visible in Default Frame!) ---
    let bayBuildToken = 0;
    const bayTexturesToDispose: THREE.Texture[] = [];
    const bayModelAnchors: THREE.Group[] = [];
    function rebuildBays() {
      const token = ++bayBuildToken;
      while (bayGroup.children.length > 0) {
        bayGroup.remove(bayGroup.children[0]);
      }
      while (bayTexturesToDispose.length > 0) {
        bayTexturesToDispose.pop()?.dispose();
      }
      bayHitMeshes.length = 0;
      bayModelAnchors.length = 0;

      const { publishedProducts, activeProduct, merchant } = storeRef.current;
      if (merchant.layout !== 'semicircle') return;

      // Prioritize non-pillar flagship hardware/collectibles in the 4 buyable bays so shoppers see every purchasable SGX asset
      const nonPillarOthers = publishedProducts.filter(
        (p) => p.id !== activeProduct.id && !p.id.startsWith('prod-pillar-'),
      );
      const fallbackOthers = publishedProducts.filter(
        (p) => p.id !== activeProduct.id && p.id.startsWith('prod-pillar-'),
      );
      const bayProducts = [...nonPillarOthers, ...fallbackOthers].slice(0, 4);

      // Symmetrical Front-Mid Shoppable Arc: 100% visible inside default camera FOV (even on 4:3 screens),
      // with >= 2.13m separation from Hero, Highbot, Hoop, and >= 4.1m clearance in front of the 6 Back Guild Hall Pillars.
      const sideWingCoords: Array<{ x: number; z: number; faceX: number }> = [
        { x: -2.25, z: -2.75, faceX: 0 }, // Left Inner Buyable Bay
        { x: -3.65, z: -1.15, faceX: 0 }, // Left Outer Buyable Bay
        { x: 2.25, z: -2.75, faceX: 0 },  // Right Inner Buyable Bay
        { x: 3.65, z: -1.15, faceX: 0 },  // Right Outer Buyable Bay
      ];

      bayProducts.forEach((prod, i) => {
        const slot = sideWingCoords[i];
        if (!slot) return;

        const g = new THREE.Group();
        g.position.set(slot.x, 0, slot.z);
        // Face smoothly toward the shopper camera at (0, 0, 6.2) so every price tag & 3D product reads head-on
        g.lookAt(slot.x * 0.2, 0, 6.2);

        const plinth = new THREE.Mesh(
          new THREE.CylinderGeometry(0.48, 0.58, 0.84, 8),
          new THREE.MeshStandardMaterial({ color: 0x111824, metalness: 0.88, roughness: 0.26 }),
        );
        plinth.position.y = 0.42;
        g.add(plinth);

        const pCol = finishColor(SGX_PILLARS[prod.pillar]);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.50, 0.016, 10, 32),
          new THREE.MeshBasicMaterial({ color: pCol }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.85;
        g.add(ring);

        // Signature Yellow Base Collar distinguishing Buyable Product Bays from decorative pillars
        const buyCollar = new THREE.Mesh(
          new THREE.TorusGeometry(0.57, 0.012, 8, 32),
          new THREE.MeshBasicMaterial({ color: 0xfdcc0d, transparent: true, opacity: 0.78 }),
        );
        buyCollar.rotation.x = Math.PI / 2;
        buyCollar.position.y = 0.05;
        g.add(buyCollar);

        // Crisp 3D Price & Name Holo-Tag on the front of the pedestal
        const tagTex = drawBayPriceTag(prod);
        bayTexturesToDispose.push(tagTex);
        const tagMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.94, 0.37),
          new THREE.MeshBasicMaterial({ map: tagTex, transparent: true }),
        );
        tagMesh.position.set(0, 0.46, 0.55);
        tagMesh.rotation.x = -0.18;
        g.add(tagMesh);

        const bayModelAnchor = new THREE.Group();
        bayModelAnchor.position.y = 1.40;
        g.add(bayModelAnchor);
        bayModelAnchors.push(bayModelAnchor);

        loadOfficialGlb(prod.glbUrl)
          .then((glbScene) => {
            if (token !== bayBuildToken) return;
            const isPillar = prod.archetype === 'pillar_monument';
            const mini = cloneNormalizedGlb(glbScene, 0.86, 1.0, isPillar);
            if (isPillar) {
              hallFinish(mini, pCol, 0.34);
            } else {
              applyVariantFinish(mini, prod.variants[0]);
            }
            bayModelAnchor.add(mini);
          })
          .catch(() => {});

        // Invisible clickable proxy cylinder for fast raycasting
        const hit = new THREE.Mesh(
          new THREE.CylinderGeometry(0.64, 0.64, 2.0, 8),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        hit.position.y = 1.0;
        hit.userData.productId = prod.id;
        g.add(hit);
        bayHitMeshes.push(hit);

        bayGroup.add(g);
      });
    }

    let hoveredKioskZone: 'prev' | 'next' | 'add' | 'checkout' | null = null;
    function syncKiosk() {
      const { activeProduct, activeVariantId, vault, cartCount } = storeRef.current;
      const variant = activeProduct.variants.find((v) => v.id === activeVariantId);
      const owned = vault.some((v) => v.productId === activeProduct.id);
      const tex = drawSpatialKioskTexture(activeProduct, variant, hoveredKioskZone, owned, cartCount);
      const mat = kioskMesh.material as THREE.MeshBasicMaterial;
      if (mat.map) mat.map.dispose();
      mat.map = tex;
      mat.needsUpdate = true;
    }

    function syncHeroProduct() {
      const { activeProduct } = storeRef.current;
      const pillarMeta = SGX_PILLARS[activeProduct.pillar];
      const pillarColor = finishColor(pillarMeta);
      holoRingMat.color.set(pillarColor);
      floorUniforms.uColorB.value.set(pillarColor);
      fresnelUniforms.uColor.value.set(pillarColor);

      // Highlight the matching Guild Hall Pillar Pedestal, `hallFinish` glow & Station Plaque
      pillarEnergyBeams.forEach((b) => {
        const isCurrent = b.pillarKey === activeProduct.pillar;
        b.mat.opacity = isCurrent ? 0.95 : 0.32;
        b.monumentAnchor.scale.setScalar(isCurrent ? 1.16 : 1.0);
        b.setHallGlow?.(isCurrent ? 0.55 : 0.30);
        const newPlaque = drawGuildHallPillarPlaque(b.pillarMeta, isCurrent);
        if (b.plaqueMat.map) b.plaqueMat.map.dispose();
        b.plaqueMat.map = newPlaque;
        b.plaqueMat.needsUpdate = true;
      });

      const token = ++currentLoadToken;
      setLoadingGlb(true);
      loadOfficialGlb(activeProduct.glbUrl)
        .then((glbScene) => {
          if (token !== currentLoadToken) return;
          const latestVariant = storeRef.current.activeProduct.variants.find(
            (v) => v.id === storeRef.current.activeVariantId,
          );
          normalizeAndMountHero(glbScene, latestVariant);
          setLoadingGlb(false);
        })
        .catch(() => {
          if (token === currentLoadToken) {
            setLoadingGlb(false);
          }
        });

      rebuildBays();
      syncKiosk();
    }

    function syncLayoutAndEnv() {
      const { arPreviewMode, showDimensions, xrStatus } = storeRef.current;
      const isAr = xrStatus === 'ar' || arPreviewMode;

      dimCage.visible = showDimensions || arPreviewMode;
      arTableMatGroup.visible = arPreviewMode && xrStatus !== 'ar';

      if (xrStatus === 'ar') {
        scene.background = null;
        scene.fog = null;
        showroomEnvGroup.visible = false;
      } else if (arPreviewMode) {
        scene.background = new THREE.Color(0x0b0f16);
        scene.fog = new THREE.FogExp2(0x0b0f16, 0.03);
        showroomEnvGroup.visible = false;
      } else {
        scene.background = bgColor;
        scene.fog = new THREE.Fog(0x05080f, 22, 48);
        showroomEnvGroup.visible = true;
      }

      productMount.scale.setScalar(isAr ? 0.85 : 1.0);
      rebuildBays();
    }

    // Smooth camera preset transitions (damped, cancelled on user OrbitControls interaction)
    let camTargetPos: THREE.Vector3 | null = null;
    let camTargetLook: THREE.Vector3 | null = null;
    controls.addEventListener('start', () => {
      camTargetPos = null;
      camTargetLook = null;
    });

    function applyCameraPreset(preset: string) {
      if (renderer.xr.isPresenting) return;
      if (preset === 'hero') {
        // Wide flagship shopping view framing Hero + all 4 Buyable Bays + Highbot + Hoop + all 6 Guild Hall Pillars
        camTargetPos = new THREE.Vector3(0, 2.75, 6.2);
        camTargetLook = new THREE.Vector3(0, 1.35, -1.8);
      } else if (preset === 'pillars') {
        // Frame all 6 unobstructed Guild Hall Pillar Pedestals cleanly across the back sanctuary
        camTargetPos = new THREE.Vector3(0, 2.65, 1.2);
        camTargetLook = new THREE.Vector3(0, 1.55, -6.2);
      } else if (preset === 'showroom') {
        // High panoramic architectural overview of the entire V-Commerce Guild Hall
        camTargetPos = new THREE.Vector3(0, 5.2, 8.2);
        camTargetLook = new THREE.Vector3(0, 1.2, -2.5);
      } else if (preset === 'closeup') {
        // True intimate inspection close-up on the Hero Product
        camTargetPos = new THREE.Vector3(0.55, 1.72, 1.15);
        camTargetLook = new THREE.Vector3(0, 1.62, -1.2);
      } else if (preset === 'highbot') {
        camTargetPos = new THREE.Vector3(1.25, 1.48, 3.15);
        camTargetLook = new THREE.Vector3(2.55, 0.92, 1.05);
      } else if (preset === 'orbital') {
        camTargetPos = new THREE.Vector3(0, 3.2, 5.8);
        camTargetLook = new THREE.Vector3(0, 4.75, -2.6);
      }
    }

    sceneSyncRef.current = {
      syncHeroProduct,
      syncHighbot,
      syncLayoutAndEnv,
      syncKiosk,
      triggerRipple: (hex: string) => {
        floorUniforms.uRippleColor.value.set(hex);
        floorUniforms.uRippleTime.value = 0.0;
      },
      triggerWave: () => {
        waveTimer = 1.6;
      },
      launchHoopBall,
      applyCameraPreset,
    };

    syncHeroProduct();
    syncLayoutAndEnv();

    // --- WebXR Controllers, Lasers & Grab Interaction ---
    const controllerModelFactory = new XRControllerModelFactory();
    const controllers: THREE.Group[] = [];
    let grabbingController: THREE.Object3D | null = null;
    const prevGrabPos = new THREE.Vector3();

    const laserGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -5),
    ]);
    const laserMat = new THREE.LineBasicMaterial({
      color: 0x00ddff,
      transparent: true,
      opacity: 0.75,
    });

    const raycaster = new THREE.Raycaster();

    function getKioskZoneFromUv(uv: THREE.Vector2): 'prev' | 'next' | 'add' | 'checkout' | null {
      if (uv.y > 0.42) return null;
      if (uv.x < 0.19) return 'prev';
      if (uv.x < 0.35) return 'next';
      if (uv.x < 0.66) return 'add';
      return 'checkout';
    }

    function executeKioskZone(zone: 'prev' | 'next' | 'add' | 'checkout') {
      const s = storeRef.current;
      if (zone === 'prev') s.stepProduct(-1);
      else if (zone === 'next') s.stepProduct(1);
      else if (zone === 'add') s.addToCart(s.activeProduct.id, s.activeVariantId, 1);
      else if (zone === 'checkout') s.setActivePanel('cart');
    }

    function raycastFromController(ctrl: THREE.Object3D) {
      _mat4.identity().extractRotation(ctrl.matrixWorld);
      raycaster.ray.origin.setFromMatrixPosition(ctrl.matrixWorld);
      raycaster.ray.direction.set(0, 0, -1).applyMatrix4(_mat4);
      return raycaster;
    }

    for (let i = 0; i < 2; i++) {
      const ctrl = renderer.xr.getController(i);
      const laser = new THREE.Line(laserGeo, laserMat);
      ctrl.add(laser);

      ctrl.addEventListener('selectstart', () => {
        const rc = raycastFromController(ctrl);
        const kioskHits = rc.intersectObject(kioskMesh);
        if (kioskHits.length > 0 && kioskHits[0].uv) {
          const zone = getKioskZoneFromUv(kioskHits[0].uv);
          if (zone) {
            executeKioskZone(zone);
            return;
          }
        }
        if (rc.intersectObject(vibesBallHitMesh).length > 0) {
          launchHoopBall();
          return;
        }
        if (rc.intersectObject(guildOrbHitMesh).length > 0) {
          storeRef.current.claimGuildOrbEasterEgg();
          return;
        }
        const bayHits = rc.intersectObjects(bayHitMeshes, false);
        if (bayHits.length > 0 && bayHits[0].object.userData.productId) {
          storeRef.current.selectProduct(bayHits[0].object.userData.productId);
          return;
        }
        const pillarHits = rc.intersectObjects(pillarHitMeshes, false);
        if (pillarHits.length > 0 && pillarHits[0].object.userData.pillarKey) {
          const pKey = pillarHits[0].object.userData.pillarKey as PillarKey;
          const match = storeRef.current.publishedProducts.find((p) => p.pillar === pKey);
          if (match) storeRef.current.selectProduct(match.id);
          return;
        }
        const heroHits = rc.intersectObject(productMount, true);
        if (heroHits.length > 0) {
          grabbingController = ctrl;
          prevGrabPos.copy(ctrl.position);
        }
      });

      ctrl.addEventListener('selectend', () => {
        if (grabbingController === ctrl) grabbingController = null;
      });

      playerRig.add(ctrl);
      controllers.push(ctrl);

      const grip = renderer.xr.getControllerGrip(i);
      grip.add(controllerModelFactory.createControllerModel(grip));
      playerRig.add(grip);
    }

    // Desktop & Mobile Pointer Raycasting for Kiosk, Bays, Pillars, Guild Orb & High Vibes Ball
    let lastHoverTime = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (renderer.xr.isPresenting) return;
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;

      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);

      const kHits = raycaster.intersectObject(kioskMesh);
      const nextZone = kHits.length > 0 && kHits[0].uv ? getKioskZoneFromUv(kHits[0].uv) : null;
      if (nextZone !== hoveredKioskZone) {
        hoveredKioskZone = nextZone;
        syncKiosk();
      }

      const bayHits = raycaster.intersectObjects(bayHitMeshes, false);
      const pillarHits = raycaster.intersectObjects(pillarHitMeshes, false);
      const highbotHits = raycaster.intersectObject(highbotHostGroup, true);
      const ballHits = raycaster.intersectObject(vibesBallHitMesh);
      const guildHits = raycaster.intersectObject(guildOrbHitMesh);
      renderer.domElement.style.cursor =
        nextZone ||
        bayHits.length > 0 ||
        pillarHits.length > 0 ||
        highbotHits.length > 0 ||
        ballHits.length > 0 ||
        guildHits.length > 0
          ? 'pointer'
          : 'grab';
    };

    let downPos = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (renderer.xr.isPresenting) return;
      const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (moved > 8) return; // was an orbit drag

      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);

      const kHits = raycaster.intersectObject(kioskMesh);
      if (kHits.length > 0 && kHits[0].uv) {
        const zone = getKioskZoneFromUv(kHits[0].uv);
        if (zone) {
          executeKioskZone(zone);
          return;
        }
      }

      if (raycaster.intersectObject(vibesBallHitMesh).length > 0) {
        launchHoopBall();
        return;
      }

      if (raycaster.intersectObject(guildOrbHitMesh).length > 0) {
        storeRef.current.claimGuildOrbEasterEgg();
        return;
      }

      const bayHits = raycaster.intersectObjects(bayHitMeshes, false);
      if (bayHits.length > 0 && bayHits[0].object.userData.productId) {
        storeRef.current.selectProduct(bayHits[0].object.userData.productId);
        return;
      }

      const pillarHits = raycaster.intersectObjects(pillarHitMeshes, false);
      if (pillarHits.length > 0 && pillarHits[0].object.userData.pillarKey) {
        const pKey = pillarHits[0].object.userData.pillarKey as PillarKey;
        setSelectedHallPillar(pKey);
        storeRef.current.playPillarVoice(pKey);
        const totemMatch =
          storeRef.current.publishedProducts.find(
            (p) => p.pillar === pKey && p.id.startsWith('prod-pillar-'),
          ) || storeRef.current.publishedProducts.find((p) => p.pillar === pKey);
        if (totemMatch) storeRef.current.selectProduct(totemMatch.id);
        return;
      }

      const highbotHits = raycaster.intersectObject(highbotHostGroup, true);
      if (highbotHits.length > 0) {
        waveTimer = 1.6;
        storeRef.current.setActivePanel('concierge');
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // WebXR Session Management exposed to BottomDock
    let currentSession: XRSession | null = null;
    renderer.xr.addEventListener('sessionstart', () => {
      const sess = renderer.xr.getSession();
      currentSession = sess;
      const isAr =
        (sess as XRSession & { environmentBlendMode?: string })?.environmentBlendMode ===
          'alpha-blend' ||
        (sess as XRSession & { environmentBlendMode?: string })?.environmentBlendMode === 'additive';
      playerRig.position.set(0, 0, isAr ? 0 : 3.6);
      storeRef.current.setXrStatus(isAr ? 'ar' : 'vr');
      syncLayoutAndEnv();
    });

    renderer.xr.addEventListener('sessionend', () => {
      currentSession = null;
      playerRig.position.set(0, 0, 0);
      camera.position.set(0, 2.75, 6.2);
      controls.target.set(0, 1.35, -1.8);
      controls.update();
      storeRef.current.setXrStatus('idle');
      syncLayoutAndEnv();
    });

    xrHandleRef.current = {
      enterVR: async () => {
        if (!navigator.xr) {
          storeRef.current.notify(
            'WebXR VR Unavailable',
            'Open on a VR headset (Quest/Vision/Pico) for native immersive VR',
            'orange',
          );
          return;
        }
        try {
          const supported = await navigator.xr.isSessionSupported('immersive-vr');
          if (!supported) {
            storeRef.current.notify(
              'No VR Headset Detected',
              'Orbit & 3D Kiosk controls remain active on desktop/mobile',
              'orange',
            );
            return;
          }
          const session = await navigator.xr.requestSession('immersive-vr', {
            optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
          });
          await renderer.xr.setSession(session);
        } catch {
          storeRef.current.notify(
            'VR Session Cancelled',
            'Could not initiate immersive-vr session',
            'orange',
          );
        }
      },
      enterAR: async () => {
        if (!navigator.xr) {
          storeRef.current.setArPreviewMode(!storeRef.current.arPreviewMode);
          storeRef.current.notify(
            'AR Tabletop Simulator Active',
            'Native WebXR AR activates automatically on AR devices',
            'cyan',
          );
          return;
        }
        try {
          const supported = await navigator.xr.isSessionSupported('immersive-ar');
          if (!supported) {
            storeRef.current.setArPreviewMode(!storeRef.current.arPreviewMode);
            storeRef.current.notify(
              'AR Preview Mode Toggled',
              '1:1 Tabletop scale & spatial dimension cage active',
              'cyan',
            );
            return;
          }
          const session = await navigator.xr.requestSession('immersive-ar', {
            optionalFeatures: ['local-floor', 'hit-test', 'dom-overlay'],
          });
          await renderer.xr.setSession(session);
        } catch {
          storeRef.current.setArPreviewMode(!storeRef.current.arPreviewMode);
        }
      },
      exitXR: async () => {
        if (currentSession) {
          await currentSession.end();
        }
      },
    };

    // Keyboard WASD Walk Support
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.tagName === 'SELECT'
      ) {
        return;
      }
      keys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Resize Observer
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // --- Animation Loop (Paced cleanly on Software WebGL, full XR setAnimationLoop on GPU) ---
    let disposed = false;
    let swTimer = 0;
    let lastTime = performance.now();

    function stepFrame(now: number) {
      const delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;
      const isLite = storeRef.current.liteMode;

      floorUniforms.uTime.value = t;
      floorUniforms.uRippleTime.value = Math.min(10.0, floorUniforms.uRippleTime.value + delta);
      fresnelUniforms.uTime.value = t;

      // Gentle product levitation & rotation (unless grabbed in VR)
      if (!isLite) {
        productMount.position.y = 1.62 + Math.sin(t * 1.45) * 0.04;
      }
      if (grabbingController) {
        const dx = grabbingController.position.x - prevGrabPos.x;
        const dy = grabbingController.position.y - prevGrabPos.y;
        productMount.rotation.y += dx * 12;
        productMount.rotation.x = THREE.MathUtils.clamp(
          productMount.rotation.x + dy * 8,
          -0.8,
          0.8,
        );
        prevGrabPos.copy(grabbingController.position);
      } else if (!isLite) {
        productMount.rotation.y += delta * 0.36;
      }

      // Rotate inner pedestal ring & Overhead Orbital Core (`sgx-icon.glb`)
      innerRing.rotation.z = t * 0.4;
      orbitalCoreModelAnchor.rotation.y = t * 0.55;
      orbitalCoreModelAnchor.position.y = Math.sin(t * 1.8) * 0.06;

      // Orbit the SGX Guild Crest Easter Egg (`Sgxgs 1.glb`) safely in upper airspace around (0, 4.65, -2.6)
      if (!isLite) {
        const orbAngle = t * 0.42;
        guildEasterEggGroup.position.set(
          Math.cos(orbAngle) * 3.2,
          4.65 + Math.sin(t * 2.1) * 0.12,
          -2.6 + Math.sin(orbAngle) * 3.2,
        );
        guildEasterEggGroup.rotation.y = -orbAngle + Math.PI / 2;
        guildOrbRing.rotation.x = t * 1.4;
      }

      // Autonomous Patrol Recon Drone (`apex-drone.glb`) high upper patrol path (y = 3.75m, >1.5m above all pillars/bays)
      if (!isLite) {
        const dAngle = t * 0.46;
        const dx = Math.sin(dAngle) * 3.8;
        const dz = -1.6 + Math.sin(dAngle * 2) * 1.35;
        const dy = 3.75 + Math.cos(dAngle * 2) * 0.14;
        patrolDroneGroup.position.set(dx, dy, dz);
        patrolDroneGroup.rotation.y = Math.atan2(Math.cos(dAngle) * 3.8, Math.cos(dAngle * 2) * 2.7);
        patrolDroneGroup.rotation.z = Math.sin(dAngle) * -0.12;
      }

      // Rotate 6 Guild Hall Pillar Sculptures (`Pilares/Opt/*.glb`) + 4 Shoppable Product Bay Models
      const reduceMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!isLite && !reduceMotion) {
        pillarEnergyBeams.forEach((b, idx) => {
          b.monumentAnchor.rotation.y = t * 0.45 + idx * 0.6;
          b.monumentAnchor.position.y = 1.56 + Math.sin(t * 1.6 + idx * 0.6) * 0.035;
        });
        bayModelAnchors.forEach((anchor, idx) => {
          anchor.rotation.y = t * 0.52 + idx * 1.1;
          anchor.position.y = 1.40 + Math.sin(t * 1.8 + idx * 0.9) * 0.035;
        });
      }

      // High Vibes Ball (`high-vibes-ball.glb`) parabolic hoop shot physics
      if (ballFlightProgress >= 0) {
        ballFlightProgress += delta * 1.15;
        if (ballFlightProgress <= 1.0) {
          const p = ballFlightProgress;
          vibesBallAnchor.position.lerpVectors(ballPadPos, hoopTargetPos, p);
          // Add parabolic arc height peaking at p = 0.5
          vibesBallAnchor.position.y += Math.sin(p * Math.PI) * 1.25;
          if (hoopBallModel) {
            hoopBallModel.rotation.x += delta * 9.5;
            hoopBallModel.rotation.z += delta * 6.0;
          }
        } else if (ballFlightProgress <= 1.45) {
          // Drop cleanly through the hoop net before returning to launch pad
          const dropP = (ballFlightProgress - 1.0) / 0.45;
          if (ballFlightProgress - delta * 1.15 <= 1.0) {
            storeRef.current.scoreHoopBasket();
            hoopRimMat.color.set(0x00ddff);
          }
          vibesBallAnchor.position.set(
            hoopTargetPos.x,
            THREE.MathUtils.lerp(hoopTargetPos.y, 0.56, dropP),
            hoopTargetPos.z,
          );
        } else {
          ballFlightProgress = -1;
          vibesBallAnchor.position.copy(ballPadPos);
          hoopRimMat.color.set(0xfdcc0d);
        }
      } else if (hoopBallModel && !isLite) {
        hoopBallModel.rotation.y = t * 0.9;
        vibesBallAnchor.position.y = ballPadPos.y + Math.sin(t * 2.5) * 0.03;
      }

      // Animate Official Highbot Host (`highbot.glb` real node hierarchy)
      if (activeHighbotObj) {
        activeHighbotObj.position.y = Math.sin(t * 2.2) * 0.015;
        const rightShoulder =
          activeHighbotObj.getObjectByName('Shoulder right') ||
          activeHighbotObj.getObjectByName('shoulder right');
        const headNode =
          activeHighbotObj.getObjectByName('Head') ||
          activeHighbotObj.getObjectByName('head');

        if (waveTimer > 0) {
          waveTimer = Math.max(0, waveTimer - delta);
          if (rightShoulder) {
            rightShoulder.rotation.z = Math.sin(t * 14) * 0.35 + 2.3;
          }
          if (headNode) {
            headNode.rotation.y = Math.sin(t * 8) * 0.18;
          }
          activeHighbotObj.rotation.y = Math.sin(t * 6) * 0.12;
        } else {
          if (rightShoulder) {
            rightShoulder.rotation.z = THREE.MathUtils.damp(rightShoulder.rotation.z, 0, 8, delta);
          }
          if (headNode && !isLite) {
            headNode.rotation.y = Math.sin(t * 1.1) * 0.08;
          }
          activeHighbotObj.rotation.y = THREE.MathUtils.damp(
            activeHighbotObj.rotation.y,
            0,
            6,
            delta,
          );
        }
      }

      // Smooth damped camera preset glide
      if (camTargetPos && camTargetLook && !renderer.xr.isPresenting) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetPos.x, 6, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camTargetPos.y, 6, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camTargetPos.z, 6, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, camTargetLook.x, 6, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camTargetLook.y, 6, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camTargetLook.z, 6, delta);
        if (camera.position.distanceTo(camTargetPos) < 0.02) {
          camTargetPos = null;
          camTargetLook = null;
        }
      }

      // Mobile Virtual Joystick & WASD Showroom Walk
      const moveX =
        joyDeltaRef.current.x +
        (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
        (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
      const moveY =
        joyDeltaRef.current.y +
        (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) -
        (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);

      if ((Math.abs(moveX) > 0.04 || Math.abs(moveY) > 0.04) && !renderer.xr.isPresenting) {
        camera.getWorldDirection(_vec3A);
        _vec3A.y = 0;
        _vec3A.normalize();
        _vec3B.crossVectors(_vec3A, THREE.Object3D.DEFAULT_UP).normalize();
        const spd = delta * 2.6;
        camera.position.addScaledVector(_vec3A, -moveY * spd);
        camera.position.addScaledVector(_vec3B, moveX * spd);
        controls.target.addScaledVector(_vec3A, -moveY * spd);
        controls.target.addScaledVector(_vec3B, moveX * spd);
      }

      // WebXR VR Thumbstick Locomotion + Laser Kiosk Hover
      if (renderer.xr.isPresenting) {
        const session = renderer.xr.getSession();
        if (session?.inputSources) {
          for (const src of session.inputSources) {
            if (!src.gamepad) continue;
            const axes = src.gamepad.axes;
            const xAxis = axes.length >= 4 ? axes[2] : axes[0] || 0;
            const yAxis = axes.length >= 4 ? axes[3] : axes[1] || 0;
            if (Math.abs(xAxis) > 0.16 || Math.abs(yAxis) > 0.16) {
              camera.getWorldQuaternion(_quat);
              _vec3A.set(0, 0, -1).applyQuaternion(_quat);
              _vec3A.y = 0;
              _vec3A.normalize();
              _vec3B.set(1, 0, 0).applyQuaternion(_quat);
              _vec3B.y = 0;
              _vec3B.normalize();
              playerRig.position.addScaledVector(_vec3A, -yAxis * delta * 2.4);
              playerRig.position.addScaledVector(_vec3B, xAxis * delta * 2.4);
            }
          }
        }
        // VR Laser Hover on 3D Kiosk
        let vrHover: 'prev' | 'next' | 'add' | 'checkout' | null = null;
        for (const c of controllers) {
          const rc = raycastFromController(c);
          const hits = rc.intersectObject(kioskMesh);
          if (hits.length > 0 && hits[0].uv) {
            vrHover = getKioskZoneFromUv(hits[0].uv);
            if (vrHover) break;
          }
        }
        if (vrHover !== hoveredKioskZone) {
          hoveredKioskZone = vrHover;
          syncKiosk();
        }
      } else {
        controls.update();
      }

      renderer.render(scene, camera);
    }

    if (isSoftwareGl) {
      // Pace software WebGL via fenceSync + 80ms cooldown so UI stays silky responsive
      const runSoftwareTick = () => {
        if (disposed) return;
        stepFrame(performance.now());
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
            if (st === gl.UNSIGNALED) {
              swTimer = window.setTimeout(poll, 8);
            } else {
              if (sync) gl.deleteSync(sync);
              swTimer = window.setTimeout(runSoftwareTick, 80);
            }
          };
          swTimer = window.setTimeout(poll, 8);
        } else {
          swTimer = window.setTimeout(runSoftwareTick, 100);
        }
      };
      runSoftwareTick();
    } else {
      renderer.setAnimationLoop((time) => {
        if (!disposed) stepFrame(time);
      });
    }

    return () => {
      disposed = true;
      window.clearTimeout(swTimer);
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      while (bayTexturesToDispose.length > 0) {
        bayTexturesToDispose.pop()?.dispose();
      }
      controls.dispose();
      envTex.dispose();
      dracoLoader.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [xrHandleRef]);

  // Reactive scene sync hooks (never recreate WebGLRenderer)
  useEffect(() => {
    sceneSyncRef.current?.syncHeroProduct();
  }, [store.activeProduct.id, store.activeVariantId, store.products]);

  useEffect(() => {
    sceneSyncRef.current?.syncHighbot();
  }, [store.identity.pilot]);

  useEffect(() => {
    sceneSyncRef.current?.syncLayoutAndEnv();
  }, [store.arPreviewMode, store.showDimensions, store.xrStatus, store.merchant.layout]);

  useEffect(() => {
    sceneSyncRef.current?.syncKiosk();
  }, [store.cartCount, store.vault.length]);

  useEffect(() => {
    if (store.rippleSignal.count > 0) {
      sceneSyncRef.current?.triggerRipple(store.rippleSignal.color);
    }
  }, [store.rippleSignal]);

  useEffect(() => {
    if (store.highbotWaveSignal > 0) {
      sceneSyncRef.current?.triggerWave();
    }
  }, [store.highbotWaveSignal]);

  useEffect(() => {
    if (store.hoopShotSignal > 0) {
      sceneSyncRef.current?.launchHoopBall();
    }
  }, [store.hoopShotSignal]);

  useEffect(() => {
    sceneSyncRef.current?.applyCameraPreset(store.cameraPreset);
  }, [store.cameraPreset]);

  // Mobile Virtual Joystick handlers
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOriginRef.current) return;
    const maxR = 36;
    const dx = e.clientX - joyOriginRef.current.x;
    const dy = e.clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setJoyKnob({ x: kx, y: ky });
    joyDeltaRef.current = { x: kx / maxR, y: ky / maxR };
  };

  const handleJoyUp = () => {
    joyOriginRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    joyDeltaRef.current = { x: 0, y: 0 };
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#05070b]">
      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={mountRef}
        className="w-full h-full touch-none"
        role="img"
        aria-label={`Interactive 3D Showroom displaying ${store.activeProduct.name}`}
      />

      {/* Graceful fallback if WebGL is unavailable */}
      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center p-6 sgx-grid-bg">
          <div className="sgx-cut max-w-md w-full">
            <div className="sgx-cut-inner p-6 text-center space-y-3">
              <p className="sgx-hud-label text-xs text-[#00ddff]">3D Viewport Fallback</p>
              <h2 className="sgx-display text-lg font-bold">{store.activeProduct.name}</h2>
              <p className="text-sm text-[#98a2b3]">
                WebGL is unavailable on this browser. All Commerce, Merchant Studio, Highbot, and SGX Pass features remain fully interactive.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Subtle corner product spec caption (non-obstructive) */}
      <div className="pointer-events-none absolute top-18 left-4 sm:left-6 z-10 flex flex-col gap-1 max-w-[300px] sm:max-w-md">
        <div className="flex items-center gap-2 text-xs sgx-mono text-[#00ddff]">
          <span>{SGX_PILLARS[store.activeProduct.pillar].label}</span>
          <span aria-hidden="true">·</span>
          <span>{store.activeProduct.sku}</span>
          {loadingGlb && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#fdcc0d]">Loading SGX GLB</span>
            </>
          )}
        </div>
        <h1 className="sgx-display text-base sm:text-xl font-bold text-white leading-tight">
          {store.activeProduct.name}
        </h1>
        {(store.showDimensions || store.arPreviewMode) && (
          <p className="text-xs sgx-mono text-[#fdcc0d]">
            AR Scale 1:1 · {store.activeProduct.dimensionsCm.w} × {store.activeProduct.dimensionsCm.h} × {store.activeProduct.dimensionsCm.d} cm
          </p>
        )}
      </div>

      {/* Official Guild Hall 6-Pillar Station Strip (sgx-guild-hall Rule 5 HTML station tags + sgx-pilares 2D badge spec) */}
      {store.xrStatus === 'idle' && (
        <div className="absolute top-16 right-4 sm:right-6 z-10 flex flex-col items-end gap-2 max-w-[92vw] sm:max-w-xl">
          <div
            className="flex flex-wrap justify-end gap-1.5"
            role="group"
            aria-label="Estaciones de los 6 Pilares del SGX Guild Hall"
          >
            {PILLAR_LIST.map((p) => {
              const isActive =
                selectedHallPillar === p.key ||
                (!selectedHallPillar && store.activeProduct.pillar === p.key);
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    setSelectedHallPillar(p.key);
                    store.setCameraPreset('pillars');
                    store.playPillarVoice(p.key);
                    const totemProduct =
                      store.publishedProducts.find(
                        (prod) => prod.pillar === p.key && prod.id.startsWith('prod-pillar-'),
                      ) || store.publishedProducts.find((prod) => prod.pillar === p.key);
                    if (totemProduct) store.selectProduct(totemProduct.id);
                  }}
                  style={{
                    color: p.textColor,
                    backgroundColor: isActive ? `${p.color}33` : `${p.color}1A`,
                    borderColor: isActive ? '#FDCC0D' : `${p.color}80`,
                    clipPath:
                      'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)',
                  }}
                  className="px-2.5 py-1 border text-[11px] sgx-mono uppercase tracking-wider font-bold flex items-center gap-1.5 cursor-pointer transition-transform hover:scale-105"
                  title={`${p.label} · ${p.guildTitle} — ${p.covers}`}
                >
                  <img
                    src={SGX_ASSET_PROXY(SGX_PILLAR_HOLO_ICONS[p.key])}
                    alt=""
                    className="w-3.5 h-3.5 object-contain"
                  />
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>

          {/* Guild Hall Pillar Station Modal Card when a Pillar Station is clicked */}
          {selectedHallPillar && (
            <div className="sgx-cut w-full sm:w-96 shadow-2xl">
              <div className="sgx-cut-inner p-3.5 bg-[#05080f]/95 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <img
                      src={SGX_ASSET_PROXY(SGX_PILLAR_HOLO_ICONS[selectedHallPillar])}
                      alt={SGX_PILLARS[selectedHallPillar].label}
                      className="w-6 h-6 object-contain"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="sgx-display text-sm font-bold text-white">
                          {SGX_PILLARS[selectedHallPillar].label}
                        </span>
                        <span
                          className="text-[11px] sgx-mono font-bold uppercase"
                          style={{ color: SGX_PILLARS[selectedHallPillar].textColor }}
                        >
                          · {SGX_PILLARS[selectedHallPillar].guildTitle}
                        </span>
                      </div>
                      <p className="text-[11px] sgx-mono text-[#94a3b8]">
                        Estación Oficial Guild Hall · Acabado hallFinish
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedHallPillar(null)}
                    className="text-xs sgx-mono text-[#94a3b8] hover:text-white px-1.5 py-0.5 cursor-pointer"
                    aria-label="Cerrar panel del pilar"
                  >
                    ✕
                  </button>
                </div>

                <p className="text-xs text-[#e2e8f0] leading-relaxed">
                  {SGX_PILLARS[selectedHallPillar].text}
                </p>

                <div className="flex flex-wrap gap-1 pt-0.5">
                  {SGX_PILLARS[selectedHallPillar].niches.map((niche) => (
                    <span
                      key={niche}
                      style={{
                        color: SGX_PILLARS[selectedHallPillar].textColor,
                        borderColor: `${SGX_PILLARS[selectedHallPillar].color}66`,
                        backgroundColor: `${SGX_PILLARS[selectedHallPillar].color}18`,
                      }}
                      className="px-1.5 py-0.5 text-[10px] sgx-mono uppercase border"
                    >
                      {niche}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Optional Mobile Virtual Walk Joystick (bottom-left above dock) */}
      {store.mobileWalkMode && store.xrStatus === 'idle' && (
        <div
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          className="absolute bottom-28 left-5 z-20 w-24 h-24 rounded-full border border-[#32527b] bg-[#0d1118]/85 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
          aria-label="Virtual Showroom Walk Joystick"
        >
          <div
            className="w-10 h-10 rounded-full bg-[#fdcc0d] border-2 border-[#050505]"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      )}
    </div>
  );
};
