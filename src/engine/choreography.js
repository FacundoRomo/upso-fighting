// Pure per-fighter choreography & procedural transform curves for realistic,
// distinct anticipation, momentum, recoil, and follow-through.

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function easeOutCubic(t) {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

export function easeInQuad(t) {
  const c = clamp01(t);
  return c * c;
}

export function easeInOutQuad(t) {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function makeTransform(pose = 0, offsetX = 0, offsetY = 0, scaleX = 1, scaleY = 1, rot = 0, lean = 0) {
  return { pose, offsetX, offsetY, scaleX, scaleY, rot, lean };
}

function getSpecialTransform(id, t, time) {
  switch (id) {
    case 'facundo': {
      // startup: 12, active: 6, recovery: 15 (total 33)
      if (t < 12) {
        const p = easeOutCubic(t / 12);
        const jitter = Math.sin(t * 2.6 + time * 0.02) * 1.4;
        return makeTransform(
          0,
          lerp(0, -4, p),
          lerp(0, 6, p) + jitter,
          lerp(1, 1.06, p),
          lerp(1, 0.91, p),
          lerp(0, -0.04, p),
          lerp(0, -0.14, p)
        );
      }
      if (t < 20) {
        const p = easeOutCubic((t - 12) / 8);
        return makeTransform(
          2,
          lerp(-4, 10, p),
          lerp(6, -1, p),
          lerp(1.06, 1.10, p),
          lerp(0.91, 0.95, p),
          lerp(-0.04, 0.06, p),
          lerp(-0.14, 0.18, p)
        );
      }
      const p = easeInOutQuad((t - 20) / 13);
      return makeTransform(
        t < 25 ? 2 : 0,
        lerp(10, 0, p),
        lerp(-1, 0, p),
        lerp(1.10, 1, p),
        lerp(0.95, 1, p),
        lerp(0.06, 0, p),
        lerp(0.10, 0, p)
      );
    }

    case 'franco': {
      // startup: 11, active: 14, recovery: 16 (total 41)
      if (t < 11) {
        const p = easeOutCubic(t / 11);
        return makeTransform(
          0,
          lerp(0, -7, p),
          lerp(0, 4, p),
          lerp(1, 1.08, p),
          lerp(1, 0.89, p),
          lerp(0, -0.18, p),
          lerp(0, -0.18, p)
        );
      }
      if (t < 25) {
        const p = easeOutCubic((t - 11) / 6);
        return makeTransform(
          3,
          lerp(-7, 8, p),
          lerp(4, 0, p),
          lerp(1.08, 1.09, p),
          lerp(0.89, 0.98, p),
          lerp(-0.18, 0.17, p),
          lerp(-0.18, 0.22, p)
        );
      }
      const u = clamp01((t - 25) / 16);
      const damp = Math.exp(-u * 4.2) * Math.sin(u * Math.PI * 3.5);
      const p = easeInOutQuad(u);
      return makeTransform(
        t < 31 ? 3 : 0,
        lerp(8, 0, p),
        0,
        lerp(1.09, 1, p),
        lerp(0.98, 1, p),
        lerp(0.17, 0, p) + damp * 0.08,
        lerp(0.22, 0, p) + damp * 0.05
      );
    }

    case 'franquito': {
      // startup: 10, active: 6, recovery: 16 (total 32)
      if (t < 10) {
        const p = easeOutCubic(t / 10);
        return makeTransform(
          1,
          lerp(0, -6, p),
          lerp(0, 4, p),
          lerp(1, 1.06, p),
          lerp(1, 0.91, p),
          lerp(0, -0.10, p),
          lerp(0, -0.17, p)
        );
      }
      if (t < 20) {
        const p = easeOutCubic((t - 10) / 10);
        const hop = -Math.sin(p * Math.PI) * 8;
        return makeTransform(
          3,
          lerp(-6, 7, p),
          hop,
          lerp(1.06, 1.04, p),
          lerp(0.91, 1.05, p),
          lerp(-0.10, 0.11, p),
          lerp(-0.17, 0.19, p)
        );
      }
      const u = clamp01((t - 20) / 12);
      const squash = Math.sin(u * Math.PI);
      return makeTransform(
        0,
        lerp(7, 0, easeOutCubic(u)),
        squash * 3,
        lerp(1.08, 1, easeOutCubic(u)),
        lerp(0.88, 1, easeOutCubic(u)),
        lerp(0.08, 0, easeOutCubic(u)),
        lerp(0.12, 0, easeOutCubic(u))
      );
    }

    case 'chane': {
      // startup: 11, active: 6, recovery: 16 (total 33)
      if (t < 11) {
        const p = easeOutCubic(t / 11);
        return makeTransform(
          2,
          lerp(0, -8, p),
          lerp(0, 2, p),
          lerp(1, 1.03, p),
          lerp(1, 0.93, p),
          lerp(0, -0.12, p),
          lerp(0, -0.21, p)
        );
      }
      if (t < 21) {
        const p = easeOutCubic((t - 11) / 6);
        return makeTransform(
          3,
          lerp(-8, 12, p),
          0,
          lerp(1.03, 1.09, p),
          lerp(0.93, 0.97, p),
          lerp(-0.12, 0.10, p),
          lerp(-0.21, 0.21, p)
        );
      }
      const p = easeInOutQuad((t - 21) / 12);
      return makeTransform(
        t < 26 ? 3 : 0,
        lerp(12, 0, p),
        0,
        lerp(1.09, 1, p),
        lerp(0.97, 1, p),
        lerp(0.10, 0, p),
        lerp(0.21, 0, p)
      );
    }

    case 'eze': {
      // startup: 10, active: 6, recovery: 15 (total 31)
      if (t < 10) {
        const p = easeOutCubic(t / 10);
        return makeTransform(
          0,
          lerp(0, -7, p),
          lerp(0, 3, p),
          lerp(1, 1.04, p),
          lerp(1, 0.94, p),
          lerp(0, -0.07, p),
          lerp(0, -0.15, p)
        );
      }
      if (t < 19) {
        const p = easeOutCubic((t - 10) / 6);
        return makeTransform(
          3,
          lerp(-7, 6, p),
          lerp(3, -7, p),
          lerp(1.04, 1.06, p),
          lerp(0.94, 1.01, p),
          lerp(-0.07, 0.08, p),
          lerp(-0.15, 0.14, p)
        );
      }
      const p = easeInOutQuad((t - 19) / 12);
      return makeTransform(
        t < 24 ? 3 : 0,
        lerp(6, 0, p),
        lerp(-7, 0, p),
        lerp(1.06, 1, p),
        lerp(1.01, 1, p),
        lerp(0.08, 0, p),
        lerp(0.14, 0, p)
      );
    }

    case 'julito': {
      // startup: 12, active: 6, recovery: 16 (total 34)
      if (t < 12) {
        const p = easeOutCubic(t / 12);
        return makeTransform(
          1,
          lerp(0, -6, p),
          lerp(0, 4, p),
          lerp(1, 1.05, p),
          lerp(1, 0.92, p),
          lerp(0, -0.17, p),
          lerp(0, -0.16, p)
        );
      }
      if (t < 21) {
        const p = easeOutCubic((t - 12) / 6);
        return makeTransform(
          2,
          lerp(-6, 10, p),
          lerp(4, 1, p),
          lerp(1.05, 1.08, p),
          lerp(0.92, 0.96, p),
          lerp(-0.17, 0.16, p),
          lerp(-0.16, 0.19, p)
        );
      }
      const p = easeInOutQuad((t - 21) / 13);
      return makeTransform(
        t < 27 ? 2 : 0,
        lerp(10, 0, p),
        lerp(1, 0, p),
        lerp(1.08, 1, p),
        lerp(0.96, 1, p),
        lerp(0.16, 0, p),
        lerp(0.19, 0, p)
      );
    }

    case 'alfre': {
      // startup: 12, active: 6, recovery: 16 (total 34)
      if (t < 12) {
        const p = easeOutCubic(t / 12);
        return makeTransform(
          0,
          lerp(0, -3, p),
          0,
          lerp(1, 0.99, p),
          lerp(1, 1.03, p),
          lerp(0, -0.09, p),
          lerp(0, -0.11, p)
        );
      }
      if (t < 21) {
        const p = easeOutCubic((t - 12) / 6);
        return makeTransform(
          2,
          lerp(-3, 6, p),
          0,
          lerp(0.99, 1.06, p),
          lerp(1.03, 1.0, p),
          lerp(-0.09, 0.05, p),
          lerp(-0.11, 0.15, p)
        );
      }
      const p = easeInOutQuad((t - 21) / 13);
      return makeTransform(
        t < 27 ? 2 : 0,
        lerp(6, 0, p),
        0,
        lerp(1.06, 1, p),
        1,
        lerp(0.05, 0, p),
        lerp(0.15, 0, p)
      );
    }

    case 'luquitas': {
      // startup: 10, active: 13, recovery: 15 (total 38)
      if (t < 10) {
        const p = easeOutCubic(t / 10);
        return makeTransform(
          0,
          lerp(0, -4, p),
          0,
          lerp(1, 0.97, p),
          lerp(1, 1.06, p),
          lerp(0, -0.11, p),
          lerp(0, -0.12, p)
        );
      }
      if (t < 23) {
        const p = easeOutCubic((t - 10) / 6);
        return makeTransform(
          2,
          lerp(-4, 10, p),
          0,
          lerp(0.97, 1.07, p),
          lerp(1.06, 0.98, p),
          lerp(-0.11, 0.09, p),
          lerp(-0.12, 0.17, p)
        );
      }
      const p = easeInOutQuad((t - 23) / 15);
      return makeTransform(
        t < 30 ? 2 : 0,
        lerp(10, 0, p),
        0,
        lerp(1.07, 1, p),
        lerp(0.98, 1, p),
        lerp(0.09, 0, p),
        lerp(0.17, 0, p)
      );
    }

    default:
      return makeTransform(t < 5 ? 0 : 2, 0, 0, 1, 1, 0, 0);
  }
}

function getSuperTransform(id, t) {
  switch (id) {
    case 'facundo': {
      // total 64
      if (t < 17) {
        const bob = Math.abs(Math.sin(t * 1.4)) * 3;
        return makeTransform(
          Math.floor(t / 3) % 2,
          0,
          4 - bob,
          1.04,
          0.92,
          0.02,
          0.08
        );
      }
      if (t < 26) {
        const u = clamp01((t - 17) / 8);
        const hopY = -Math.sin(u * Math.PI) * 42;
        const slam = t >= 22;
        const p = slam ? easeOutCubic((t - 22) / 4) : 0;
        return makeTransform(
          slam ? 2 : 4,
          slam ? lerp(0, 6, p) : 0,
          hopY,
          slam ? lerp(1, 1.08, p) : 0.97,
          slam ? lerp(1, 0.92, p) : 1.06,
          slam ? lerp(-0.10, 0.16, p) : -0.10,
          slam ? lerp(-0.06, 0.20, p) : -0.06
        );
      }
      if (t < 57) {
        const hitFrames = [28, 36, 44, 52];
        let recoil = 0;
        for (const hf of hitFrames) {
          if (t >= hf && t < hf + 5) {
            recoil = Math.max(recoil, 1 - (t - hf) / 5);
          }
        }
        return makeTransform(
          2,
          -recoil * 5,
          0,
          1.05 + recoil * 0.04,
          0.97,
          0.05 - recoil * 0.04,
          0.12 - recoil * 0.06
        );
      }
      const p = easeInOutQuad((t - 57) / 7);
      return makeTransform(0, 0, 0, lerp(1.05, 1, p), lerp(0.97, 1, p), lerp(0.05, 0, p), lerp(0.12, 0, p));
    }

    case 'franco': {
      // total 58
      if (t < 22) {
        const p = easeInOutQuad(t / 22);
        return makeTransform(
          0,
          lerp(0, -5, p),
          lerp(0, -2, p),
          lerp(1, 1.15, p),
          lerp(1, 1.07, p),
          lerp(0, -0.15, p),
          lerp(0, -0.12, p)
        );
      }
      if (t < 28) {
        const vib = Math.sin(t * 2.4) * 0.02;
        return makeTransform(
          0,
          -5 + Math.sin(t * 3.1) * 1.4,
          -2,
          1.16 + vib,
          1.07 - vib * 0.5,
          -0.14,
          -0.11
        );
      }
      if (t < 49) {
        const u = clamp01((t - 28) / 21);
        const snap = easeOutCubic(Math.min(1, u * 3.2));
        const recoilX = Math.sin(Math.min(1, u * 1.5) * Math.PI) * -7;
        return makeTransform(
          3,
          recoilX,
          0,
          lerp(1.15, 0.96, easeOutCubic(u)),
          lerp(1.07, 0.97, easeOutCubic(u)),
          lerp(-0.14, 0.15, snap),
          lerp(-0.11, 0.20, snap)
        );
      }
      const p = easeInOutQuad((t - 49) / 9);
      return makeTransform(
        0,
        lerp(-3, 0, p),
        0,
        lerp(0.96, 1, p),
        lerp(0.97, 1, p),
        lerp(0.15, 0, p),
        lerp(0.20, 0, p)
      );
    }

    case 'franquito': {
      // total 54
      if (t < 6) {
        const p = easeOutCubic(t / 6);
        return makeTransform(
          0,
          0,
          lerp(0, 6, p),
          lerp(1, 1.14, p),
          lerp(1, 0.80, p),
          0,
          lerp(0, -0.10, p)
        );
      }
      if (t < 12) {
        const p = easeOutCubic((t - 6) / 6);
        return makeTransform(
          4,
          0,
          0,
          lerp(1.14, 0.95, p),
          lerp(0.80, 1.08, p),
          lerp(0, -0.14, p),
          lerp(-0.10, -0.04, p)
        );
      }
      if (t < 41) {
        const tossFrames = [12, 18, 24, 30, 36];
        let inToss = false;
        let local = 0;
        for (const tf of tossFrames) {
          if (t >= tf && t < tf + 6) {
            inToss = true;
            local = t - tf;
            break;
          }
        }
        if (inToss) {
          const throwPose = local < 4 ? 3 : 4;
          const snap = local < 2 ? easeOutCubic(local / 2) : 1 - (local - 2) / 4;
          const rot = local < 4 ? lerp(-0.10, 0.16, snap) : lerp(0.12, -0.10, (local - 4) / 2);
          const lean = local < 4 ? lerp(-0.08, 0.16, snap) : lerp(0.12, -0.10, (local - 4) / 2);
          return makeTransform(throwPose, local < 3 ? 4 : -4, 0, 1.03, 1.02, rot, lean);
        }
        return makeTransform(4, 0, 0, 0.98, 1.03, -0.10, -0.06);
      }
      if (t < 46) {
        return makeTransform(4, 0, 0, 0.94, 1.09, 0.10, 0.06);
      }
      const p = easeOutCubic((t - 46) / 8);
      return makeTransform(
        0,
        0,
        lerp(6, 0, p),
        lerp(1.13, 1, p),
        lerp(0.84, 1, p),
        lerp(0.08, 0, p),
        lerp(0.08, 0, p)
      );
    }

    case 'chane': {
      // total 54
      if (t < 9) {
        const p = easeOutCubic(t / 9);
        return makeTransform(
          0,
          0,
          lerp(0, 7, p),
          lerp(1, 1.15, p),
          lerp(1, 0.78, p),
          lerp(0, 0.06, p),
          lerp(0, 0.08, p)
        );
      }
      if (t < 25) {
        const u = clamp01((t - 9) / 16);
        // Full tucked forward somersault spin!
        return makeTransform(4, 0, 0, 0.96, 1.04, u * Math.PI * 2, 0);
      }
      if (t < 32) {
        return makeTransform(3, 0, 0, 0.92, 1.16, 0.18, 0.14);
      }
      if (t < 43) {
        const p = easeOutCubic((t - 32) / 11);
        return makeTransform(
          3,
          lerp(8, 2, p),
          lerp(6, 0, p),
          lerp(1.16, 1.03, p),
          lerp(0.82, 0.96, p),
          lerp(0.14, 0.06, p),
          lerp(0.18, 0.08, p)
        );
      }
      const p = easeInOutQuad((t - 43) / 11);
      return makeTransform(
        0,
        lerp(2, 0, p),
        0,
        lerp(1.03, 1, p),
        lerp(0.96, 1, p),
        lerp(0.06, 0, p),
        lerp(0.08, 0, p)
      );
    }

    case 'eze': {
      // total 56
      if (t < 14) {
        const u = clamp01(t / 14);
        const sip = Math.sin(u * Math.PI);
        return makeTransform(
          0,
          0,
          -sip * 4,
          lerp(1, 1.02, sip),
          lerp(0.93, 1.04, u),
          lerp(-0.10, 0.06, u),
          lerp(-0.08, 0.04, u)
        );
      }
      if (t < 33) {
        const tossFrames = [14, 20, 26];
        let local = 0;
        for (const tf of tossFrames) {
          if (t >= tf && t < tf + 6) {
            local = t - tf;
            break;
          }
        }
        const release = local >= 2;
        const p = release ? easeOutCubic((local - 2) / 4) : easeOutCubic(local / 2);
        return makeTransform(
          release ? 3 : 0,
          release ? lerp(-4, 6, p) : lerp(0, -4, p),
          release ? -6 * (1 - p * 0.4) : 2,
          release ? 1.06 : 0.98,
          release ? 1.01 : 0.95,
          release ? lerp(-0.06, 0.10, p) : -0.06,
          release ? lerp(-0.12, 0.16, p) : -0.12
        );
      }
      if (t < 47) {
        const p = easeOutCubic((t - 33) / 7);
        return makeTransform(
          2,
          lerp(-2, 12, p),
          0,
          lerp(1, 1.08, p),
          lerp(1, 0.95, p),
          lerp(0, 0.10, p),
          lerp(0, 0.21, p)
        );
      }
      const p = easeInOutQuad((t - 47) / 9);
      return makeTransform(
        0,
        lerp(12, 0, p),
        0,
        lerp(1.08, 1, p),
        lerp(0.95, 1, p),
        lerp(0.10, 0, p),
        lerp(0.21, 0, p)
      );
    }

    case 'julito': {
      // total 64
      if (t < 5) {
        const p = easeOutCubic(t / 5);
        return makeTransform(0, 0, lerp(0, 5, p), lerp(1, 1.06, p), lerp(1, 0.88, p), lerp(0, 0.12, p), lerp(0, 0.08, p));
      }
      if (t < 13) {
        const p = easeOutCubic((t - 5) / 8);
        return makeTransform(
          1,
          lerp(0, -6, p),
          lerp(5, 2, p),
          lerp(1.06, 1.02, p),
          lerp(0.88, 0.96, p),
          lerp(0.12, -0.14, p),
          lerp(0.08, -0.20, p)
        );
      }
      if (t < 17) {
        return makeTransform(
          0,
          Math.sin(t * 3.8) * 2,
          Math.sin(t * 3) * 3,
          1.05,
          0.95,
          0.02,
          0.06
        );
      }
      if (t < 51) {
        const bounce = -Math.abs(Math.sin(t * 0.7)) * 6;
        return makeTransform(
          Math.floor(t / 3) % 2 === 0 ? 1 : 2,
          6,
          bounce,
          1.04,
          0.97,
          0.16,
          0.15
        );
      }
      const p = easeInOutQuad((t - 51) / 13);
      return makeTransform(
        t < 58 ? 1 : 0,
        lerp(-4, 0, p),
        0,
        lerp(1.05, 1, p),
        lerp(0.95, 1, p),
        lerp(-0.14, 0, p),
        lerp(-0.16, 0, p)
      );
    }

    case 'alfre': {
      // total 62
      if (t < 13) {
        const p = easeOutCubic(t / 13);
        return makeTransform(
          0,
          0,
          lerp(0, -20, p),
          lerp(1, 0.99, p),
          lerp(1, 1.05, p),
          lerp(0, -0.06, p),
          lerp(0, -0.04, p)
        );
      }
      if (t < 20) {
        const p = easeOutCubic((t - 13) / 7);
        return makeTransform(
          2,
          lerp(0, 5, p),
          lerp(-20, -14, p),
          lerp(0.99, 1.06, p),
          lerp(1.05, 1.0, p),
          lerp(-0.06, 0.08, p),
          lerp(-0.04, 0.14, p)
        );
      }
      if (t < 53) {
        const idx = Math.floor((t - 20) / 5);
        return makeTransform(
          idx % 2 === 0 ? 2 : 0,
          0,
          -16 + Math.sin(t * 0.25) * 4,
          1.02,
          1.03,
          Math.sin((t - 20) * 0.22) * 0.04,
          Math.sin((t - 20) * 0.4) * 0.12
        );
      }
      const p = easeInOutQuad((t - 53) / 9);
      return makeTransform(
        0,
        0,
        lerp(-16, 0, p),
        lerp(1.02, 1, p),
        lerp(1.03, 1, p),
        0,
        0
      );
    }

    case 'luquitas': {
      // total 66
      if (t < 10) {
        const hopY = -Math.sin((t / 12) * Math.PI) * 56;
        return makeTransform(4, 0, hopY, 0.97, 1.06, -0.10, -0.06);
      }
      if (t < 16) {
        const p = easeOutCubic((t - 10) / 5);
        return makeTransform(
          2,
          lerp(0, 5, p),
          0,
          lerp(0.97, 1.14, p),
          lerp(1.06, 0.80, p),
          lerp(-0.10, 0.18, p),
          lerp(-0.06, 0.16, p)
        );
      }
      if (t < 57) {
        const tremor = Math.sin(t * 2.8) * 2;
        return makeTransform(2, tremor, 0, 1.08, 0.88, 0.12, 0.12);
      }
      const p = easeInOutQuad((t - 57) / 9);
      return makeTransform(
        0,
        0,
        0,
        lerp(1.08, 1, p),
        lerp(0.88, 1, p),
        lerp(0.12, 0, p),
        lerp(0.12, 0, p)
      );
    }

    default:
      return makeTransform(3, 0, 0, 1, 1, 0, 0);
  }
}

export function getFighterTransform(f, time = 0) {
  const id = f.def.id;
  const t = f.stateTimer;

  switch (f.state) {
    case 'idle': {
      const bob = Math.sin(time * 0.008 + f.slot * 1.5);
      return makeTransform(0, 0, 0, 1 - bob * 0.012, 1 + bob * 0.018, 0, 0);
    }
    case 'walk':
      return makeTransform(
        Math.floor(f.animTimer / 8) % 2 === 0 ? 1 : 0,
        0,
        -Math.abs(Math.sin(f.animTimer * 0.35)) * 7,
        1,
        1,
        0.04,
        0
      );
    case 'crouch':
      return makeTransform(0, 0, 0, 1.1, 0.78, 0, 0);
    case 'dash':
      return makeTransform(
        Math.floor(f.animTimer / 8) % 2 === 0 ? 1 : 0,
        0,
        0,
        1.06,
        1,
        0.14,
        0.08
      );
    case 'attackLight': {
      const pose = t < 3 ? 0 : 2;
      const sx = t >= 3 && t < 10 ? 1.08 : 1;
      return makeTransform(pose, 0, 0, sx, 1, 0, 0);
    }
    case 'attackHeavy': {
      const pose = t < 5 ? 1 : 3;
      const active = t >= 5 && t < 16;
      return makeTransform(pose, 0, 0, active ? 1.12 : 1, 1, active ? 0.06 : 0, active ? 0.06 : 0);
    }
    case 'drinkMate': {
      // Two distinct sipping bobs for Eze
      if (t < 10) {
        const p = easeOutCubic(t / 10);
        return makeTransform(0, 0, lerp(0, 4, p), lerp(1, 1.04, p), lerp(1, 0.94, p), lerp(0, 0.07, p), lerp(0, 0.06, p));
      }
      if (t < 18) {
        const p = easeInOutQuad((t - 10) / 8);
        return makeTransform(0, 0, lerp(4, -2, p), 1.01, lerp(0.94, 1.02, p), lerp(0.07, -0.09, p), lerp(0.06, -0.07, p));
      }
      if (t < 26) {
        const sip2 = Math.sin(((t - 18) / 8) * Math.PI);
        return makeTransform(0, 0, sip2 * 3, 1 + sip2 * 0.02, 1 - sip2 * 0.04, -0.06 + sip2 * 0.11, -0.04 + sip2 * 0.08);
      }
      const p = easeInOutQuad((t - 26) / 6);
      return makeTransform(0, 0, 0, 1, lerp(1.03, 1, p), lerp(-0.04, 0, p), 0);
    }
    case 'special':
      return getSpecialTransform(id, t, time);
    case 'super':
      return getSuperTransform(id, t);
    case 'jump':
      return makeTransform(4, 0, 0, 1, 1, 0, 0);
    case 'block':
      return makeTransform(5, 0, 0, 0.94, 1, -0.07, -0.05);
    case 'hitstun':
      return makeTransform(5, 0, 0, 1, 1, -0.16, -0.06);
    case 'ko': {
      const settle = Math.min(1, t / 18);
      return makeTransform(5, 0, -12 * settle, 1, 1, -Math.PI * 0.46 * settle, 0);
    }
    case 'victory':
      return makeTransform(0, 0, -Math.abs(Math.sin(f.animTimer * 0.18)) * 18, 1, 1, 0, 0);
    default:
      return makeTransform(0, 0, 0, 1, 1, 0, 0);
  }
}
