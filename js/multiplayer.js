import { PEER_PREFIX } from './config.js';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

export function createMultiplayerManager(callbacks) {
  let mode = 'solo'; // 'solo' | 'host' | 'guest'
  let roomCode = '';
  let myId = 'local';
  let myProfile = null;
  let peer = null;

  // Host: map of remotePeerId -> DataConnection
  const hostConns = new Map();
  // Guest: single DataConnection to Host
  let guestConn = null;

  // Known peer IDs in room (for WebRTC Screen Share fan-out)
  const roomPeers = new Map(); // id -> { id, profile, seatId }

  // Active Screen Share media tracking
  let localShareStream = null;
  const activeMediaCalls = new Map();

  function setupPeerInstance(customId) {
    return new Promise((resolve, reject) => {
      if (typeof window.Peer !== 'function') {
        reject(new Error('PeerJS yüklenemedi.'));
        return;
      }
      const p = customId
        ? new window.Peer(customId, { config: ICE_CONFIG })
        : new window.Peer({ config: ICE_CONFIG });

      const timer = setTimeout(() => {
        reject(new Error('Bağlantı zaman aşımına uğradı. İnternet bağlantını kontrol et.'));
      }, 11000);

      p.on('open', (id) => {
        clearTimeout(timer);
        resolve({ peer: p, id });
      });

      p.on('error', (err) => {
        clearTimeout(timer);
        if (err.type === 'unavailable-id') {
          reject(new Error('Bu oda kodu zaten kullanımda! Başka bir kod seç veya Odaya Katıl sekmesini kullan.'));
        } else if (err.type === 'peer-unavailable') {
          reject(new Error('Oda bulunamadı! Oda kodunun doğru olduğundan ve kurucunun salonda olduğundan emin ol.'));
        } else {
          reject(new Error(`Bağlantı hatası: ${err.type || err.message}`));
        }
      });
    });
  }

  function bindMediaReceiver(p) {
    p.on('call', (call) => {
      // Receive-only answer for incoming WebRTC Screen Share
      call.answer();
      call.on('stream', (remoteStream) => {
        const info = roomPeers.get(call.peer);
        const sharerName = (info && info.profile && info.profile.name) || 'Arkadaşın';
        callbacks.onRemoteScreenStream && callbacks.onRemoteScreenStream(remoteStream, sharerName, call.peer);
      });
      call.on('close', () => {
        activeMediaCalls.delete(call.peer);
      });
      activeMediaCalls.set(call.peer, call);
    });
  }

  // Start Solo (Offline)
  function startSolo(profile) {
    mode = 'solo';
    roomCode = 'SOLO';
    myId = 'local';
    myProfile = profile;
    roomPeers.clear();
    roomPeers.set(myId, { id: myId, profile, seatId: null });
    callbacks.onRosterChange && callbacks.onRosterChange(getRoster());
  }

  // Start as Room Host (Star hub for up to 10 guests)
  async function startHost(code, profile) {
    mode = 'host';
    roomCode = code;
    myProfile = profile;
    const targetPeerId = `${PEER_PREFIX}${roomCode}`;
    const res = await setupPeerInstance(targetPeerId);
    peer = res.peer;
    myId = res.id;

    roomPeers.clear();
    roomPeers.set(myId, { id: myId, profile, seatId: null });
    bindMediaReceiver(peer);

    peer.on('connection', (conn) => {
      conn.on('open', () => {
        hostConns.set(conn.peer, conn);
      });

      conn.on('data', (msg) => {
        handleIncomingAsHost(conn, msg);
      });

      conn.on('close', () => {
        hostConns.delete(conn.peer);
        const leaving = roomPeers.get(conn.peer);
        roomPeers.delete(conn.peer);
        broadcastFromHost({ type: 'player_leave', id: conn.peer }, conn.peer);
        callbacks.onPlayerLeave && callbacks.onPlayerLeave(conn.peer, leaving ? leaving.profile : null);
        callbacks.onRosterChange && callbacks.onRosterChange(getRoster());
      });
    });

    callbacks.onRosterChange && callbacks.onRosterChange(getRoster());
    return { roomCode, myId };
  }

  // Join existing room as Guest
  async function startGuest(code, profile) {
    mode = 'guest';
    roomCode = code;
    myProfile = profile;
    const res = await setupPeerInstance(undefined);
    peer = res.peer;
    myId = res.id;
    bindMediaReceiver(peer);

    const hostPeerId = `${PEER_PREFIX}${roomCode}`;
    await new Promise((resolve, reject) => {
      const conn = peer.connect(hostPeerId, { reliable: true });
      guestConn = conn;

      const timer = setTimeout(() => {
        reject(new Error('Oda kurucusuna bağlanılamadı. Kodun doğru olduğundan emin ol.'));
      }, 10000);

      conn.on('open', () => {
        clearTimeout(timer);
        conn.send({ type: 'hello', id: myId, profile: myProfile });
        resolve();
      });

      conn.on('data', (msg) => {
        handleIncomingAsGuest(msg);
      });

      conn.on('close', () => {
        callbacks.onDisconnected && callbacks.onDisconnected('Oda kurucusu salondan ayrıldı.');
      });

      conn.on('error', (err) => {
        clearTimeout(timer);
        reject(new Error(`Oda bağlantısı kurulamadı: ${err.message || err.type}`));
      });
    });

    return { roomCode, myId };
  }

  function broadcastFromHost(msg, excludePeerId = null) {
    for (const [pid, conn] of hostConns.entries()) {
      if (pid === excludePeerId) continue;
      if (conn.open) {
        try { conn.send(msg); } catch {}
      }
    }
  }

  function handleIncomingAsHost(conn, msg) {
    if (!msg || typeof msg !== 'object') return;
    const senderId = conn.peer;

    if (msg.type === 'hello') {
      const entry = { id: senderId, profile: msg.profile, seatId: null };
      roomPeers.set(senderId, entry);

      // Send full room snapshot to the newcomer
      const snapshot = callbacks.getRoomSnapshot ? callbacks.getRoomSnapshot() : {};
      conn.send({
        type: 'room_snapshot',
        peers: Array.from(roomPeers.values()),
        ...snapshot,
      });

      // Notify everyone else & local host
      broadcastFromHost({ type: 'player_join', id: senderId, profile: msg.profile }, senderId);
      callbacks.onPlayerJoin && callbacks.onPlayerJoin(senderId, msg.profile);
      callbacks.onRosterChange && callbacks.onRosterChange(getRoster());

      // If Host is currently screen sharing, push the stream to the newcomer!
      if (localShareStream && peer) {
        setTimeout(() => callPeerWithShare(senderId), 600);
      }
      return;
    }

    // Track seat updates in roster
    if (msg.type === 'state' && roomPeers.has(senderId)) {
      roomPeers.get(senderId).seatId = msg.seatedSeatId || null;
    }

    // Relay all gameplay events to all other guests + process locally on host
    const tagged = { ...msg, senderId };
    broadcastFromHost(tagged, senderId);
    callbacks.onMessage && callbacks.onMessage(tagged);
  }

  function handleIncomingAsGuest(msg) {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'room_snapshot') {
      roomPeers.clear();
      for (const p of msg.peers || []) {
        roomPeers.set(p.id, p);
        if (p.id !== myId) {
          callbacks.onPlayerJoin && callbacks.onPlayerJoin(p.id, p.profile, p.seatId);
        }
      }
      callbacks.onRoomSnapshot && callbacks.onRoomSnapshot(msg);
      callbacks.onRosterChange && callbacks.onRosterChange(getRoster());
      return;
    }

    if (msg.type === 'player_join') {
      if (msg.id !== myId) {
        roomPeers.set(msg.id, { id: msg.id, profile: msg.profile, seatId: null });
        callbacks.onPlayerJoin && callbacks.onPlayerJoin(msg.id, msg.profile);
        callbacks.onRosterChange && callbacks.onRosterChange(getRoster());
        // If this guest is currently sharing their screen, push stream to newcomer!
        if (localShareStream && peer) {
          setTimeout(() => callPeerWithShare(msg.id), 700);
        }
      }
      return;
    }

    if (msg.type === 'player_leave') {
      const leaving = roomPeers.get(msg.id);
      roomPeers.delete(msg.id);
      callbacks.onPlayerLeave && callbacks.onPlayerLeave(msg.id, leaving ? leaving.profile : null);
      callbacks.onRosterChange && callbacks.onRosterChange(getRoster());
      return;
    }

    if (msg.type === 'state' && msg.senderId && roomPeers.has(msg.senderId)) {
      roomPeers.get(msg.senderId).seatId = msg.seatedSeatId || null;
    }

    callbacks.onMessage && callbacks.onMessage(msg);
  }

  function send(msg) {
    if (mode === 'solo') return;
    const payload = { ...msg, senderId: myId };
    if (mode === 'host') {
      broadcastFromHost(payload, null);
    } else if (mode === 'guest' && guestConn && guestConn.open) {
      try { guestConn.send(payload); } catch {}
    }
  }

  function callPeerWithShare(targetPeerId) {
    if (!peer || !localShareStream || targetPeerId === myId) return;
    try {
      const call = peer.call(targetPeerId, localShareStream);
      activeMediaCalls.set(targetPeerId, call);
    } catch (err) {
      console.warn('ScreenShare call error:', err);
    }
  }

  async function startScreenShare() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      throw new Error('Bu tarayıcı ekran paylaşımını desteklemiyor.');
    }
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 30, max: 30 } },
      audio: true,
    });
    localShareStream = stream;

    // Auto-cleanup if user clicks browser's native "Stop sharing" button
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.onended = () => {
        stopScreenShare();
      };
    }

    // Call every peer currently in the room
    if (mode !== 'solo' && peer) {
      for (const pid of roomPeers.keys()) {
        if (pid !== myId) callPeerWithShare(pid);
      }
      send({
        type: 'screenshare_start',
        sharerName: myProfile ? myProfile.name : 'İzleyici',
        sharerId: myId,
      });
    }
    return stream;
  }

  function stopScreenShare() {
    if (localShareStream) {
      localShareStream.getTracks().forEach((t) => t.stop());
      localShareStream = null;
    }
    for (const call of activeMediaCalls.values()) {
      try { call.close(); } catch {}
    }
    activeMediaCalls.clear();
    send({ type: 'screenshare_stop' });
    callbacks.onLocalScreenStopped && callbacks.onLocalScreenStopped();
  }

  function getRoster() {
    return Array.from(roomPeers.values());
  }

  function getInviteUrl() {
    if (mode === 'solo') return window.location.href;
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    return url.toString();
  }

  return {
    startSolo,
    startHost,
    startGuest,
    send,
    startScreenShare,
    stopScreenShare,
    getRoster,
    getInviteUrl,
    getMode: () => mode,
    getMyId: () => myId,
    getRoomCode: () => roomCode,
    isHost: () => mode === 'host' || mode === 'solo',
    isSharingScreen: () => !!localShareStream,
  };
}
