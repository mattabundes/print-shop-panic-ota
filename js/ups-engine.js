// Print Shop Panic! — US-380 UPS Run Engine (1:1 Android v6.14 Parity)
class UpsRunEngine {
  constructor() {
    this.FLOOR_Y = 442;
    this.UPS_TUNDRA_X = 360;
    this.UPS_TAILGATE_X = 480;
    this.UPS_COUNTER_X = 835;
    this.phase = 'DRIVING'; // DRIVING | UPS_STORE | DONE | FAILED
    this.character = 'MATT';
    this.day = 1;
    this.totalBoxes = 3;
    this.boxesInTundra = 3;
    this.carriedBoxes = 0;
    this.boxesScanned = 0;
    this.carryCap = 2;

    this.raceProgress = 0; // 0 -> 1
    this.speedMph = 60;
    this.playerLaneX = 0; // -1..1
    this.steerLeft = false;
    this.steerRight = false;
    this.boostHeld = false;
    this.brakeHeld = false;
    this.engineHeat = 0;
    this.engineOverheated = false;
    this.policeHeat = 0;
    this.policeActive = false;
    this.policeLaneX = 0.5;
    this.policeZ = 0.9;
    this.weather = 'CLEAR';
    this.closeTimer = 46;
    this.maxCloseTimer = 46;
    this.traffic = [];
    this.spawnTimer = 0.6;
    this.failReason = '';

    this.opX = 490;
    this.opVx = 0;
    this.opFacing = 1;
    this.opRunPhase = 0;
    this.left = false;
    this.right = false;
    this.scannerFlashTimer = 0;
    this.events = [];
  }

  startRun(day, totalBoxes, charKey, weatherKey = 'CLEAR') {
    this.day = day;
    this.totalBoxes = Math.max(1, totalBoxes);
    this.boxesInTundra = this.totalBoxes;
    this.carriedBoxes = 0;
    this.boxesScanned = 0;
    this.character = charKey;
    this.carryCap = charKey === 'MARCUS' ? 3 : 2;
    this.weather = weatherKey;
    this.phase = 'DRIVING';
    this.raceProgress = 0;
    this.speedMph = charKey === 'MARCUS' ? 58 : 70;
    this.playerLaneX = 0;
    this.engineHeat = 0;
    this.engineOverheated = false;
    this.policeHeat = 0;
    this.policeActive = false;
    this.traffic = [];
    this.spawnTimer = 0.5;
    this.maxCloseTimer = Math.max(38, Math.min(64, 40 + this.totalBoxes * 3.2 - (day - 1) * 1.2));
    this.closeTimer = this.maxCloseTimer;
    this.failReason = '';
    this.opX = 490;
    this.opVx = 0;
    this.opFacing = 1;
    this.opRunPhase = 0;
    this.scannerFlashTimer = 0;
  }

  update(dt) {
    if (this.phase === 'DONE' || this.phase === 'FAILED') return;
    this.closeTimer = Math.max(0, this.closeTimer - dt);
    if (this.closeTimer <= 0) {
      this.phase = 'FAILED';
      this.failReason = 'MISSED THE 5:00 PM UPS PICKUP!';
      return;
    }

    if (this.phase === 'DRIVING') {
      const isMatt = this.character === 'MATT';
      const cruiseMph = isMatt ? 76 : 61;
      const boostMph = isMatt ? 104 : 82;

      if (this.weather === 'SUMMER_HEAT') {
        if (this.boostHeld || this.speedMph > 84) {
          this.engineHeat = Math.min(1, this.engineHeat + 0.13 * dt);
          if (this.engineHeat >= 1) this.engineOverheated = true;
        } else {
          this.engineHeat = Math.max(0, this.engineHeat - (this.brakeHeld ? 0.34 : 0.26) * dt);
          if (this.engineOverheated && this.engineHeat <= 0.40) this.engineOverheated = false;
        }
      } else {
        this.engineHeat = 0;
        this.engineOverheated = false;
      }

      const targetMph = this.brakeHeld ? 32 : (this.engineOverheated ? 64 : (this.boostHeld ? boostMph : cruiseMph));
      const rate = this.brakeHeld ? 96 : (targetMph > this.speedMph ? (isMatt ? 48 : 35) : 36);
      if (this.speedMph < targetMph) this.speedMph = Math.min(targetMph, this.speedMph + rate * dt);
      else this.speedMph = Math.max(targetMph, this.speedMph - rate * dt);

      const sDir = (this.steerRight ? 1 : 0) - (this.steerLeft ? 1 : 0);
      this.playerLaneX = Math.max(-0.88, Math.min(0.88, this.playerLaneX + sDir * 1.9 * dt));

      this.raceProgress += (this.speedMph / 2350) * dt;
      if (this.raceProgress >= 1) {
        this.raceProgress = 1;
        this.phase = 'UPS_STORE';
        this.events.push('checkpoint');
        return;
      }

      // Traffic spawner (brisker, max 7 cars)
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.traffic.length < 7) {
        this.spawnTimer = 0.76 + Math.random() * 0.55;
        const lane = [-0.62, 0, 0.62][Math.floor(Math.random() * 3)];
        const kind = Math.random() < 0.22 ? 'POLICE' : (Math.random() < 0.55 ? 'SUV' : 'COUPE');
        this.traffic.push({ laneX: lane, z: 1.0, kind, speed: 46 + Math.random() * 14 });
      }

      for (let i = this.traffic.length - 1; i >= 0; i--) {
        const c = this.traffic[i];
        const rel = (this.speedMph - c.speed) * 0.011;
        c.z -= rel * dt;
        if (c.kind === 'POLICE' && c.z < 0.55 && c.z > 0.05 && this.speedMph > 80) {
          this.policeHeat = Math.min(1, this.policeHeat + dt * (isMatt ? 0.55 : 0.2));
        }
        if (c.z <= 0.12 && c.z >= 0.02 && Math.abs(c.laneX - this.playerLaneX) < 0.28) {
          this.speedMph = Math.max(28, this.speedMph - 34);
          this.traffic.splice(i, 1);
          this.events.push('hurt');
          continue;
        }
        if (c.z < -0.1 || c.z > 1.2) this.traffic.splice(i, 1);
      }
      if (this.policeHeat > 0) this.policeHeat = Math.max(0, this.policeHeat - dt * 0.18);
    } else if (this.phase === 'UPS_STORE') {
      const dir = (this.right ? 1 : 0) - (this.left ? 1 : 0);
      const top = this.character === 'MARCUS' ? 380 : 480;
      if (dir !== 0) {
        this.opVx = Math.max(-top, Math.min(top, this.opVx + dir * 3200 * dt));
        this.opFacing = dir;
      } else {
        const d = 2900 * dt;
        this.opVx = Math.abs(this.opVx) <= d ? 0 : this.opVx - Math.sign(this.opVx) * d;
      }
      this.opX = Math.max(380, Math.min(890, this.opX + this.opVx * dt));
      if (Math.abs(this.opVx) > 20) this.opRunPhase += Math.abs(this.opVx) * dt * 0.055;
      if (this.scannerFlashTimer > 0) this.scannerFlashTimer = Math.max(0, this.scannerFlashTimer - dt);
    }
  }

  nearUpsTundra() { return Math.abs(this.opX - this.UPS_TAILGATE_X) < 88; }
  nearUpsCounter() { return Math.abs(this.opX - this.UPS_COUNTER_X) < 92; }

  interactUpsStore() {
    if (this.phase !== 'UPS_STORE') return false;
    if (this.nearUpsTundra() && this.boxesInTundra > 0 && this.carriedBoxes < this.carryCap) {
      const take = Math.min(this.carryCap - this.carriedBoxes, this.boxesInTundra);
      this.boxesInTundra -= take;
      this.carriedBoxes += take;
      this.events.push('pouch');
      return true;
    }
    if (this.nearUpsCounter() && this.carriedBoxes > 0) {
      this.boxesScanned += this.carriedBoxes;
      this.carriedBoxes = 0;
      this.scannerFlashTimer = 0.25;
      this.events.push('click');
      if (this.boxesScanned >= this.totalBoxes) {
        this.phase = 'DONE';
        this.events.push('victory');
      }
      return true;
    }
    return false;
  }
}
