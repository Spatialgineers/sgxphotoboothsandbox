/* SGX pillars, packaged: official data, the 3D sculptures (Draco .glb on the CDN) with the Guild Hall
   finish, and a one-call mini scene. Source of truth: the sgx-pilares skill. Do not edit colours here. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type PillarId = 'story' | 'showcase' | 'spark' | 'stage' | 'system' | 'synthesize';

export interface SgxPillar {
  id: PillarId;
  name: string;
  role: string;
  color: string; // brand colour: fills, lights, the sculpture
  textColor: string; // readable on dark backgrounds
  covers: string;
  text: string;
  niches: string[];
  glb: string;
}

const CDN = 'https://cdn.spatialgineers.com/3D%20Branding/Pilares/Opt';
export const DRACO_DECODERS = 'https://www.gstatic.com/draco/versioned/decoders/1.5.6/';

/** Brand order: Story, Showcase, Spark, Stage, System, Synthesize. */
export const SGX_PILLARS_OFFICIAL: SgxPillar[] = [
  {
    id: 'story',
    name: 'SGX.Story',
    role: 'Storytellers',
    color: '#32527B',
    textColor: '#5F86B4',
    covers: 'Narrativa, lore, cultura y patrimonio',
    text: 'La historia que le da sentido a la experiencia: el mundo, los personajes y la memoria de un lugar o una marca.',
    niches: ['Films', 'Records', 'Art', 'Heritage', 'VFX', 'NFTs'],
    glb: `${CDN}/Story%20opt.glb`,
  },
  {
    id: 'showcase',
    name: 'SGX.Showcase',
    role: 'Showcasers',
    color: '#00DDFF',
    textColor: '#00DDFF',
    covers: 'Presentación 3D y XR de productos y lugares',
    text: 'Presentar productos y lugares en 3D y realidad extendida, para que la gente los entienda sin estar ahí.',
    niches: [
      'XR',
      'Retail',
      'AEC / Real Estate',
      'Fashion',
      'Collectibles',
      'Wellness',
      'Industrial / Training',
    ],
    glb: `${CDN}/Showcase%20opt.glb`,
  },
  {
    id: 'spark',
    name: 'SGX.Spark',
    role: 'Sparkers',
    color: '#B87000',
    textColor: '#B87000',
    covers: 'Interacción, juego y física',
    text: 'Lo que se juega y se toca: mecánicas, física e interacción que convierten al espectador en participante.',
    niches: ['Gaming', 'Sports / Esports'],
    glb: `${CDN}/Spark%20Opt.glb`,
  },
  {
    id: 'stage',
    name: 'SGX.Stage',
    role: 'Stagers',
    color: '#FDCC0D',
    textColor: '#FDCC0D',
    covers: 'Espectáculo en vivo y virtual, híbridos y cobertura',
    text: 'El momento en vivo: activaciones, visuales, transmisiones y eventos, presenciales, virtuales o los dos.',
    niches: ['Activations', 'Visualizers', 'Media', 'Events'],
    glb: `${CDN}/Stage%20opt.glb`,
  },
  {
    id: 'system',
    name: 'SGX.System',
    role: 'Systematizers',
    color: '#888888',
    textColor: '#A3A3A3',
    covers: 'Apps, kioscos, captura, IA y automatización',
    text: 'La infraestructura que sostiene todo: aplicaciones, kioscos, captura, inteligencia artificial y automatización.',
    niches: ['Apps', 'Capture', 'Academy', 'Manufacturing', 'Robotics'],
    glb: `${CDN}/System%20opt.glb`,
  },
  {
    id: 'synthesize',
    name: 'SGX.Synthesize',
    role: 'Synthesizers',
    color: '#FFFFFF',
    textColor: '#FFFFFF',
    covers: 'Donde todo converge: multi-pilar e I+D',
    text: 'Donde los pilares se combinan: proyectos multi-pilar e investigación y desarrollo.',
    niches: ['Proyectos premium'],
    glb: `${CDN}/Synthesize%20opt.glb`,
  },
];

/** "SGX.Showcase", "showcase", "Showcasers"… → 'showcase' (null if none). */
export function pillarOf(v?: string | null): PillarId | null {
  const s = String(v || '').toLowerCase();
  return SGX_PILLARS_OFFICIAL.find((p) => s.includes(p.id.slice(0, 5)))?.id ?? null;
}

export const getPillar = (v?: string | null) =>
  SGX_PILLARS_OFFICIAL.find((p) => p.id === pillarOf(v)) ?? null;

/** Light colour for the 3D finish (Story and System a little brighter so they read in the dark). */
export const finishColor = (p: SgxPillar | { id?: string; key?: string; color: string; textColor?: string; secondaryColor?: string }) => {
  const id = ('id' in p && p.id) ? p.id : ('key' in p && p.key) ? p.key : '';
  if (id === 'story') return ('textColor' in p && p.textColor) ? p.textColor : '#5F86B4';
  if (id === 'system') return ('textColor' in p && p.textColor) ? p.textColor : '#A3A3A3';
  return p.color;
};

/** The Guild Hall finish: dark gunmetal, inner glow and lit edges in the pillar's colour. */
export function hallFinish(
  obj: THREE.Object3D,
  accent: THREE.ColorRepresentation,
  glow = 0.3,
): { dispose: () => void; setGlow: (g: number) => void } {
  const made: { dispose: () => void }[] = [];
  const col = new THREE.Color(accent);
  const body = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x141c28).lerp(col, 0.12),
    metalness: 0.92,
    roughness: 0.28,
    emissive: col,
    emissiveIntensity: glow,
  });
  const lineMat = new THREE.LineBasicMaterial({
    color: col.clone().multiplyScalar(1.6),
    transparent: true,
    opacity: 0.9,
  });
  made.push(body, lineMat);

  const meshes: THREE.Mesh[] = [];
  obj.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });

  for (const m of meshes) {
    // Strip any old edge line segments if re-applying hallFinish
    const oldLines = m.children.filter((c) => (c as THREE.LineSegments).isLineSegments);
    oldLines.forEach((l) => m.remove(l));

    if (!m.geometry.getAttribute('normal')) {
      m.geometry.computeVertexNormals(); // unlit GLBs: avoid NaN pixels under bloom
    }
    m.material = body;
    const eg = new THREE.EdgesGeometry(m.geometry, 30);
    const lines = new THREE.LineSegments(eg, lineMat);
    lines.raycast = () => undefined;
    m.add(lines);
    made.push(eg);
  }

  return {
    dispose: () => made.forEach((x) => x.dispose()),
    setGlow: (g: number) => {
      body.emissiveIntensity = g;
    },
  };
}

let loader: GLTFLoader | null = null;
function getLoader() {
  if (!loader) {
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_DECODERS);
    loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
  }
  return loader;
}

/** Load one sculpture with the finish, centred, its largest side = size (metres). */
export async function loadPillar(
  id: PillarId,
  opts: { size?: number; glow?: number; resolveUrl?: (url: string) => string } = {},
) {
  const p = SGX_PILLARS_OFFICIAL.find((x) => x.id === id)!;
  const targetUrl = opts.resolveUrl ? opts.resolveUrl(p.glb) : p.glb;
  const gltf = await getLoader().loadAsync(targetUrl);
  const obj = gltf.scene;
  const bb = new THREE.Box3().setFromObject(obj);
  const sz = bb.getSize(new THREE.Vector3());
  const c = bb.getCenter(new THREE.Vector3());
  const k = (opts.size ?? 0.95) / Math.max(sz.x, sz.y, sz.z, 1e-3);
  obj.scale.setScalar(k);
  obj.position.set(-c.x * k, -c.y * k, -c.z * k);
  const holder = new THREE.Group();
  holder.add(obj);
  holder.name = p.name;
  const finish = hallFinish(obj, finishColor(p), opts.glow ?? 0.3);
  return { object: holder, pillar: p, dispose: finish.dispose, setGlow: finish.setGlow };
}

/** A complete mini scene in a div: one pillar, or 'all' (the six in brand order). Returns dispose(). */
export function mountPillar(
  host: HTMLElement,
  id: PillarId | 'all',
  opts: { spin?: boolean; bloom?: boolean; resolveUrl?: (url: string) => string } = {},
) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const w = () => host.clientWidth || 240;
  const h = () => host.clientHeight || 240;
  renderer.setSize(w(), h());
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35; // dark gunmetal, like the Hall (a bright room washes the metal out)
  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x05080f, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(2, 3, 4);
  scene.add(key);

  const ids: PillarId[] = id === 'all' ? SGX_PILLARS_OFFICIAL.map((p) => p.id) : [id];
  const camera = new THREE.PerspectiveCamera(30, w() / h(), 0.05, 100);
  const fitDist = () =>
    Math.max(
      2.6,
      (ids.length * 1.25 / 2 + 0.5) /
        (Math.tan(THREE.MathUtils.degToRad(15)) * (w() / Math.max(1, h()))),
    );
  camera.position.set(0, 0.35, fitDist());
  camera.lookAt(0, 0, 0);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const spin = (opts.spin ?? true) && !reduce;
  const items: { object: THREE.Object3D; dispose: () => void }[] = [];
  let gone = false;

  ids.forEach((pid, i) =>
    loadPillar(pid, { resolveUrl: opts.resolveUrl })
      .then((r) => {
        if (gone) return r.dispose();
        r.object.position.x = (i - (ids.length - 1) / 2) * 1.25;
        scene.add(r.object);
        items.push(r);
      })
      .catch(() => undefined),
  );

  const render = () => renderer.render(scene, camera);

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime();
    if (spin) {
      items.forEach((it, i) => {
        it.object.rotation.y = t * 0.45 + i * 0.6;
      });
    }
    render();
  });

  const ro = new ResizeObserver(() => {
    renderer.setSize(w(), h());
    camera.aspect = w() / Math.max(1, h());
    camera.position.z = fitDist();
    camera.updateProjectionMatrix();
  });
  ro.observe(host);

  return () => {
    gone = true;
    ro.disconnect();
    renderer.setAnimationLoop(null);
    items.forEach((it) => it.dispose());
    pm.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
