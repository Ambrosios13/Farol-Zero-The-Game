// Farol Zero V2 – robô de manutenção: movimento no plano XZ + animações leves.
import * as THREE from 'three';
import { CONFIG } from './config.js';

export function createPlayer({ scene, config = CONFIG }) {
  const { radius } = config.player;

  const bodyMat = new THREE.MeshLambertMaterial({ color: config.colors.robot });
  const accentMat = new THREE.MeshLambertMaterial({
    color: config.colors.robotAccent, emissive: 0x0a4a55,
  });

  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), bodyMat);
  body.position.y = 0.7;
  group.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.7), bodyMat);
  head.position.y = 1.5;
  group.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.1), accentMat);
  visor.position.set(0, 1.55, -0.36);
  group.add(visor);

  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), accentMat);
  eye.position.set(0, 1.1, -0.58);
  group.add(eye);

  const legGeo = new THREE.BoxGeometry(0.4, 0.4, 0.6);
  const legL = new THREE.Mesh(legGeo, bodyMat);
  legL.position.set(-0.3, 0.2, 0);
  const legR = new THREE.Mesh(legGeo, bodyMat);
  legR.position.set(0.3, 0.2, 0);
  group.add(legL, legR);

  scene.add(group);

  const position = new THREE.Vector3();
  let animT = 0;
  let halfLimit = 10;

  function reset(size) {
    halfLimit = size / 2 - radius;
    position.set(config.player.spawn[0], 0, config.player.spawn[1]);
    group.position.copy(position);
    group.rotation.set(0, 0, 0);
    group.visible = true;
    animT = 0;
  }

  // blink=true → pisca durante invulnerabilidade (feedback visual de dano).
  function update(dt, inputVec, speed, blink = false) {
    const vx = inputVec.x * speed * dt;
    const vz = inputVec.z * speed * dt;
    position.x = THREE.MathUtils.clamp(position.x + vx, -halfLimit, halfLimit);
    position.z = THREE.MathUtils.clamp(position.z + vz, -halfLimit, halfLimit);
    group.position.copy(position);

    animT += dt;
    const moving = vx !== 0 || vz !== 0;
    if (moving) group.rotation.y = Math.atan2(vx, vz);
    // Flutuação sutil enquanto anda (legibilidade de movimento).
    body.position.y = 0.7 + (moving ? Math.sin(animT * 10) * 0.05 : 0);
    legL.position.z = moving ? Math.sin(animT * 12) * 0.18 : 0;
    legR.position.z = moving ? -Math.sin(animT * 12) * 0.18 : 0;

    // Piscar rápido durante invulnerabilidade (feedback de dano recebido).
    group.visible = blink ? Math.floor(animT * 24) % 2 === 0 : true;
  }

  function dispose() { scene.remove(group); }

  return { group, position, radius, reset, update, dispose };
}