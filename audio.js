// All sounds are synthesized locally and cached for the match.
(() => {
  'use strict';
  const rate = 24000, tau = 2 * Math.PI;
  const { sin, cos, exp, min, max } = Math;
  const wave = seconds => new Float32Array(Math.ceil(seconds * rate));

  // Constant-peak bandpass. The poles track the mouth shape of each call.
  function resonance(width) {
    const r = exp(-Math.PI * width / rate), r2 = r * r;
    let a = 0, y1 = 0, y2 = 0;
    return (x, hz, i) => {
      if (!(i % 16)) a = 2 * r * cos(tau * hz / rate);
      const y = x + a * y1 - r2 * y2;
      const out = (y - y2) * (1 - r2) * 0.5;
      y2 = y1;
      y1 = y;
      return out;
    };
  }

  // Seconds, loudness, vocal fold frequency, then three vocal tract resonances.
  const woo = [
    [0,    0,   233, 470, 1620, 3130],
    [.047, .37, 278, 580, 1740, 3380],
    [.113, .89, 360,1180, 1920, 3660],
    [.203, 1,   403,1260, 2010, 3510],
    [.296, .96, 367, 990, 1730, 3390],
    [.392, .63, 301, 630, 1190, 3220],
    [.448, .26, 266, 460, 1010, 3100],
    [.512, .68, 402, 553, 1120, 3190],
    [.609, 1,   551, 666, 1310, 3130],
    [.744, .98, 524, 630, 1190, 3040],
    [.878, .90, 474, 556, 1040, 2910],
    [.983, .62, 387, 485,  960, 2760],
    [1.07, .19, 243, 440, 1070, 2830],
    [1.095,0,   193, 400, 1160, 2900]
  ];
  const nene = [
    [0,    0,   370, 480, 1810, 3390],
    [.030, .55, 453, 490, 2130, 3670],
    [.067, 1,   618, 990, 2590, 3820],
    [.111, .91, 555, 730, 2980, 3930],
    [.147, .46, 460, 470, 2780, 3710],
    [.161, .08, 356, 430, 2390, 3580],
    [.179, .54, 397, 860, 2030, 3350],
    [.211, .84, 441, 960, 1870, 3260],
    [.262, .60, 320, 680, 1740, 3180],
    [.297, 0,   273, 490, 1890, 3320]
  ];

  function voice(name, side) {
    const hiss = name === 'hiss', repeat = name === 'nene';
    const curve = repeat ? nene : woo;
    const dur = hiss ? .73 : curve[curve.length-1][0] * (repeat ? 3 : 1);
    const out = wave(dur + .055);
    const pitch = side ? .80 : 1, throat = side ? .88 : 1;
    const f1 = resonance(240), f2 = resonance(320), f3 = resonance(510);
    const s1 = resonance(1040), s2 = resonance(2350);
    let phase = 0, alternate = 1, jitter = 1, k = 1, dc = 0;
    for (let i = 0; i < dur * rate; i++) {
      const t = i / rate, air = 2 * Math.random() - 1;
      if (hiss) {
        // Sharp initial spit, sustained turbulent air, then a breathy release.
        const edge = min(1, t * 245, (dur - t) * 3.65);
        const rasp = .9 + .07 * sin(tau * 43 * t) + .03 * sin(tau * 78 * t);
        const hissNoise = s1(air, throat * (2930 - 960 * t), i)
          + .72 * s2(air, throat * (6180 - 1320 * t), i);
        const breath = f1(air, throat * (1120 - 570 * t), i);
        out[i] = edge * Math.tanh((.83 + .73 * exp(-47*t) - .41*t) * rasp * hissNoise
          + (.7 + t) * breath);
        continue;
      }
      const syllable = repeat ? min(2, Math.floor(t / .297)) : 0;
      const local = t - .297 * syllable;
      if (local < curve[k-1][0]) k = 1;
      while (k < curve.length - 1 && local > curve[k][0]) k++;
      const a = curve[k-1], b = curve[k], m = (local - a[0]) / (b[0] - a[0]);
      const param = j => a[j] + (b[j] - a[j]) * m;
      const contour = syllable === 1 ? 1.085 : syllable === 2 ? .91 : 1;
      const vibrato = 1 + .028 * sin(tau * 6.7 * t) + .012 * sin(tau * 27 * t);
      phase += param(2) * contour * pitch * vibrato * jitter / rate;
      if (phase >= 1) {
        phase--;
        alternate *= -1;
        jitter = 1 + .054 * air;
      }
      // Shorter closing phase and alternating strong/weak pulses give a rough yowl.
      const pulse = phase < .42 ? sin(Math.PI * phase / .42)
        : phase < .56 ? -3 * sin(Math.PI * (phase - .42) / .14) : 0;
      const click = repeat && local > .161 ? .95 * exp(-135 * (local - .161)) : 0;
      const source = pulse * (1 + alternate * (side ? .28 : .18))
        + air * (.10 + click + .04 * sin(tau * 37 * t));
      const low = f1(source, throat * param(3), i);
      const mid = f2(source, throat * param(4), i);
      const high = f3(source, throat * param(5), i);
      const sample = Math.tanh(1.45 * low + (repeat ? 1.18 : .92) * mid
        + .61 * high + .08 * source);
      dc += .016 * (sample - dc);
      out[i] = param(1) * (sample - dc);
    }
    // A short, quiet reflection keeps the calls in the same acoustic space.
    for (let i = out.length - 1; i >= 1128; i--) {
      out[i] += .114 * out[i - 648] + .063 * out[i - 1128];
    }
    return out;
  }

  // Start, duration, pitch, relative gain, optional pitch glide.
  const cues = {
    click: [[0,.059,970,.6,1190]],
    pose: [[0,.071,418,.62,599],[.049,.088,785,.48,842]],
    ready: [[0,.113,1047,.65],[.032,.095,1568,.27]],
    start: [[0,.092,392,1],[.075,.098,523,1],[.15,.094,659,1],[.225,.177,784,1]],
    hit: [[0,.132,260,1,68],[0,.064,550,.23,132]],
    counter: [[0,.093,660,1,1319],[.06,.146,1568,.7],[.094,.132,1047,.64]],
    win: [[0,.116,523,1],[.099,.111,659,1],[.198,.114,784,1],[.327,.183,1047,1],
      [.508,.092,784,.9],[.594,.341,1047,1],[.594,.335,659,.52],[.594,.335,523,.42]],
    lose: [[0,.164,493,1],[.14,.164,440,1],[.28,.167,392,1],[.446,.36,330,1,208]]
  };
  function chip(name) {
    const notes = cues[name];
    const out = wave(max(...notes.map(([s,d]) => s + d)));
    for (const [start, d, hz, gain, end = hz] of notes) {
      const offset = Math.round(start * rate);
      for (let i = 0; i < d * rate && i + offset < out.length; i++) {
        const t = i / rate, u = t / d;
        const p = tau * t * (hz + .5 * u * (end - hz));
        const env = min(1,t * 330,(1 - u) * 3) * (1 - .42 * u);
        let tone = sin(p) + .21 * sin(3*p) + .075 * sin(5*p);
        if (name === 'hit') tone += 1.1 * (Math.random() * 2 - 1) * exp(-50*t);
        out[offset+i] += tone * env * gain;
      }
    }
    return out;
  }

  let ctx, bus, muted = false;
  const cache = new Map(), active = new Set(), prepared = new Map();
  // Use spare time before the first interaction to avoid a hiccup mid-attack.
  if (window.requestIdleCallback) {
    const queue = ['hiss','woo','nene','hiss','woo','nene'];
    window.requestIdleCallback(function prepare() {
      const side = queue.length <= 3 ? 1 : 0;
      const name = queue.shift(), id = name + side;
      if (!cache.has(id)) prepared.set(id, voice(name, side));
      if (queue.length) window.requestIdleCallback(prepare);
    });
  }
  function unlock() {
    try {
      if (!ctx || ctx.state === 'closed') {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio();
        bus = ctx.createGain();
        bus.gain.value = muted ? 0 : 1;
        bus.connect(ctx.destination);
        cache.clear();
      }
      if (ctx.state !== 'running') ctx.resume()?.catch(() => {});
    } catch (_) { /* Sound is optional on devices with restricted playback. */ }
  }
  function mute(value) {
    muted = !!value;
    if (!bus) return;
    bus.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, .006);
    if (muted) for (const src of active) src.stop(ctx.currentTime + .025);
  }
  function play(name, side = 0) {
    if (muted || !ctx || !bus) return;
    const cat = name === 'hiss' || name === 'woo' || name === 'nene';
    if (!cat && !Object.hasOwn(cues, name)) return;
    const id = name + (cat && side ? 1 : 0);
    try {
      if (!cache.has(id)) {
        const data = prepared.get(id) || (cat ? voice(name, side) : chip(name));
        prepared.delete(id);
        let energy = 0, peak = .001;
        for (const sample of data) {
          energy += sample * sample;
          peak = max(peak, Math.abs(sample));
        }
        const rms = cat ? (name === 'hiss' ? .092 : .132)
          : ({click:.042, pose:.056, ready:.043, hit:.092})[name] || .078;
        const level = min(.43/peak, rms / Math.sqrt(energy / data.length));
        for (let i = 0; i < data.length; i++) data[i] *= level;
        const buf = ctx.createBuffer(1, data.length, rate);
        buf.getChannelData(0).set(data);
        cache.set(id, buf);
      }
      const src = ctx.createBufferSource();
      src.buffer = cache.get(id);
      if (cat && ctx.createStereoPanner) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = side ? .24 : -.24;
        src.connect(pan);
        pan.connect(bus);
      } else src.connect(bus);
      src.onended = () => active.delete(src);
      src.start();
      active.add(src);
    } catch (_) { /* Keep the battle playable even if audio is unavailable. */ }
  }
  window.SFX = { unlock, mute, play };
})();
