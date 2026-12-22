import * as THREE from 'three';

function makeCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

// Cozy Art Deco burgundy-navy-gold carpet pattern
export function createCarpetTexture(repeatX = 10, repeatY = 12) {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2d0f18';
    ctx.fillRect(0, 0, w, h);

    // Subtle woven speckles
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,210,150,0.03)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }

    // Art Deco diamond lattice
    ctx.strokeStyle = 'rgba(218, 173, 94, 0.24)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w, h / 2);
    ctx.lineTo(w / 2, h);
    ctx.lineTo(0, h / 2);
    ctx.closePath();
    ctx.stroke();

    // Inner gold motif
    ctx.strokeStyle = 'rgba(182, 52, 74, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, 28);
    ctx.lineTo(w - 28, h / 2);
    ctx.lineTo(w / 2, h - 28);
    ctx.lineTo(28, h / 2);
    ctx.closePath();
    ctx.stroke();

    // Center star accent
    ctx.fillStyle = 'rgba(231, 192, 115, 0.28)';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 7, 0, Math.PI * 2);
    ctx.fill();
  }, repeatX, repeatY);
}

// Glowing green Turkish exit sign ("ÇIKIŞ 01", "ÇIKIŞ 02", "ÇIKIŞ 06")
export function createExitSignTexture(label) {
  return makeCanvasTexture(512, 192, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1fa876');
    grad.addColorStop(0.5, '#28cc8f');
    grad.addColorStop(1, '#158a5f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#a8ffe0';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    ctx.fillStyle = '#f4fff9';
    ctx.font = 'bold 88px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 50, 30, 0.5)';
    ctx.shadowBlur = 8;
    ctx.fillText(label, w / 2, h / 2 + 4);
  });
}

// Number or short room label plaque below exit sign ("01", "02", "BÜFE • ATARİ", "UNO SALONU")
export function createPlaqueTexture(text, bg = '#241a24', fg = '#e8cf9b') {
  return makeCanvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(231, 192, 115, 0.6)';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = fg;
    const fontSize = text.length <= 3 ? 72 : text.length <= 8 ? 50 : 38;
    ctx.font = `bold ${fontSize}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
}

// Grand Art Deco Marquee Sign (for Salon 04 door & Büfe)
export function createMarqueeTexture(title, subtitle = '') {
  return makeCanvasTexture(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#180c14';
    ctx.fillRect(0, 0, w, h);

    // Double gold Art Deco border
    ctx.strokeStyle = '#e7c073';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.lineWidth = 3;
    ctx.strokeRect(30, 30, w - 60, h - 60);

    // Corner diamonds
    ctx.fillStyle = '#e7c073';
    for (const [cx, cy] of [[42, 42], [w - 42, 42], [42, h - 42], [w - 42, h - 42]]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx + 10, cy);
      ctx.lineTo(cx, cy + 10);
      ctx.lineTo(cx - 10, cy);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#fff1d1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(231, 192, 115, 0.65)';
    ctx.shadowBlur = 18;
    ctx.font = subtitle ? 'bold 88px Georgia, serif' : 'bold 104px Georgia, serif';
    ctx.fillText(title, w / 2, subtitle ? h * 0.42 : h * 0.52);

    if (subtitle) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#d9b46e';
      ctx.font = '600 34px "Segoe UI", sans-serif';
      ctx.fillText(subtitle, w / 2, h * 0.77);
    }
  });
}

// Cinema Screen Idle Title Card (faithful nod to screenshot's "SON SEANS / SALON 04"!)
export function createCinemaTitleCardCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  function redraw(opts = {}) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const topLine = opts.topLine || 'KADİFE  •  SİNEMA';
    const mainTitle = opts.mainTitle || 'SON SEANS';
    const bottomLine = opts.bottomLine || 'SALON  04';
    const subNote = opts.subNote || 'M tuşuna basarak YouTube veya Ekran Paylaşımı açabilirsin';

    // Deep Art Deco midnight navy gradient
    const bg = ctx.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * 0.65);
    bg.addColorStop(0, '#1c2038');
    bg.addColorStop(1, '#0c0e1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle decorative rays
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.strokeStyle = 'rgba(231, 192, 115, 0.06)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 800, Math.sin(a) * 800);
      ctx.stroke();
    }
    ctx.restore();

    // Horizontal Art Deco gold rule lines (just like screenshot!)
    const drawRule = (y) => {
      ctx.strokeStyle = '#e7c580';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.22, y);
      ctx.lineTo(w * 0.78, y);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.26, y + 11);
      ctx.lineTo(w * 0.74, y + 11);
      ctx.stroke();
    };

    const drawDiamond = (y) => {
      ctx.fillStyle = '#e7c580';
      ctx.beginPath();
      ctx.moveTo(w / 2, y - 16);
      ctx.lineTo(w / 2 + 16, y);
      ctx.lineTo(w / 2, y + 16);
      ctx.lineTo(w / 2 - 16, y);
      ctx.closePath();
      ctx.fill();
    };

    drawRule(110);
    drawRule(230);
    drawRule(470);
    drawRule(585);
    drawDiamond(200);
    drawDiamond(505);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#e7c580';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText(topLine, w / 2, 165);

    ctx.fillStyle = '#f8e0ad';
    ctx.shadowColor = 'rgba(231, 192, 115, 0.45)';
    ctx.shadowBlur = 24;
    ctx.font = 'bold 112px Georgia, serif';
    ctx.fillText(mainTitle, w / 2, 358);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#e7c580';
    ctx.font = 'bold 48px Georgia, serif';
    ctx.fillText(bottomLine, w / 2, 548);

    ctx.fillStyle = 'rgba(248, 224, 173, 0.72)';
    ctx.font = '500 24px "Segoe UI", sans-serif';
    ctx.fillText(subNote, w / 2, 650);

    texture.needsUpdate = true;
  }

  redraw();
  return { canvas, texture, redraw };
}

// Vintage Parody Movie Posters for the Foyer Walls
export function createPosterTexture(title, tagline, palette) {
  return makeCanvasTexture(384, 576, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, palette[0]);
    grad.addColorStop(1, palette[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Decorative moon / spotlight circle
    ctx.fillStyle = palette[2];
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.42, 98, 0, Math.PI * 2);
    ctx.fill();

    // Silhouette hill/curtain motif
    ctx.fillStyle = 'rgba(12, 6, 12, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.65);
    ctx.quadraticCurveTo(w * 0.25, h * 0.52, w * 0.5, h * 0.62);
    ctx.quadraticCurveTo(w * 0.78, h * 0.72, w, h * 0.56);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Gold inner frame
    ctx.strokeStyle = '#e7c073';
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, w - 60, h - 60);

    ctx.fillStyle = '#e7c073';
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('KADİFE SUNAR', w / 2, 72);

    ctx.fillStyle = '#fff5e4';
    ctx.font = 'bold 38px Georgia, serif';
    const words = title.split('\n');
    words.forEach((line, idx) => {
      ctx.fillText(line, w / 2, h * 0.74 + idx * 44);
    });

    ctx.fillStyle = 'rgba(255, 232, 190, 0.8)';
    ctx.font = '500 18px "Segoe UI", sans-serif';
    ctx.fillText(tagline, w / 2, h - 56);
  });
}

// Red-and-white striped popcorn bucket texture
export function createPopcornStripeTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const stripes = 8;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#c92a38' : '#faf0dc';
      ctx.fillRect(i * sw, 0, sw, h);
    }
    ctx.fillStyle = '#e7c073';
    ctx.fillRect(0, 0, w, 18);
    ctx.fillRect(0, h - 14, w, 14);
  });
}

// Live updating LED Scoreboard canvas for the Foyer Popcorn Basket stand
export function createBasketScoreboardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  function update(topName, topScore, totalBaskets) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0d0912';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#e7c073';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 176);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#e7c073';
    ctx.font = 'bold 28px "Segoe UI", sans-serif';
    ctx.fillText('🍿 MISIR BASKETİ', 256, 52);

    ctx.fillStyle = '#2ee8a5';
    ctx.font = 'bold 46px monospace';
    ctx.fillText(topScore > 0 ? `${topName}: ${topScore}` : `TOPLAM: ${totalBaskets}`, 256, 118);

    ctx.fillStyle = '#b9a4a9';
    ctx.font = '500 20px "Segoe UI", sans-serif';
    ctx.fillText('Mısır fırlat (Sol Tık) ve basket at!', 256, 162);
    texture.needsUpdate = true;
  }

  update('', 0, 0);
  return { texture, update };
}

// Animated 3D Attract Screen for Foyer Retro Arcade Cabinet
export function createArcadeAttractTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  function update(t) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#07140d';
    ctx.fillRect(0, 0, 256, 192);

    // Animated Pong ball & paddles preview
    const bx = 128 + Math.sin(t * 2.4) * 86;
    const by = 96 + Math.cos(t * 3.1) * 58;
    ctx.strokeStyle = 'rgba(46, 232, 165, 0.25)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(128, 12);
    ctx.lineTo(128, 180);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#2ee8a5';
    ctx.fillRect(18, by - 22, 8, 44);
    ctx.fillRect(230, 96 + Math.sin(t * 2.0) * 44 - 22, 8, 44);
    ctx.fillStyle = '#ffd15c';
    ctx.fillRect(bx - 5, by - 5, 10, 10);

    ctx.fillStyle = '#e7c073';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RETRO ATARİ', 128, 34);
    if (Math.floor(t * 2) % 2 === 0) {
      ctx.fillStyle = '#2ee8a5';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('[E] OYNAMAK İÇİN BAS', 128, 174);
    }
    texture.needsUpdate = true;
  }

  update(0);
  return { texture, update };
}
