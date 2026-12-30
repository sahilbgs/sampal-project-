import * as THREE from "three";

export const ROAD_COORDS = [-96, -48, 0, 48, 96];
export const ROAD_WIDTH = 14;
export const WORLD_LIMIT = 128;

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createWindowTexture(baseHex, litHex, seed) {
  const rand = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 256);

  // Subtle floor stripes
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  for (let y = 0; y < 256; y += 16) {
    ctx.fillRect(0, y, 128, 2);
  }

  // Windows
  for (let y = 6; y < 248; y += 16) {
    for (let x = 8; x < 120; x += 20) {
      const lit = rand() > 0.35;
      ctx.fillStyle = lit ? litHex : "#111827";
      ctx.globalAlpha = lit ? 0.65 + rand() * 0.35 : 0.85;
      ctx.fillRect(x, y, 12, 9);
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createRoadDashTexture(horizontal) {
  const canvas = document.createElement("canvas");
  canvas.width = horizontal ? 256 : 64;
  canvas.height = horizontal ? 64 : 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#2b303a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Edge lines
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  if (horizontal) {
    ctx.fillRect(0, 3, 256, 2);
    ctx.fillRect(0, 59, 256, 2);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(24, 30, 64, 4);
    ctx.fillRect(152, 30, 64, 4);
  } else {
    ctx.fillRect(3, 0, 2, 256);
    ctx.fillRect(59, 0, 2, 256);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(30, 24, 4, 64);
    ctx.fillRect(30, 152, 4, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (horizontal) tex.repeat.set(14, 1);
  else tex.repeat.set(1, 14);
  return tex;
}

function createGrassTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#2f6b3c";
  ctx.fillRect(0, 0, 256, 256);
  const rand = seededRandom(77);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(74, 152, 76, 0.28)" : "rgba(28, 70, 38, 0.28)";
    ctx.fillRect(rand() * 256, rand() * 256, 4, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

export function createCarMesh(colorHex = "#ef4444", isPlayer = false) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: isPlayer ? 0.65 : 0.4,
    roughness: isPlayer ? 0.22 : 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: "#0f172a",
    metalness: 0.9,
    roughness: 0.1,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: "#18181b",
    roughness: 0.75,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: "#111827",
    roughness: 0.85,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: "#e2e8f0",
    metalness: 0.8,
    roughness: 0.2,
  });

  // Main chassis (front is -Z)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 4.4), bodyMat);
  chassis.position.y = 0.64;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Hood slope trim
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 1.35), bodyMat);
  hood.position.set(0, 0.96, -1.25);
  hood.rotation.x = 0.08;
  group.add(hood);

  // Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.56, 2.15), glassMat);
  cabin.position.set(0, 1.18, 0.15);
  cabin.castShadow = true;
  group.add(cabin);

  // Roof cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 1.65), bodyMat);
  roof.position.set(0, 1.48, 0.2);
  group.add(roof);

  // Spoiler for player sports car
  if (isPlayer) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.38), darkMat);
    wing.position.set(0, 1.24, 1.98);
    group.add(wing);
    for (const sx of [-0.72, 0.72]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.18), darkMat);
      strut.position.set(sx, 1.07, 1.92);
      group.add(strut);
    }
  }

  // Headlights (-Z)
  const headlightMat = new THREE.MeshStandardMaterial({
    color: "#fef9c3",
    emissive: "#fef08a",
    emissiveIntensity: 2.0,
  });
  for (const sx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.12), headlightMat);
    hl.position.set(sx, 0.72, -2.2);
    group.add(hl);
  }

  // Taillights (+Z)
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: "#ef4444",
    emissive: "#dc2626",
    emissiveIntensity: isPlayer ? 1.4 : 1.0,
  });
  for (const sx of [-0.68, 0.68]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.12), brakeLightMat);
    tl.position.set(sx, 0.74, 2.2);
    group.add(tl);
  }

  // Wheels + front steering pivots
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.32, 8);
  rimGeo.rotateZ(Math.PI / 2);

  const wheels = [];
  const frontPivots = [];
  const wheelPositions = [
    [-1.08, 0.42, -1.32, true],
    [1.08, 0.42, -1.32, true],
    [-1.08, 0.42, 1.32, false],
    [1.08, 0.42, 1.32, false],
  ];

  for (const [wx, wy, wz, isFront] of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(wheelGeo, wheelMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.add(rim);
    pivot.add(tire);
    group.add(pivot);
    wheels.push(tire);
    if (isFront) frontPivots.push(pivot);
  }

  // Dual nitro boost flames + subtle underglow for player
  const flames = [];
  let underglow = null;
  if (isPlayer) {
    const flameGeo = new THREE.ConeGeometry(0.18, 1.3, 8);
    flameGeo.rotateX(Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({
      color: "#38bdf8",
      transparent: true,
      opacity: 0.9,
    });
    for (const sx of [-0.45, 0.45]) {
      const f = new THREE.Mesh(flameGeo, flameMat);
      f.position.set(sx, 0.45, 2.75);
      f.visible = false;
      group.add(f);
      flames.push(f);
    }

    underglow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 4.3),
      new THREE.MeshBasicMaterial({
        color: "#38bdf8",
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      })
    );
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.05;
    group.add(underglow);
  }

  return { group, wheels, frontPivots, brakeLightMat, headlightMat, flames, underglow };
}

function createTree(type, x, z, scale, rand, animatedTrees) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  const trunkMat = new THREE.MeshStandardMaterial({ color: "#6b4226", roughness: 0.9 });
  const trunkH = (type === "pine" ? 2.4 : 2.8) * scale;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22 * scale, 0.34 * scale, trunkH, 7),
    trunkMat
  );
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  tree.add(trunk);

  const crown = new THREE.Group();
  crown.position.y = trunkH * 0.85;
  if (type === "pine") {
    const shade = rand() > 0.5 ? "#1b6b3e" : "#227d47";
    const mat = new THREE.MeshStandardMaterial({ color: shade, roughness: 0.82 });
    const layers = 3;
    for (let i = 0; i < layers; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry((2.1 - i * 0.48) * scale, (2.6 - i * 0.35) * scale, 7),
        mat
      );
      cone.position.y = i * 1.55 * scale + 0.9 * scale;
      cone.castShadow = true;
      crown.add(cone);
    }
  } else {
    const colors = ["#2e8b57", "#3da35d", "#4fb35a", "#e67e22"];
    const picked = rand() > 0.84 ? colors[3] : colors[Math.floor(rand() * 3)];
    const mat = new THREE.MeshStandardMaterial({ color: picked, roughness: 0.78 });
    const blobs = [
      [0, 1.3, 0, 1.8],
      [-0.95, 0.9, 0.4, 1.15],
      [0.9, 1.0, -0.35, 1.2],
      [0.15, 2.25, 0.15, 1.15],
    ];
    for (const [bx, by, bz, br] of blobs) {
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(br * scale, 0), mat);
      s.position.set(bx * scale, by * scale, bz * scale);
      s.castShadow = true;
      crown.add(s);
    }
  }

  tree.add(crown);
  animatedTrees.push({
    crown,
    phase: rand() * Math.PI * 2,
    amp: 0.035 + rand() * 0.035,
    speed: 1.1 + rand() * 0.8,
  });
  return tree;
}

export function buildOpenWorld(scene) {
  const rand = seededRandom(2026);
  const colliders = []; // { minX, maxX, minZ, maxZ }
  const animatedTrees = [];
  const streetLampBulbs = [];
  const buildingMaterials = [];
  const clouds = [];
  const traffic = [];
  const coins = [];
  const fountainJets = [];

  // Ground grass plane
  const grassTex = createGrassTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Subtle city outer hills/mountains for horizon depth
  const hillMat = new THREE.MeshStandardMaterial({ color: "#2b4257", roughness: 0.95 });
  for (let i = 0; i < 22; i++) {
    const angle = (i / 22) * Math.PI * 2;
    const dist = 195 + rand() * 45;
    const h = 28 + rand() * 46;
    const r = 28 + rand() * 28;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), hillMat);
    hill.position.set(Math.cos(angle) * dist, h / 2 - 2, Math.sin(angle) * dist);
    hill.rotation.y = rand() * Math.PI;
    scene.add(hill);
  }

  // Asphalt roads along X and Z
  const roadTexH = createRoadDashTexture(true);
  const roadTexV = createRoadDashTexture(false);
  const totalLen = 250;

  for (const rz of ROAD_COORDS) {
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(totalLen, ROAD_WIDTH),
      new THREE.MeshStandardMaterial({ map: roadTexH, roughness: 0.85 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.03, rz);
    road.receiveShadow = true;
    scene.add(road);
  }
  for (const rx of ROAD_COORDS) {
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, totalLen),
      new THREE.MeshStandardMaterial({ map: roadTexV, roughness: 0.85 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(rx, 0.035, 0);
    road.receiveShadow = true;
    scene.add(road);
  }

  // Intersection patches + crosswalks
  const interMat = new THREE.MeshStandardMaterial({ color: "#2b303a", roughness: 0.85 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: "#e5e7eb", roughness: 0.65 });
  for (const rx of ROAD_COORDS) {
    for (const rz of ROAD_COORDS) {
      const inter = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH), interMat);
      inter.rotation.x = -Math.PI / 2;
      inter.position.set(rx, 0.04, rz);
      inter.receiveShadow = true;
      scene.add(inter);

      for (let s = -2; s <= 2; s++) {
        const cw1 = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2), stripeMat);
        cw1.rotation.x = -Math.PI / 2;
        cw1.position.set(rx + s * 2.1, 0.045, rz + ROAD_WIDTH / 2 + 1.2);
        scene.add(cw1);
        const cw2 = cw1.clone();
        cw2.position.set(rx + s * 2.1, 0.045, rz - ROAD_WIDTH / 2 - 1.2);
        scene.add(cw2);
      }
    }
  }

  // Streetlamps lining the main avenues
  const poleMat = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.6, roughness: 0.4 });
  const bulbGeo = new THREE.SphereGeometry(0.38, 8, 8);
  for (const rx of [-48, 0, 48]) {
    for (let z = -108; z <= 108; z += 24) {
      if (ROAD_COORDS.some((c) => Math.abs(z - c) < 10)) continue;
      for (const side of [-1, 1]) {
        const lx = rx + side * (ROAD_WIDTH / 2 + 1.8);
        const lamp = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 6.8, 6), poleMat);
        pole.position.y = 3.4;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.14), poleMat);
        arm.position.set(-side * 0.7, 6.75, 0);
        const bulbMat = new THREE.MeshStandardMaterial({
          color: "#fef3c7",
          emissive: "#fde68a",
          emissiveIntensity: 1.8,
        });
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(-side * 1.35, 6.55, 0);
        lamp.add(pole, arm, bulb);
        lamp.position.set(lx, 0, z);
        scene.add(lamp);
        streetLampBulbs.push(bulbMat);
      }
    }
  }

  // Central Plaza Roundabout Fountain at (0, 0)
  const plazaRadius = 5.4;
  const plazaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(plazaRadius, plazaRadius + 0.5, 0.5, 24),
    new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.75 })
  );
  plazaBase.position.y = 0.25;
  plazaBase.receiveShadow = true;
  scene.add(plazaBase);

  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(4.1, 4.1, 0.55, 24),
    new THREE.MeshStandardMaterial({
      color: "#0ea5e9",
      metalness: 0.35,
      roughness: 0.15,
      emissive: "#0284c7",
      emissiveIntensity: 0.35,
    })
  );
  water.position.y = 0.32;
  scene.add(water);

  const statue = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.0, 2.8, 12),
    new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.5 })
  );
  statue.position.y = 1.65;
  statue.castShadow = true;
  scene.add(statue);

  const jetGeo = new THREE.SphereGeometry(0.28, 8, 8);
  const jetMat = new THREE.MeshBasicMaterial({ color: "#bae6fd", transparent: true, opacity: 0.85 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const j = new THREE.Mesh(jetGeo, jetMat);
    j.position.set(Math.cos(a) * 1.4, 2.6, Math.sin(a) * 1.4);
    scene.add(j);
    fountainJets.push({ mesh: j, angle: a, phase: i * 0.7 });
  }
  colliders.push({ minX: -2.2, maxX: 2.2, minZ: -2.2, maxZ: 2.2 });

  // City Blocks between roads
  const blockCenters = [-72, -24, 24, 72];
  const buildingPalettes = [
    ["#1e293b", "#fde68a"],
    ["#334155", "#7dd3fc"],
    ["#312e81", "#c4b5fd"],
    ["#3f3f46", "#fed7aa"],
    ["#0f766e", "#99f6e4"],
    ["#475569", "#f8fafc"],
  ];

  const sidewalkMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.88 });
  const neonTrimColors = ["#38bdf8", "#f43f5e", "#a855f7", "#22c55e", "#facc15"];

  for (const bx of blockCenters) {
    for (const bz of blockCenters) {
      // Sidewalk pad for every block
      const pad = new THREE.Mesh(new THREE.BoxGeometry(31, 0.24, 31), sidewalkMat);
      pad.position.set(bx, 0.12, bz);
      pad.receiveShadow = true;
      scene.add(pad);

      // Make diagonal outer/inner blocks lush animated parks!
      const isPark =
        (Math.abs(bx) === 24 && Math.abs(bz) === 72) ||
        (Math.abs(bx) === 72 && Math.abs(bz) === 24);

      if (isPark) {
        const parkGrass = new THREE.Mesh(
          new THREE.BoxGeometry(27, 0.28, 27),
          new THREE.MeshStandardMaterial({ color: "#348a46", roughness: 0.9 })
        );
        parkGrass.position.set(bx, 0.16, bz);
        parkGrass.receiveShadow = true;
        scene.add(parkGrass);

        // Cluster of animated swaying trees
        for (let t = 0; t < 7; t++) {
          const tx = bx + (rand() - 0.5) * 21;
          const tz = bz + (rand() - 0.5) * 21;
          const type = rand() > 0.45 ? "oak" : "pine";
          scene.add(createTree(type, tx, tz, 0.9 + rand() * 0.6, rand, animatedTrees));
        }
      } else {
        // 1 or 2 buildings per block + street trees
        const palette = buildingPalettes[Math.floor(rand() * buildingPalettes.length)];
        const winTex = createWindowTexture(palette[0], palette[1], Math.floor(rand() * 10000));
        const bMat = new THREE.MeshStandardMaterial({
          map: winTex,
          emissiveMap: winTex,
          emissive: new THREE.Color(palette[1]),
          emissiveIntensity: 0.45,
          roughness: 0.55,
          metalness: 0.25,
        });
        buildingMaterials.push(bMat);

        const bw = 13 + rand() * 9;
        const bd = 13 + rand() * 9;
        const bh = 16 + rand() * 34;
        const building = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
        building.position.set(bx, bh / 2 + 0.24, bz);
        building.castShadow = true;
        building.receiveShadow = true;
        scene.add(building);

        // Rooftop neon trim
        const trimColor = neonTrimColors[Math.floor(rand() * neonTrimColors.length)];
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.35, 0.45, bd + 0.35),
          new THREE.MeshStandardMaterial({
            color: trimColor,
            emissive: trimColor,
            emissiveIntensity: 1.1,
          })
        );
        trim.position.set(bx, bh + 0.24, bz);
        scene.add(trim);

        colliders.push({
          minX: bx - bw / 2,
          maxX: bx + bw / 2,
          minZ: bz - bd / 2,
          maxZ: bz + bd / 2,
        });

        // Corner animated trees around building
        for (const [ox, oz] of [
          [-12.2, -12.2],
          [12.2, 12.2],
          [-12.2, 12.2],
          [12.2, -12.2],
        ]) {
          if (rand() > 0.28) {
            scene.add(
              createTree(rand() > 0.5 ? "oak" : "pine", bx + ox, bz + oz, 0.72 + rand() * 0.25, rand, animatedTrees)
            );
          }
        }
      }
    }
  }

  // Outer treeline border framing the open world
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const dist = 138 + rand() * 14;
    const tx = Math.cos(a) * dist;
    const tz = Math.sin(a) * dist;
    scene.add(createTree(rand() > 0.4 ? "pine" : "oak", tx, tz, 1.15 + rand() * 0.65, rand, animatedTrees));
  }

  // Drifting stylized clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.95,
    transparent: true,
    opacity: 0.85,
  });
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 4; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(5 + rand() * 4.5, 8, 8), cloudMat);
      puff.position.set((j - 1.5) * 6, (rand() - 0.5) * 2.2, (rand() - 0.5) * 3.5);
      puff.scale.y = 0.55;
      c.add(puff);
    }
    c.position.set((rand() - 0.5) * 280, 66 + rand() * 24, (rand() - 0.5) * 280);
    scene.add(c);
    clouds.push({ group: c, speed: 1.6 + rand() * 2.2 });
  }

  // Autonomous AI Traffic Cars on lanes
  const trafficColors = ["#3b82f6", "#10b981", "#f59e0b", "#a855f7", "#e2e8f0", "#ec4899"];
  for (let i = 0; i < 14; i++) {
    const axis = i % 2 === 0 ? "x" : "z";
    const roadCoord = ROAD_COORDS[Math.floor(rand() * ROAD_COORDS.length)];
    const dir = rand() > 0.5 ? 1 : -1;
    const laneOffset = dir * 3.4;
    const color = trafficColors[i % trafficColors.length];
    const car = createCarMesh(color, false);
    const pos = -110 + rand() * 220;

    if (axis === "x") {
      car.group.position.set(pos, 0, roadCoord + laneOffset);
      car.group.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    } else {
      car.group.position.set(roadCoord - laneOffset, 0, pos);
      car.group.rotation.y = dir > 0 ? Math.PI : 0;
    }
    scene.add(car.group);
    traffic.push({
      ...car,
      axis,
      dir,
      speed: 11 + rand() * 9,
      roadCoord,
    });
  }

  // Collectible spinning golden coins along the roads
  const coinGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.24, 16);
  coinGeo.rotateZ(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({
    color: "#facc15",
    emissive: "#f59e0b",
    emissiveIntensity: 0.9,
    metalness: 0.85,
    roughness: 0.15,
  });
  for (let i = 0; i < 24; i++) {
    const onX = i % 2 === 0;
    const rCoord = ROAD_COORDS[Math.floor(rand() * ROAD_COORDS.length)];
    const span = (rand() - 0.5) * 190;
    const cx = onX ? span : rCoord + (rand() - 0.5) * 4;
    const cz = onX ? rCoord + (rand() - 0.5) * 4 : span;
    // Avoid overlapping central fountain
    if (Math.hypot(cx, cz) < 8) continue;
    const mesh = new THREE.Mesh(coinGeo, coinMat);
    mesh.position.set(cx, 1.5, cz);
    scene.add(mesh);
    coins.push({ mesh, x: cx, z: cz, phase: rand() * Math.PI * 2, active: true, respawnTimer: 0 });
  }

  return {
    colliders,
    animatedTrees,
    streetLampBulbs,
    buildingMaterials,
    clouds,
    traffic,
    coins,
    fountainJets,
    cloudMat,
  };
}
