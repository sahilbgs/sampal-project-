import * as THREE from "three";
import { buildOpenWorld, createCarMesh, ROAD_COORDS, WORLD_LIMIT } from "./worldBuilder.js";
import { SoundEngine } from "./sound.js";

const TIME_PRESETS = {
  day: {
    sky: "#7dd3fc",
    fog: "#bae6fd",
    fogNear: 75,
    fogFar: 265,
    sunColor: "#fffbeb",
    sunIntensity: 1.9,
    sunPos: [90, 120, 60],
    hemiSky: "#e0f2fe",
    hemiGround: "#3b5e36",
    hemiIntensity: 0.95,
    lampGlow: 0.2,
    windowGlow: 0.12,
  },
  sunset: {
    sky: "#f97316",
    fog: "#fdba74",
    fogNear: 65,
    fogFar: 245,
    sunColor: "#ffedd5",
    sunIntensity: 1.6,
    sunPos: [-110, 42, -90],
    hemiSky: "#fed7aa",
    hemiGround: "#3f2e3e",
    hemiIntensity: 0.72,
    lampGlow: 1.6,
    windowGlow: 0.55,
  },
  night: {
    sky: "#090f24",
    fog: "#0f172a",
    fogNear: 50,
    fogFar: 215,
    sunColor: "#93c5fd",
    sunIntensity: 0.65,
    sunPos: [60, 100, -70],
    hemiSky: "#1e293b",
    hemiGround: "#0f172a",
    hemiIntensity: 0.45,
    lampGlow: 3.4,
    windowGlow: 1.15,
  },
};

export class GameEngine {
  constructor(canvas, minimapCanvas, onHudUpdate) {
    this.canvas = canvas;
    this.minimapCanvas = minimapCanvas;
    this.onHudUpdate = onHudUpdate;

    this.scene = new THREE.Scene();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.2, 500);
    this.camPos = new THREE.Vector3(0, 10, 36);
    this.camLook = new THREE.Vector3(0, 1.5, 0);

    // Lights
    this.hemiLight = new THREE.HemisphereLight("#e0f2fe", "#3b5e36", 0.8);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight("#fffbeb", 1.7);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 320;
    const s = 110;
    this.sunLight.shadow.camera.left = -s;
    this.sunLight.shadow.camera.right = s;
    this.sunLight.shadow.camera.top = s;
    this.sunLight.shadow.camera.bottom = -s;
    this.scene.add(this.sunLight);

    // Build open world
    this.world = buildOpenWorld(this.scene);

    // Player car
    this.playerCar = createCarMesh("#f43f5e", true);
    this.scene.add(this.playerCar.group);

    // Sound engine
    this.sound = new SoundEngine();

    // State
    this.playing = false;
    this.timeMode = "sunset";
    this.cameraMode = 0; // 0: chase, 1: close, 2: drone
    this.keys = new Set();
    this.touch = { up: false, down: false, left: false, right: false, boost: false };

    this.resetCar();
    this.applyTimeMode(this.timeMode);

    this.coinsCollected = 0;
    this.distanceMeters = 0;
    this.topSpeedKmh = 0;
    this.nitro = 100;
    this.lastHudPush = 0;
    this.elapsed = 0;
    this.lastFrame = performance.now();
    this.rafId = 0;

    this._onResize = () => this.resize();
    this._onKeyDown = (e) => this.handleKey(e, true);
    this._onKeyUp = (e) => this.handleKey(e, false);

    window.addEventListener("resize", this._onResize);
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    this.resize();
    this.loop(performance.now());
  }

  resetCar() {
    this.x = 0;
    this.z = 22;
    this.yaw = 0; // facing -Z toward fountain
    this.speed = 0;
    this.steerAngle = 0;
    this.bumpCooldown = 0;
    this.playerCar.group.position.set(this.x, 0, this.z);
    this.playerCar.group.rotation.y = this.yaw;
  }

  start() {
    this.sound.unlock();
    this.playing = true;
    this.pushHud();
  }

  setTimeMode(mode) {
    if (!TIME_PRESETS[mode]) return;
    this.timeMode = mode;
    this.applyTimeMode(mode);
    this.pushHud();
  }

  cycleTimeMode() {
    const order = ["day", "sunset", "night"];
    this.setTimeMode(order[(order.indexOf(this.timeMode) + 1) % order.length]);
  }

  cycleCamera() {
    this.cameraMode = (this.cameraMode + 1) % 3;
    this.pushHud();
  }

  setSound(enabled) {
    this.sound.unlock();
    this.sound.setEnabled(enabled);
  }

  setTouchControl(control, pressed) {
    this.touch[control] = pressed;
  }

  applyTimeMode(mode) {
    const p = TIME_PRESETS[mode];
    this.scene.background = new THREE.Color(p.sky);
    this.scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar);
    this.sunLight.color.set(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.position.set(...p.sunPos);
    this.hemiLight.color.set(p.hemiSky);
    this.hemiLight.groundColor.set(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;

    for (const bulb of this.world.streetLampBulbs) {
      bulb.emissiveIntensity = p.lampGlow;
    }
    for (const mat of this.world.buildingMaterials) {
      mat.emissiveIntensity = p.windowGlow;
    }
    if (this.playerCar.underglow) {
      this.playerCar.underglow.material.opacity = mode === "night" ? 0.45 : 0.2;
    }
    this.world.cloudMat.opacity = mode === "night" ? 0.28 : 0.85;
  }

  handleKey(e, down) {
    const code = e.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      e.preventDefault();
    }
    if (down) {
      this.keys.add(code);
      if (!e.repeat) {
        if (code === "KeyC") this.cycleCamera();
        if (code === "KeyN") this.cycleTimeMode();
        if (code === "KeyR") this.resetCar();
        if (code === "Enter" && !this.playing) this.start();
      }
    } else {
      this.keys.delete(code);
    }
  }

  resize() {
    const w = this.canvas.parentElement?.clientWidth || window.innerWidth;
    const h = this.canvas.parentElement?.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  updatePlayer(dt) {
    const up = this.keys.has("KeyW") || this.keys.has("ArrowUp") || this.touch.up;
    const down = this.keys.has("KeyS") || this.keys.has("ArrowDown") || this.touch.down;
    const left = this.keys.has("KeyA") || this.keys.has("ArrowLeft") || this.touch.left;
    const right = this.keys.has("KeyD") || this.keys.has("ArrowRight") || this.touch.right;
    const drift = this.keys.has("Space");
    const wantBoost = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.touch.boost;
    const boosting = wantBoost && up && this.nitro > 2;

    const maxSpeed = boosting ? 54 : 36;
    const accel = boosting ? 38 : 22;

    if (this.playing) {
      if (up) {
        this.speed += accel * dt;
      } else if (down) {
        this.speed -= 28 * dt;
      } else {
        this.speed *= Math.pow(0.28, dt);
      }
      if (drift) this.speed *= Math.pow(0.45, dt);
      if (boosting) this.nitro = Math.max(0, this.nitro - 28 * dt);
      else this.nitro = Math.min(100, this.nitro + 12 * dt);
    } else {
      this.speed = 0;
    }

    this.speed = Math.max(-14, Math.min(maxSpeed, this.speed));
    if (Math.abs(this.speed) < 0.08) this.speed = 0;

    // Steering
    const targetSteer = (left ? 1 : 0) - (right ? 1 : 0);
    this.steerAngle += (targetSteer * 0.42 - this.steerAngle) * Math.min(1, dt * 10);
    if (Math.abs(this.speed) > 0.35) {
      const turnRate = (drift ? 2.65 : 1.95) * (this.speed >= 0 ? 1 : -1);
      const speedFactor = Math.min(1, Math.abs(this.speed) / 10);
      this.yaw += targetSteer * turnRate * speedFactor * dt;
    }

    // Move along forward vector (-sin(yaw), -cos(yaw))
    const prevX = this.x;
    const prevZ = this.z;
    const nextX = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, this.x - Math.sin(this.yaw) * this.speed * dt));
    const nextZ = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, this.z - Math.cos(this.yaw) * this.speed * dt));

    // Simple AABB collision check with radius padding
    const pad = 1.9;
    let collided = false;
    for (const box of this.world.colliders) {
      if (nextX > box.minX - pad && nextX < box.maxX + pad && nextZ > box.minZ - pad && nextZ < box.maxZ + pad) {
        collided = true;
        break;
      }
    }

    if (collided) {
      this.speed *= -0.32;
      if (this.bumpCooldown <= 0) {
        this.sound.playBump();
        this.bumpCooldown = 0.25;
      }
    } else {
      this.x = nextX;
      this.z = nextZ;
      this.distanceMeters += Math.hypot(this.x - prevX, this.z - prevZ);
    }
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;

    // Update car transform & animations
    this.playerCar.group.position.set(this.x, 0, this.z);
    this.playerCar.group.rotation.y = this.yaw;

    for (const w of this.playerCar.wheels) {
      w.rotation.x -= this.speed * dt * 2.2;
    }
    for (const pivot of this.playerCar.frontPivots) {
      pivot.rotation.y = this.steerAngle;
    }
    this.playerCar.brakeLightMat.emissiveIntensity = down || drift ? 4.2 : 1.3;
    for (const flame of this.playerCar.flames) {
      flame.visible = boosting;
      if (boosting) {
        const flicker = 0.85 + Math.random() * 0.55;
        flame.scale.set(1, 1, flicker);
      }
    }

    const kmh = Math.round(Math.abs(this.speed) * 3.8);
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;
    this.sound.updateEngine(Math.abs(this.speed) / 36, boosting, this.playing);

    // Pickup coins
    for (const coin of this.world.coins) {
      if (!coin.active) {
        coin.respawnTimer -= dt;
        if (coin.respawnTimer <= 0) {
          coin.active = true;
          coin.mesh.visible = true;
        }
        continue;
      }
      if (this.playing && Math.hypot(this.x - coin.x, this.z - coin.z) < 3.1) {
        coin.active = false;
        coin.mesh.visible = false;
        coin.respawnTimer = 22;
        this.coinsCollected += 1;
        this.nitro = Math.min(100, this.nitro + 18);
        this.sound.playCoin();
      }
    }
  }

  updateWorldAnimations(dt) {
    // Wind-swaying animated trees
    for (const t of this.world.animatedTrees) {
      t.crown.rotation.z = Math.sin(this.elapsed * t.speed + t.phase) * t.amp;
      t.crown.rotation.x = Math.cos(this.elapsed * (t.speed * 0.7) + t.phase) * (t.amp * 0.65);
    }

    // Drifting clouds
    for (const c of this.world.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 160) c.group.position.x = -160;
    }

    // Fountain water jets
    for (const j of this.world.fountainJets) {
      const wave = (this.elapsed * 2.4 + j.phase) % 1;
      const rad = 0.9 + wave * 2.4;
      j.mesh.position.set(
        Math.cos(j.angle) * rad,
        2.6 + Math.sin(wave * Math.PI) * 2.2 - wave * 1.4,
        Math.sin(j.angle) * rad
      );
    }

    // Spinning coins
    for (const coin of this.world.coins) {
      if (!coin.active) continue;
      coin.mesh.rotation.y += dt * 2.8;
      coin.mesh.position.y = 1.5 + Math.sin(this.elapsed * 3.2 + coin.phase) * 0.35;
    }

    // Autonomous AI traffic cars
    for (const car of this.world.traffic) {
      const delta = car.dir * car.speed * dt;
      if (car.axis === "x") {
        car.group.position.x += delta;
        if (car.group.position.x > 118) car.group.position.x = -118;
        if (car.group.position.x < -118) car.group.position.x = 118;
      } else {
        car.group.position.z += delta;
        if (car.group.position.z > 118) car.group.position.z = -118;
        if (car.group.position.z < -118) car.group.position.z = 118;
      }
      for (const w of car.wheels) w.rotation.x -= car.speed * dt * 2.0;

      // Soft traffic bump with player
      if (this.playing) {
        const dx = this.x - car.group.position.x;
        const dz = this.z - car.group.position.z;
        if (Math.hypot(dx, dz) < 3.0 && this.bumpCooldown <= 0) {
          this.speed *= -0.35;
          this.bumpCooldown = 0.35;
          this.sound.playBump();
        }
      }
    }
  }

  updateCamera(dt) {
    if (!this.playing) {
      // Smooth cinematic orbit on title screen
      const angle = this.elapsed * 0.22;
      this.camera.position.set(Math.sin(angle) * 26, 11 + Math.sin(angle * 0.5) * 2, Math.cos(angle) * 26 + 6);
      this.camera.lookAt(0, 2.2, 0);
      return;
    }

    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    let desiredPos;
    let desiredLook;

    if (this.cameraMode === 0) {
      desiredPos = new THREE.Vector3(this.x - fx * 11.5, 5.2, this.z - fz * 11.5);
      desiredLook = new THREE.Vector3(this.x + fx * 6, 1.4, this.z + fz * 6);
    } else if (this.cameraMode === 1) {
      desiredPos = new THREE.Vector3(this.x - fx * 6.8, 2.9, this.z - fz * 6.8);
      desiredLook = new THREE.Vector3(this.x + fx * 9, 1.1, this.z + fz * 9);
    } else {
      desiredPos = new THREE.Vector3(this.x, 42, this.z + 18);
      desiredLook = new THREE.Vector3(this.x, 0, this.z);
    }

    const smooth = Math.min(1, dt * 6.5);
    this.camPos.lerp(desiredPos, smooth);
    this.camLook.lerp(desiredLook, Math.min(1, dt * 10));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  drawMinimap() {
    const mm = this.minimapCanvas;
    if (!mm) return;
    const ctx = mm.getContext("2d");
    const size = mm.width;
    const scale = size / 260;
    const toMap = (v) => size / 2 + v * scale;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(0, 0, size, size);

    // Roads
    ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
    ctx.lineWidth = 5;
    for (const c of ROAD_COORDS) {
      ctx.beginPath();
      ctx.moveTo(toMap(-125), toMap(c));
      ctx.lineTo(toMap(125), toMap(c));
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(toMap(c), toMap(-125));
      ctx.lineTo(toMap(c), toMap(125));
      ctx.stroke();
    }

    // Active coins
    ctx.fillStyle = "#facc15";
    for (const coin of this.world.coins) {
      if (!coin.active) continue;
      ctx.beginPath();
      ctx.arc(toMap(coin.x), toMap(coin.z), 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Traffic
    ctx.fillStyle = "#38bdf8";
    for (const car of this.world.traffic) {
      ctx.fillRect(toMap(car.group.position.x) - 2, toMap(car.group.position.z) - 2, 4, 4);
    }

    // Player arrow
    ctx.save();
    ctx.translate(toMap(this.x), toMap(this.z));
    ctx.rotate(-this.yaw);
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  pushHud() {
    if (!this.onHudUpdate) return;
    const speedKmh = Math.round(Math.abs(this.speed) * 3.8);
    const gear = speedKmh < 3 ? "N" : this.speed < 0 ? "R" : String(Math.min(6, Math.floor(speedKmh / 34) + 1));
    this.onHudUpdate({
      playing: this.playing,
      speedKmh,
      gear,
      nitro: Math.round(this.nitro),
      coins: this.coinsCollected,
      distanceKm: (this.distanceMeters / 1000).toFixed(2),
      topSpeed: this.topSpeedKmh,
      timeMode: this.timeMode,
      cameraMode: ["Chase", "Sport", "Drone"][this.cameraMode],
    });
  }

  loop(now) {
    this.rafId = requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.elapsed += dt;

    this.updatePlayer(dt);
    this.updateWorldAnimations(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    if (now - this.lastHudPush > 75) {
      this.lastHudPush = now;
      this.pushHud();
      if (this.playing) this.drawMinimap();
    }
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this._onResize);
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    this.sound.dispose();
    this.renderer.dispose();
  }
}
