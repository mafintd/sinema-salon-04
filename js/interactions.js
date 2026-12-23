import * as THREE from 'three';
import { WORLD, getFloorHeightAt } from './config.js';
import { createPopcornStripeTexture } from './textures.js';

export function createInteractionsManager(scene, camera, world, screen, audio, callbacks) {
  let activeSlot = 1; // 1 = popcorn, 2 = laser, 3 = empty
  let popcornAmmo = 20;
  let holdingPrimary = false;
  let eatAnim = 0;
  let throwAnim = 0;
  let lastLaserSend = 0;
  let lastLaserActive = false;

  // =========================================================================
  // FIRST-PERSON VIEWMODELS (attached to camera)
  // =========================================================================
  const viewmodelRoot = new THREE.Group();
  camera.add(viewmodelRoot);

  // 1. Popcorn Bucket Viewmodel
  const popcornVM = new THREE.Group();
  const bucketTex = createPopcornStripeTexture();
  const bucketMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.082, 0.22, 10),
    new THREE.MeshStandardMaterial({ map: bucketTex, roughness: 0.65 })
  );
  popcornVM.add(bucketMesh);

  const kernelGeo = new THREE.IcosahedronGeometry(0.036, 0);
  const kernelMat = new THREE.MeshStandardMaterial({ color: 0xffe484, roughness: 0.7, flatShading: true });
  for (let i = 0; i < 14; i++) {
    const k = new THREE.Mesh(kernelGeo, kernelMat);
    const a = (i / 14) * Math.PI * 2;
    const r = (i % 3) * 0.032;
    k.position.set(Math.cos(a) * r, 0.11 + (i % 2) * 0.028, Math.sin(a) * r);
    popcornVM.add(k);
  }
  popcornVM.position.set(0.32, -0.32, -0.52);
  popcornVM.rotation.set(0.12, -0.25, 0.08);
  viewmodelRoot.add(popcornVM);

  // 2. Laser Pointer Pen Viewmodel
  const laserVM = new THREE.Group();
  const penBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.017, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e1d24, roughness: 0.35, metalness: 0.7 })
  );
  penBody.rotation.x = Math.PI / 2;
  laserVM.add(penBody);
  const penTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.014, 0.025, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b50 })
  );
  penTip.rotation.x = Math.PI / 2;
  penTip.position.z = -0.115;
  laserVM.add(penTip);
  laserVM.position.set(0.28, -0.24, -0.45);
  laserVM.rotation.set(0.04, -0.15, 0);
  laserVM.visible = false;
  viewmodelRoot.add(laserVM);

  // =========================================================================
  // LASER POINTER BEAMS & GLOWING DOTS (Local + Remote Peers with FULL beams!)
  // =========================================================================
  const localLaserDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff2b47 })
  );
  localLaserDot.visible = false;
  localLaserDot.renderOrder = 22;
  scene.add(localLaserDot);

  const localHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff5a6e, transparent: true, opacity: 0.32, depthWrite: false })
  );
  localLaserDot.add(localHalo);

  const laserBeamGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(),
    new THREE.Vector3(0, 0, -1),
  ]);
  const localLaserBeam = new THREE.Line(
    laserBeamGeo,
    new THREE.LineBasicMaterial({ color: 0xff3b56, transparent: true, opacity: 0.75 })
  );
  localLaserBeam.visible = false;
  localLaserBeam.renderOrder = 21;
  scene.add(localLaserBeam);

  // Remote peer lasers (dot + halo + full 3D beam from their hand pen tip!)
  const remoteLasers = new Map();

  function setRemoteLaser(peerId, active, point, originVec = null) {
    let entry = remoteLasers.get(peerId);
    if (!entry) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x3bf5b0 })
      );
      dot.renderOrder = 22;
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x3bf5b0, transparent: true, opacity: 0.32, depthWrite: false })
      );
      dot.add(halo);
      scene.add(dot);

      const beamGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(0, 0, -1),
      ]);
      const beam = new THREE.Line(
        beamGeo,
        new THREE.LineBasicMaterial({ color: 0x3bf5b0, transparent: true, opacity: 0.75 })
      );
      beam.renderOrder = 21;
      beam.visible = false;
      scene.add(beam);

      entry = { dot, beam, timer: 0 };
      remoteLasers.set(peerId, entry);
    }
    if (active && point) {
      entry.dot.position.set(point.x, point.y, point.z);
      entry.dot.visible = true;
      entry.timer = 0.65;

      if (originVec) {
        const attr = entry.beam.geometry.attributes.position;
        attr.setXYZ(0, originVec.x, originVec.y, originVec.z);
        attr.setXYZ(1, point.x, point.y, point.z);
        attr.needsUpdate = true;
        entry.beam.visible = true;
      } else {
        entry.beam.visible = false;
      }
    } else {
      entry.dot.visible = false;
      entry.beam.visible = false;
      entry.timer = 0;
    }
  }

  // =========================================================================
  // PHYSICS PROJECTILES, TOMATO SPLATTERS & PARTICLES
  // =========================================================================
  const projectiles = [];
  const splatters = [];
  const particles = [];

  const projPopcornGeo = new THREE.IcosahedronGeometry(0.07, 0);
  const projPopcornMat = new THREE.MeshStandardMaterial({ color: 0xffe478, roughness: 0.72, flatShading: true });
  const projTomatoGeo = new THREE.IcosahedronGeometry(0.11, 1);
  const projTomatoMat = new THREE.MeshStandardMaterial({ color: 0xe6352b, roughness: 0.45, flatShading: true });
  const starGeo = new THREE.OctahedronGeometry(0.12, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffd55c });

  const splatCanvas = document.createElement('canvas');
  splatCanvas.width = 128;
  splatCanvas.height = 128;
  const sctx = splatCanvas.getContext('2d');
  sctx.fillStyle = '#d92626';
  sctx.beginPath();
  sctx.arc(64, 64, 34, 0, Math.PI * 2);
  sctx.fill();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const d = 28 + (i % 3) * 12;
    sctx.beginPath();
    sctx.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 7 + (i % 2) * 5, 0, Math.PI * 2);
    sctx.fill();
  }
  sctx.fillStyle = '#ff8a6b';
  sctx.beginPath();
  sctx.arc(54, 54, 7, 0, Math.PI * 2);
  sctx.fill();
  const splatTex = new THREE.CanvasTexture(splatCanvas);
  splatTex.colorSpace = THREE.SRGBColorSpace;

  function spawnBurst(pos, colorHex, count = 10) {
    const geo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 4.2, 1.2 + Math.random() * 3.4, (Math.random() - 0.5) * 4.2),
        life: 0.75 + Math.random() * 0.45,
      });
    }
  }

  function spawnTomatoSplat(x, y, z) {
    const mat = new THREE.MeshBasicMaterial({ map: splatTex, transparent: true, opacity: 0.94, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), mat);
    m.position.set(x, y, z);
    m.rotation.z = Math.random() * Math.PI * 2;
    m.renderOrder = 15;
    scene.add(m);
    splatters.push({ mesh: m, mat, life: 7.5 });
    audio.playTomatoSplat();
  }

  function spawnProjectile(kind, origin, velocity, throwerId, throwerName) {
    const isTomato = kind === 'tomato';
    const mesh = new THREE.Mesh(
      isTomato ? projTomatoGeo : projPopcornGeo,
      isTomato ? projTomatoMat : projPopcornMat
    );
    mesh.position.set(origin.x, origin.y, origin.z);
    scene.add(mesh);
    projectiles.push({
      kind,
      mesh,
      vel: new THREE.Vector3(velocity.x, velocity.y, velocity.z),
      throwerId,
      throwerName,
      life: 4.5,
      bounces: 0,
      scoredBasket: false,
      hitSomeone: false,
    });
  }

  function throwLocalPopcorn(myId, myName) {
    if (popcornAmmo <= 0) {
      callbacks.onToast && callbacks.onToast('Mısırın bitti! Sol odadaki (ÇIKIŞ 02) Büfe\'den doldur 🍿', 'default');
      return null;
    }
    popcornAmmo--;
    throwAnim = 1.0;
    audio.playPopcornThrow();
    callbacks.onAmmoChange && callbacks.onAmmoChange(popcornAmmo);
    callbacks.onLocalAction && callbacks.onLocalAction('throw');

    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const origin = camera.position.clone().addScaledVector(dir, 0.45);
    origin.y -= 0.12;
    const vel = dir.multiplyScalar(11.4);
    vel.y += 2.35;

    spawnProjectile('popcorn', origin, vel, myId, myName);
    return {
      kind: 'popcorn',
      origin: { x: origin.x, y: origin.y, z: origin.z },
      velocity: { x: vel.x, y: vel.y, z: vel.z },
    };
  }

  function eatLocalPopcorn() {
    if (popcornAmmo <= 0) {
      callbacks.onToast && callbacks.onToast('Kova boş! Sol odadaki (ÇIKIŞ 02) Büfe\'den doldur 🍿', 'default');
      return;
    }
    popcornAmmo--;
    eatAnim = 1.0;
    audio.playPopcornEat();
    callbacks.onAmmoChange && callbacks.onAmmoChange(popcornAmmo);
    callbacks.onLocalAction && callbacks.onLocalAction('eat');
  }

  function throwLocalTomato(myId, myName) {
    audio.playPopcornThrow();
    callbacks.onLocalAction && callbacks.onLocalAction('throw');
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const origin = camera.position.clone().addScaledVector(dir, 0.5);
    origin.y -= 0.1;
    const vel = dir.multiplyScalar(15.5);
    vel.y += 2.0;

    spawnProjectile('tomato', origin, vel, myId, myName);
    return {
      kind: 'tomato',
      origin: { x: origin.x, y: origin.y, z: origin.z },
      velocity: { x: vel.x, y: vel.y, z: vel.z },
    };
  }

  function triggerScreenShower(kind) {
    if (kind === 'tomato') {
      for (let i = 0; i < 6; i++) {
        setTimeout(() => {
          const sx = (Math.random() - 0.5) * (WORLD.SCREEN_W - 1.4);
          const sy = WORLD.SCREEN_Y + (Math.random() - 0.5) * (WORLD.SCREEN_H - 1.2);
          spawnTomatoSplat(sx, sy, WORLD.SCREEN_Z + 0.08 + i * 0.005);
        }, i * 160);
      }
    } else if (kind === 'star') {
      audio.playApplause();
      for (let i = 0; i < 24; i++) {
        const m = new THREE.Mesh(starGeo, starMat);
        m.position.set(
          (Math.random() - 0.5) * WORLD.SCREEN_W,
          WORLD.SCREEN_Y + WORLD.SCREEN_H / 2 + Math.random() * 1.4,
          WORLD.SCREEN_Z + 0.45 + Math.random() * 1.2
        );
        m.renderOrder = 16;
        scene.add(m);
        particles.push({
          mesh: m,
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, -1.8 - Math.random() * 2.2, 0.3),
          life: 2.6 + Math.random() * 0.9,
          noGravity: true,
        });
      }
    }
  }

  function refillPopcorn() {
    popcornAmmo = 20;
    audio.playBasketSwish();
    callbacks.onAmmoChange && callbacks.onAmmoChange(popcornAmmo);
  }

  function setActiveSlot(slot) {
    activeSlot = slot;
    popcornVM.visible = slot === 1;
    laserVM.visible = slot === 2;
    if (slot !== 2) {
      holdingPrimary = false;
      localLaserDot.visible = false;
      localLaserBeam.visible = false;
      if (lastLaserActive) {
        lastLaserActive = false;
        callbacks.onLaserSync && callbacks.onLaserSync(false, null);
      }
    }
  }

  let inCinemaModeFlag = false;
  let vmSuppressedFlag = false;

  function applyVMVisibility() {
    viewmodelRoot.visible = !inCinemaModeFlag && !vmSuppressedFlag;
  }

  function setCinemaMode(inCinemaMode) {
    inCinemaModeFlag = !!inCinemaMode;
    applyVMVisibility();
  }

  function setViewmodelSuppressed(suppressed) {
    vmSuppressedFlag = !!suppressed;
    applyVMVisibility();
  }

  const laserRay = new THREE.Raycaster();
  const centerNDC = new THREE.Vector2(0, 0);
  const tmpTipWorld = new THREE.Vector3();
  const tmpTargetPos = new THREE.Vector3();
  const laserTargets = [screen.hitPlane, ...(world.raycastSurfaces || [])];

  function update(dt, elapsed, isMoving, headTargets) {
    const bobX = isMoving ? Math.cos(elapsed * 8.5) * 0.012 : Math.sin(elapsed * 1.8) * 0.004;
    const bobY = isMoving ? Math.abs(Math.sin(elapsed * 8.5)) * 0.016 : Math.cos(elapsed * 1.8) * 0.004;

    if (throwAnim > 0) throwAnim = Math.max(0, throwAnim - dt * 5.2);
    if (eatAnim > 0) eatAnim = Math.max(0, eatAnim - dt * 3.0);

    popcornVM.position.set(
      0.32 + bobX - Math.sin(eatAnim * Math.PI) * 0.16,
      -0.32 + bobY + Math.sin(eatAnim * Math.PI) * 0.14,
      -0.52 - Math.sin(throwAnim * Math.PI) * 0.1
    );
    popcornVM.rotation.x = 0.12 - Math.sin(throwAnim * Math.PI) * 0.35 + Math.sin(eatAnim * Math.PI) * 0.25;
    laserVM.position.set(0.28 + bobX, -0.24 + bobY, -0.45);

    // Local laser raycasts screen + walls/floors/tables accurately!
    if (activeSlot === 2 && holdingPrimary) {
      laserRay.setFromCamera(centerNDC, camera);
      const hits = laserRay.intersectObjects(laserTargets, false);
      let hitPt = null;
      if (hits.length > 0) {
        hitPt = hits[0].point.clone();
        // Pull dot slightly back toward camera so it never z-fights or hides inside a surface!
        hitPt.addScaledVector(laserRay.ray.direction, -0.08);
      } else {
        hitPt = laserRay.ray.origin.clone().addScaledVector(laserRay.ray.direction, 16);
      }

      localLaserDot.position.copy(hitPt);
      localLaserDot.visible = true;

      penTip.getWorldPosition(tmpTipWorld);
      const posAttr = localLaserBeam.geometry.attributes.position;
      posAttr.setXYZ(0, tmpTipWorld.x, tmpTipWorld.y, tmpTipWorld.z);
      posAttr.setXYZ(1, hitPt.x, hitPt.y, hitPt.z);
      posAttr.needsUpdate = true;
      localLaserBeam.visible = true;

      const now = performance.now();
      if (now - lastLaserSend > 45) {
        lastLaserSend = now;
        lastLaserActive = true;
        callbacks.onLaserSync && callbacks.onLaserSync(true, { x: hitPt.x, y: hitPt.y, z: hitPt.z });
      }
    } else if (localLaserDot.visible) {
      localLaserDot.visible = false;
      localLaserBeam.visible = false;
      if (lastLaserActive) {
        lastLaserActive = false;
        callbacks.onLaserSync && callbacks.onLaserSync(false, null);
      }
    }

    // Remote lasers fade-out timeout
    for (const entry of remoteLasers.values()) {
      if (entry.timer > 0) {
        entry.timer -= dt;
        if (entry.timer <= 0) {
          entry.dot.visible = false;
          entry.beam.visible = false;
        }
      }
    }

    // Projectiles (Popcorn + Tomatoes)
    const hoop = world.basketHoop;
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.life -= dt;
      p.vel.y -= 14.2 * dt;
      const prevY = p.mesh.position.y;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.z += dt * 5;

      if (p.kind === 'tomato' && p.mesh.position.z <= WORLD.SCREEN_Z + 0.25 && Math.abs(p.mesh.position.x) < WORLD.SCREEN_W / 2 + 0.5) {
        const sx = THREE.MathUtils.clamp(p.mesh.position.x, -WORLD.SCREEN_W / 2 + 0.35, WORLD.SCREEN_W / 2 - 0.35);
        const sy = THREE.MathUtils.clamp(p.mesh.position.y, WORLD.SCREEN_Y - WORLD.SCREEN_H / 2 + 0.35, WORLD.SCREEN_Y + WORLD.SCREEN_H / 2 - 0.35);
        spawnTomatoSplat(sx, sy, WORLD.SCREEN_Z + 0.08);
        scene.remove(p.mesh);
        projectiles.splice(i, 1);
        continue;
      }

      // Popcorn Basket Hoop Detection (in Left Büfe Room!)
      if (p.kind === 'popcorn' && !p.scoredBasket && p.vel.y < 0) {
        const crossedY = prevY >= hoop.y - 0.15 && p.mesh.position.y <= hoop.y + 0.2;
        if (crossedY && Math.hypot(p.mesh.position.x - hoop.x, p.mesh.position.z - hoop.z) <= hoop.radius) {
          p.scoredBasket = true;
          spawnBurst(new THREE.Vector3(hoop.x, hoop.y, hoop.z), 0x2ee8a5, 16);
          audio.playBasketSwish();
          callbacks.onBasketScored && callbacks.onBasketScored(p.throwerId, p.throwerName);
        }
      }

      // Popcorn hitting player / NPC heads
      if (p.kind === 'popcorn' && !p.hitSomeone && headTargets && headTargets.length > 0) {
        for (const headObj of headTargets) {
          const tid = headObj.userData.hitTargetId;
          if (tid === p.throwerId) continue;
          headObj.getWorldPosition(tmpTargetPos);
          if (p.mesh.position.distanceTo(tmpTargetPos) < 0.38) {
            p.hitSomeone = true;
            spawnBurst(tmpTargetPos, 0xffe484, 8);
            audio.playPopcornHit();
            callbacks.onHeadHit && callbacks.onHeadHit(p.throwerId, p.throwerName, tid, headObj.userData.hitTargetName);
            p.vel.multiplyScalar(-0.35);
            p.vel.y = 1.6;
            break;
          }
        }
      }

      const fy = getFloorHeightAt(p.mesh.position.x, p.mesh.position.z) + 0.06;
      if (p.mesh.position.y < fy) {
        p.mesh.position.y = fy;
        p.vel.y = Math.abs(p.vel.y) * 0.42;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
        p.bounces++;
        if (p.kind === 'tomato') {
          audio.playTomatoSplat();
          spawnBurst(p.mesh.position, 0xe6352b, 8);
          scene.remove(p.mesh);
          projectiles.splice(i, 1);
          continue;
        }
      }

      if (p.life <= 0 || p.bounces > 5) {
        scene.remove(p.mesh);
        projectiles.splice(i, 1);
      }
    }

    for (let i = splatters.length - 1; i >= 0; i--) {
      const s = splatters[i];
      s.life -= dt;
      s.mesh.position.y -= dt * 0.025;
      if (s.life < 1.5) s.mat.opacity = Math.max(0, (s.life / 1.5) * 0.94);
      if (s.life <= 0) {
        scene.remove(s.mesh);
        s.mat.dispose();
        splatters.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (!pt.noGravity) pt.vel.y -= 9.5 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.mesh.rotation.x += dt * 5;
      pt.mesh.rotation.y += dt * 4;
      if (pt.life <= 0) {
        scene.remove(pt.mesh);
        particles.splice(i, 1);
      }
    }
  }

  return {
    setActiveSlot,
    getActiveSlot: () => activeSlot,
    getAmmo: () => popcornAmmo,
    refillPopcorn,
    setHoldingPrimary: (v) => { holdingPrimary = !!v; },
    isHoldingLaser: () => activeSlot === 2 && holdingPrimary,
    throwLocalPopcorn,
    eatLocalPopcorn,
    throwLocalTomato,
    spawnProjectile,
    setRemoteLaser,
    triggerScreenShower,
    setCinemaMode,
    setViewmodelSuppressed,
    update,
  };
}
