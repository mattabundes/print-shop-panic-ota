// Print Shop Panic! — 5 Arcade Mini-Games + 3s Countdown + Cel-Shaded Renderer (1:1 Android v6.14 Parity)
const MiniGameId = [
  { id: 'GRIMCO_DOCK_STACK',   title: 'GRIMCO DOCK BLITZ',   subtitle: '10s FREE SUPPLY GRAB · BANK IN STOCK ZONE', tag: '10s BONUS', accent: '#FFAB00' },
  { id: 'BRASS_GROMMET_PRESS', title: 'BRASS GROMMET PRESS', subtitle: 'CAST-IRON LEVER · 8 RAPID GROMMETS',        tag: 'RHYTHM',    accent: '#29B6F6' },
  { id: 'TRANSFER_SQUEEGEE',   title: 'TRANSFER TAPE SWIPE', subtitle: 'SMOOTH ALL AIR BUBBLES WITH SQUEEGEE',      tag: 'SQUEEGEE',  accent: '#35D77A' },
  { id: 'WEEDING_PRECISION',   title: 'VINYL WEEDING PICK',  subtitle: 'PICK WASTE CAVITIES · AVOID LETTERS',       tag: 'PRECISION', accent: '#E040FB' },
  { id: 'BOX_TETRIS_PACK',     title: 'UPS BOX PACKER',      subtitle: 'PACK ROLLS & CARTONS · FILL ROWS',          tag: 'PACKING',   accent: '#FF7043' }
];

class MiniGameEngine {
  constructor() {
    this.activeId = 'GRIMCO_DOCK_STACK';
    this.phase = 'PLAYING';
    this.countdownTimer = 0;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.lives = 3;
    this.timeRemaining = 12;
    this.maxTime = 12;
    this.failedRun = false;
    this.starsEarned = 0;
    this.summaryLine = '';

    // Dock Blitz
    this.jackX = 430; this.jackVx = 0; this.moveLeft = false; this.moveRight = false;
    this.parcels = []; this.stacked = []; this.banked = 0; this.spawnTimer = 0.2;
    // Grommet Press
    this.grommetX = [216, 392, 568, 744, 216, 392, 568, 744];
    this.grommetY = [166, 166, 166, 166, 382, 382, 382, 382];
    this.grommetDone = new Array(8).fill(false);
    this.grommetResult = new Array(8).fill(0);
    this.activeGrommet = 0; this.pressNeedle = 0.2; this.pressDir = 1;
    // Squeegee
    this.bubbles = []; this.squeegeeX = 480; this.squeegeeY = 280; this.bubblesPopped = 0;
    // Weeding
    this.cavities = []; this.weedPicked = 0;
    // Box Pack
    this.packGrid = Array.from({ length: 4 }, () => new Array(6).fill(0));
    this.packCursorCol = 2; this.packItemW = 1; this.packItemKind = 1; this.packRows = 0; this.packPlaced = 0;

    this.pointerDown = false;
    this.events = [];
  }

  start(id) {
    this.activeId = id;
    this.phase = 'PLAYING';
    this.countdownTimer = 3.0;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.lives = 3;
    this.failedRun = false;
    this.starsEarned = 0;
    this.summaryLine = '';
    this.pointerDown = false;

    if (id === 'GRIMCO_DOCK_STACK') {
      this.maxTime = 12; this.jackX = 430; this.jackVx = 0;
      this.parcels = []; this.stacked = []; this.banked = 0; this.spawnTimer = 0.2;
    } else if (id === 'BRASS_GROMMET_PRESS') {
      this.maxTime = 16; this.grommetDone.fill(false); this.grommetResult.fill(0);
      this.activeGrommet = 0; this.pressNeedle = 0.2; this.pressDir = 1;
    } else if (id === 'TRANSFER_SQUEEGEE') {
      this.maxTime = 14; this.bubblesPopped = 0; this.bubbles = [];
      for (let i = 0; i < 8; i++) {
        this.bubbles.push({
          x: 240 + (i % 4) * 155 + (Math.random() - 0.5) * 44,
          y: 188 + Math.floor(i / 4) * 145 + (Math.random() - 0.5) * 40,
          r: 25, popped: false
        });
      }
    } else if (id === 'WEEDING_PRECISION') {
      this.maxTime = 15; this.weedPicked = 0;
      const targets = [[245,205],[345,205],[445,205],[545,205],[295,335],[395,335],[495,335],[645,335]];
      const safes = [[295,205],[495,205],[645,205],[245,335],[595,335]];
      this.cavities = [
        ...targets.map(([x, y]) => ({ x, y, r: 24, picked: false, safe: false })),
        ...safes.map(([x, y]) => ({ x, y, r: 22, picked: false, safe: true }))
      ];
    } else {
      this.maxTime = 18;
      this.packGrid = Array.from({ length: 4 }, () => new Array(6).fill(0));
      this.packRows = 0; this.packPlaced = 0; this.packCursorCol = 2;
      this.packItemW = Math.random() < 0.45 ? 2 : 1;
      this.packItemKind = 1 + Math.floor(Math.random() * 3);
    }
    this.timeRemaining = this.maxTime;
  }

  update(dt) {
    if (this.phase !== 'PLAYING') return;
    if (this.countdownTimer > 0) {
      this.countdownTimer = this.countdownTimer - dt <= 0.001 ? 0 : this.countdownTimer - dt;
      return;
    }
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);

    if (this.activeId === 'GRIMCO_DOCK_STACK') {
      const dir = (this.moveRight ? 1 : 0) - (this.moveLeft ? 1 : 0);
      this.jackVx = dir !== 0 ? dir * 680 : this.jackVx * 0.85;
      this.jackX = Math.max(104, Math.min(720, this.jackX + this.jackVx * dt));
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 0.55 + Math.random() * 0.35;
        this.parcels.push({ x: 300 + Math.random() * 420, y: 120, vy: 220 + Math.random() * 70, kind: Math.random() < 0.15 ? 3 : Math.floor(Math.random() * 3) });
      }
      for (let i = this.parcels.length - 1; i >= 0; i--) {
        const p = this.parcels[i];
        p.y += p.vy * dt;
        if (p.y >= 400 && p.y <= 460 && Math.abs(p.x - this.jackX) < 58) {
          this.parcels.splice(i, 1);
          if (p.kind === 3) {
            this.lives--; this.combo = 0; this.events.push('hurt');
            if (this.lives <= 0) { this.finish(true); return; }
          } else {
            this.stacked.push(p.kind);
            this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
            this.score += 140 + this.combo * 20;
            this.events.push('pouch');
          }
          continue;
        }
        if (p.y > 500) this.parcels.splice(i, 1);
      }
      if (this.jackX <= 192 && this.stacked.length > 0) {
        this.banked += this.stacked.length;
        this.score += this.stacked.length * 120;
        this.stacked = [];
        this.events.push('stomp');
      }
    } else if (this.activeId === 'BRASS_GROMMET_PRESS') {
      this.pressNeedle += this.pressDir * (1.35 + this.activeGrommet * 0.12) * dt;
      if (this.pressNeedle >= 1) { this.pressNeedle = 1; this.pressDir = -1; }
      if (this.pressNeedle <= 0) { this.pressNeedle = 0; this.pressDir = 1; }
    }

    if (this.timeRemaining <= 0) {
      const fail = (this.activeId === 'BRASS_GROMMET_PRESS' && this.activeGrommet < 8)
        || (this.activeId === 'TRANSFER_SQUEEGEE' && this.bubblesPopped < this.bubbles.length)
        || (this.activeId === 'WEEDING_PRECISION' && this.weedPicked < 8)
        || (this.activeId === 'BOX_TETRIS_PACK' && this.packRows === 0 && this.packPlaced < 6);
      this.finish(fail);
    }
  }

  onPointerDown(vx, vy) {
    if (this.phase !== 'PLAYING' || this.countdownTimer > 0) return;
    this.pointerDown = true;
    if (this.activeId === 'GRIMCO_DOCK_STACK') {
      this.jackX = Math.max(104, Math.min(720, vx));
    } else if (this.activeId === 'BRASS_GROMMET_PRESS' && vy > 64) {
      const err = Math.abs(this.pressNeedle - 0.5);
      if (err <= 0.085) { this.grommetResult[this.activeGrommet] = 2; this.combo++; this.score += 260 + this.combo * 25; this.events.push('stomp'); }
      else if (err <= 0.20) { this.grommetResult[this.activeGrommet] = 1; this.combo++; this.score += 145; this.events.push('click'); }
      else { this.grommetResult[this.activeGrommet] = 0; this.combo = 0; this.lives--; this.events.push('hurt'); if (this.lives <= 0) { this.finish(true); return; } }
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.grommetDone[this.activeGrommet++] = true;
      if (this.activeGrommet >= 8) this.finish(false);
    } else if (this.activeId === 'TRANSFER_SQUEEGEE') {
      this.squeegeeX = Math.max(176, Math.min(784, vx));
      this.squeegeeY = Math.max(134, Math.min(414, vy));
      this.checkSqueegee();
    } else if (this.activeId === 'WEEDING_PRECISION' && vy > 64) {
      const hit = this.cavities.find(c => !c.picked && !c.safe && Math.hypot(vx - c.x, vy - c.y) <= c.r + 16);
      if (hit) {
        hit.picked = true; this.weedPicked++; this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.score += 170 + this.combo * 25; this.events.push('click');
        if (this.weedPicked >= 8) this.finish(false);
        return;
      }
      const nick = this.cavities.find(c => c.safe && Math.hypot(vx - c.x, vy - c.y) <= c.r + 10);
      if (nick) {
        this.combo = 0; this.lives--; this.events.push('hurt');
        if (this.lives <= 0) this.finish(true);
      }
    } else if (this.activeId === 'BOX_TETRIS_PACK' && vy > 64) {
      this.packCursorCol = Math.max(0, Math.min(6 - this.packItemW, Math.floor((vx - 240) / 80)));
      this.dropPackItem();
    }
  }

  onPointerMove(vx, vy) {
    if (this.phase !== 'PLAYING' || !this.pointerDown || this.countdownTimer > 0) return;
    if (this.activeId === 'GRIMCO_DOCK_STACK') this.jackX = Math.max(104, Math.min(720, vx));
    else if (this.activeId === 'TRANSFER_SQUEEGEE') {
      this.squeegeeX = Math.max(176, Math.min(784, vx));
      this.squeegeeY = Math.max(134, Math.min(414, vy));
      this.checkSqueegee();
    }
  }

  onPointerUp() { this.pointerDown = false; }

  checkSqueegee() {
    for (const b of this.bubbles) {
      if (!b.popped && Math.hypot(this.squeegeeX - b.x, this.squeegeeY - b.y) <= b.r + 26) {
        b.popped = true; this.bubblesPopped++; this.combo++;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.score += 180 + this.combo * 25; this.events.push('stomp');
      }
    }
    if (this.bubblesPopped >= this.bubbles.length) this.finish(false);
  }

  dropPackItem() {
    let row = -1;
    for (let r = 3; r >= 0; r--) {
      let fits = true;
      for (let c = this.packCursorCol; c < this.packCursorCol + this.packItemW; c++) {
        if (this.packGrid[r][c] !== 0) { fits = false; break; }
      }
      if (fits) { row = r; break; }
    }
    if (row < 0) {
      this.lives--; this.combo = 0; this.packGrid[0].fill(0); this.events.push('hurt');
      if (this.lives <= 0) this.finish(true);
      return;
    }
    for (let c = this.packCursorCol; c < this.packCursorCol + this.packItemW; c++) this.packGrid[row][c] = this.packItemKind;
    this.packPlaced++; this.score += 110 * this.packItemW; this.events.push('click');
    for (let r = 3; r >= 0; r--) {
      if (this.packGrid[r].every(v => v !== 0)) {
        for (let s = r; s >= 1; s--) this.packGrid[s] = [...this.packGrid[s - 1]];
        this.packGrid[0] = new Array(6).fill(0);
        this.packRows++; this.combo++; this.score += 420 + this.combo * 40; this.events.push('stomp');
      }
    }
    if (this.packPlaced >= 14 || this.packRows >= 3) { this.finish(false); return; }
    this.packItemW = Math.random() < 0.45 ? 2 : 1;
    this.packItemKind = 1 + Math.floor(Math.random() * 3);
    this.packCursorCol = Math.min(this.packCursorCol, 6 - this.packItemW);
  }

  finish(failed) {
    if (this.phase === 'RESULT') return;
    this.failedRun = failed;
    if (!failed && this.timeRemaining > 0.5) this.score += Math.floor(this.timeRemaining * 22);
    this.starsEarned = failed ? 0 : (this.score >= 1800 ? 3 : (this.score >= 1000 ? 2 : 1));
    this.summaryLine = failed ? 'WIPED OUT — TRY AGAIN!' : `FINAL SCORE: ${this.score} · BEST ${this.bestCombo}x COMBO`;
    this.phase = 'RESULT';
  }
}
