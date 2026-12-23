import { AVATAR_OPTIONS, randomRoomCode, sanitizeRoomCode } from './config.js';
import { drawAvatarPreview2D } from './avatars.js';

const STORAGE_KEY = 'kadife_sinema_profile_v1';

export function createUIManager(callbacks) {
  // Load saved profile or defaults
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {}

  const profile = {
    name: saved.name || '',
    hairStyle: saved.hairStyle || AVATAR_OPTIONS.hairStyles[0].id,
    hairColor: saved.hairColor || AVATAR_OPTIONS.hairColors[0],
    skinColor: saved.skinColor || AVATAR_OPTIONS.skinColors[1],
    shirtColor: saved.shirtColor || AVATAR_OPTIONS.shirtColors[0],
  };

  let selectedMode = 'host';
  let activeModalId = 'lobby-overlay';
  let chatOpen = false;
  let subtitleTimer = null;

  // Lobby DOM refs
  const lobbyOverlay = document.getElementById('lobby-overlay');
  const previewCanvas = document.getElementById('avatar-preview-canvas');
  const previewName = document.getElementById('avatar-preview-name');
  const inputNick = document.getElementById('input-nickname');
  const hairStylePicker = document.getElementById('hair-style-picker');
  const hairColorPicker = document.getElementById('hair-color-picker');
  const skinColorPicker = document.getElementById('skin-color-picker');
  const shirtColorPicker = document.getElementById('shirt-color-picker');
  const modeTabs = document.querySelectorAll('.mode-tab');
  const inputHostCode = document.getElementById('input-host-code');
  const inputJoinCode = document.getElementById('input-join-code');
  const btnRandomCode = document.getElementById('btn-random-code');
  const lobbyStatus = document.getElementById('lobby-status');
  const btnEnter = document.getElementById('btn-enter-cinema');
  const chkHostNpcs = document.getElementById('chk-initial-npcs');
  const chkSoloNpcs = document.getElementById('chk-solo-npcs');

  // HUD DOM refs
  const hud = document.getElementById('hud');
  const connDot = document.getElementById('conn-dot');
  const roomLabel = document.getElementById('hud-room-label');
  const playerCountEl = document.getElementById('hud-player-count');
  const npText = document.getElementById('np-text');
  const crosshair = document.getElementById('crosshair');
  const interactPrompt = document.getElementById('interact-prompt');
  const interactText = document.getElementById('interact-text');
  const pointerHint = document.getElementById('pointer-hint');
  const btnCinemaMode = document.getElementById('btn-cinema-mode');
  const btnAudioUnlock = document.getElementById('btn-audio-unlock');
  const popcornCountEl = document.getElementById('popcorn-count');

  // Chat & Subtitle refs
  const chatMessages = document.getElementById('chat-messages');
  const chatInputWrap = document.getElementById('chat-input-wrap');
  const chatInput = document.getElementById('chat-input');
  const subtitleBar = document.getElementById('subtitle-bar');
  const subtitleSender = document.getElementById('subtitle-sender');
  const subtitleText = document.getElementById('subtitle-text');
  const toastStack = document.getElementById('toast-stack');

  // Remote Modal refs
  const inputYtUrl = document.getElementById('input-yt-url');
  const btnYtPlayNow = document.getElementById('btn-yt-play-now');
  const btnYtEnqueue = document.getElementById('btn-yt-enqueue');
  const btnPlayPause = document.getElementById('btn-play-pause');
  const btnNextQueue = document.getElementById('btn-next-queue');
  const btnStopVideo = document.getElementById('btn-stop-video');
  const btnOpenRating = document.getElementById('btn-open-rating');
  const seekSlider = document.getElementById('seek-slider');
  const timeCurrent = document.getElementById('time-current');
  const timeDuration = document.getElementById('time-duration');
  const volumeSlider = document.getElementById('volume-slider');
  const volumeVal = document.getElementById('volume-val');
  const queueList = document.getElementById('queue-list');
  const queueCount = document.getElementById('queue-count');
  const btnStartShare = document.getElementById('btn-start-screenshare');
  const btnStopShare = document.getElementById('btn-stop-screenshare');
  const btnToggleCurtains = document.getElementById('btn-toggle-curtains');
  const btnToggleLights = document.getElementById('btn-toggle-lights');
  const btnToggleNpcs = document.getElementById('btn-toggle-npcs');
  const btnToggleJukebox = document.getElementById('btn-toggle-jukebox');
  const inviteLinkInput = document.getElementById('invite-link-input');
  const playersRoster = document.getElementById('players-roster');

  // =========================================================================
  // BUILD AVATAR CREATOR PICKERS
  // =========================================================================
  inputNick.value = profile.name;
  inputHostCode.value = randomRoomCode();

  function refreshPreview() {
    previewName.textContent = profile.name.trim() || 'İzleyici';
    drawAvatarPreview2D(previewCanvas, profile);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {}
  }

  inputNick.addEventListener('input', () => {
    profile.name = inputNick.value;
    refreshPreview();
  });

  AVATAR_OPTIONS.hairStyles.forEach((st) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `style-pill ${profile.hairStyle === st.id ? 'active' : ''}`;
    btn.textContent = st.label;
    btn.addEventListener('click', () => {
      profile.hairStyle = st.id;
      hairStylePicker.querySelectorAll('.style-pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      refreshPreview();
    });
    hairStylePicker.appendChild(btn);
  });

  function buildSwatches(container, colors, field) {
    colors.forEach((hex) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `swatch ${profile[field] === hex ? 'active' : ''}`;
      btn.style.background = hex;
      btn.addEventListener('click', () => {
        profile[field] = hex;
        container.querySelectorAll('.swatch').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        refreshPreview();
      });
      container.appendChild(btn);
    });
  }

  buildSwatches(hairColorPicker, AVATAR_OPTIONS.hairColors, 'hairColor');
  buildSwatches(skinColorPicker, AVATAR_OPTIONS.skinColors, 'skinColor');
  buildSwatches(shirtColorPicker, AVATAR_OPTIONS.shirtColors, 'shirtColor');
  refreshPreview();

  // Mode Tabs + Auto-detect ?room=CODE invite URL!
  function selectModeTab(mode) {
    selectedMode = mode;
    modeTabs.forEach((t) => t.classList.toggle('active', t.dataset.mode === mode));
    document.querySelectorAll('.mode-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `mode-panel-${mode}`);
    });
  }

  modeTabs.forEach((tab) => {
    tab.addEventListener('click', () => selectModeTab(tab.dataset.mode));
  });

  btnRandomCode.addEventListener('click', () => {
    inputHostCode.value = randomRoomCode();
  });

  const urlParams = new URLSearchParams(window.location.search);
  const invitedRoom = sanitizeRoomCode(urlParams.get('room'));
  if (invitedRoom) {
    inputJoinCode.value = invitedRoom;
    selectModeTab('join');
  }

  function setLobbyStatus(text, isError = false) {
    if (!text) {
      lobbyStatus.classList.add('hidden');
      return;
    }
    lobbyStatus.textContent = text;
    lobbyStatus.classList.toggle('error', isError);
    lobbyStatus.classList.remove('hidden');
  }

  btnEnter.addEventListener('click', async () => {
    const cleanName = (inputNick.value || '').trim() || `İzleyici-${Math.floor(10 + Math.random() * 89)}`;
    profile.name = cleanName;
    refreshPreview();

    let code = '';
    if (selectedMode === 'host') {
      code = sanitizeRoomCode(inputHostCode.value) || randomRoomCode();
    } else if (selectedMode === 'join') {
      code = sanitizeRoomCode(inputJoinCode.value);
      if (!code) {
        setLobbyStatus('Lütfen arkadaşının paylaştığı oda kodunu gir!', true);
        return;
      }
    }

    const enableNpcs = selectedMode === 'host' ? chkHostNpcs.checked : selectedMode === 'solo' ? chkSoloNpcs.checked : true;

    btnEnter.disabled = true;
    setLobbyStatus(selectedMode === 'solo' ? 'Salon hazırlanıyor...' : 'Salona bağlanılıyor (WebRTC)...', false);

    try {
      await callbacks.onEnterCinema({
        mode: selectedMode,
        roomCode: code,
        profile: { ...profile },
        enableNpcs,
      });
      lobbyOverlay.classList.add('hidden');
      hud.classList.remove('hidden');
      activeModalId = null;
      pointerHint.classList.remove('hidden');
    } catch (err) {
      setLobbyStatus(err.message || 'Bağlanılamadı.', true);
    } finally {
      btnEnter.disabled = false;
    }
  });

  // =========================================================================
  // MODALS, HOTKEYS & CHAT MANAGEMENT
  // =========================================================================
  function openModal(id) {
    closeAllModals();
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('hidden');
    activeModalId = id;
    callbacks.onModalOpen && callbacks.onModalOpen(id);
  }

  function closeAllModals() {
    if (activeModalId && activeModalId !== 'lobby-overlay') {
      const prev = document.getElementById(activeModalId);
      if (prev) prev.classList.add('hidden');
      const closedId = activeModalId;
      activeModalId = null;
      callbacks.onModalClose && callbacks.onModalClose(closedId);
    }
  }

  document.querySelectorAll('.btn-close-modal').forEach((btn) => {
    btn.addEventListener('click', () => closeAllModals());
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeAllModals();
    });
  });

  function openChat() {
    if (activeModalId) return;
    chatOpen = true;
    chatInputWrap.classList.remove('hidden');
    callbacks.onModalOpen && callbacks.onModalOpen('chat');
    setTimeout(() => chatInput.focus(), 10);
  }

  function closeChat() {
    chatOpen = false;
    chatInput.blur();
    chatInput.value = '';
    chatInputWrap.classList.add('hidden');
  }

  chatInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      const txt = chatInput.value.trim();
      closeChat();
      if (txt) callbacks.onSendChat && callbacks.onSendChat(txt);
    } else if (e.key === 'Escape') {
      closeChat();
    }
  });

  // Global keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (activeModalId === 'lobby-overlay') return;
    if (chatOpen) return;

    if (e.key === 'Escape' && activeModalId) {
      closeAllModals();
      return;
    }

    if (activeModalId) {
      if (e.code === 'KeyM' && activeModalId === 'remote-modal' && document.activeElement.tagName !== 'INPUT') {
        closeAllModals();
      }
      return;
    }

    if (e.code === 'KeyM') {
      e.preventDefault();
      openModal('remote-modal');
    } else if (e.code === 'Tab') {
      e.preventDefault();
      openModal('scores-modal');
    } else if (e.code === 'KeyT' || e.code === 'Enter') {
      e.preventDefault();
      openChat();
    } else if (e.code === 'Digit1') {
      selectHotbarSlot(1);
    } else if (e.code === 'Digit2') {
      selectHotbarSlot(2);
    } else if (e.code === 'Digit3') {
      selectHotbarSlot(3);
    } else if (e.code === 'KeyQ') {
      callbacks.onEatPopcorn && callbacks.onEatPopcorn();
    } else if (e.code === 'Digit4') {
      callbacks.onTriggerEmote && callbacks.onTriggerEmote('clap');
    } else if (e.code === 'Digit5') {
      callbacks.onTriggerEmote && callbacks.onTriggerEmote('laugh');
    } else if (e.code === 'Digit6') {
      callbacks.onTriggerEmote && callbacks.onTriggerEmote('shhh');
    } else if (e.code === 'Digit7') {
      callbacks.onTriggerEmote && callbacks.onTriggerEmote('tomato');
    } else if (e.code === 'Digit8') {
      callbacks.onTriggerEmote && callbacks.onTriggerEmote('wave');
    } else if (e.code === 'Digit9') {
      callbacks.onTriggerEmote && callbacks.onTriggerEmote('dance');
    }
  });

  // Top HUD buttons
  document.getElementById('btn-open-remote').addEventListener('click', () => openModal('remote-modal'));
  document.getElementById('btn-open-scores').addEventListener('click', () => openModal('scores-modal'));
  btnCinemaMode.addEventListener('click', () => callbacks.onToggleCinemaMode && callbacks.onToggleCinemaMode());
  btnAudioUnlock.addEventListener('click', () => {
    callbacks.onUnlockAudio && callbacks.onUnlockAudio();
    btnAudioUnlock.classList.add('hidden');
  });

  function copyInviteLink() {
    const url = callbacks.getInviteUrl ? callbacks.getInviteUrl() : window.location.href;
    navigator.clipboard?.writeText(url).then(() => {
      showToast('Davet linki kopyalandı! Arkadaşlarına gönder 🔗', 'emerald');
    }).catch(() => {
      inviteLinkInput.select();
      showToast('Linki kopyalamak için Kumanda (M) altından seçebilirsin.', 'default');
    });
  }
  document.getElementById('btn-copy-invite').addEventListener('click', copyInviteLink);
  document.getElementById('btn-copy-link-modal').addEventListener('click', copyInviteLink);

  // Hotbar click handlers
  function selectHotbarSlot(slot) {
    document.querySelectorAll('#hotbar .slot-btn[data-slot]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.slot) === slot);
    });
    callbacks.onSelectSlot && callbacks.onSelectSlot(slot);
  }
  document.querySelectorAll('#hotbar .slot-btn[data-slot]').forEach((b) => {
    b.addEventListener('click', () => selectHotbarSlot(Number(b.dataset.slot)));
  });
  document.querySelectorAll('#hotbar .emote-btn').forEach((b) => {
    b.addEventListener('click', () => callbacks.onTriggerEmote && callbacks.onTriggerEmote(b.dataset.emote));
  });

  // =========================================================================
  // REMOTE CONTROL EVENTS
  // =========================================================================
  btnYtPlayNow.addEventListener('click', () => {
    const val = inputYtUrl.value.trim();
    if (val) {
      callbacks.onPlayYouTubeNow && callbacks.onPlayYouTubeNow(val);
      inputYtUrl.value = '';
    }
  });
  btnYtEnqueue.addEventListener('click', () => {
    const val = inputYtUrl.value.trim();
    if (val) {
      callbacks.onEnqueueYouTube && callbacks.onEnqueueYouTube(val);
      inputYtUrl.value = '';
    }
  });
  inputYtUrl.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') btnYtPlayNow.click();
  });

  document.querySelectorAll('.qp-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      callbacks.onPlayYouTubeNow && callbacks.onPlayYouTubeNow(chip.dataset.yt, chip.dataset.title);
    });
  });

  btnPlayPause.addEventListener('click', () => callbacks.onTogglePlayPause && callbacks.onTogglePlayPause());
  btnNextQueue.addEventListener('click', () => callbacks.onPlayNextQueue && callbacks.onPlayNextQueue());
  btnStopVideo.addEventListener('click', () => callbacks.onStopPlayback && callbacks.onStopPlayback());
  btnOpenRating.addEventListener('click', () => callbacks.onManualOpenRating && callbacks.onManualOpenRating());

  let draggingSeek = false;
  seekSlider.addEventListener('mousedown', () => { draggingSeek = true; });
  seekSlider.addEventListener('mouseup', () => { draggingSeek = false; });
  seekSlider.addEventListener('change', () => {
    draggingSeek = false;
    callbacks.onSeek && callbacks.onSeek(Number(seekSlider.value));
  });

  volumeSlider.addEventListener('input', () => {
    const v = Number(volumeSlider.value);
    volumeVal.textContent = `${v}%`;
    callbacks.onVolumeChange && callbacks.onVolumeChange(v);
  });

  btnStartShare.addEventListener('click', () => callbacks.onStartScreenShare && callbacks.onStartScreenShare());
  btnStopShare.addEventListener('click', () => callbacks.onStopScreenShare && callbacks.onStopScreenShare());
  btnToggleCurtains.addEventListener('click', () => callbacks.onToggleCurtains && callbacks.onToggleCurtains());
  btnToggleLights.addEventListener('click', () => callbacks.onToggleLights && callbacks.onToggleLights());
  btnToggleNpcs.addEventListener('click', () => callbacks.onToggleNpcs && callbacks.onToggleNpcs());
  btnToggleJukebox.addEventListener('click', () => callbacks.onCycleJukebox && callbacks.onCycleJukebox());

  // =========================================================================
  // DISPLAY HELPERS
  // =========================================================================
  function showToast(msg, variant = 'default') {
    const el = document.createElement('div');
    el.className = `toast ${variant}`;
    el.textContent = msg;
    toastStack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  function addChatMessage(author, text, color = '#e7c073', isSystem = false) {
    const line = document.createElement('div');
    line.className = `chat-line ${isSystem ? 'system' : ''}`;
    if (isSystem) {
      line.textContent = text;
    } else {
      const aSpan = document.createElement('span');
      aSpan.className = 'chat-author';
      aSpan.style.color = color;
      aSpan.textContent = `${author}:`;
      line.appendChild(aSpan);
      line.appendChild(document.createTextNode(text));
    }
    chatMessages.appendChild(line);
    while (chatMessages.children.length > 36) {
      chatMessages.firstChild.remove();
    }
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // Also flash in sleek Cinema Subtitle Bar (just like reference screenshot!)
    if (!isSystem) {
      showSubtitle(author, text);
    }
  }

  function showSubtitle(sender, text) {
    subtitleSender.textContent = sender ? `${sender}:` : '';
    subtitleText.textContent = text;
    subtitleBar.classList.remove('hidden');
    if (subtitleTimer) clearTimeout(subtitleTimer);
    subtitleTimer = setTimeout(() => {
      subtitleBar.classList.add('hidden');
    }, 4600);
  }

  function updateRoomInfo(mode, code, inviteUrl, roster) {
    connDot.classList.toggle('offline', mode === 'solo');
    roomLabel.textContent = mode === 'solo' ? 'SOLO SALON 04' : `ODA: ${code}`;
    inviteLinkInput.value = inviteUrl;
    playerCountEl.textContent = `👥 ${roster.length}`;
    playersRoster.innerHTML = roster
      .map(
        (p) => `
        <span class="roster-chip">
          <span class="roster-dot" style="background:${(p.profile && p.profile.shirtColor) || '#e7c073'}"></span>
          ${escapeHtml((p.profile && p.profile.name) || 'İzleyici')}${p.seatId ? ` (${p.seatId})` : ''}
        </span>`
      )
      .join('');
  }

  function updateScreenUI(syncState, isLocalSharing) {
    if (syncState.mode === 'idle') {
      npText.textContent = 'Perde Hazır — M ile video aç';
    } else if (syncState.mode === 'youtube') {
      npText.textContent = `${syncState.isPlaying ? '▶' : '⏸'} ${syncState.title || syncState.videoId}`;
    } else if (syncState.mode === 'screenshare') {
      npText.textContent = `🖥️ ${syncState.title || 'Canlı Ekran Paylaşımı'}`;
    }

    btnStartShare.classList.toggle('hidden', isLocalSharing);
    btnStopShare.classList.toggle('hidden', !isLocalSharing);

    // Queue rendering
    const q = syncState.queue || [];
    queueCount.textContent = String(q.length);
    if (q.length === 0) {
      queueList.innerHTML = '<div class="queue-empty">Kuyruk boş — yukarıdan YouTube linki ekle!</div>';
    } else {
      queueList.innerHTML = '';
      q.forEach((item, idx) => {
        const row = document.createElement('div');
        row.className = 'queue-item';
        row.innerHTML = `
          <div class="queue-item-info">
            <div><b>${idx + 1}.</b> ${escapeHtml(item.title || item.id)}</div>
            <div class="queue-item-meta">Ekleyen: ${escapeHtml(item.addedBy || 'İzleyici')}</div>
          </div>
          <div class="queue-item-actions">
            <button class="q-btn" data-act="play" title="Şimdi Aç">▶</button>
            <button class="q-btn" data-act="del" title="Kaldır">✕</button>
          </div>
        `;
        row.querySelector('[data-act="play"]').addEventListener('click', () => {
          callbacks.onPlayQueueItem && callbacks.onPlayQueueItem(idx);
        });
        row.querySelector('[data-act="del"]').addEventListener('click', () => {
          callbacks.onRemoveQueueItem && callbacks.onRemoveQueueItem(idx);
        });
        queueList.appendChild(row);
      });
    }
  }

  function updateTimeBar(cur, dur) {
    timeCurrent.textContent = formatTime(cur);
    timeDuration.textContent = formatTime(dur);
    if (!draggingSeek) {
      seekSlider.max = String(Math.max(1, Math.floor(dur || 100)));
      seekSlider.value = String(Math.floor(cur || 0));
    }
  }

  function updateInteractPrompt(interactData, _seatedSeat) {
    if (interactData) {
      crosshair.classList.add('interactive');
      interactText.textContent = interactData.label;
      interactPrompt.classList.remove('hidden');
    } else {
      crosshair.classList.remove('interactive');
      interactPrompt.classList.add('hidden');
    }
  }

  function updateHallToggles(npcsOn, trackName, dimmerVal) {
    btnToggleNpcs.textContent = `🪑 NPC İzleyiciler: ${npcsOn ? 'Açık' : 'Kapalı'}`;
    btnToggleJukebox.textContent = `🎵 Jukebox: ${trackName}`;
    if (typeof dimmerVal === 'number') {
      btnToggleLights.textContent = dimmerVal < 0.4 ? '💡 Işıklar: Kısık' : '💡 Işıklar: Açık';
    }
  }

  function updateLockUI(isLocked) {
    if (activeModalId || document.body.classList.contains('uno-seated')) return;
    pointerHint.classList.toggle('hidden', isLocked);
  }

  function updateUnoSeatUI(unoSeat) {
    document.body.classList.toggle('uno-seated', !!unoSeat);
    if (unoSeat) {
      pointerHint.classList.add('hidden');
      interactPrompt.classList.add('hidden');
    }
  }

  function updateSeatUI(seat) {
    document.body.classList.toggle('cinema-seated', !!seat);
    btnCinemaMode.classList.toggle('hidden', !seat);
    if (seat) {
      interactPrompt.classList.add('hidden');
      crosshair.classList.remove('interactive');
    } else {
      document.body.classList.remove('cinema-mode');
      btnCinemaMode.classList.remove('active');
    }
  }

  function updateCinemaModeUI(inMode) {
    document.body.classList.toggle('cinema-mode', inMode);
    btnCinemaMode.classList.toggle('active', inMode);
  }

  return {
    openModal,
    closeAllModals,
    isModalOpen: () => !!activeModalId || chatOpen,
    showToast,
    addChatMessage,
    showSubtitle,
    updateRoomInfo,
    updateScreenUI,
    updateTimeBar,
    updateInteractPrompt,
    updateHallToggles,
    updateLockUI,
    updateSeatUI,
    updateUnoSeatUI,
    updateCinemaModeUI,
    showAudioUnlockBtn: () => btnAudioUnlock.classList.remove('hidden'),
    setPopcornCount: (n) => { popcornCountEl.textContent = String(n); },
  };
}

function formatTime(sec) {
  if (!sec || !Number.isFinite(sec)) return '0:00';
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
