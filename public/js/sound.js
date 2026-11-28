// Sons do Meio-Termo, gerados na hora (sem arquivos). Todos curtos e baixinhos.
const Sound = (() => {
  let ctx = null;
  const on = () => localStorage.getItem('mt-sound') !== 'off';
  const ac = () => {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  // um "plim": nota com ataque rápido e cauda suave
  function tone(freq, at, dur = 0.35, vol = 0.18, type = 'sine') {
    const c = ac(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  // moedinha: nota com brilho metálico por cima
  function coin(freq, at, vol = 0.14) {
    tone(freq, at, 0.28, vol, 'triangle');
    tone(freq * 2.01, at, 0.18, vol * 0.35, 'sine');
    tone(freq * 3.02, at + 0.004, 0.1, vol * 0.15, 'sine');
  }
  // "fiuuu": sopro de ar que desce
  function whoosh(at, from = 2400, to = 500, dur = 0.38, vol = 0.07) {
    const c = ac(), len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
    src.buffer = buf; f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(c.destination); src.start(t); src.stop(t + dur);
  }
  const play = {
    in() { coin(1318.5, 0); coin(1975.5, 0.09); tone(2637, 0.2, 0.5, 0.04); },                       // entrou: plim-plim brilhante
    out() { whoosh(0); coin(1568, 0.16, 0.09); coin(1244.5, 0.24, 0.08); coin(987.8, 0.33, 0.07); }, // saiu: fiu + moedas descendo
    tap() { tone(880, 0, 0.05, 0.04, 'triangle'); },
    pop() { tone(660, 0, 0.08, 0.06); tone(990, 0.04, 0.1, 0.05); },
    advice() { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, i * 0.08, 0.6, 0.06)); },     // sininho do conselho
    notify() { tone(1318.5, 0, 0.4, 0.1); tone(987.8, 0.16, 0.6, 0.1); },
    piggy() { [784, 988, 1175, 1568].forEach((f, i) => coin(f, i * 0.07, 0.08)); },                // guardou: escadinha feliz
    del() { tone(392, 0, 0.18, 0.08, 'triangle'); tone(294, 0.08, 0.25, 0.07, 'triangle'); },
  };
  return {
    play(name) { if (!on()) return; try { play[name]?.(); } catch {} },
    on, toggle() { localStorage.setItem('mt-sound', on() ? 'off' : 'on'); if (on()) play.pop(); return on(); },
    unlock() { try { ac(); } catch {} },
  };
})();
