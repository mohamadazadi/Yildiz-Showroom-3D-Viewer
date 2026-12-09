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
const CORNER = 0.9;
const DEPTH = 0.9; // footprint depth (matches showroom modular units)
const ARM = 0.24;
const SEAT_H = 0.38;
const BACK_H = 0.62;
const LEG_H = 0.1;
const WOOD_H = 0.03;
const DOOR_H = 2.1;
const DOOR_T = 0.04;
const WALL_T = 0.08;

const mats = {};
const doorHandles = [];
const doorStates = [];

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
scene.background = new THREE.Color("#b8c0c8");
scene.fog = new THREE.Fog("#b8c0c8", 16, 34);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.05, 80);
// Inside the room, aimed at a detailed armrest + cushion
camera.position.set(3.4, 0.95, 1.55);

const controls = new OrbitControls(camera, canvas);
controls.target.set(6.0, 0.42, ROOM.width - 0.55);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 0.8;
controls.maxDistance = 20;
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
  const fabricMap = canvasTex((ctx, s) => {
    ctx.fillStyle = "#d8dde3";
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      for (let x = 0; x < s; x += 2) {
        const n = ((x * 17 + y * 31) % 7) - 3;
        ctx.fillStyle = `rgba(${210 + n},${214 + n},${218 + n},0.45)`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.strokeStyle = "rgba(120,125,130,0.1)";
    for (let i = 0; i < s; i += 3) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, s);
      ctx.stroke();
    }
  }, 256);
  fabricMap.repeat.set(3, 3);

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
    ctx.fillStyle = "#e8e4dc";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = `rgba(${160 + (i % 40)},${160 + (i % 30)},${150},0.35)`;
      ctx.fillRect((i * 37) % s, (i * 53) % s, 8 + (i % 20), 3 + (i % 6));
    }
  }, 256);

  mats.wall = new THREE.MeshStandardMaterial({
    color: "#9aa6b0",
    roughness: 0.94,
    metalness: 0,
  });
  mats.wallLower = new THREE.MeshStandardMaterial({
    color: "#c5ced6",
    roughness: 0.92,
    metalness: 0,
  });
  mats.ceiling = new THREE.MeshStandardMaterial({
    color: "#f5f7f9",
    roughness: 1,
  });
  mats.floor = new THREE.MeshStandardMaterial({
    map: floorMap,
    color: "#ffffff",
    roughness: 0.48,
    metalness: 0.04,
  });
  mats.fabric = new THREE.MeshStandardMaterial({
    map: fabricMap,
    color: "#e2e6ea",
    roughness: 0.84,
    metalness: 0,
  });
  mats.fabricDark = new THREE.MeshStandardMaterial({
    map: fabricMap,
    color: "#c5ccd3",
    roughness: 0.88,
  });
  mats.fabricPillow = new THREE.MeshStandardMaterial({
    color: "#e4e8ec",
    roughness: 0.9,
    metalness: 0,
  });
  mats.fabricSoft = new THREE.MeshStandardMaterial({
    color: "#d2d8de",
    roughness: 0.92,
    metalness: 0,
  });
  // Very soft pinstripe for throw cushions (subtle, not harsh lines)
  const stripeMap = canvasTex((ctx, s) => {
    ctx.fillStyle = "#eceff2";
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 10) {
      ctx.fillStyle = "rgba(185,190,196,0.18)";
      ctx.fillRect(x, 0, 1, s);
    }
  }, 256);
  stripeMap.repeat.set(1.5, 1.5);
  mats.fabricStripe = new THREE.MeshStandardMaterial({
    map: stripeMap,
    color: "#f2f4f6",
    roughness: 0.9,
    metalness: 0,
  });


  mats.wood = new THREE.MeshStandardMaterial({
    map: woodMap,
    color: "#e0c49a",
    roughness: 0.4,
    metalness: 0.04,
  });
  mats.woodDark = new THREE.MeshStandardMaterial({
    map: woodMap,
    color: "#8b6914",
    roughness: 0.5,
  });
  mats.metal = new THREE.MeshStandardMaterial({
    color: "#111111",
    roughness: 0.28,
    metalness: 0.9,
  });
  mats.door = new THREE.MeshStandardMaterial({
    map: woodMap,
    color: "#c9a87a",
    roughness: 0.5,
  });
  mats.frame = new THREE.MeshStandardMaterial({
    color: "#efe8de",
    roughness: 0.65,
  });
  mats.trim = new THREE.MeshStandardMaterial({
    color: "#7d8690",
    roughness: 0.75,
  });
  mats.stone = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: "#ffffff",
    roughness: 0.92,
  });
  mats.rug = new THREE.MeshStandardMaterial({
    map: rugMap,
    color: "#ffffff",
    roughness: 1,
  });
  mats.swatch = [
    "#5b7c8a", "#c45c3e", "#d4a017", "#6b7280", "#8b5a2b", "#2f5d50", "#b0a8a0", "#4a5568",
  ].map(
    (c) =>
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })
  );
}

function addLights() {
  const hemi = new THREE.HemisphereLight("#f2f6fa", "#6a5a4a", 0.55);
  scene.add(hemi);

  // Main sun / showroom key — soft wide shadows
  const key = new THREE.DirectionalLight("#fff1df", 1.7);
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

  // Left door opens inward; right door opens outward (sketch) — both leaves stay visible
  createDoor(g, d1, { hingeAtRight: false, openOutward: false });
  createDoor(g, d2, { hingeAtRight: true, openOutward: true });
}

function createDoor(parent, xStart, { hingeAtRight, openOutward }) {
  const frame = new THREE.Group();
  frame.position.set(xStart, 0, ROOM.width);

  const jambL = box(0.06, DOOR_H, 0.12, mats.frame, 0.03, DOOR_H / 2, 0);
  const jambR = box(0.06, DOOR_H, 0.12, mats.frame, DOOR_W - 0.03, DOOR_H / 2, 0);
  const head = box(DOOR_W, 0.06, 0.12, mats.frame, DOOR_W / 2, DOOR_H + 0.03, 0);
  frame.add(jambL, jambR, head);

  const pivot = new THREE.Group();
  pivot.position.set(hingeAtRight ? DOOR_W : 0, 0, 0);

  const leafW = DOOR_W - 0.05;
  const leafMat = mats.door.clone();
  const leaf = box(
    leafW,
    DOOR_H - 0.06,
    0.05,
    leafMat,
    hingeAtRight ? -leafW / 2 : leafW / 2,
    DOOR_H / 2,
    0
  );
  leaf.name = "doorLeaf";
  leaf.castShadow = true;
  leaf.frustumCulled = false;
  pivot.frustumCulled = false;
  pivot.add(leaf);

  // Panel detail so the open leaf reads clearly
  const panel = box(
    leafW * 0.72,
    (DOOR_H - 0.06) * 0.7,
    0.02,
    mats.frame,
    hingeAtRight ? -leafW / 2 : leafW / 2,
    DOOR_H / 2,
    0.03
  );
  pivot.add(panel);

  const handle = box(
    0.025,
    0.14,
    0.05,
    mats.metal,
    hingeAtRight ? -(DOOR_W - 0.14) : DOOR_W - 0.14,
    1.0,
    0.04
  );
  pivot.add(handle);

  // Outer handle too (visible when door swings)
  const handleOut = box(
    0.025,
    0.14,
    0.05,
    mats.metal,
    hingeAtRight ? -(DOOR_W - 0.14) : DOOR_W - 0.14,
    1.0,
    -0.04
  );
  pivot.add(handleOut);

  frame.add(pivot);
  parent.add(frame);

  // ~90° open so the full door face stays in view (never culled / "hidden")
  const dir = hingeAtRight ? -1 : 1;
  const openAngle = openOutward ? dir * (-Math.PI / 2) : dir * (Math.PI / 2);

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

function addLegs(group, w, d) {
  const inset = 0.07;
  const y = LEG_H / 2;
  for (const [lx, lz] of [
    [-w / 2 + inset, -d / 2 + inset],
    [w / 2 - inset, -d / 2 + inset],
    [-w / 2 + inset, d / 2 - inset],
    [w / 2 - inset, d / 2 - inset],
  ]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.007, LEG_H, 10),
      mats.metal
    );
    leg.position.set(lx, y, lz);
    leg.castShadow = true;
    group.add(leg);
  }
}

function addWoodBase(group, w, d) {
  group.add(softBox(w, WOOD_H, d, mats.wood, 0, LEG_H + WOOD_H / 2, 0, 0.006, 3));
}

/** One showroom seat cushion — single clean pad on the wood base (no extra crest layer) */
function addSeat(group, w, d) {
  const y0 = LEG_H + WOOD_H;
  group.add(
    softBox(w * 0.98, SEAT_H, d * 0.88, mats.fabric, 0, y0 + SEAT_H / 2, 0.04, 0.04, 5)
  );
}

/**
 * Showroom backrest + crest:
 * - one continuous lower back (soft stitch only — no piece-by-piece blocks)
 * - bigger crest tilted toward the wall / back of sofa
 */
function addBack(group, w) {
  const seatTop = LEG_H + WOOD_H + SEAT_H;
  const backZ = -DEPTH / 2 + 0.1;
  const lumbarH = 0.36;
  const lumbarD = 0.15;
  const lumbarY = seatTop + lumbarH / 2 - 0.03;

  // One continuous lower backrest — single piece (no vertical rectangle splits)
  group.add(softBox(w * 0.96, lumbarH, lumbarD, mats.fabric, 0, lumbarY, backZ, 0.045, 6));

  // Bigger crest, clearly inclined toward the back of the sofa (wall)
  const crestH = 0.18;
  const crestD = 0.18;
  const crestY = lumbarY + lumbarH / 2 + crestH / 2 - 0.04;
  const crest = softBox(w * 0.94, crestH, crestD, mats.fabric, 0, crestY, backZ - 0.01, 0.045, 6);
  crest.rotation.x = -0.4; // stronger tilt: top leans to the wall
  group.add(crest);
}

/** Wide low armrest with mid crease — sitting on wood base beside seat */
function addArmrest(group, side, lengthAlong) {
  const aw = ARM;
  const ad = DEPTH * 0.88;
  const ah = SEAT_H + 0.12;
  const x = side * (lengthAlong / 2 - aw / 2);
  const y0 = LEG_H + WOOD_H;

  // Main arm body on the base
  group.add(softBox(aw * 0.92, ah * 0.72, ad, mats.fabric, x, y0 + ah * 0.36, 0.01, 0.03, 5));
  // Horizontal crease / layered fold (from photos)
  group.add(
    softBox(aw * 0.95, 0.025, ad * 0.92, mats.fabricDark, x, y0 + ah * 0.72, 0.01, 0.01, 3)
  );
  // Soft pillow top, slightly overhanging outward
  group.add(
    softBox(aw * 1.05, 0.08, ad * 0.94, mats.fabric, x + side * 0.01, y0 + ah * 0.88, 0.01, 0.035, 5)
  );
}

/**
 * Square plump throw cushion like the sample photo:
 * soft rounded square + optional subtle rib fabric.
 */
function addThrowPillow(group, x, { striped = false, yaw = 0 } = {}) {
  const seatTop = LEG_H + WOOD_H + SEAT_H;
  const y = seatTop + 0.125;
  const z = -DEPTH / 2 + 0.28;
  // Prefer plain soft pillows — stripe map caused weird face lines
  const mat = mats.fabricPillow;

  const body = softBox(0.33, 0.3, 0.14, mat, x, y, z, 0.05, 7);
  body.rotation.x = -0.2;
  body.rotation.y = yaw;
  // Slight squash for natural loft (karate-chop feel without a weird top tab)
  body.scale.y = 0.92;
  group.add(body);
}

/** Place cushions — density closer to the showroom photo */
function addModuleCushions(group, cushionW) {
  if (cushionW >= 1.2) {
    addThrowPillow(group, -cushionW * 0.2, { yaw: 0.12 });
    addThrowPillow(group, cushionW * 0.2, { yaw: -0.1 });
  } else if (cushionW >= 0.7) {
    addThrowPillow(group, 0, { yaw: 0.06 });
  }
}

function createStraightModule({
  length,
  armLeft = false,
  armRight = false,
  armMode = "inside",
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
  addLegs(body, seatW * 0.94, DEPTH * 0.9);
  addWoodBase(body, seatW, DEPTH);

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
  const cw = Math.max(0.5, cushionW - 0.02);
  addSeat(cushions, cw, DEPTH);
  addBack(cushions, Math.max(0.5, cushionW - 0.04));
  addModuleCushions(cushions, cw);
  cushions.position.x = cushionOffset;
  body.add(cushions);

  if (armLeft) addArmrest(body, -1, seatW);
  if (armRight) addArmrest(body, 1, seatW);

  body.position.x = offsetX;
  g.add(body);
  g.userData.footprint = { w: seatW, d: DEPTH };
  return g;
}

function addCornerBack(group, size, axis) {
  const seatTop = LEG_H + WOOD_H + SEAT_H;
  const lumbarH = 0.36;
  const lumbarY = seatTop + lumbarH / 2 - 0.03;
  const crestH = 0.18;

  if (axis === "z") {
    const backZ = -size / 2 + 0.1;
    group.add(softBox(size * 0.94, lumbarH, 0.15, mats.fabric, 0, lumbarY, backZ, 0.045, 6));
    const crest = softBox(size * 0.9, crestH, 0.18, mats.fabric, 0, lumbarY + lumbarH / 2 + crestH / 2 - 0.04, backZ - 0.01, 0.045, 6);
    crest.rotation.x = -0.4;
    group.add(crest);
  } else {
    const backX = -size / 2 + 0.1;
    group.add(softBox(0.15, lumbarH, size * 0.94, mats.fabric, backX, lumbarY, 0, 0.045, 6));
    const crest = softBox(0.18, crestH, size * 0.9, mats.fabric, backX - 0.01, lumbarY + lumbarH / 2 + crestH / 2 - 0.04, 0, 0.045, 6);
    crest.rotation.z = 0.4;
    group.add(crest);
  }
}

function createCornerModule(size = CORNER, { withArms = true } = {}) {
  const g = new THREE.Group();
  addLegs(g, size * 0.9, size * 0.9);
  addWoodBase(g, size, size);
  addSeat(g, size * 0.95, size * 0.95);
  addCornerBack(g, size, "z");
  addCornerBack(g, size, "x");

  if (withArms) {
    const y0 = LEG_H + WOOD_H;
    const ah = SEAT_H + 0.1;
    // Compact arms at open ends of each wing — on the base
    g.add(
      softBox(ARM * 0.85, ah * 0.75, size * 0.38, mats.fabric, size / 2 - ARM / 2, y0 + ah * 0.38, -size / 2 + size * 0.3, 0.03, 4)
    );
    g.add(
      softBox(ARM * 0.95, 0.07, size * 0.35, mats.fabric, size / 2 - ARM / 2, y0 + ah * 0.85, -size / 2 + size * 0.3, 0.03, 4)
    );
    g.add(
      softBox(size * 0.38, ah * 0.75, ARM * 0.85, mats.fabric, -size / 2 + size * 0.3, y0 + ah * 0.38, size / 2 - ARM / 2, 0.03, 4)
    );
    g.add(
      softBox(size * 0.35, 0.07, ARM * 0.95, mats.fabric, -size / 2 + size * 0.3, y0 + ah * 0.85, size / 2 - ARM / 2, 0.03, 4)
    );
  }

  // Corner throw cushions — square plump pillows angled into the L
  const seatTop = LEG_H + WOOD_H + SEAT_H;
  const p1 = softBox(0.3, 0.28, 0.12, mats.fabricPillow, 0.06, seatTop + 0.13, 0.1, 0.05, 6);
  p1.rotation.set(-0.2, 0.55, 0.05);
  const p2 = softBox(0.28, 0.26, 0.11, mats.fabricPillow, 0.16, seatTop + 0.12, 0.02, 0.05, 6);
  p2.rotation.set(-0.18, 0.85, -0.04);
  g.add(p1, p2);

  g.userData.footprint = { w: size, d: size };
  return g;
}

function placeModule(mod, x, z, rotY = 0) {
  mod.position.set(x, 0, z);
  mod.rotation.y = rotY;
  scene.add(mod);
  return mod;
}

/* ── Layout per manager specs ─────────────────────────────────── */
function layoutFurniture() {
  const gap = (ROOM.length - (CORNER * 2 + 5 * 1.4)) / 2; // ~0.1m each side

  // === 9m wall at Z=0 ===
  // Corner bottom-left (X=0,Z=0) — local corner backs on -X/-Z after placement
  const c1 = createCornerModule(CORNER);
  placeModule(c1, CORNER / 2, CORNER / 2, 0);

  // Corner top-right of this wall (X=9,Z=0): rotate so backs face +X wall? 
  // Actually this corner joins 9m wall (Z=0) and 2.30 wall (X=9).
  // Backs needed on -Z (wall Z=0) and +X (wall X=9).
  const c2 = createCornerModule(CORNER);
  // Base corner has backs on -Z and -X; rotate 90° CW ( -π/2 ) → backs on -Z and +X? 
  // rotY = -π/2: local -X goes to -Z, local -Z goes to +X. Wrong.
  // rotY = +π/2: local -X → +Z, local -Z → -X. Wrong.
  // rotY = π: local -X → +X, local -Z → +Z. Gives backs on +X and +Z — good for NE of room but Z is wrong.
  // For corner at (9,0): need backs on -Z and +X.
  // Start with backs -Z,-X; rotate Y by -π/2: 
  //   point (-1,0,0) → (0,0,-1)
  //   point (0,0,-1) → (1,0,0)
  // So backs move to -Z and +X. Perfect.
  placeModule(c2, ROOM.length - CORNER / 2, CORNER / 2, -Math.PI / 2);

  // 5 × 1.40 on 9m wall: no armrests (arms are on the corner modules only)
  let x = CORNER + gap;
  for (let i = 0; i < 5; i++) {
    const m = createStraightModule({
      length: 1.4,
      armLeft: false,
      armRight: false,
    });
    placeModule(m, x + 0.7, DEPTH / 2, 0);
    x += 1.4;
  }

  // === 6m / door wall: 3 × 1.40 — outer arms only; middle none; no arms on merge sides ===
  // Modules are rotated 180°, so local left/right flip in world X.
  const run = 4.2;
  let fx = (ROOM.length - run) / 2;
  const zDoor = ROOM.width - DEPTH / 2;

  // Left module (smaller X): outer arm on world -X → local armRight after 180°
  const mL = createStraightModule({
    length: 1.4,
    armLeft: false, // merge with middle
    armRight: true, // outer end (near door)
    armMode: "outside",
  });
  placeModule(mL, fx + 0.7, zDoor, Math.PI);
  fx += 1.4;

  const mM = createStraightModule({
    length: 1.4,
    armLeft: false,
    armRight: false,
  });
  placeModule(mM, fx + 0.7, zDoor, Math.PI);
  fx += 1.4;

  // Right module (larger X): outer arm on world +X → local armLeft after 180°
  const mR = createStraightModule({
    length: 1.4,
    armLeft: true, // outer end (near door)
    armRight: false, // merge with middle
    armMode: "outside",
  });
  placeModule(mR, fx + 0.7, zDoor, Math.PI);

  // === Short wall X=length: furniture 2.30 (corner 0.90 + 1.30), door gap beyond ===
  // Wall length = ROOM.width (3.20). Leftover ~0.90 m is opened-door clearance.
  {
    const len = 1.3;
    const m = createStraightModule({
      length: len,
      armLeft: false,
      armRight: true, // free end toward door / +Z
      armMode: "inside",
    });
    placeModule(m, ROOM.length - DEPTH / 2, CORNER + len / 2, -Math.PI / 2);
  }

  // === Short wall X=0: furniture 2.20 (corner 0.90 + 1.20), door gap beyond ===
  // Same wall length 3.20; leftover ~1.00 m toward the door.
  {
    const len = 1.2;
    const m = createStraightModule({
      length: len,
      armLeft: true, // free end toward door after rotation
      armRight: false,
      armMode: "inside",
    });
    placeModule(m, DEPTH / 2, CORNER + len / 2, Math.PI / 2);
  }
}

/* ── Dimension labels (HTML chips — no canvas overflow) ───────── */
const labelLayer = document.getElementById("labels");
const labelItems = [];
const _lab = new THREE.Vector3();

function makeLabel(text, x, y, z) {
  const el = document.createElement("div");
  el.className = "label-chip";
  el.textContent = text;
  labelLayer.appendChild(el);
  labelItems.push({ el, pos: new THREE.Vector3(x, y, z) });
}

function updateLabels() {
  const w = innerWidth;
  const h = innerHeight;
  for (const item of labelItems) {
    _lab.copy(item.pos).project(camera);
    const visible = _lab.z < 1;
    item.el.style.display = visible ? "block" : "none";
    if (!visible) continue;
    item.el.style.left = `${(_lab.x * 0.5 + 0.5) * w}px`;
    item.el.style.top = `${(-_lab.y * 0.5 + 0.5) * h}px`;
  }
}

function addLabels() {
  makeLabel("9.00 m · 5×1.40 + corners", ROOM.length / 2, 1.55, 0.35);
  makeLabel("3×1.40 m · 6 m span", ROOM.length / 2, 1.55, ROOM.width - 0.35);
  makeLabel("3.20 m · sofa 2.30 + door", ROOM.length - 0.45, 1.35, FURNISH_SHORT_B / 2);
  makeLabel("3.20 m · sofa 2.20 + door", 0.45, 1.35, FURNISH_SHORT_A / 2);
}

/* ── Interaction ──────────────────────────────────────────────── */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function onPointer(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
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
  camera.position.set(3.4, 0.95, 1.55);
  controls.target.set(6.0, 0.42, ROOM.width - 0.55);
  controls.update();
}

/* ── Showroom decor (from sample photos) ──────────────────────── */
function addShowroomDecor() {
  const g = new THREE.Group();

  // Distressed area rug in the walkway
  const rug = box(3.2, 0.015, 1.15, mats.rug, ROOM.length / 2, 0.01, ROOM.width / 2);
  rug.castShadow = false;
  g.add(rug);

  // Coffee table with fabric swatches
  const tx = ROOM.length / 2;
  const tz = ROOM.width / 2;
  const tableTop = box(1.15, 0.04, 0.55, mats.wood, tx, 0.36, tz, { round: true, radius: 0.015 });
  const tableBody = box(1.05, 0.22, 0.48, mats.fabricDark, tx, 0.22, tz, { round: true, radius: 0.02 });
  g.add(tableTop, tableBody);
  for (const [lx, lz] of [
    [-0.45, -0.18],
    [0.45, -0.18],
    [-0.45, 0.18],
    [0.45, 0.18],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.12, 8), mats.wood);
    leg.position.set(tx + lx, 0.06, tz + lz);
    leg.castShadow = true;
    g.add(leg);
  }
  // Swatch grid on table (sell-by-meter feeling)
  let si = 0;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 6; col++) {
      const sx = tx - 0.45 + col * 0.16;
      const sz = tz - 0.12 + row * 0.16;
      const sw = box(0.13, 0.012, 0.12, mats.swatch[si % mats.swatch.length], sx, 0.39, sz);
      sw.castShadow = false;
      g.add(sw);
      si++;
    }
  }

  // Mid-century sideboard near left back corner (like samples)
  const sbX = 2.4;
  const sbZ = DEPTH + 0.28;
  const sb = box(1.2, 0.55, 0.4, mats.wood, sbX, 0.4, sbZ, { round: true, radius: 0.02 });
  g.add(sb);
  for (const dx of [-0.35, 0.35]) {
    const drawer = box(0.5, 0.12, 0.02, mats.woodDark, sbX + dx, 0.42, sbZ + 0.2);
    g.add(drawer);
    const knob = box(0.08, 0.02, 0.02, mats.metal, sbX + dx, 0.42, sbZ + 0.22);
    g.add(knob);
  }
  for (const [lx, lz] of [
    [-0.5, -0.14],
    [0.5, -0.14],
    [-0.5, 0.14],
    [0.5, 0.14],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.12, 8), mats.metal);
    leg.position.set(sbX + lx, 0.06, sbZ + lz);
    g.add(leg);
  }
  // Simple decor on sideboard
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.28, 12), mats.fabricPillow);
  vase.position.set(sbX - 0.35, 0.82, sbZ);
  g.add(vase);
  const bust = box(0.12, 0.22, 0.1, mats.trim, sbX + 0.3, 0.8, sbZ, { round: true, radius: 0.02 });
  g.add(bust);

  // Small art frame above sideboard
  const art = box(0.35, 0.35, 0.02, mats.metal, sbX, 1.55, 0.04);
  const artIn = box(0.28, 0.28, 0.015, mats.fabricDark, sbX, 1.55, 0.05);
  g.add(art, artIn);

  scene.add(g);
}

canvas.addEventListener("pointerdown", onPointer);
document.getElementById("resetCam").addEventListener("click", resetCamera);
document.getElementById("overviewCam").addEventListener("click", () => {
  camera.position.set(ROOM.length * 0.52, 1.85, ROOM.width + 4.2);
  controls.target.set(ROOM.length / 2, 0.45, ROOM.width * 0.4);
  controls.update();
});
document.getElementById("toggleDoors").addEventListener("click", toggleAllDoors);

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
hint.classList.add("hide");

function tick() {
  requestAnimationFrame(tick);
  for (const state of doorStates) {
    state.pivot.rotation.y += (state.target - state.pivot.rotation.y) * 0.12;
  }
  controls.update();
  renderer.render(scene, camera);
  updateLabels();
}
tick();
