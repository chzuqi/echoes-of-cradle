/* ============================================================
 * 极简 Web Audio 科幻合成音效引擎（零外部音频依赖）
 * ============================================================ */

window.SFX = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(type, f1, f2, dur, gain = 0.08) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    laser() {
      tone('sawtooth', 760, 220, 0.11, 0.05);
    },
    missile() {
      tone('triangle', 260, 95, 0.18, 0.06);
    },
    pd() {
      tone('sine', 1200, 680, 0.06, 0.045);
    },
    hit() {
      tone('square', 170, 55, 0.12, 0.06);
    },
    shieldHit() {
      tone('sine', 520, 880, 0.09, 0.055);
    },
    explode() {
      tone('sawtooth', 140, 32, 0.34, 0.11);
    },
    weld() {
      tone('triangle', 420, 740, 0.12, 0.07);
    },
    merge() {
      tone('sine', 523, 784, 0.12, 0.08);
      setTimeout(() => tone('sine', 784, 1046, 0.18, 0.08), 80);
    },
    warp() {
      tone('sine', 180, 920, 0.36, 0.07);
    },
    blip() {
      tone('triangle', 620, 760, 0.045, 0.03);
    },
    pop() {
      tone('triangle', 460, 140, 0.09, 0.065);
    },
    wave() {
      tone('sawtooth', 260, 520, 0.14, 0.05);
      setTimeout(() => tone('sawtooth', 390, 780, 0.18, 0.055), 95);
    }
  };
})();
