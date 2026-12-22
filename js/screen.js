import * as THREE from 'three';
import { WORLD } from './config.js';
import { createCinemaTitleCardCanvas } from './textures.js';

export function extractYouTubeId(raw) {
  if (!raw) return null;
  const str = raw.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(str)) return str;
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = str.match(re);
    if (m && m[1]) return m[1];
  }
  return null;
}

export async function fetchYouTubeTitle(videoId) {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&format=json`
    );
    if (res.ok) {
      const data = await res.json();
      if (data && data.title) return data.title;
    }
  } catch {
    // Graceful offline / CORS fallback
  }
  return `YouTube (${videoId})`;
}

export function createCinemaScreen(webglScene, cssLayerEl, videoElement, callbacks = {}) {
  const titleCard = createCinemaTitleCardCanvas();

  // 1. Idle Art Deco Screen Mesh ("KADİFE SİNEMA • SON SEANS • SALON 04")
  const screenGeo = new THREE.PlaneGeometry(WORLD.SCREEN_W, WORLD.SCREEN_H);
  const idleMat = new THREE.MeshBasicMaterial({ map: titleCard.texture });
  const idleMesh = new THREE.Mesh(screenGeo, idleMat);
  idleMesh.position.set(0, WORLD.SCREEN_Y, WORLD.SCREEN_Z);
  webglScene.add(idleMesh);

  // 2. WebRTC Screen Share Native 3D VideoTexture Mesh
  const videoTexture = new THREE.VideoTexture(videoElement);
  videoTexture.colorSpace = THREE.SRGBColorSpace;
  videoTexture.minFilter = THREE.LinearFilter;
  videoTexture.magFilter = THREE.LinearFilter;
  const shareMat = new THREE.MeshBasicMaterial({ map: videoTexture });
  const shareMesh = new THREE.Mesh(screenGeo, shareMat);
  shareMesh.position.set(0, WORLD.SCREEN_Y, WORLD.SCREEN_Z);
  shareMesh.visible = false;
  webglScene.add(shareMesh);

  // 3. Depth-Tested Transparent Cutout Mesh for YouTube CSS3D IFrame
  // Renders AFTER opaque seats/heads/curtains, punching alpha=0 ONLY where screen is unobstructed!
  const cutoutMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    opacity: 0,
    transparent: true,
    blending: THREE.NoBlending,
    side: THREE.FrontSide,
    depthTest: true,
    depthWrite: true,
  });
  const cutoutMesh = new THREE.Mesh(screenGeo, cutoutMat);
  cutoutMesh.position.set(0, WORLD.SCREEN_Y, WORLD.SCREEN_Z);
  cutoutMesh.renderOrder = -100;
  cutoutMesh.visible = false;
  webglScene.add(cutoutMesh);

  // Invisible raycast target for laser pointer & tomato splatters right on the screen plane
  const hitPlane = new THREE.Mesh(
    screenGeo,
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitPlane.position.set(0, WORLD.SCREEN_Y, WORLD.SCREEN_Z + 0.03);
  hitPlane.userData = { isScreenSurface: true };
  webglScene.add(hitPlane);

  // 4. Direct 3D-to-2D Projected YouTube Container (immune to Chromium OOPIF CSS3D perspective bugs!)
  const cssWrapper = document.createElement('div');
  cssWrapper.style.position = 'absolute';
  cssWrapper.style.left = '0px';
  cssWrapper.style.top = '0px';
  cssWrapper.style.width = '640px';
  cssWrapper.style.height = '360px';
  cssWrapper.style.background = '#000';
  cssWrapper.style.overflow = 'hidden';
  cssWrapper.style.visibility = 'hidden';
  cssWrapper.style.opacity = '0';
  cssWrapper.style.pointerEvents = 'none';

  const ytMount = document.createElement('div');
  ytMount.id = 'yt-player-mount';
  ytMount.style.width = '100%';
  ytMount.style.height = '100%';
  cssWrapper.appendChild(ytMount);
  cssLayerEl.appendChild(cssWrapper);

  // 4 world-space corners of the 3D cinema screen (TL, TR, BR, BL)
  const screenCorners = [
    new THREE.Vector3(-WORLD.SCREEN_W / 2, WORLD.SCREEN_Y + WORLD.SCREEN_H / 2, WORLD.SCREEN_Z),
    new THREE.Vector3( WORLD.SCREEN_W / 2, WORLD.SCREEN_Y + WORLD.SCREEN_H / 2, WORLD.SCREEN_Z),
    new THREE.Vector3( WORLD.SCREEN_W / 2, WORLD.SCREEN_Y - WORLD.SCREEN_H / 2, WORLD.SCREEN_Z),
    new THREE.Vector3(-WORLD.SCREEN_W / 2, WORLD.SCREEN_Y - WORLD.SCREEN_H / 2, WORLD.SCREEN_Z),
  ];
  const tmpCamSpace = new THREE.Vector3();
  const tmpProj = new THREE.Vector3();
  let lastBoxKey = '';

  // Synchronized Playback State
  const state = {
    mode: 'idle', // 'idle' | 'youtube' | 'screenshare'
    videoId: null,
    title: '',
    isPlaying: false,
    playbackTime: 0,
    updatedAt: Date.now(),
    queue: [],
    sharerName: '',
    sharerId: null,
  };

  let ytPlayer = null;
  let ytInitializing = false;
  let ytReady = false;
  let pendingLoad = null;
  let localVolume = 70;
  let suppressYTStateEvent = false;

  function initYouTubePlayer() {
    if (ytReady || ytInitializing) return;
    if (!window.YT || !window.YT.Player) return;
    // Do NOT initialize until a real valid videoId has been requested!
    if (!pendingLoad || !pendingLoad.videoId) return;

    // Wait until CSS3DRenderer has attached cssWrapper -> ytMount into document DOM!
    if (!ytMount.isConnected) {
      requestAnimationFrame(initYouTubePlayer);
      return;
    }

    ytInitializing = true;
    const initialLoad = pendingLoad;
    const playerVars = {
      autoplay: initialLoad.isPlaying ? 1 : 0,
      start: Math.max(0, Math.floor(initialLoad.time || 0)),
      controls: 0,
      disablekb: 1,
      modestbranding: 1,
      rel: 0,
      playsinline: 1,
      iv_load_policy: 3,
      fs: 0,
      enablejsapi: 1,
    };
    if (window.location.protocol.startsWith('http')) {
      playerVars.origin = window.location.origin;
    }

    try {
      ytPlayer = new window.YT.Player(ytMount, {
        width: '100%',
        height: '100%',
        videoId: initialLoad.videoId,
        playerVars,
        events: {
          onReady: () => {
            ytReady = true;
            ytInitializing = false;
            try {
              const iframe = ytPlayer.getIframe && ytPlayer.getIframe();
              if (iframe) {
                iframe.style.width = '100%';
                iframe.style.height = '100%';
                iframe.style.border = '0';
              }
              ytPlayer.setVolume(localVolume);
            } catch {}
            if (pendingLoad) {
              const p = pendingLoad;
              pendingLoad = null;
              applyYouTubeToPlayer(p.videoId, p.time, p.isPlaying);
            }
          },
          onStateChange: (ev) => {
            if (suppressYTStateEvent) return;
            if (ev.data === window.YT.PlayerState.ENDED && state.mode === 'youtube') {
              const endedTitle = state.title || state.videoId;
              callbacks.onVideoEnded && callbacks.onVideoEnded(endedTitle);
            }
          },
          onError: () => {
            callbacks.onToast && callbacks.onToast('Bu YouTube videosu gömülmeye kapalı olabilir, başka bir video dene!', 'default');
          },
        },
      });
    } catch (err) {
      ytInitializing = false;
      console.warn('YT.Player init failed:', err);
    }
  }

  // Hook global YouTube API callback
  const prevCallback = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => {
    if (typeof prevCallback === 'function') prevCallback();
    initYouTubePlayer();
  };
  if (window.YT && window.YT.Player) {
    initYouTubePlayer();
  }

  function applyYouTubeToPlayer(videoId, startSeconds, shouldPlay) {
    if (!ytReady || !ytPlayer) {
      pendingLoad = { videoId, time: startSeconds, isPlaying: shouldPlay };
      initYouTubePlayer();
      return;
    }
    suppressYTStateEvent = true;
    setTimeout(() => { suppressYTStateEvent = false; }, 900);

    try {
      const currentId = ytPlayer.getVideoData && ytPlayer.getVideoData().video_id;
      if (currentId !== videoId) {
        ytPlayer.loadVideoById({ videoId, startSeconds: Math.max(0, startSeconds || 0) });
      } else {
        const cur = ytPlayer.getCurrentTime ? ytPlayer.getCurrentTime() : 0;
        if (Math.abs(cur - startSeconds) > 1.8) {
          ytPlayer.seekTo(Math.max(0, startSeconds), true);
        }
      }
      ytPlayer.setVolume(localVolume);
      if (shouldPlay) {
        ytPlayer.playVideo();
        setTimeout(() => {
          if (state.mode === 'youtube' && state.isPlaying && ytPlayer && ytPlayer.getPlayerState) {
            const ps = ytPlayer.getPlayerState();
            if (ps === -1 || ps === 5) {
              callbacks.onAutoplayBlocked && callbacks.onAutoplayBlocked();
            }
          }
        }, 1800);
      } else {
        ytPlayer.pauseVideo();
      }
    } catch (err) {
      console.warn('YT control error:', err);
    }
  }

  function updateVisualMode() {
    idleMesh.visible = state.mode === 'idle';
    shareMesh.visible = state.mode === 'screenshare';
    cutoutMesh.visible = state.mode === 'youtube';
    if (state.mode !== 'youtube') {
      cssWrapper.style.visibility = 'hidden';
      cssWrapper.style.opacity = '0';
      lastBoxKey = '';
    }
    callbacks.onStateChanged && callbacks.onStateChanged(getSyncState());
  }

  // Project the 4 3D corners of the cinema screen into exact 2D viewport coordinates every frame
  function updateProjection(camera) {
    if (state.mode !== 'youtube') return;

    // Hide when player is out in the foyer behind the dividing wall
    if (camera.position.z > WORLD.DOOR_Z + 0.6) {
      if (cssWrapper.style.visibility !== 'hidden') {
        cssWrapper.style.visibility = 'hidden';
        cssWrapper.style.opacity = '0';
      }
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pts = [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    for (let i = 0; i < 4; i++) {
      tmpCamSpace.copy(screenCorners[i]).applyMatrix4(camera.matrixWorldInverse);
      // If any corner is behind the camera plane, screen isn't cleanly facing us
      if (tmpCamSpace.z > -0.25) {
        if (cssWrapper.style.visibility !== 'hidden') {
          cssWrapper.style.visibility = 'hidden';
          cssWrapper.style.opacity = '0';
        }
        return;
      }
      tmpProj.copy(screenCorners[i]).project(camera);
      const sx = (tmpProj.x * 0.5 + 0.5) * vw;
      const sy = (-tmpProj.y * 0.5 + 0.5) * vh;
      pts.push({ x: sx, y: sy });
      if (sx < minX) minX = sx;
      if (sy < minY) minY = sy;
      if (sx > maxX) maxX = sx;
      if (sy > maxY) maxY = sy;
    }

    const left = Math.round(minX);
    const top = Math.round(minY);
    const width = Math.max(1, Math.round(maxX - minX));
    const height = Math.max(1, Math.round(maxY - minY));

    if (width < 8 || height < 8 || maxX < 0 || minX > vw || maxY < 0 || minY > vh) {
      if (cssWrapper.style.visibility !== 'hidden') {
        cssWrapper.style.visibility = 'hidden';
        cssWrapper.style.opacity = '0';
      }
      return;
    }

    // Exact 4-corner polygon clip-path inside the bounding box for angled viewing
    const poly = pts
      .map((p) => `${(((p.x - left) / width) * 100).toFixed(2)}% ${(((p.y - top) / height) * 100).toFixed(2)}%`)
      .join(', ');
    const key = `${left},${top},${width},${height}|${poly}`;

    if (key !== lastBoxKey) {
      lastBoxKey = key;
      cssWrapper.style.left = `${left}px`;
      cssWrapper.style.top = `${top}px`;
      cssWrapper.style.width = `${width}px`;
      cssWrapper.style.height = `${height}px`;
      cssWrapper.style.clipPath = `polygon(${poly})`;
    }
    if (cssWrapper.style.visibility !== 'visible') {
      cssWrapper.style.visibility = 'visible';
      cssWrapper.style.opacity = '1';
    }
  }

  function getEstimatedTime() {
    if (state.mode !== 'youtube') return 0;
    if (ytReady && ytPlayer && ytPlayer.getCurrentTime) {
      const t = ytPlayer.getCurrentTime();
      if (Number.isFinite(t)) return t;
    }
    const elapsed = state.isPlaying ? (Date.now() - state.updatedAt) / 1000 : 0;
    return Math.max(0, state.playbackTime + elapsed);
  }

  function getDuration() {
    if (state.mode === 'youtube' && ytReady && ytPlayer && ytPlayer.getDuration) {
      const d = ytPlayer.getDuration();
      if (Number.isFinite(d) && d > 0) return d;
    }
    return 0;
  }

  function getSyncState() {
    return {
      mode: state.mode,
      videoId: state.videoId,
      title: state.title,
      isPlaying: state.isPlaying,
      playbackTime: getEstimatedTime(),
      updatedAt: Date.now(),
      queue: state.queue.slice(),
      sharerName: state.sharerName,
      sharerId: state.sharerId,
    };
  }

  function applySyncState(incoming) {
    if (!incoming) return;
    state.mode = incoming.mode || 'idle';
    state.videoId = incoming.videoId || null;
    state.title = incoming.title || '';
    state.isPlaying = !!incoming.isPlaying;
    state.playbackTime = incoming.playbackTime || 0;
    state.updatedAt = incoming.updatedAt || Date.now();
    if (Array.isArray(incoming.queue)) {
      state.queue = incoming.queue.slice();
    }
    state.sharerName = incoming.sharerName || '';
    state.sharerId = incoming.sharerId || null;

    if (state.mode === 'youtube' && state.videoId) {
      const targetTime = state.playbackTime + (state.isPlaying ? Math.max(0, (Date.now() - state.updatedAt) / 1000) : 0);
      applyYouTubeToPlayer(state.videoId, targetTime, state.isPlaying);
    } else if (ytReady && ytPlayer && ytPlayer.stopVideo) {
      try { ytPlayer.stopVideo(); } catch {}
    }

    updateVisualMode();
  }

  function playYouTube(videoId, title = '') {
    state.mode = 'youtube';
    state.videoId = videoId;
    state.title = title || `YouTube (${videoId})`;
    state.isPlaying = true;
    state.playbackTime = 0;
    state.updatedAt = Date.now();
    applyYouTubeToPlayer(videoId, 0, true);
    updateVisualMode();
    return getSyncState();
  }

  function togglePlayPause() {
    if (state.mode !== 'youtube' || !state.videoId) return null;
    state.playbackTime = getEstimatedTime();
    state.isPlaying = !state.isPlaying;
    state.updatedAt = Date.now();
    applyYouTubeToPlayer(state.videoId, state.playbackTime, state.isPlaying);
    updateVisualMode();
    return getSyncState();
  }

  function seekTo(seconds) {
    if (state.mode !== 'youtube' || !state.videoId) return null;
    state.playbackTime = Math.max(0, seconds);
    state.updatedAt = Date.now();
    applyYouTubeToPlayer(state.videoId, state.playbackTime, state.isPlaying);
    updateVisualMode();
    return getSyncState();
  }

  function stopPlayback() {
    state.mode = 'idle';
    state.videoId = null;
    state.title = '';
    state.isPlaying = false;
    state.playbackTime = 0;
    state.sharerName = '';
    state.sharerId = null;
    if (ytReady && ytPlayer && ytPlayer.stopVideo) {
      try { ytPlayer.stopVideo(); } catch {}
    }
    if (videoElement.srcObject) {
      videoElement.srcObject = null;
    }
    updateVisualMode();
    return getSyncState();
  }

  function enqueue(item) {
    state.queue.push(item);
    // If screen is idle, start playing right away!
    if (state.mode === 'idle') {
      const next = state.queue.shift();
      return playYouTube(next.id, next.title);
    }
    callbacks.onStateChanged && callbacks.onStateChanged(getSyncState());
    return getSyncState();
  }

  function removeFromQueue(index) {
    if (index >= 0 && index < state.queue.length) {
      state.queue.splice(index, 1);
      callbacks.onStateChanged && callbacks.onStateChanged(getSyncState());
    }
    return getSyncState();
  }

  function playNextInQueue() {
    if (state.queue.length === 0) {
      return stopPlayback();
    }
    const next = state.queue.shift();
    return playYouTube(next.id, next.title);
  }

  function attachScreenShareStream(stream, sharerName, sharerId, isLocal) {
    if (ytReady && ytPlayer && ytPlayer.stopVideo) {
      try { ytPlayer.stopVideo(); } catch {}
    }
    videoElement.srcObject = stream;
    videoElement.muted = !!isLocal; // Prevent local audio echo for sharer
    videoElement.volume = localVolume / 100;
    videoElement.play().catch(() => {
      callbacks.onAutoplayBlocked && callbacks.onAutoplayBlocked();
    });

    state.mode = 'screenshare';
    state.videoId = null;
    state.title = `${sharerName} — Canlı Ekran`;
    state.isPlaying = true;
    state.sharerName = sharerName;
    state.sharerId = sharerId;
    updateVisualMode();
    return getSyncState();
  }

  function setVolume(vol) {
    localVolume = Math.max(0, Math.min(100, vol));
    if (ytReady && ytPlayer && ytPlayer.setVolume) {
      try { ytPlayer.setVolume(localVolume); } catch {}
    }
    videoElement.volume = localVolume / 100;
  }

  function unlockAudio() {
    if (state.mode === 'youtube' && ytReady && ytPlayer) {
      try {
        ytPlayer.unMute();
        ytPlayer.setVolume(localVolume);
        if (state.isPlaying) ytPlayer.playVideo();
      } catch {}
    } else if (state.mode === 'screenshare') {
      videoElement.play().catch(() => {});
    }
  }

  function showRatingBannerOnScreen(title, avgStars, voteCount) {
    titleCard.redraw({
      topLine: 'SALON 04 SEANS SONUCU',
      mainTitle: `★ ${avgStars.toFixed(1)} / 5`,
      bottomLine: `${voteCount} OY • ${title.slice(0, 22).toUpperCase()}`,
      subNote: 'Yeni video açmak için M tuşuna bas!',
    });
    setTimeout(() => {
      if (state.mode === 'idle') titleCard.redraw();
    }, 14000);
  }

  function isMovieActive() {
    return (state.mode === 'youtube' && state.isPlaying) || state.mode === 'screenshare';
  }

  return {
    hitPlane,
    getSyncState,
    applySyncState,
    playYouTube,
    togglePlayPause,
    seekTo,
    stopPlayback,
    enqueue,
    removeFromQueue,
    playNextInQueue,
    attachScreenShareStream,
    setVolume,
    unlockAudio,
    getEstimatedTime,
    getDuration,
    isMovieActive,
    showRatingBannerOnScreen,
    updateProjection,
  };
}
