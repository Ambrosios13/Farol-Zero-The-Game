// Farol Zero V2 – cena, luzes, câmera ortográfica inclinada e arena por setor.
// A arena é reconstruída a cada setor (tamanho/decoração mudam); câmera reenquadrada.
import * as THREE from 'three';
import { CONFIG, computeOrthoBounds } from './config.js';

export function createWorld({ canvas, config = CONFIG }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, config.perf.maxPixelRatio));
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(config.colors.background);

  scene.add(new THREE.AmbientLight(config.colors.light, 0.9));
  const dir = new THREE.DirectionalLight(0xffffff, 1.4);
  dir.position.set(10, 30, 12);
  scene.add(dir);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 300);
  const phi = (config.camera.elevationDeg * Math.PI) / 180;
  camera.position.set(0, config.camera.distance * Math.sin(phi), config.camera.distance * Math.cos(phi));
  camera.lookAt(0, 0, 0);

  // --- Camada estática (base externa + fundo), criada uma única vez --------
  const outerGeo = new THREE.PlaneGeometry(400, 400);
  const outerMat = new THREE.MeshLambertMaterial({ color: config.colors.outerGround });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -1.01;
  scene.add(outer);

  let arenaGroup = null; // reconstruída por setLevel
  let arenaSize = config.levels[0].arena.size;

  function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function disposeGroup(group) {
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material && obj.material.__perArena) obj.material.dispose();
    });
  }

  function buildArena(levelCfg) {
    const { size } = levelCfg.arena;
    const { wallHeight } = config.arena;
    const half = size / 2;
    const group = new THREE.Group();

    const floorMat = new THREE.MeshLambertMaterial({ color: config.colors.ground });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(size, 1, size), floorMat);
    floor.material.__perArena = true;
    floor.position.y = -0.5;
    group.add(floor);

    const grid = new THREE.GridHelper(size, Math.round(size / 2), config.colors.grid, config.colors.grid);
    grid.position.y = 0.02;
    group.add(grid);

    // Muros (fronteira visual, fora da área navegável)
    const wallMat = new THREE.MeshLambertMaterial({ color: config.colors.wall });
    wallMat.__perArena = true;
    const trimMat = new THREE.MeshLambertMaterial({
      color: config.colors.wallTrim, emissive: 0x0a3a44,
    });
    trimMat.__perArena = true;
    const thin = 0.6;
    const defs = [
      { w: size, d: thin, x: 0, z: half + thin / 2 },
      { w: size, d: thin, x: 0, z: -half - thin / 2 },
      { w: thin, d: size, x: half + thin / 2, z: 0 },
      { w: thin, d: size, x: -half - thin / 2, z: 0 },
    ];
    for (const d of defs) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(d.w, wallHeight, d.d), wallMat);
      wall.position.set(d.x, wallHeight / 2, d.z);
      group.add(wall);
      const horizontal = d.w >= d.d;
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(horizontal ? d.w * 0.36 : 0.15, 0.15, horizontal ? 0.15 : d.w * 0.36),
        trimMat,
      );
      trim.position.set(d.x, wallHeight + 0.075, d.z);
      group.add(trim);
    }

    // Decoração: estilhaços de cristal fora dos muros (não navegável, sem colisão).
    // InstancedMesh = 1 draw call para todos.
    const shardGeo = new THREE.ConeGeometry(0.7, 2.6, 4);
    const shardMat = new THREE.MeshLambertMaterial({
      color: config.colors.decoration, emissive: 0x071e33,
    });
    shardMat.__perArena = true;
    const COUNT = 26;
    const shards = new THREE.InstancedMesh(shardGeo, shardMat, COUNT);
    const rnd = seededRandom(size * 7919); // determinístico por arena
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    for (let i = 0; i < COUNT; i++) {
      const side = Math.floor(rnd() * 4);
      const t = (rnd() * 2 - 1) * (half + 6);
      const off = half + 2.5 + rnd() * 5;
      const x = side < 2 ? t : (side === 2 ? -off : off);
      const z = side < 2 ? (side === 0 ? -off : off) : t;
      pos.set(x, -0.2, z);
      q.setFromEuler(new THREE.Euler(0, rnd() * Math.PI, (rnd() - 0.5) * 0.35));
      const s = 0.7 + rnd() * 1.6;
      scl.set(s, s, s);
      m4.compose(pos, q, scl);
      shards.setMatrixAt(i, m4);
    }
    shards.instanceMatrix.needsUpdate = true;
    group.add(shards);

    scene.add(group);
    return group;
  }

  // Troca a arena do setor e reenquadra a câmera para o novo tamanho.
  function setLevel(levelCfg) {
    if (arenaGroup) {
      scene.remove(arenaGroup);
      disposeGroup(arenaGroup);
    }
    arenaSize = levelCfg.arena.size;
    arenaGroup = buildArena(levelCfg);
    applyFraming();
  }

  function applyFraming() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const { width, height } = computeOrthoBounds(w / h, arenaSize, config);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, currentMaxPixelRatio));
    applyFraming();
  }

  let currentMaxPixelRatio = config.perf.maxPixelRatio;
  function setQuality(low) {
    currentMaxPixelRatio = low ? config.perf.lowPixelRatio : config.perf.maxPixelRatio;
    resize();
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  resize();

  function update() { /* mundo estático; hook para futuras fases */ }

  return { renderer, scene, camera, setLevel, setQuality, resize, update };
}