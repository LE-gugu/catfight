// The combat simulation is independent of rendering, audio and wall-clock time.
(() => {
  'use strict';
  const FUR = 0, ARCH = 1, TILT = 2;
  const HISS = 0, YOWL = 1, TRIPLE = 2;
  const CD = Object.freeze([3.6, 5.8, 5.4]);
  const CAST = Object.freeze([0.4, 1.4, 1.5]);
  const GLOBAL = 2.2, POSE = 1;
  const PRESSURE = [1.8, 0, 0.7];
  const EPS = 1e-8;
  const countDown = (n, dt) => n <= dt + EPS ? 0 : n - dt;
  const cat = () => ({pose: FUR, poseCd: 0, cds: [0,0,0], buff: false, cast: null});

  class Duel {
    constructor(random = Math.random) {
      this.t = this.meter = 0;
      this.winner = null;
      this.cats = [cat(), cat()];
      this.events = [];
      this.random = random;
      // The CPU only sees public actions, after its reaction delay.
      this.ai = {
        inbox: [], seen: FUR, seenAt: -1, habits: [], hold: 0,
        nextPose: 2 + random(), nextVoice: 1.5 + random() * 0.7
      };
    }
    get scale() {
      return 2 ** (Math.max(0, this.t - 36) / 16);
    }
    pose(id) { return this._pose(0, id); }
    voice(id) { return this._voice(0, id); }

    _signal(type, side, id) {
      this.events.push({type, side, id});
      if (side === 0 && (type === 'cast' || type === 'pose')) {
        this.ai.inbox.push({type, id, at: this.t, due: this.t + 0.31 + this.random()*0.60});
      }
    }
    _pose(side, id) {
      const c = this.cats[side];
      if (this.winner !== null || ![FUR,ARCH,TILT].includes(id) || c.pose === id || c.poseCd) return false;
      c.pose = id;
      c.poseCd = POSE;
      this._signal('pose', side, id);
      return true;
    }
    _voice(side, id) {
      const c = this.cats[side];
      if (this.winner !== null || ![HISS,YOWL,TRIPLE].includes(id) || c.cds[id] || c.cast) return false;
      c.cds.forEach((n, i) => { c.cds[i] = Math.max(n, i === id ? CD[id] : GLOBAL); });
      c.cast = {id, total: CAST[id], left: CAST[id], boost: c.buff, pulses: 0};
      c.buff = false;
      this._signal('cast', side, id);
      return true;
    }
    _charge(side, id) {
      if (this.cats[side].buff) return;
      this.cats[side].buff = true;
      this._signal('buff', side, id);
    }
    _impact(side) {
      const actor = this.cats[side], other = this.cats[1-side];
      const cast = actor.cast;
      if (!cast) return; // A hiss can cancel a yowl due on the very same tick.
      const {id, boost} = cast;
      // Keep the caller even if the defender reflects this pulse.
      if (cast.pulses++ === 0) this._signal('call', side, id);
      else this.events.push({type:'repeat', side, id, pulse:cast.pulses-1});
      let point = side, amount, label = '';
      if (id === HISS) {
        amount = 8 + (actor.pose === FUR ? 4 : 0);
        if (other.pose === TILT) {
          amount += 6;
          label = '抓住破绽';
        } else if (other.pose === ARCH) {
          amount = 2;
          label = '格挡';
          this._charge(1-side, id);
        }
        if (other.cast?.id === YOWL) {
          other.cast = null;
          label = '打断老吴';
        }
      } else if (id === YOWL) {
        amount = 18;
        if (other.pose === FUR) {
          amount = 26;
          label = '震散炸毛';
        } else if (other.pose === ARCH) {
          amount = 10;
          label = '格挡';
          this._charge(1-side, id);
        }
      } else {
        amount = 4;
        if (other.pose === ARCH) {
          amount = 6;
          if (other.buff) {
            other.buff = false;
            this._charge(side, id);
            label = '抢走蓄势';
          } else label = '破防';
        } else if (other.pose === TILT) {
          point = 1-side;
          label = '反弹';
        }
      }
      if (id !== TRIPLE || cast.pulses === 3) actor.cast = null;
      const power = Math.round(amount * (boost ? 1.5 : 1) * this.scale);
      this.meter += point === 0 ? power : -power;
      this.events.push({type: 'hit', side: point, id, power, counter: !!label, label});
    }

    step(dt) {
      if (this.winner !== null || !(dt > 0) || !Number.isFinite(dt)) return;
      // Keep sub-frame ordering stable even on a slower display.
      if (dt > 0.025) {
        for (let rest = dt; rest > EPS && this.winner === null; rest -= 0.025) this.step(Math.min(rest, 0.025));
        return;
      }
      this.t += dt;
      this.meter += (PRESSURE[this.cats[0].pose] - PRESSURE[this.cats[1].pose]) * dt * this.scale;
      const due = [];
      this.cats.forEach((c, side) => {
        c.poseCd = countDown(c.poseCd, dt);
        for (let i = 0; i < 3; i++) c.cds[i] = countDown(c.cds[i], dt);
        const cast = c.cast;
        if (!cast) return;
        const threshold = cast.id === TRIPLE ? (2 - cast.pulses)*0.4 : 0;
        const delay = cast.left - threshold;
        cast.left = countDown(cast.left, dt);
        if (delay <= dt + EPS) due.push({side, id: cast.id, delay});
      });
      // Earlier release first. At a tie, apply a possible interrupt first.
      due.sort((a,b) => Math.abs(a.delay - b.delay) < EPS ? a.id - b.id : a.delay - b.delay);
      // Resolve simultaneous releases together, stop as soon as an earlier one wins.
      for (let i = 0; i < due.length && Math.abs(this.meter) < 100 - EPS; i++) {
        const when = due[i].delay;
        this._impact(due[i].side);
        if (due[i+1] && Math.abs(when - due[i+1].delay) <= EPS) this._impact(due[++i].side);
      }
      if (Math.abs(this.meter) >= 100 - EPS) {
        this.winner = this.meter > 0 ? 0 : 1;
        this.meter = this.winner ? -100 : 100;
        this._signal('end', this.winner, this.cats[this.winner].pose);
        return;
      }
      this._think();
    }

    _pick(weights) {
      let roll = this.random() * (weights[0] + weights[1] + weights[2]);
      for (let i = 0; i < 3; i++) {
        roll -= weights[i];
        if (roll < 0) return i;
      }
      return -1;
    }
    _attack(id) {
      if (!this._voice(1, id)) return false;
      this.ai.nextVoice = this.t + 2.45 + this.random() * 1.15;
      return true;
    }
    _think() {
      const ai = this.ai, cpu = this.cats[1], t = this.t, rand = this.random;
      while (ai.inbox.length && ai.inbox[0].due <= t) {
        const {type, id, at} = ai.inbox.shift();
        if (type === 'pose') {
          ai.seen = id;
          ai.seenAt = at;
          continue;
        }
        const repeats = ai.habits.filter(v => v === id).length;
        ai.habits.push(id);
        if (ai.habits.length > 4) ai.habits.shift();
        const release = at + CAST[id];
        if (t >= release) continue;
        if (id === YOWL && t + CAST[HISS] < release && rand() < 0.37 + repeats * 0.12 && this._attack(HISS)) {
          continue;
        }
        if (rand() < 0.37 + repeats * 0.12) {
          const defense = id === TRIPLE ? TILT : ARCH;
          if (cpu.pose === defense || this._pose(1, defense)) {
            ai.hold = release + 0.18 + rand()*0.4;
          }
        }
      }
      if (t >= ai.nextPose && t > ai.hold && !cpu.poseCd) {
        // Sometimes anticipate a familiar voice, sometimes bluff or push.
        const weights = [6, 2, 1];
        for (const v of ai.habits) weights[v === TRIPLE ? TILT : ARCH] += 0.8;
        this._pose(1, this._pick(weights));
        ai.nextPose = t + 1.55 + rand()*1.7;
      }
      if (t < ai.nextVoice) return;
      const weights = [[3,7,2],[2,3,8],[8,4,1]][ai.seen].slice();
      if (cpu.pose === FUR) weights[HISS] += 1;
      if (ai.seen === TILT && t - ai.seenAt > 2) weights[TRIPLE] = 0;
      for (let i = 0; i < 3; i++) if (cpu.cds[i]) weights[i] = 0;
      if (weights.some(Boolean)) this._attack(this._pick(weights));
    }
  }
  Object.assign(Duel, {CD, GLOBAL, POSE, CAST});
  globalThis.Duel = Duel;
})();
