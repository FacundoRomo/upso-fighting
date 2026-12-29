export const STAGE_LEFT = 95;
export const STAGE_RIGHT = 1185;
export const GRAVITY = 0.78;

export function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function getHurtbox(f) {
  const crouched = f.state === 'crouch';
  const scale = f.def.renderScale || 1;
  const w = Math.round(78 * Math.min(1.08, scale));
  const h = Math.round((crouched ? 128 : 176) * scale);
  return {
    x: f.x - w / 2,
    y: f.y - h,
    w,
    h,
  };
}

export function resolvePushbox(f1, f2) {
  const minSep = 74;
  // Allow jumping cleanly over the opponent
  if (Math.abs(f1.y - f2.y) > 105) return;
  const dx = f2.x - f1.x;
  const dist = Math.abs(dx);
  if (dist < minSep) {
    const push = (minSep - dist) * 0.5;
    const sign = dx === 0 ? (f1.facing >= 0 ? 1 : -1) : Math.sign(dx);
    f1.x -= sign * push;
    f2.x += sign * push;
  }
  f1.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f1.x));
  f2.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f2.x));
}
