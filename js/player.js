import * as THREE from 'three';
import { WORLD, getFloorHeightAt } from './config.js';

export function createPlayerController(camera, domElement, world, callbacks) {
  const pos = new THREE.Vector3(WORLD.SPAWN.x, 0, WORLD.SPAWN.z);
  let yaw = WORLD.SPAWN.yaw;
  let pitch = -0.05;
  let targetFov = camera.fov || 72;

  const keys = new Set();
  let isLocked = false;
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;

  let seatedSeat = null;     // Cinema hall seat
  let seatedUnoSeat = null;  // UNO card table seat
  let cinemaMode = false;

  // Jump physics
  let velY = 0;
  let isGrounded = true;

  let bobTimer = 0;
  let stepAccum = 0;
  let lastZone = 'hall'; // 'hall' | 'bufe' | 'uno'

  const raycaster = new THREE.Raycaster();
  raycaster.far = 4.2;
  const centerNDC = new THREE.Vector2(0, 0);
  let currentInteract = null;

  function isInputBlocked() {
    return callbacks.isModalOpen && callbacks.isModalOpen();
  }

  document.addEventListener('pointerlockchange', () => {
    isLocked = document.pointerLockElement === domElement;
    callbacks.onLockChange && callbacks.onLockChange(isLocked);
  });

  domElement.addEventListener('mousedown', (e) => {
    if (isInputBlocked()) return;
    if (!isLocked) {
      if (e.button === 0) {
        // When seated at UNO table, keep cursor unlocked for clicking cards; allow right/drag look!
        if (!seatedUnoSeat && domElement.requestPointerLock) {
          try {
            const p = domElement.requestPointerLock();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch {}
        }
        isDragging = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      }
      return;
    }
    if (e.button === 0) callbacks.onPrimaryDown && callbacks.onPrimaryDown();
    if (e.button === 2) callbacks.onSecondaryDown && callbacks.onSecondaryDown();
  });

  window.addEventListener('mouseup', (e) => {
    isDragging = false;
    if (e.button === 0) callbacks.onPrimaryUp && callbacks.onPrimaryUp();
  });

  domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('mousemove', (e) => {
    if (isInputBlocked()) return;
    let dx = 0;
    let dy = 0;
    if (isLocked) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else if (isDragging) {
      dx = e.clientX - lastMouseX;
      dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    } else {
      return;
    }

    const sens = cinemaMode ? 0.0014 : 0.0022;
    yaw -= dx * sens;
    pitch -= dy * sens;

    if (seatedSeat) {
      yaw = THREE.MathUtils.clamp(yaw, -1.95, 1.95);
      pitch = THREE.MathUtils.clamp(pitch, -0.58, 0.92);
    } else if (seatedUnoSeat) {
      const baseYaw = seatedUnoSeat.yaw;
      let diff = yaw - baseYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      diff = THREE.MathUtils.clamp(diff, -1.65, 1.65);
      yaw = baseYaw + diff;
      pitch = THREE.MathUtils.clamp(pitch, -0.85, 0.55);
    } else {
      pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.35);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (isInputBlocked()) return;
    const code = e.code;
    keys.add(code);

    if (code === 'KeyE') {
      if (currentInteract && !seatedUnoSeat) {
        handleInteract(currentInteract);
      } else if (seatedSeat || seatedUnoSeat) {
        standUp();
      }
    } else if (code === 'Space') {
      e.preventDefault();
      if (seatedSeat || seatedUnoSeat) {
        standUp();
      } else if (isGrounded) {
        velY = WORLD.JUMP_VELOCITY;
        isGrounded = false;
        callbacks.onJump && callbacks.onJump();
      }
    } else if (code === 'KeyC' && seatedSeat) {
      toggleCinemaMode();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  function handleInteract(hitData) {
    if (hitData.interactType === 'seat') {
      const seat = hitData.seat;
      if (seat.occupiedBy && seat.occupiedBy !== 'local') {
        callbacks.onToast && callbacks.onToast(`Koltuk ${seat.id} şu an dolu!`, 'default');
        return;
      }
      sitInSeat(seat);
    } else if (hitData.interactType === 'uno_seat') {
      const us = hitData.unoSeat;
      if (us.occupiedBy && us.occupiedBy !== 'local') {
        callbacks.onToast && callbacks.onToast(`UNO sandalyesi ${us.id} dolu!`, 'default');
        return;
      }
      sitInUnoSeat(us);
    } else {
      callbacks.onInteractObject && callbacks.onInteractObject(hitData);
    }
  }

  function sitInSeat(seat) {
    if (seatedSeat) seatedSeat.occupiedBy = null;
    if (seatedUnoSeat) {
      seatedUnoSeat.occupiedBy = null;
      seatedUnoSeat = null;
      callbacks.onUnoSeatChange && callbacks.onUnoSeatChange(null);
    }
    seatedSeat = seat;
    seat.occupiedBy = 'local';
    velY = 0;
    isGrounded = true;
    pos.set(seat.x, seat.y, seat.z - 0.04);
    const dx = 0 - pos.x;
    const dz = WORLD.SCREEN_Z - pos.z;
    yaw = Math.atan2(-dx, -dz);
    const dist = Math.hypot(dx, dz);
    const dy = WORLD.SCREEN_Y - (seat.y + WORLD.SEAT_EYE_OFFSET);
    pitch = Math.atan2(dy, dist);
    callbacks.onSeatChange && callbacks.onSeatChange(seat);
  }

  function sitInUnoSeat(unoSeat) {
    if (seatedSeat) {
      seatedSeat.occupiedBy = null;
      seatedSeat = null;
      callbacks.onSeatChange && callbacks.onSeatChange(null);
    }
    if (seatedUnoSeat) seatedUnoSeat.occupiedBy = null;
    seatedUnoSeat = unoSeat;
    unoSeat.occupiedBy = 'local';
    velY = 0;
    isGrounded = true;
    pos.set(unoSeat.x, unoSeat.y, unoSeat.z);
    yaw = unoSeat.yaw;
    pitch = -0.52;
    releaseLock(); // Free cursor immediately to play UNO cards!
    callbacks.onUnoSeatChange && callbacks.onUnoSeatChange(unoSeat);
  }

  function standUp() {
    if (seatedUnoSeat) {
      const prev = seatedUnoSeat;
      if (prev.occupiedBy === 'local') prev.occupiedBy = null;
      seatedUnoSeat = null;
      pos.set(prev.standX, prev.y, prev.standZ);
      callbacks.onUnoSeatChange && callbacks.onUnoSeatChange(null);
      return;
    }
    if (!seatedSeat) return;
    const prev = seatedSeat;
    if (prev.occupiedBy === 'local') prev.occupiedBy = null;
    seatedSeat = null;
    if (cinemaMode) setCinemaMode(false);
    pos.set(prev.x, prev.y, prev.z - 0.65);
    callbacks.onSeatChange && callbacks.onSeatChange(null);
  }

  function setCinemaMode(val) {
    if (!seatedSeat && val) return;
    cinemaMode = !!val;
    const baseFov = (window.innerWidth / Math.max(1, window.innerHeight)) < 1.35 ? 82 : 72;
    targetFov = cinemaMode ? 48 : baseFov;
    if (cinemaMode && seatedSeat) {
      const dx = 0 - pos.x;
      const dz = WORLD.SCREEN_Z - pos.z;
      yaw = Math.atan2(-dx, -dz);
      const dist = Math.hypot(dx, dz);
      const dy = WORLD.SCREEN_Y - (seatedSeat.y + WORLD.SEAT_EYE_OFFSET);
      pitch = Math.atan2(dy, dist);
    }
    callbacks.onCinemaModeChange && callbacks.onCinemaModeChange(cinemaMode);
  }

  function toggleCinemaMode() {
    setCinemaMode(!cinemaMode);
  }

  function resolveCollisions(nx, nz) {
    const r = WORLD.PLAYER_RADIUS;
    const maxWorldX = WORLD.HALL_HALF_W + WORLD.SIDE_ROOM_DEPTH - r - 0.15;
    let x = THREE.MathUtils.clamp(nx, -maxWorldX, maxWorldX);
    let z = THREE.MathUtils.clamp(nz, -10.85, WORLD.HALL_Z_MAX - r - 0.15);

    for (const box of world.colliders) {
      const closestX = THREE.MathUtils.clamp(x, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(z, box.minZ, box.maxZ);
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = r - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          const penL = Math.abs(x - box.minX);
          const penR = Math.abs(box.maxX - x);
          const penT = Math.abs(z - box.minZ);
          const penB = Math.abs(box.maxZ - z);
          const m = Math.min(penL, penR, penT, penB);
          if (m === penL) x = box.minX - r;
          else if (m === penR) x = box.maxX + r;
          else if (m === penT) z = box.minZ - r;
          else z = box.maxZ + r;
        }
      }
    }
    return { x, z };
  }

  function update(dt) {
    const blocked = isInputBlocked();
    const isSeated = !!(seatedSeat || seatedUnoSeat);
    let moving = false;

    if (!isSeated && !blocked) {
      let forward = 0;
      let right = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) forward += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) forward -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) right += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) right -= 1;

      if (forward !== 0 || right !== 0) {
        moving = true;
        const len = Math.hypot(forward, right);
        forward /= len;
        right /= len;

        const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? WORLD.SPRINT_SPEED : WORLD.WALK_SPEED;
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        const vx = (-sinY * forward + cosY * right) * speed;
        const vz = (-cosY * forward - sinY * right) * speed;

        const next = resolveCollisions(pos.x + vx * dt, pos.z + vz * dt);
        pos.x = next.x;
        pos.z = next.z;

        if (isGrounded) {
          bobTimer += dt * (speed > 5 ? 11.5 : 8.5);
          stepAccum += dt * (speed > 5 ? 2.4 : 1.75);
          if (stepAccum >= 1) {
            stepAccum = 0;
            callbacks.onFootstep && callbacks.onFootstep();
          }
        }
      }
    }

    // Floor tracking + vertical Jump physics
    const targetFloorY = seatedSeat
      ? seatedSeat.y
      : seatedUnoSeat
        ? seatedUnoSeat.y
        : getFloorHeightAt(pos.x, pos.z);

    if (isSeated) {
      pos.y += (targetFloorY - pos.y) * Math.min(1, dt * 14);
      velY = 0;
      isGrounded = true;
    } else if (!isGrounded) {
      velY += WORLD.GRAVITY * dt;
      pos.y += velY * dt;
      if (pos.y <= targetFloorY) {
        pos.y = targetFloorY;
        velY = 0;
        isGrounded = true;
      }
    } else {
      pos.y += (targetFloorY - pos.y) * Math.min(1, dt * 14);
    }

    // Zone change notifications (Salon 04 <-> Left Büfe <-> Right UNO)
    const zone = pos.x < -WORLD.HALL_HALF_W ? 'bufe' : pos.x > WORLD.HALL_HALF_W ? 'uno' : 'hall';
    if (zone !== lastZone) {
      lastZone = zone;
      callbacks.onZoneChange && callbacks.onZoneChange(zone);
    }

    const eyeOffset = seatedUnoSeat ? 1.34 : isSeated ? WORLD.SEAT_EYE_OFFSET : WORLD.EYE_HEIGHT;
    const bobOffset = moving && isGrounded ? Math.sin(bobTimer) * 0.038 : 0;
    camera.position.set(pos.x, pos.y + eyeOffset + bobOffset, pos.z);

    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.5);
      camera.updateProjectionMatrix();
    }

    camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));

    // Contextual interactable raycast
    if (!blocked && !seatedUnoSeat) {
      raycaster.setFromCamera(centerNDC, camera);
      const hits = raycaster.intersectObjects(world.interactables, false);
      let found = null;
      if (hits.length > 0) {
        const data = hits[0].object.userData;
        if (!(data.interactType === 'seat' && seatedSeat && data.seat.id === seatedSeat.id)) {
          found = data;
        }
      }
      if (found !== currentInteract) {
        currentInteract = found;
        callbacks.onInteractHover && callbacks.onInteractHover(found, seatedSeat);
      }
    } else if (currentInteract) {
      currentInteract = null;
      callbacks.onInteractHover && callbacks.onInteractHover(null, seatedSeat);
    }

    return {
      x: pos.x,
      y: pos.y,
      z: pos.z,
      yaw,
      pitch,
      moving,
      inAir: !isGrounded,
      seatedSeatId: seatedSeat ? seatedSeat.id : null,
      seatedUnoSeatId: seatedUnoSeat ? seatedUnoSeat.id : null,
      cinemaMode,
      isLocked,
    };
  }

  function releaseLock() {
    if (document.pointerLockElement) document.exitPointerLock();
    keys.clear();
  }

  return {
    update,
    sitInSeat,
    sitInUnoSeat,
    standUp,
    toggleCinemaMode,
    setCinemaMode,
    releaseLock,
    getPosition: () => pos,
    getSeatedSeat: () => seatedSeat,
    getSeatedUnoSeat: () => seatedUnoSeat,
    isCinemaMode: () => cinemaMode,
    isPointerLocked: () => isLocked,
  };
}
