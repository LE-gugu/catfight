// The two recorded calls, synthesized hiss and arcade effects share one Web Audio bus.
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

  // The sound bank ships with the page. Decode short PCM clips synchronously
  // so even the very first attack can start on the same frame as the hit.
  const recordings = window.CatRecordings || {};
  function recorded(name) {
    const bytes = atob(recordings[name]);
    const data = new Float32Array(bytes.length / 2);
    for (let j = 0; j < data.length; j++) {
      const raw = bytes.charCodeAt(2*j) | bytes.charCodeAt(2*j+1) << 8;
      data[j] = (raw >= 32768 ? raw - 65536 : raw) / 32768;
    }
    return data;
  }

  function hiss(side) {
    const dur = .73, out = wave(dur + .055), throat = side ? .88 : 1;
    const f1 = resonance(240), s1 = resonance(1040), s2 = resonance(2350);
    for (let i = 0; i < dur * rate; i++) {
      const t = i / rate, air = 2 * Math.random() - 1;
      const edge = min(1, t * 245, (dur - t) * 3.65);
      const rasp = .9 + .07 * sin(tau * 43 * t) + .03 * sin(tau * 78 * t);
      const hissNoise = s1(air, throat * (2930 - 960 * t), i)
        + .72 * s2(air, throat * (6180 - 1320 * t), i);
      const breath = f1(air, throat * (1120 - 570 * t), i);
      out[i] = edge * Math.tanh((.83 + .73 * exp(-47*t) - .41*t) * rasp * hissNoise
        + (.7 + t) * breath);
    }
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
    const queue = ['hiss0','hiss1', ...Object.keys(recordings)];
    window.requestIdleCallback(function prepare() {
      const id = queue.shift();
      if (!cache.has(id)) prepared.set(id, id.startsWith('hiss') ? hiss(id === 'hiss1') : recorded(id));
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
    const clip = Object.hasOwn(recordings, name);
    const cat = name === 'hiss' || clip;
    if (!cat && !Object.hasOwn(cues, name)) return;
    const id = name === 'hiss' ? name + (side ? 1 : 0) : name;
    try {
      if (!cache.has(id)) {
        const data = prepared.get(id) || (clip ? recorded(name) : cat ? hiss(side) : chip(name));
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
