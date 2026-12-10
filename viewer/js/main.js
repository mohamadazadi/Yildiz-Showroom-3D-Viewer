import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/* ── Room & module specs (meters) ─────────────────────────────── */
// Short-wall furniture runs are 2.20 and 2.30, but both walls are equal.
// Opened door clearance is added to get the real room width.
const FURNISH_SHORT_A = 2.2; // X=0 wall furniture length
const FURNISH_SHORT_B = 2.3; // X=length wall furniture length
const DOOR_W = 0.9;
const ROOM = {
  length: 9.0,
  // same width both short walls = max furniture run + opened door
  width: Math.max(FURNISH_SHORT_A, FURNISH_SHORT_B) + DOOR_W, // 3.20 m
  height: 2.8,
};
const DEPTH = 0.85; // all modules: sit depth front-to-back 85 cm
const CORNER = 1.0; // corner WIDTH along the wall run (1.00 × 0.85, not square)
const ARM = 0.25;
const SEAT_PITCH = 0.65; // seat module width along run
const UNIT_WALL = 1.4; // straight modules on 9 m and 6 m walls
const PLINTH_H = 0.16;
const CUSHION_H = 0.15;
const SEAT_H = PLINTH_H + CUSHION_H; // seat top ~0.45 with legs+hem
// Backsit (waist) + crest proportions matched to sample photo
const LUMBAR_H = 0.2;
const LUMBAR_D = 0.16;
const HEADREST_H = 0.12; // armless crest
const HEADREST_D = 0.13;
const BACK_LEAN = 0.18; // ~10° — lumbar reclines toward wall (sample photo)
const CHANNEL_PITCH = 0.03;
const LEG_H = 0.14;
const HEM_H = 0.015; // pale-gold knife edge under fabric plinth
const WOOD_H = HEM_H; // alias used by older helpers
const DOOR_H = 2.1;
const DOOR_T = 0.04;
const WALL_T = 0.08;
const SEAT_TOP_Y = LEG_H + HEM_H + PLINTH_H + CUSHION_H;

const mats = {};
const doorHandles = [];
const doorStates = [];
const swatchHandles = [];
const FABRIC_DEFAULT = "#aeb3b8"; // pure mid grey

const canvas = document.getElementById("c");
const hint = document.getElementById("hint");

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#c4c8cc");
scene.fog = new THREE.Fog("#c4c8cc", 16, 34);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.05, 80);
// Three-quarter view toward 6 m wall modules
camera.position.set(ROOM.length * 0.35, 1.35, ROOM.width * 0.35);

const controls = new OrbitControls(camera, canvas);
controls.target.set(ROOM.length * 0.5, 0.45, ROOM.width - 0.45);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.screenSpacePanning = true;
controls.enablePan = true;
controls.enableZoom = true;
controls.enableRotate = true;
controls.zoomToCursor = false; // stable zoom — easier with mouse wheel + pinch
controls.rotateSpeed = 0.95;
controls.zoomSpeed = 1.55;
controls.panSpeed = 1.15;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minPolarAngle = 0.05;
controls.minDistance = 0.55;
controls.maxDistance = 22;
// Finger: 1-finger orbit, 2-finger pinch-zoom + pan
controls.touches.ONE = THREE.TOUCH.ROTATE;
controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
controls.update();

function canvasTex(draw, size = 512) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function makeMaterials() {
  // Pure mid-grey plain weave (body)
  const fabricMap = canvasTex((ctx, s) => {
    ctx.fillStyle = "#b0b4b8";
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      for (let x = 0; x < s; x += 2) {
        const n = ((x * 17 + y * 31) % 7) - 3;
        ctx.fillStyle = `rgba(${170 + n},${174 + n},${178 + n},0.4)`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.strokeStyle = "rgba(90,94,98,0.06)";
    for (let i = 0; i < s; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(s, i);
      ctx.stroke();
    }
  }, 256);
  fabricMap.repeat.set(2.2, 2.2);

  const floorMap = canvasTex((ctx, s) => {
    const plank = 42;
    for (let y = 0; y < s; y += plank) {
      const row = Math.floor(y / plank);
      for (let x = 0; x < s; x += 128) {
        const shift = (row % 2) * 64;
        const tone = 78 + ((x + y) % 17);
        ctx.fillStyle = `rgb(${tone + 40},${tone},${tone - 18})`;
        ctx.fillRect(x + shift, y, 126, plank - 2);
        ctx.fillStyle = "rgba(0,0,0,0.12)";
        ctx.fillRect(x + shift, y + plank - 2, 126, 2);
        // grain
        ctx.strokeStyle = "rgba(40,20,10,0.08)";
        for (let g = 0; g < 5; g++) {
          ctx.beginPath();
          ctx.moveTo(x + shift + 8, y + 6 + g * 6);
          ctx.lineTo(x + shift + 110, y + 8 + g * 6);
          ctx.stroke();
        }
      }
    }
  }, 512);
  floorMap.repeat.set(ROOM.length / 1.2, ROOM.width / 1.2);

  const stoneMap = canvasTex((ctx, s) => {
    ctx.fillStyle = "#8a735c";
    ctx.fillRect(0, 0, s, s);
    const colors = ["#a89070", "#7a6348", "#c4a882", "#6e5640", "#b89a78"];
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = colors[i % colors.length];
      const w = 40 + (i % 5) * 12;
      const h = 14 + (i % 3) * 6;
      ctx.fillRect((i * 47) % (s - w), (i * 29) % (s - h), w, h);
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.strokeRect((i * 47) % (s - w), (i * 29) % (s - h), w, h);
    }
  }, 256);
  stoneMap.repeat.set(1.5, 2);

  const woodMap = canvasTex((ctx, s) => {
    ctx.fillStyle = "#d2b48c";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = `rgba(120,80,40,${0.08 + (i % 5) * 0.02})`;
      ctx.beginPath();
      ctx.moveTo(0, i * 14);
      ctx.bezierCurveTo(s * 0.3, i * 14 + 4, s * 0.6, i * 14 - 3, s, i * 14 + 2);
      ctx.stroke();
    }
  }, 256);
  woodMap.repeat.set(2, 0.4);

  const rugMap = canvasTex((ctx, s) => {
    ctx.fillStyle = "#d8dce0";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = `rgba(${150 + (i % 40)},${154 + (i % 30)},${158},0.35)`;
      ctx.fillRect((i * 37) % s, (i * 53) % s, 8 + (i % 20), 3 + (i % 6));
    }
  }, 256);

  // Room shell matched to pure grey furniture
  mats.wall = new THREE.MeshStandardMaterial({
    color: "#9aa0a6",
    roughness: 0.94,
    metalness: 0,
  });
  mats.wallLower = new THREE.MeshStandardMaterial({
    color: "#c5cacf",
    roughness: 0.92,
    metalness: 0,
  });
  mats.ceiling = new THREE.MeshStandardMaterial({
    color: "#eef0f2",
    roughness: 1,
  });
  mats.floor = new THREE.MeshStandardMaterial({
    map: floorMap,
    color: "#d8dce0",
    roughness: 0.55,
    metalness: 0.02,
  });
  mats.fabric = new THREE.MeshStandardMaterial({
    map: fabricMap,
    color: FABRIC_DEFAULT,
    roughness: 0.86,
    metalness: 0,
  });
  mats.fabricDark = new THREE.MeshStandardMaterial({
    map: fabricMap,
    color: "#91979c",
    roughness: 0.9,
  });
  mats.fabricWelt = new THREE.MeshStandardMaterial({
    map: fabricMap,
    color: "#9aa0a5",
    roughness: 0.92,
  });
  mats.fabricSoft = new THREE.MeshStandardMaterial({
    color: "#b8bcc0",
    roughness: 0.92,
    metalness: 0,
  });
  mats.fabricPillow = new THREE.MeshStandardMaterial({
    color: "#c8ccd0",
    roughness: 0.95,
    metalness: 0,
  });
  mats.fabricStripe = new THREE.MeshStandardMaterial({
    color: "#c2c6ca",
    roughness: 0.94,
    metalness: 0,
  });

  // Table / accents — cool grey, not warm wood
  mats.wood = new THREE.MeshStandardMaterial({
    map: woodMap,
    color: "#b4b8bc",
    roughness: 0.55,
    metalness: 0.04,
  });
  mats.woodDark = new THREE.MeshStandardMaterial({
    map: woodMap,
    color: "#6e747a",
    roughness: 0.55,
  });
  mats.table = new THREE.MeshStandardMaterial({
    color: "#a8adb2",
    roughness: 0.5,
    metalness: 0.05,
  });
  mats.hem = new THREE.MeshStandardMaterial({
    map: woodMap,
    color: "#c5c9cd",
    roughness: 0.45,
    metalness: 0.06,
  });
  mats.metal = new THREE.MeshStandardMaterial({
    color: "#111111",
    roughness: 0.28,
    metalness: 0.9,
  });
  mats.consoleBlack = new THREE.MeshStandardMaterial({
    color: "#0a0a0a",
    roughness: 0.22,
    metalness: 0.55,
  });
  mats.door = new THREE.MeshStandardMaterial({
    map: woodMap,
    color: "#9aa0a6",
    roughness: 0.55,
  });
  mats.frame = new THREE.MeshStandardMaterial({
    color: "#d8dce0",
    roughness: 0.65,
  });
  mats.trim = new THREE.MeshStandardMaterial({
    color: "#7a8086",
    roughness: 0.75,
  });
  mats.stone = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: "#c8ccd0",
    roughness: 0.92,
  });
  mats.rug = new THREE.MeshStandardMaterial({
    map: rugMap,
    color: "#ffffff",
    roughness: 1,
  });

  // Clickable fabric swatches on the coffee table
  const SWATCH_COLORS = [
    FABRIC_DEFAULT, "#8a9096", "#6b7280", "#4a5568",
    "#5b7c8a", "#2f5d50", "#8b5a2b", "#c45c3e",
    "#d4a017", "#b0a8a0", "#d8dce0", "#3d4450",
  ];
  mats.swatch = SWATCH_COLORS.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })
  );
  mats._swatchColors = SWATCH_COLORS;
}

function addLights() {
  const hemi = new THREE.HemisphereLight("#eef1f4", "#6a6e72", 0.55);
  scene.add(hemi);

  // Main sun / showroom key — soft wide shadows
  const key = new THREE.DirectionalLight("#f2f4f6", 1.55);
  key.position.set(6, 9, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 40;
  key.shadow.camera.left = -11;
  key.shadow.camera.right = 15;
  key.shadow.camera.top = 10;
  key.shadow.camera.bottom = -8;
  key.shadow.bias = -0.0002;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 3.5;
  scene.add(key);

  const fill = new THREE.DirectionalLight("#c5d4e8", 0.45);
  fill.position.set(-5, 6, -1);
  scene.add(fill);

  const rim = new THREE.DirectionalLight("#ffe6c8", 0.4);
  rim.position.set(1, 3.5, 7);
  scene.add(rim);

  // Soft ambient bounce inside the room
  const amb = new THREE.AmbientLight("#dfe6ee", 0.28);
  scene.add(amb);

  // Warm niche / ceiling wash — no harsh spots
  for (const x of [1.8, 4.5, 7.2]) {
    const spot = new THREE.SpotLight("#ffd4a8", 6, 9, Math.PI / 4.5, 0.55, 1.2);
    spot.position.set(x, 2.7, 0.9);
    spot.target.position.set(x, 0.4, 0.5);
    spot.castShadow = false;
    scene.add(spot);
    scene.add(spot.target);
  }

  // Gentle fill from door wall side
  const doorFill = new THREE.PointLight("#e8f0ff", 8, 12, 2);
  doorFill.position.set(ROOM.length / 2, 2.2, ROOM.width + 0.4);
  scene.add(doorFill);
}

function box(w, h, d, material, x, y, z, opts = {}) {
  const geo = opts.round
    ? new RoundedBoxGeometry(w, h, d, 3, opts.radius ?? 0.02)
    : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (opts.rotY) mesh.rotation.y = opts.rotY;
  return mesh;
}

/* ── Room shell ───────────────────────────────────────────────── */
function buildRoom() {
  const g = new THREE.Group();
  g.name = "room";

  const floor = box(
    ROOM.length,
    0.04,
    ROOM.width,
    mats.floor,
    ROOM.length / 2,
    -0.02,
    ROOM.width / 2
  );
  floor.receiveShadow = true;
  floor.castShadow = false;
  g.add(floor);

  // Partial ceiling so customers can still see into the space from above
  const ceil = box(
    ROOM.length,
    0.04,
    ROOM.width * 0.35,
    mats.ceiling,
    ROOM.length / 2,
    ROOM.height,
    ROOM.width * 0.175
  );
  ceil.castShadow = false;
  g.add(ceil);

  // Back wall — two-tone showroom wall (darker upper / lighter lower)
  const wallH = ROOM.height;
  const dado = 1.05;
  g.add(
    box(ROOM.length + WALL_T * 2, wallH - dado, WALL_T, mats.wall, ROOM.length / 2, dado + (wallH - dado) / 2, -WALL_T / 2)
  );
  g.add(
    box(ROOM.length + WALL_T * 2, dado, WALL_T, mats.wallLower, ROOM.length / 2, dado / 2, -WALL_T / 2)
  );
  // Chair rail
  g.add(box(ROOM.length, 0.03, 0.025, mats.trim, ROOM.length / 2, dado, 0.01));

  addDoorWall(g);

  // Short walls (same two-tone)
  for (const x of [-WALL_T / 2, ROOM.length + WALL_T / 2]) {
    g.add(box(WALL_T, wallH - dado, ROOM.width + WALL_T, mats.wall, x, dado + (wallH - dado) / 2, ROOM.width / 2));
    g.add(box(WALL_T, dado, ROOM.width + WALL_T, mats.wallLower, x, dado / 2, ROOM.width / 2));
  }

  addWallAccents(g);

  // Skirting on all walls
  const skirtY = 0.05;
  g.add(box(ROOM.length, 0.1, 0.025, mats.trim, ROOM.length / 2, skirtY, 0.012));
  g.add(box(ROOM.length, 0.1, 0.025, mats.trim, ROOM.length / 2, skirtY, ROOM.width - 0.012));
  g.add(box(0.025, 0.1, ROOM.width, mats.trim, 0.012, skirtY, ROOM.width / 2));
  g.add(box(0.025, 0.1, ROOM.width, mats.trim, ROOM.length - 0.012, skirtY, ROOM.width / 2));

  // Soft contact shadow plane on floor (extra depth under furniture)
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM.length * 0.98, ROOM.width * 0.92),
    new THREE.MeshBasicMaterial({
      color: "#000000",
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(ROOM.length / 2, 0.002, ROOM.width / 2);
  contact.receiveShadow = false;
  contact.castShadow = false;
  g.add(contact);

  scene.add(g);
  return g;
}

function addWallAccents(g) {
  // Showroom-style backlit stone niches (triangles + diamonds)
  const niches = [
    { x: 1.5, w: 0.7, h: 1.05, y: 1.55, tri: true },
    { x: 3.2, w: 0.55, h: 0.85, y: 1.7, tri: false },
    { x: 4.9, w: 0.75, h: 1.1, y: 1.5, tri: true },
    { x: 6.7, w: 0.55, h: 0.9, y: 1.65, tri: false },
    { x: 8.1, w: 0.5, h: 0.75, y: 1.75, tri: true },
  ];
  for (const n of niches) {
    const frame = box(n.w + 0.04, n.h + 0.04, 0.04, mats.trim, n.x, n.y, 0.01);
    frame.castShadow = false;
    g.add(frame);
    const stone = box(n.w, n.h, 0.035, mats.stone, n.x, n.y, 0.03);
    stone.castShadow = false;
    g.add(stone);
    if (n.tri) {
      // triangular cut suggestion via darker overlay wedges
      const tip = box(n.w * 0.55, n.h * 0.35, 0.02, mats.stone, n.x, n.y + n.h * 0.28, 0.05);
      tip.castShadow = false;
      g.add(tip);
    }
    const led = new THREE.PointLight("#ffc889", 4.2, 2.4, 2);
    led.position.set(n.x, n.y + n.h * 0.42, 0.35);
    g.add(led);
    const strip = box(n.w * 0.9, 0.015, 0.02, mats.wood, n.x, n.y + n.h / 2 - 0.02, 0.05);
    strip.castShadow = false;
    g.add(strip);
  }
}

function addDoorWall(g) {
  const h = ROOM.height;
  const z = ROOM.width + WALL_T / 2;

  // Door1 at x=[0, 0.9], Door2 at x=[8.1, 9.0]
  const d1 = 0;
  const d2 = ROOM.length - DOOR_W;
  const midStart = DOOR_W;
  const midEnd = d2;
  const midW = midEnd - midStart;

  // Lintel full width
  g.add(
    box(
      ROOM.length + WALL_T * 2,
      h - DOOR_H,
      WALL_T,
      mats.wall,
      ROOM.length / 2,
      DOOR_H + (h - DOOR_H) / 2,
      z
    )
  );

  // Solid middle wall between doors (sofas sit in front); cutaway glass strip above dado for view
  const dadoH = 0.95;
  g.add(box(midW, dadoH, WALL_T, mats.wall, midStart + midW / 2, dadoH / 2, z));

  const glass = mats.wall.clone();
  glass.transparent = true;
  glass.opacity = 0.18;
  glass.depthWrite = false;
  g.add(
    box(
      midW,
      DOOR_H - dadoH,
      WALL_T * 0.5,
      glass,
      midStart + midW / 2,
      dadoH + (DOOR_H - dadoH) / 2,
      z
    )
  );

  // Both doors open inward and fold flat against the 6 m furniture wall
  // (hinges on the furniture side of each opening — not toward the 3.20 short walls)
  createDoor(g, d1, { hingeAtRight: true, openOutward: false });
  createDoor(g, d2, { hingeAtRight: false, openOutward: false });
}

function createDoor(parent, xStart, { hingeAtRight, openOutward }) {
  const frame = new THREE.Group();
  // Sit slightly inside the room so open leaves clear the wall face
  frame.position.set(xStart, 0, ROOM.width - 0.02);

  const jambL = box(0.06, DOOR_H, 0.12, mats.frame, 0.03, DOOR_H / 2, 0.01);
  const jambR = box(0.06, DOOR_H, 0.12, mats.frame, DOOR_W - 0.03, DOOR_H / 2, 0.01);
  const head = box(DOOR_W, 0.06, 0.12, mats.frame, DOOR_W / 2, DOOR_H + 0.03, 0.01);
  frame.add(jambL, jambR, head);

  // Pivot on the inner face of the hinge jamb (avoids z-fight / hinge glitch)
  const hingeX = hingeAtRight ? DOOR_W - 0.06 : 0.06;
  const pivot = new THREE.Group();
  pivot.position.set(hingeX, 0, -0.03);

  const leafW = DOOR_W - 0.1;
  const leafT = 0.045;
  const leafMat = mats.door.clone();
  const leafSide = hingeAtRight ? -1 : 1;
  const leaf = box(
    leafW,
    DOOR_H - 0.08,
    leafT,
    leafMat,
    leafSide * (leafW / 2 + 0.01),
    DOOR_H / 2,
    0
  );
  leaf.name = "doorLeaf";
  leaf.castShadow = true;
  leaf.frustumCulled = false;
  pivot.frustumCulled = false;
  pivot.add(leaf);

  // Small hinge barrels — reads as a clean hinge, hides pivot gap
  for (const hy of [0.35, 1.05, 1.75]) {
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8),
      mats.metal
    );
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0, hy, 0);
    barrel.castShadow = true;
    pivot.add(barrel);
  }

  const panel = box(
    leafW * 0.72,
    (DOOR_H - 0.08) * 0.7,
    0.015,
    mats.frame,
    leafSide * (leafW / 2 + 0.01),
    DOOR_H / 2,
    leafT / 2 + 0.01
  );
  pivot.add(panel);

  const handleX = leafSide * (leafW - 0.08);
  pivot.add(box(0.025, 0.14, 0.05, mats.metal, handleX, 1.0, leafT / 2 + 0.03));
  pivot.add(box(0.025, 0.14, 0.05, mats.metal, handleX, 1.0, -(leafT / 2 + 0.03)));

  frame.add(pivot);
  parent.add(frame);

  // ~170° open: folds along the 6 m wall but stays clear of the wall mesh
  const dir = hingeAtRight ? -1 : 1;
  const openRad = Math.PI * 0.94;
  const openAngle = openOutward ? dir * (-openRad) : dir * openRad;

  const state = {
    pivot,
    open: false,
    target: 0,
    openAngle,
  };
  doorStates.push(state);

  leaf.userData.isDoor = true;
  leaf.userData.state = state;
  panel.userData.isDoor = true;
  panel.userData.state = state;
  doorHandles.push(leaf, panel);
}

/* ── Sofa builders matched to showroom photos ─────────────────── */
function softBox(w, h, d, material, x, y, z, radius = 0.02, segs = 4) {
  const maxR = Math.min(w, h, d) * 0.49;
  const geo = new RoundedBoxGeometry(w, h, d, segs, Math.min(radius, maxR));
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addLegs(group, w, d, { midX = false, midZ = false } = {}) {
  const inset = 0.08;
  const splay = 0.1; // ~10° outward lean via rotate
  const pts = [
    [-w / 2 + inset, -d / 2 + inset, -1, -1],
    [w / 2 - inset, -d / 2 + inset, 1, -1],
    [-w / 2 + inset, d / 2 - inset, -1, 1],
    [w / 2 - inset, d / 2 - inset, 1, 1],
  ];
  if (midX && w > 1.2) {
    pts.push([0, -d / 2 + inset, 0, -1], [0, d / 2 - inset, 0, 1]);
  }
  if (midZ && d > 1.2) {
    pts.push([-w / 2 + inset, 0, -1, 0], [w / 2 - inset, 0, 1, 0]);
  }
  for (const [lx, lz, sx, sz] of pts) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.006, LEG_H, 10),
      mats.metal
    );
    leg.position.set(lx, LEG_H / 2, lz);
    leg.rotation.z = sx * splay;
    leg.rotation.x = -sz * splay;
    leg.castShadow = true;
    group.add(leg);
  }
}

/**
 * Body under the backs: pale-gold knife hem + ONE continuous fabric volume
 * (sample: seat flows into the base — not a separate sit pillow on a plinth).
 * tightSeat=false keeps a short plinth only (console).
 */
function addPlinthBase(group, w, d, { tightSeat = true } = {}) {
  const hemY = LEG_H + HEM_H / 2;
  group.add(softBox(w + 0.01, HEM_H, d + 0.01, mats.hem, 0, hemY, 0, 0.004, 2));

  const bodyH = tightSeat ? PLINTH_H + CUSHION_H : PLINTH_H;
  const bodyY = LEG_H + HEM_H + bodyH / 2;
  group.add(softBox(w, bodyH, d, mats.fabric, 0, bodyY, 0, 0.025, 5));

  if (tightSeat) {
    // Soft top front edge only — still one piece, just a seam hint
    addWeltRing(group, w * 0.99, bodyH, d * 0.99, 0, bodyY, 0);
  }
}

function addWeltRing(group, w, h, d, x, y, z) {
  // Thin self-welt hint along top front edge of a cushion
  group.add(softBox(w * 0.98, 0.012, 0.012, mats.fabricWelt, x, y + h / 2 - 0.004, z + d / 2 - 0.01, 0.004, 2));
}

/** Seat is built into addPlinthBase (tight continuous body). Kept as no-op for call sites. */
function addSeat() {}

/** Vertical channel tufting on lumbar face (straight runs only) */
function addChannelRibs(group, w, h, d, x, y, z, axis = "x") {
  const count = Math.max(6, Math.floor(w / CHANNEL_PITCH));
  const ribW = w / count;
  for (let i = 0; i < count; i++) {
    const ox = -w / 2 + ribW / 2 + i * ribW;
    // Raised rib pad + thin dark groove beside it
    if (axis === "x") {
      group.add(
        softBox(ribW * 0.78, h * 0.9, 0.014, mats.fabric, x + ox, y, z + d / 2 + 0.005, 0.005, 2)
      );
      if (i < count - 1) {
        group.add(
          softBox(0.006, h * 0.88, 0.01, mats.fabricDark, x + ox + ribW / 2, y, z + d / 2 + 0.003, 0.002, 2)
        );
      }
    } else {
      // +X face — corner X-wall lumbar facing the seat
      group.add(
        softBox(0.014, h * 0.9, ribW * 0.78, mats.fabric, x + d / 2 + 0.005, y, z + ox, 0.005, 2)
      );
      if (i < count - 1) {
        group.add(
          softBox(0.01, h * 0.88, 0.006, mats.fabricDark, x + d / 2 + 0.003, y, z + ox + ribW / 2, 0.002, 2)
        );
      }
    }
  }
}

/**
 * Ribbed lumbar + ONE continuous crest per module (crests abut when modules sit flush).
 * Whole back rests lean backward from the seat hinge (sample photo), crest stays attached.
 * - No armrest: straight rectangular crest that "sleeps" on the back.
 * - With armrest: softer rounded crest.
 */
function addBack(group, w, { channeled = true, armLeft = false, armRight = false } = {}) {
  const seatTop = SEAT_TOP_Y;
  // Hinge a touch toward the seat so the leaned top stays inside the module depth
  const backZ = -DEPTH / 2 + LUMBAR_D / 2 + 0.045;
  const lw = w * 0.995; // nearly full width so neighbor crests stick together
  const hasArm = armLeft || armRight;

  // Hinge at seat/lumbar join — lean tips top toward wall without lifting off the seat
  const back = new THREE.Group();
  back.position.set(0, seatTop - 0.02, backZ);
  back.rotation.x = -BACK_LEAN;

  const lumbarY = LUMBAR_H / 2;
  back.add(softBox(lw, LUMBAR_H, LUMBAR_D, mats.fabric, 0, lumbarY, 0, 0.03, 5));
  if (channeled) addChannelRibs(back, lw * 0.98, LUMBAR_H, LUMBAR_D, 0, lumbarY, 0, "x");

  const lumbarTop = LUMBAR_H;
  if (!hasArm) {
    // Straight crest — same language as corner
    const crestH = HEADREST_H;
    const crestD = HEADREST_D;
    const crest = softBox(
      lw,
      crestH,
      crestD,
      mats.fabric,
      0,
      lumbarTop + crestH * 0.35,
      0.015,
      0.022,
      4
    );
    crest.rotation.x = -0.1;
    back.add(crest);
  } else {
    // Armed crest — bigger, softer bolster like the sample photo
    const crestH = HEADREST_H * 1.55;
    const crestD = HEADREST_D * 1.2;
    const crest = softBox(
      lw * 0.98,
      crestH,
      crestD,
      mats.fabric,
      0,
      lumbarTop + crestH * 0.38,
      0.01,
      0.055,
      6
    );
    crest.rotation.x = -0.14;
    back.add(crest);
  }

  group.add(back);
}

/** Corner seat is the same continuous body as addPlinthBase — no second layer. */
function addCornerSeat() {}

/**
 * Plan L for rectangular corner. Shape X → world X, shape Y → world −Z.
 * left: backs at −Z / −X; right: backs at −Z / +X.
 */
function makeCornerLShape(halfW, halfD, thickness, hand = "left") {
  const shape = new THREE.Shape();
  if (hand === "right") {
    shape.moveTo(-halfW, halfD);
    shape.lineTo(halfW, halfD);
    shape.lineTo(halfW, -halfD);
    shape.lineTo(halfW - thickness, -halfD);
    shape.lineTo(halfW - thickness, halfD - thickness);
    shape.lineTo(-halfW, halfD - thickness);
  } else {
    shape.moveTo(-halfW, halfD);
    shape.lineTo(halfW, halfD);
    shape.lineTo(halfW, halfD - thickness);
    shape.lineTo(-halfW + thickness, halfD - thickness);
    shape.lineTo(-halfW + thickness, -halfD);
    shape.lineTo(-halfW, -halfD);
  }
  shape.closePath();
  return shape;
}

function extrudeCornerL(shape, height, bevel = 0.005) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  const mesh = new THREE.Mesh(geo, mats.fabric);
  mesh.rotation.x = -Math.PI / 2; // extrude along +Y
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Corner backsit + crest — both ONE integrated L, upright (no crooked dual lean).
 */
function addCornerBackAndCrest(group, w, d, hand = "left") {
  const hingeY = SEAT_TOP_Y - 0.02;
  const crestH = HEADREST_H;
  const crestD = HEADREST_D;
  const halfW = w / 2 - 0.02;
  const halfD = d / 2 - 0.02;
  const side = hand === "right" ? 1 : -1;

  const back = new THREE.Group();
  back.position.set(0, hingeY, 0);

  const lumbar = extrudeCornerL(makeCornerLShape(halfW, halfD, LUMBAR_D, hand), LUMBAR_H, 0.008);
  back.add(lumbar);

  const ribY = LUMBAR_H / 2;
  const faceZ = -halfD + LUMBAR_D;
  const faceX = side * (halfW - LUMBAR_D);
  addChannelRibs(back, w * 0.9, LUMBAR_H * 0.9, 0.02, 0, ribY, faceZ - 0.01, "x");
  // Seat-facing ribs on the short-wall arm (axis "z" places on +X of the probe point)
  const ribX = hand === "right" ? faceX - 0.025 : faceX - 0.01;
  addChannelRibs(back, d * 0.7, LUMBAR_H * 0.9, 0.02, ribX, ribY, LUMBAR_D * 0.15, "z");

  const crest = extrudeCornerL(makeCornerLShape(halfW, halfD, crestD, hand), crestH, 0.005);
  crest.position.y = LUMBAR_H + crestH * 0.28 - crestH / 2 - 0.01;
  crest.position.z = 0.01;
  back.add(crest);

  group.add(back);
}

/** Low waterfall roll-arm — top only ~9 cm above seat, one horizontal self-welt */
function addArmrest(group, side, lengthAlong) {
  const aw = ARM;
  const ad = DEPTH * 0.9;
  const x = side * (lengthAlong / 2 - aw / 2);
  const y0 = LEG_H + HEM_H;
  const bodyH = PLINTH_H + CUSHION_H + 0.05; // ~9 cm above seat top
  const armTop = y0 + bodyH;

  // Side panel / waterfall body
  group.add(softBox(aw * 0.9, bodyH, ad, mats.fabric, x, y0 + bodyH / 2, 0.01, 0.04, 6));
  // Horizontal self-welt break
  group.add(
    softBox(aw * 0.94, 0.018, ad * 0.92, mats.fabricWelt, x, armTop - 0.055, 0.01, 0.006, 2)
  );
  // Soft top pad (bullnose)
  group.add(
    softBox(aw * 0.98, 0.07, ad * 0.94, mats.fabric, x, armTop - 0.02, 0.01, 0.035, 6)
  );
}

/** Throw pillows removed — procedural boxes never read as soft fabric. */
function addThrowPillow() {}
function addModuleCushions() {}

function createStraightModule({
  length,
  armLeft = false,
  armRight = false,
  armMode = "inside",
  channeled = true,
  pillows = true,
}) {
  const g = new THREE.Group();
  let seatW = length;
  let offsetX = 0;
  if (armMode === "outside") {
    if (armLeft) {
      seatW += ARM;
      offsetX += ARM / 2;
    }
    if (armRight) {
      seatW += ARM;
      offsetX -= ARM / 2;
    }
  }

  const body = new THREE.Group();
  addLegs(body, seatW * 0.94, DEPTH * 0.9, { midX: seatW > 1.3 });
  addPlinthBase(body, seatW, DEPTH);

  let cushionW = seatW;
  let cushionOffset = 0;
  if (armMode === "inside") {
    if (armLeft) {
      cushionW -= ARM;
      cushionOffset += ARM / 2;
    }
    if (armRight) {
      cushionW -= ARM;
      cushionOffset -= ARM / 2;
    }
  }

  const cushions = new THREE.Group();
  const cw = Math.max(0.45, cushionW - 0.02);
  addSeat(cushions, cw, DEPTH);
  addBack(cushions, Math.max(0.45, cushionW - 0.02), {
    channeled,
    armLeft,
    armRight,
  });
  if (pillows) addModuleCushions(cushions, cw);
  cushions.position.x = cushionOffset;
  body.add(cushions);

  if (armLeft) addArmrest(body, -1, seatW);
  if (armRight) addArmrest(body, 1, seatW);

  body.position.x = offsetX;
  g.add(body);
  g.userData.footprint = { w: seatW, d: DEPTH };
  return g;
}

function createCornerModule(width = CORNER, depth = DEPTH, hand = "left") {
  const g = new THREE.Group();
  addLegs(g, width * 0.9, depth * 0.9);
  addPlinthBase(g, width, depth);
  addCornerSeat(g, width, depth, hand);
  addCornerBackAndCrest(g, width, depth, hand);

  g.userData.footprint = { w: width, d: depth };
  return g;
}

/** Two-tier cup-holder console — freestanding, not a seat */
function createConsoleModule(width = 0.8) {
  const g = new THREE.Group();
  const d = DEPTH * 0.92;
  addLegs(g, width * 0.88, d * 0.88);
  addPlinthBase(g, width, d, { tightSeat: false });

  const lowTop = LEG_H + HEM_H + PLINTH_H + 0.12;
  // Lower deck near seat height
  g.add(softBox(width * 0.94, 0.12, d * 0.9, mats.fabric, 0, lowTop - 0.06, 0.02, 0.03, 4));

  // Figure-8 double cup on lower rear
  const cupY = lowTop + 0.01;
  const cupZ = -d * 0.18;
  for (const dx of [-0.07, 0.07]) {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.04, 0.035, 16),
      mats.consoleBlack
    );
    cup.position.set(dx, cupY, cupZ);
    g.add(cup);
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12),
      mats.metal
    );
    hole.position.set(dx, cupY + 0.005, cupZ);
    g.add(hole);
  }
  // Bridge between cups
  g.add(softBox(0.06, 0.02, 0.05, mats.consoleBlack, 0, cupY, cupZ, 0.008, 2));

  // Upper set-back block to lumbar height
  const upperH = LUMBAR_H + 0.04;
  const upperY = SEAT_TOP_Y + upperH / 2 - 0.04;
  const upperD = d * 0.42;
  const upperZ = -d / 2 + upperD / 2 + 0.04;
  g.add(softBox(width * 0.88, upperH, upperD, mats.fabric, 0, upperY, upperZ, 0.03, 4));

  // Round cup on upper top
  const topCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.036, 0.03, 16),
    mats.consoleBlack
  );
  topCup.position.set(0, upperY + upperH / 2 + 0.01, upperZ);
  g.add(topCup);

  // Glossy black horizontal oval on face toward room
  const oval = softBox(width * 0.55, 0.08, 0.02, mats.consoleBlack, 0, upperY + 0.01, upperZ + upperD / 2 + 0.01, 0.035, 4);
  g.add(oval);

  g.userData.footprint = { w: width, d };
  return g;
}

/** Matching lounge chair — deep seat, reclined channeled back, one arm */
function createLoungeChair({ armSide = 1 } = {}) {
  const g = new THREE.Group();
  const w = 0.75;
  const d = 1.0;
  addLegs(g, w * 0.88, d * 0.88);
  addPlinthBase(g, w, d); // continuous seat+base

  // Reclined channeled back wedge — ribs parented so they tilt with the back
  const backH = 0.42;
  const backD = 0.22;
  const backY = SEAT_TOP_Y + backH / 2 - 0.04;
  const backZ = -d / 2 + backD / 2 + 0.06;
  const backGroup = new THREE.Group();
  backGroup.position.set(0, backY, backZ);
  backGroup.rotation.x = -0.48; // ~28° recline
  backGroup.add(softBox(w * 0.9, backH, backD, mats.fabric, 0, 0, 0, 0.04, 5));
  addChannelRibs(backGroup, w * 0.82, backH * 0.85, backD, 0, 0, 0, "x");
  // Loose plain headrest on top of wedge
  const head = softBox(w * 0.72, 0.14, 0.14, mats.fabric, 0, backH / 2 + 0.02, -0.02, 0.04, 5);
  head.rotation.x = -0.12;
  backGroup.add(head);
  g.add(backGroup);

  // One roll-arm
  const aw = ARM * 0.95;
  const ax = armSide * (w / 2 - aw / 2);
  const armH = PLINTH_H + CUSHION_H + 0.06;
  g.add(softBox(aw * 0.9, armH, d * 0.75, mats.fabric, ax, LEG_H + HEM_H + armH / 2, 0.05, 0.04, 5));
  g.add(softBox(aw * 0.95, 0.06, d * 0.72, mats.fabric, ax, LEG_H + HEM_H + armH - 0.02, 0.05, 0.03, 5));

  g.userData.footprint = { w, d };
  return g;
}

function placeModule(mod, x, z, rotY = 0, { name = null } = {}) {
  mod.position.set(x, 0, z);
  mod.rotation.y = rotY;
  scene.add(mod);
  const fp = mod.userData.footprint;
  if (fp) {
    const size = `${fp.w.toFixed(2)}×${fp.d.toFixed(2)} m`;
    const text = name ? `${name} · ${size}` : `${size} · depth 85 cm`;
    makeLabel(text, x, 0.92, z, "dim");
  }
  return mod;
}

/* ── Layout: photo hero set + wall runs ───────────────────────── */
function layoutFurniture() {
  // === 9 m wall at Z=0: 1.00×0.85 corners + 5×1.40 stuck together ===
  // 1.00 + 5×1.40 + 1.00 = 9.00 — both corners keep WIDTH along X (no rot swap / no gap)
  const count9 = 5;

  const c1 = createCornerModule(CORNER, DEPTH, "left");
  placeModule(c1, CORNER / 2, DEPTH / 2, 0, { name: "Corner 1.00" });

  const c2 = createCornerModule(CORNER, DEPTH, "right");
  placeModule(c2, ROOM.length - CORNER / 2, DEPTH / 2, 0, { name: "Corner 1.00" });

  let x = CORNER;
  for (let i = 0; i < count9; i++) {
    const m = createStraightModule({
      length: UNIT_WALL,
      armLeft: false,
      armRight: false,
      pillows: false,
    });
    placeModule(m, x + UNIT_WALL / 2, DEPTH / 2, 0, { name: "1.40 module" });
    x += UNIT_WALL; // stick together — no seam gap
  }

  // === 6 m door wall: 3×1.40 stuck together, no corners ===
  // Outer modules get armrests on the free ends (toward doors).
  // rotY=π: local +X → world −X, so armRight → room-left (−X).
  const run6 = UNIT_WALL * 3; // 4.20 m — flush, no seam gaps
  let fx = (ROOM.length - run6) / 2;
  const zDoor = ROOM.width - DEPTH / 2;

  const mL = createStraightModule({
    length: UNIT_WALL,
    armLeft: false,
    armRight: true, // outer toward left door after π
    armMode: "inside",
    pillows: false,
  });
  placeModule(mL, fx + UNIT_WALL / 2, zDoor, Math.PI, { name: "1.40 + arm" });
  fx += UNIT_WALL;

  const mM = createStraightModule({
    length: UNIT_WALL,
    armLeft: false,
    armRight: false,
    pillows: false,
  });
  placeModule(mM, fx + UNIT_WALL / 2, zDoor, Math.PI, { name: "1.40 module" });
  fx += UNIT_WALL;

  const mR = createStraightModule({
    length: UNIT_WALL,
    armLeft: true, // outer toward right door after π
    armRight: false,
    armMode: "inside",
    pillows: false,
  });
  placeModule(mR, fx + UNIT_WALL / 2, zDoor, Math.PI, { name: "1.40 + arm" });

  // === Short walls: both corners only span DEPTH along Z, then straight ===
  {
    const len = FURNISH_SHORT_B - DEPTH; // 1.45
    const m = createStraightModule({
      length: len,
      armLeft: false,
      armRight: true,
      pillows: false,
    });
    placeModule(m, ROOM.length - DEPTH / 2, DEPTH + len / 2, -Math.PI / 2);
  }

  {
    const len = FURNISH_SHORT_A - DEPTH; // 1.35
    const m = createStraightModule({
      length: len,
      armLeft: true,
      armRight: false,
      pillows: false,
    });
    placeModule(m, DEPTH / 2, DEPTH + len / 2, Math.PI / 2);
  }
}

/* ── Dimension labels (toggleable — off while exploring) ──────── */
const labelLayer = document.getElementById("labels");
const labelItems = [];
const _lab = new THREE.Vector3();
let dimsVisible = false;

function makeLabel(text, x, y, z, kind = "dim") {
  const el = document.createElement("div");
  el.className = kind === "dim" ? "label-chip dim" : "label-chip";
  el.textContent = text;
  labelLayer.appendChild(el);
  labelItems.push({ el, pos: new THREE.Vector3(x, y, z), kind });
}

function setDimsVisible(on) {
  dimsVisible = on;
  labelLayer.classList.toggle("dims-on", on);
  labelLayer.setAttribute("aria-hidden", on ? "false" : "true");
  const btn = document.getElementById("toggleDims");
  if (btn) {
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.classList.toggle("is-active", on);
    btn.textContent = on ? "Hide sizes" : "Show sizes";
  }
}

function updateLabels() {
  const w = innerWidth;
  const h = innerHeight;
  for (const item of labelItems) {
    // Per-module dims only when toggle is on; wall descriptions always update
    if (item.kind === "dim" && !dimsVisible) {
      item.el.style.display = "none";
      continue;
    }
    _lab.copy(item.pos).project(camera);
    const inFront = _lab.z < 1;
    item.el.style.display = inFront ? "block" : "none";
    if (!inFront) continue;
    item.el.style.left = `${(_lab.x * 0.5 + 0.5) * w}px`;
    item.el.style.top = `${(-_lab.y * 0.5 + 0.5) * h}px`;
  }
}

function addLabels() {
  // Always-visible wall descriptions (not tied to Show sizes)
  makeLabel("9.00 m · 5×1.40 + 1.00×0.85 corners · depth 85 cm", ROOM.length / 2, 1.55, 0.35, "wall");
  makeLabel("6.00 m · 3×1.40 + outer arms · depth 85 cm", ROOM.length / 2, 1.55, ROOM.width - 0.35, "wall");
  makeLabel("3.20 m · sofa 2.30 + door", ROOM.length - 0.45, 1.35, FURNISH_SHORT_B / 2, "wall");
  makeLabel("3.20 m · sofa 2.20 + door", 0.45, 1.35, FURNISH_SHORT_A / 2, "wall");
  makeLabel("Click a color on the table to change sofa", ROOM.length / 2, 0.72, ROOM.width / 2, "wall");
}

/* ── Interaction ──────────────────────────────────────────────── */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

/** Recolor all shared sofa fabrics from a swatch click */
function applyFabricColor(hex) {
  const base = new THREE.Color(hex);
  mats.fabric.color.copy(base);
  mats.fabricDark.color.copy(base).multiplyScalar(0.82);
  mats.fabricWelt.color.copy(base).multiplyScalar(0.88);
  mats.fabricSoft.color.copy(base).multiplyScalar(0.95);
}

function onPointer(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const swatchHit = raycaster.intersectObjects(swatchHandles, false);
  if (swatchHit.length) {
    const hex = swatchHit[0].object.userData.fabricColor;
    if (hex) applyFabricColor(hex);
    return;
  }

  const hits = raycaster.intersectObjects(doorHandles, false);
  if (hits.length) {
    const state = hits[0].object.userData.state;
    state.open = !state.open;
    state.target = state.open ? state.openAngle : 0;
  }
}

function toggleAllDoors() {
  const anyClosed = doorStates.some((d) => !d.open);
  for (const state of doorStates) {
    state.open = anyClosed;
    state.target = state.open ? state.openAngle : 0;
  }
}

function resetCamera() {
  // Close-up on 6 m wall 3×1.40 run
  camera.position.set(ROOM.length * 0.35, 1.35, ROOM.width * 0.35);
  controls.target.set(ROOM.length * 0.5, 0.45, ROOM.width - 0.45);
  controls.update();
}

/* ── Showroom decor (from sample photos) ──────────────────────── */
function addShowroomDecor() {
  const g = new THREE.Group();

  // Rug under the middle coffee table
  const rug = box(3.2, 0.012, 1.15, mats.rug, ROOM.length / 2, 0.01, ROOM.width / 2);
  rug.castShadow = false;
  g.add(rug);

  // Coffee / swatch table — grey to match furniture; swatches recolor sofa
  const cx = ROOM.length / 2;
  const cz = ROOM.width / 2;
  const coffeeW = 1.15;
  const coffeeD = 0.55;
  g.add(box(coffeeW, 0.04, coffeeD, mats.table, cx, 0.36, cz, { round: true, radius: 0.015 }));
  g.add(box(coffeeW * 0.92, 0.22, coffeeD * 0.88, mats.wood, cx, 0.22, cz, { round: true, radius: 0.02 }));
  for (const [lx, lz] of [
    [-0.45, -0.18],
    [0.45, -0.18],
    [-0.45, 0.18],
    [0.45, 0.18],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.12, 8), mats.metal);
    leg.position.set(cx + lx, 0.06, cz + lz);
    leg.castShadow = true;
    g.add(leg);
  }
  let si = 0;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 6; col++) {
      const sx = cx - 0.45 + col * 0.16;
      const sz = cz - 0.12 + row * 0.16;
      const colorHex = mats._swatchColors[si % mats._swatchColors.length];
      const sw = box(0.13, 0.012, 0.12, mats.swatch[si % mats.swatch.length], sx, 0.39, sz);
      sw.castShadow = false;
      sw.userData.isSwatch = true;
      sw.userData.fabricColor = colorHex;
      swatchHandles.push(sw);
      g.add(sw);
      si++;
    }
  }

  // Printed strip on the table edge — makes swatch clicking obvious
  const tipCanvas = document.createElement("canvas");
  tipCanvas.width = 1024;
  tipCanvas.height = 128;
  {
    const ctx = tipCanvas.getContext("2d");
    ctx.fillStyle = "#2a2e32";
    ctx.fillRect(0, 0, tipCanvas.width, tipCanvas.height);
    ctx.fillStyle = "#f2f4f6";
    ctx.font = "bold 52px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("CLICK A COLOR  ·  CHANGE SOFA", tipCanvas.width / 2, tipCanvas.height / 2);
  }
  const tipMap = new THREE.CanvasTexture(tipCanvas);
  tipMap.colorSpace = THREE.SRGBColorSpace;
  tipMap.anisotropy = 8;
  const tipMat = new THREE.MeshStandardMaterial({
    map: tipMap,
    roughness: 0.7,
    metalness: 0,
  });
  const tip = box(coffeeW * 0.92, 0.002, 0.08, tipMat, cx, 0.382, cz + coffeeD / 2 - 0.055);
  tip.castShadow = false;
  g.add(tip);

  scene.add(g);
}

canvas.addEventListener("pointerdown", onPointer);
document.getElementById("resetCam").addEventListener("click", resetCamera);
document.getElementById("overviewCam").addEventListener("click", () => {
  // Elevated view through door-wall side — hero set readable in foreground
  camera.position.set(ROOM.length * 0.5, 2.6, ROOM.width + 3.6);
  controls.target.set(ROOM.length / 2, 0.35, ROOM.width * 0.35);
  controls.update();
});
document.getElementById("toggleDoors").addEventListener("click", toggleAllDoors);
document.getElementById("toggleDims").addEventListener("click", () => {
  setDimsVisible(!dimsVisible);
  if (dimsVisible) updateLabels();
});

const panel = document.getElementById("panel");
const panelFab = document.getElementById("panelOpen");
const panelToggle = document.getElementById("panelToggle");
function setPanelOpen(open) {
  panel.classList.toggle("is-collapsed", !open);
  panelFab.hidden = open;
  panelToggle.setAttribute("aria-expanded", open ? "true" : "false");
}
panelToggle.addEventListener("click", () => setPanelOpen(false));
panelFab.addEventListener("click", () => setPanelOpen(true));

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* ── Boot ─────────────────────────────────────────────────────── */
makeMaterials();
addLights();
buildRoom();
layoutFurniture();
addShowroomDecor();
addLabels();
setDimsVisible(false);
hint.classList.add("hide");

function tick() {
  requestAnimationFrame(tick);
  for (const state of doorStates) {
    state.pivot.rotation.y += (state.target - state.pivot.rotation.y) * 0.12;
  }
  controls.update();
  // Keep orbit usable — don’t dive through floor / ceiling when zooming
  if (camera.position.y < 0.4) camera.position.y = 0.4;
  if (camera.position.y > 4.5) camera.position.y = 4.5;
  renderer.render(scene, camera);
  updateLabels();
}
tick();
