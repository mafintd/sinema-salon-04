import * as THREE from 'three';
import { WORLD, getFloorHeightAt } from './config.js';

export function createPlayerController(camera, domElement, world, callbacks) {
  const pos = new THREE.Vector3(WORLD.SPAWN.x, 0, WORLD.SPAWN.z);
  let yaw = WORLD.SPAWN.yaw;   // 0 = looking along -Z toward Salon 04 screen
  let pitch = -0.04;
  let targetFov = camera.fov || 72;

  const keys = new Set();
  let isLocked = false;
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;

  let seatedSeat = null;
  let cinemaMode = false;
  let bobTimer = 0;
  let stepAccum = 0;
  let lastZone = 'foyer'; // 'foyer' | 'hall'

  const raycaster = new THREE.Raycaster();
  raycaster.far = 3.9;
  const centerNDC = new THREE.Vector2(0, 0);
  let currentInteract = null;

  // Input listeners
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
        // Request pointer lock on canvas click, also allow drag fallback
        domElement.requestPointerLock && domElement.requestPointerLock();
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
      // Natural human neck turn while seated (look left/right at friends!)
      yaw = THREE.MathUtils.clamp(yaw, -1.95, 1.95);
      pitch = THREE.MathUtils.clamp(pitch, -0.58, 0.92);
    } else {
      pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.35);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (isInputBlocked()) return;
    const code = e.code;
    keys.add(code);

    if (code === 'KeyE') {
      if (currentInteract) {
        handleInteract(currentInteract);
      } else if (seatedSeat) {
        standUp();
      }
    } else if (code === 'Space' && seatedSeat) {
      e.preventDefault();
      standUp();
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
    } else {
      callbacks.onInteractObject && callbacks.onInteractObject(hitData);
    }
  }

  function sitInSeat(seat) {
    if (seatedSeat) {
      seatedSeat.occupiedBy = null;
    }
    seatedSeat = seat;
    seat.occupiedBy = 'local';
    pos.set(seat.x, seat.y, seat.z - 0.04);
    // Aim gently toward the screen center
    const dx = 0 - pos.x;
    const dz = WORLD.SCREEN_Z - pos.z;
    yaw = Math.atan2(-dx, -dz);
    const dist = Math.hypot(dx, dz);
    const dy = WORLD.SCREEN_Y - (seat.y + WORLD.SEAT_EYE_OFFSET);
    pitch = Math.atan2(dy, dist);
    callbacks.onSeatChange && callbacks.onSeatChange(seat);
  }

  function standUp() {
    if (!seatedSeat) return;
    const prev = seatedSeat;
    if (prev.occupiedBy === 'local') prev.occupiedBy = null;
    seatedSeat = null;
    if (cinemaMode) setCinemaMode(false);
    // Step slightly forward into the row walkway so player doesn't get stuck inside backrest
    pos.set(prev.x, prev.y, prev.z - 0.65);
    callbacks.onSeatChange && callbacks.onSeatChange(null);
  }

  function setCinemaMode(val) {
    if (!seatedSeat && val) return;
    cinemaMode = !!val;
    const baseFov = (window.innerWidth / Math.max(1, window.innerHeight)) < 1.35 ? 82 : 72;
    targetFov = cinemaMode ? 48 : baseFov;
    if (cinemaMode && seatedSeat) {
      // Aim cleanly at screen center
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
    // Outer boundary clamp
    let x = THREE.MathUtils.clamp(nx, -WORLD.HALL_HALF_W + r + 0.15, WORLD.HALL_HALF_W - r - 0.15);
    let z = THREE.MathUtils.clamp(nz, -8.85, WORLD.FOYER_Z_MAX - r - 0.15);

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
          // Inside box: push out along smallest overlap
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
    let moving = false;

    if (!seatedSeat && !blocked) {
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
        // Forward is (-sinY, -cosY), Right is (cosY, -sinY)
        const vx = (-sinY * forward + cosY * right) * speed;
        const vz = (-cosY * forward - sinY * right) * speed;

        const next = resolveCollisions(pos.x + vx * dt, pos.z + vz * dt);
        pos.x = next.x;
        pos.z = next.z;

        bobTimer += dt * (speed > 5 ? 11.5 : 8.5);
        stepAccum += dt * (speed > 5 ? 2.4 : 1.75);
        if (stepAccum >= 1) {
          stepAccum = 0;
          callbacks.onFootstep && callbacks.onFootstep();
        }
      }
    }

    // Smooth floor height tracking
    const targetFloorY = seatedSeat ? seatedSeat.y : getFloorHeightAt(pos.x, pos.z);
    pos.y += (targetFloorY - pos.y) * Math.min(1, dt * 14);

    // Door transition sound cue
    const zone = pos.z < WORLD.DOOR_Z ? 'hall' : 'foyer';
    if (zone !== lastZone) {
      lastZone = zone;
      callbacks.onZoneChange && callbacks.onZoneChange(zone);
    }

    // Camera position & orientation
    const eyeOffset = seatedSeat ? WORLD.SEAT_EYE_OFFSET : WORLD.EYE_HEIGHT;
    const bobOffset = moving ? Math.sin(bobTimer) * 0.038 : 0;
    camera.position.set(pos.x, pos.y + eyeOffset + bobOffset, pos.z);

    // Smooth Cinema Mode camera aim & FOV
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.5);
      camera.updateProjectionMatrix();
    }

    const euler = new THREE.Euler(pitch, yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    // Contextual interactable raycast
    if (!blocked) {
      raycaster.setFromCamera(centerNDC, camera);
      const hits = raycaster.intersectObjects(world.interactables, false);
      let found = null;
      if (hits.length > 0) {
        const data = hits[0].object.userData;
        // Don't prompt to sit in the seat you're already sitting in
        if (!(data.interactType === 'seat' && seatedSeat && data.seat.id === seatedSeat.id)) {
          found = data;
        }
      }
      if (found !== currentInteract) {
        currentInteract = found;
        callbacks.onInteractHover && callbacks.onInteractHover(found, seatedSeat);
      }
    }

    return {
      x: pos.x,
      y: pos.y,
      z: pos.z,
      yaw,
      pitch,
      moving,
      seatedSeatId: seatedSeat ? seatedSeat.id : null,
      cinemaMode,
      isLocked,
    };
  }

  function releaseLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    keys.clear();
  }

  return {
    update,
    sitInSeat,
    standUp,
    toggleCinemaMode,
    setCinemaMode,
    releaseLock,
    getPosition: () => pos,
    getSeatedSeat: () => seatedSeat,
    isCinemaMode: () => cinemaMode,
    isPointerLocked: () => isLocked,
  };
}
