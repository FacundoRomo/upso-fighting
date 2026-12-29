import { assets } from './assets.js';
import { getHurtbox } from './physics.js';

const FRAME_SIZE = 256;
const LIGHT_COLORS = ['#ff3b6b', '#ffd166', '#38e8ff', '#4ade80', '#ff922b'];

export function drawStringLights(ctx, time, yBase = 48, sag = 24, count = 20) {
  ctx.save();
  ctx.strokeStyle = '#181326';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= 1280; x += 20) {
    const t = (x % 320) / 320;
    const y = yBase + Math.sin(t * Math.PI) * sag;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  for (let i = 0; i <= count; i++) {
    const x = (i / count) * 1280;
    const t = (x % 320) / 320;
    const y = yBase + Math.sin(t * Math.PI) * sag + 5;
    const color = LIGHT_COLORS[i % LIGHT_COLORS.length];
    const pulse = 0.72 + 0.28 * Math.sin(time * 0.005 + i * 1.1);

    ctx.globalAlpha = pulse * 0.45;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x - 9), Math.round(y - 3), 18, 18);

    ctx.globalAlpha = pulse;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x - 4), Math.round(y), 8, 11);

    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = pulse * 0.85;
    ctx.fillRect(Math.round(x - 2), Math.round(y + 2), 4, 4);
  }
  ctx.restore();
}

function getPoseIndex(f) {
  const id = f.def.id;
  switch (f.state) {
    case 'idle':
    case 'crouch':
    case 'victory':
    case 'drinkMate':
      return 0;
    case 'walk':
    case 'dash':
      return Math.floor(f.animTimer / 8) % 2 === 0 ? 1 : 0;
    case 'attackLight':
      return f.stateTimer < 3 ? 0 : 2;
    case 'attackHeavy':
      return f.stateTimer < 5 ? 1 : 3;
    case 'special':
      // Match every fighter's physical move instead of everyone kicking!
      if (id === 'franco' || id === 'franquito' || id === 'eze') {
        return f.stateTimer < 5 ? 0 : 3; // Dedicated beard-roar, capacitor-throw & mate-throw poses!
      }
      if (id === 'chane') {
        return f.stateTimer < 5 ? 2 : 3; // Dedicated MacBook swing!
      }
      // Facundo (</>), Julito (hammer), Alfre (folder), Luquitas (cable whip): forward arm thrust!
      return f.stateTimer < 5 ? 0 : 2;
    case 'super':
      if (id === 'chane') return f.stateTimer < 20 ? 4 : 3;
      if (id === 'julito') return Math.floor(f.animTimer / 4) % 2 === 0 ? 1 : 2;
      if (id === 'franco') return f.stateTimer < 16 ? 0 : 3;
      if (id === 'alfre') return Math.floor(f.animTimer / 6) % 2 === 0 ? 0 : 2;
      if (id === 'luquitas' || id === 'facundo') return 2;
      return 3; // Franquito & Eze throwing poses
    case 'jump':
      return 4;
    case 'block':
    case 'hitstun':
    case 'ko':
      return 5;
    default:
      return 0;
  }
}

export class GameRenderer {
  constructor(ctx) {
    this.ctx = ctx;
  }

  drawStage(stage, f1, f2, time) {
    const ctx = this.ctx;
    const img = assets.stages[stage.id];
    const midX = (f1.x + f2.x) * 0.5;
    const parallax = ((midX - 640) / 640) * -14;

    if (img) {
      // Overscan slightly for parallax + shake safety
      ctx.drawImage(img, parallax - 24, -12, 1328, 744);
    } else {
      // Stylized fallback UPSO twilight stage while assets load or if missing
      const sky = ctx.createLinearGradient(0, 0, 0, 560);
      sky.addColorStop(0, '#120826');
      sky.addColorStop(0.55, '#2b1348');
      sky.addColorStop(1, '#581c4a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1280, 560);

      // Institutional UPSO facade block
      ctx.fillStyle = '#2d293e';
      ctx.fillRect(140 + parallax, 180, 1000, 380);
      ctx.fillStyle = '#a30013';
      ctx.fillRect(140 + parallax, 195, 1000, 68);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px "Anton", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('UPSO — UNIVERSIDAD PROVINCIAL DEL SUDOESTE', 640 + parallax, 242);

      // Glowing windows
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#ffb703' : '#fb8500';
        ctx.fillRect(190 + i * 155 + parallax, 310, 105, 165);
      }

      // Ground
      const ground = ctx.createLinearGradient(0, 558, 0, 720);
      ground.addColorStop(0, '#1a152e');
      ground.addColorStop(1, '#090612');
      ctx.fillStyle = ground;
      ctx.fillRect(0, 558, 1280, 162);
    }

    // Subtle atmospheric tint
    if (stage.ambientTint) {
      ctx.fillStyle = stage.ambientTint;
      ctx.fillRect(0, 0, 1280, 720);
    }

    // Festive string lights across top edge (matches Stream Fighting vibe)
    if (stage.stringLights) {
      drawStringLights(ctx, time, 62, 22, 22);
    }
  }

  drawFighterShadowAndReflection(f, stage) {
    const ctx = this.ctx;
    const heightAbove = Math.max(0, f.floorY - f.y);
    const scale = Math.max(0.42, 1 - heightAbove / 320);

    // Wet sidewalk reflection
    if (stage.wetReflection) {
      const strip = assets.sprites[f.def.id];
      if (strip) {
        const pose = getPoseIndex(f);
        ctx.save();
        ctx.globalAlpha = 0.2 * scale;
        ctx.translate(f.x, f.floorY + 6 + heightAbove * 0.12);
        ctx.scale(f.facing * 0.96, -0.45);
        ctx.drawImage(
          strip,
          pose * FRAME_SIZE,
          0,
          FRAME_SIZE,
          FRAME_SIZE,
          -128,
          -244,
          256,
          256
        );
        ctx.restore();
      }
    }

    // Grounded contact shadow
    ctx.save();
    ctx.globalAlpha = 0.45 * scale;
    ctx.fillStyle = '#06030d';
    ctx.beginPath();
    ctx.ellipse(f.x, f.floorY + 4, 58 * scale, 12 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawFighter(f, time, debugHitboxes = false, combatEngine = null) {
    const ctx = this.ctx;
    const strip = assets.sprites[f.def.id];
    const pose = getPoseIndex(f);

    // Draw dash/super afterimages
    for (const img of f.afterimages) {
      if (!strip) continue;
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.55;
      ctx.translate(img.x, img.y);
      ctx.scale(img.facing * 1.02, 1.02);
      ctx.filter = `drop-shadow(0 0 12px ${img.color})`;
      ctx.drawImage(strip, img.pose * FRAME_SIZE, 0, FRAME_SIZE, FRAME_SIZE, -128, -246, 256, 256);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(f.x, f.y);

    // Procedural animation squash/stretch & bounce + fighter height scale (Luquitas taller!)
    const hScale = f.def.renderScale || 1;
    let scaleX = f.facing * hScale;
    let scaleY = hScale;
    let offsetY = 0;
    let rot = 0;

    // Alfre BOSS golden/violet aura beneath feet!
    if (f.def.isBoss && f.state !== 'ko') {
      ctx.save();
      const pulse = 0.35 + 0.2 * Math.sin(time * 0.009);
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(f.x, f.floorY + 3, 68 + Math.sin(time * 0.012) * 5, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(f.x, f.floorY + 3, 78, 19, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (f.state === 'idle') {
      const bob = Math.sin(time * 0.008 + f.slot * 1.5);
      scaleY = hScale * (1 + bob * 0.018);
      scaleX = f.facing * hScale * (1 - bob * 0.012);
    } else if (f.state === 'walk') {
      offsetY = -Math.abs(Math.sin(f.animTimer * 0.35)) * 7;
      rot = f.facing * 0.04;
    } else if (f.state === 'crouch') {
      scaleY = hScale * 0.78;
      scaleX = f.facing * hScale * 1.1;
    } else if (f.state === 'dash') {
      rot = f.facing * 0.14;
      scaleX = f.facing * hScale * 1.06;
    } else if (f.state === 'attackLight') {
      if (f.stateTimer >= 3 && f.stateTimer < 10) {
        scaleX = f.facing * hScale * 1.08;
      }
    } else if (f.state === 'attackHeavy') {
      if (f.stateTimer >= 5 && f.stateTimer < 16) {
        scaleX = f.facing * hScale * 1.12;
        rot = f.facing * 0.06;
      }
    } else if (f.state === 'special') {
      // Snappy windup tilt -> forward lunge release!
      if (f.stateTimer < 5) {
        rot = -f.facing * 0.07;
      } else if (f.stateTimer < 14) {
        rot = f.facing * 0.06;
        scaleX = f.facing * hScale * 1.05;
      }
    } else if (f.state === 'block') {
      scaleX = f.facing * hScale * 0.94;
      rot = -f.facing * 0.07;
    } else if (f.state === 'hitstun') {
      rot = -f.facing * 0.16;
    } else if (f.state === 'ko') {
      const settle = Math.min(1, f.stateTimer / 18);
      rot = -f.facing * (Math.PI * 0.46) * settle;
      offsetY = -12 * settle;
    } else if (f.state === 'victory') {
      offsetY = -Math.abs(Math.sin(f.animTimer * 0.18)) * 18;
    }

    ctx.translate(0, offsetY);
    ctx.rotate(rot);
    ctx.scale(scaleX, scaleY);

    if (strip) {
      ctx.imageSmoothingEnabled = false;
      if (f.flashTimer > 0 && Math.floor(f.flashTimer) % 2 === 0) {
        ctx.filter = 'brightness(2.8) contrast(1.1)';
      } else if (f.state === 'super') {
        ctx.filter = `drop-shadow(0 0 14px ${f.def.superMove.color})`;
      } else if (f.meter >= 300) {
        const glow = 6 + Math.sin(time * 0.014) * 4;
        ctx.filter = `drop-shadow(0 0 ${glow}px #ffd166)`;
      }
      ctx.drawImage(
        strip,
        pose * FRAME_SIZE,
        0,
        FRAME_SIZE,
        FRAME_SIZE,
        -128,
        -246,
        256,
        256
      );
      ctx.filter = 'none';
    } else {
      // Clean fallback silhouette if sprite missing
      ctx.fillStyle = f.def.accentColor;
      ctx.fillRect(-38, -170, 76, 170);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.def.name, 0, -182);
    }

    // Crisp arcade slash/impact arc during active attack frames
    if (f.state === 'attackLight' && f.stateTimer >= 4 && f.stateTimer <= 9) {
      ctx.strokeStyle = f.def.accentColor;
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(38, -110, 62, -0.8, 0.55);
      ctx.stroke();
    } else if (f.state === 'attackHeavy' && f.stateTimer >= 8 && f.stateTimer <= 15) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 10;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(46, -115, 86, -1.0, 0.8);
      ctx.stroke();
    }

    // CHAÑE: MacBook slash glint on normals (sprite already swings MacBook!) + giant Mac Studio on Super!
    if (
      f.def.id === 'chane' &&
      (f.state === 'attackLight' || f.state === 'attackHeavy') &&
      f.stateTimer >= 3 &&
      f.stateTimer <= 15
    ) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = f.state === 'attackHeavy' ? 9 : 5;
      ctx.beginPath();
      ctx.arc(52, -118, f.state === 'attackHeavy' ? 92 : 68, -1.05, 0.72);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    } else if (f.def.id === 'chane' && f.state === 'super') {
      const swing = f.stateTimer < 20 ? -0.8 : 0.45;
      ctx.save();
      ctx.translate(66, -125);
      ctx.rotate(swing);
      ctx.scale(1.85, 1.85);
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0b0f1c';
      ctx.lineWidth = 3;
      ctx.fillRect(-20, -34, 46, 30);
      ctx.strokeRect(-20, -34, 46, 30);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-16, -30, 38, 22);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-14, -28, 34, 18);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(3, -19, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(-24, -4);
      ctx.lineTo(28, -4);
      ctx.lineTo(34, 4);
      ctx.lineTo(-30, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // FRANCO: Stretching braided BEARD WHIP lashing out from his chin!
    if (f.def.id === 'franco' && f.state === 'special') {
      const sp = f.def.special;
      if (f.stateTimer >= sp.startup && f.stateTimer < sp.startup + sp.active) {
        const t = (f.stateTimer - sp.startup) / sp.active;
        const ext = Math.sin(t * Math.PI);
        const reach = Math.max(36, sp.range * ext);
        ctx.save();
        // Fiery orange motion aura along the whip
        ctx.strokeStyle = 'rgba(255, 107, 53, 0.55)';
        ctx.lineWidth = 28;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(14, -134);
        ctx.quadraticCurveTo(reach * 0.5, -134 + Math.sin(time * 0.04) * 18, reach, -126);
        ctx.stroke();

        // Dark outline braided beard tentacle
        ctx.strokeStyle = '#120805';
        ctx.lineWidth = 20;
        ctx.beginPath();
        ctx.moveTo(14, -134);
        for (let px = 28; px <= reach; px += 18) {
          const wave = Math.sin(px * 0.08 - time * 0.03) * 8;
          ctx.lineTo(px, -132 + wave);
        }
        ctx.stroke();

        // Rich dark brown beard core
        ctx.strokeStyle = '#3b2416';
        ctx.lineWidth = 13;
        ctx.stroke();

        // Highlight hair strands
        ctx.strokeStyle = '#6f4b32';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Massive clenched beard-fist tip!
        ctx.fillStyle = '#3b2416';
        ctx.strokeStyle = '#ff6b35';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(reach, -128, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // EZE: Drinking mate heal aura & rising steam wisps (sprite already holds mate & Contigo thermos!)
    if (f.def.id === 'eze' && f.state === 'drinkMate') {
      ctx.save();
      // Rising green heal aura ring
      const aura = 0.4 + 0.3 * Math.sin(time * 0.02);
      ctx.globalAlpha = aura;
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(0, -10, 58, 16, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rising white steam wisps over Eze's real mate gourd
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#ecfeff';
      const sy = (f.stateTimer * 1.4) % 24;
      ctx.fillRect(10, -138 - sy, 4, 4);
      ctx.fillRect(18, -144 - ((sy + 10) % 24), 4, 4);
      ctx.fillRect(4, -132 - ((sy + 16) % 24), 3, 3);

      // Emerald + heal sparkles around torso
      ctx.fillStyle = '#4ade80';
      for (let i = 0; i < 4; i++) {
        const px = -24 + i * 16;
        const py = -75 - ((f.stateTimer * 2 + i * 14) % 68);
        ctx.fillRect(px, py, 3, 9);
        ctx.fillRect(px - 3, py + 3, 9, 3);
      }
      ctx.restore();
    }

    // Block energy shield overlay
    if (f.state === 'block') {
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(34, -108, 72, -1.2, 1.2);
      ctx.stroke();
    }

    // FRANCO: Vape mod held to mouth during inhale frames of ¡NUBE TÓXICA DE VAPER!
    if (f.def.id === 'franco' && f.state === 'super' && f.stateTimer < 18) {
      ctx.save();
      ctx.fillStyle = '#312e81';
      ctx.strokeStyle = '#090612';
      ctx.lineWidth = 2.5;
      ctx.fillRect(14, -148, 12, 26);
      ctx.strokeRect(14, -148, 12, 26);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(16, -156, 8, 8);
      ctx.fillStyle = '#c084fc'; // glowing vape LED
      ctx.fillRect(18, -138, 4, 6);
      ctx.restore();
    }

    // JULITO: Bright red gas LAWNMOWER roaring right in front of him during Super!
    if (f.def.id === 'julito' && f.state === 'super' && f.stateTimer >= 4 && f.stateTimer < 48) {
      ctx.save();
      // Handlebar leading from Julito's fists down to mower deck
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(16, -106);
      ctx.lineTo(74, -42);
      ctx.stroke();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Mower red engine deck
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#090612';
      ctx.lineWidth = 3.5;
      ctx.fillRect(46, -54, 78, 34);
      ctx.strokeRect(46, -54, 78, 34);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(62, -68, 42, 16);
      ctx.strokeRect(62, -68, 42, 16);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(70, -64, 16, 6);

      // Whirring blade blur beneath deck
      ctx.fillStyle = Math.floor(time / 40) % 2 === 0 ? '#e2e8f0' : '#4ade80';
      ctx.fillRect(42, -20, 86, 6);

      // Rolling black wheels with hubs
      const drawWheel = (wx, wy, r) => {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(wx, wy, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.arc(wx, wy, r * 0.42, 0, Math.PI * 2); ctx.fill();
      };
      drawWheel(56, -14, 15);
      drawWheel(114, -12, 12);
      ctx.restore();
    }

    // LUQUITAS: Snapping bare black ELECTRIC CABLE WHIP with sparking copper tips!
    if (f.def.id === 'luquitas' && f.state === 'special') {
      const sp = f.def.special;
      if (f.stateTimer >= sp.startup && f.stateTimer < sp.startup + sp.active) {
        const t = (f.stateTimer - sp.startup) / sp.active;
        const ext = Math.sin(t * Math.PI);
        const reach = Math.max(36, (sp.range * ext) / hScale);
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.55)';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(22, -118);
        for (let px = 36; px <= reach; px += 18) {
          ctx.lineTo(px, -118 + Math.sin(px * 0.09 - time * 0.04) * 11);
        }
        ctx.stroke();

        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.strokeStyle = '#38e8ff';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Exposed sparking copper prongs at tip!
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(reach - 4, -120); ctx.lineTo(reach + 14, -130);
        ctx.moveTo(reach - 4, -116); ctx.lineTo(reach + 14, -106);
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(reach + 14, -118, 10, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // X-RAY cartoon skeleton flash when electrocuted by Luquitas 220V cables!
    if (f.shockTimer > 0 && Math.floor(f.shockTimer) % 2 === 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-30, -172, 60, 146);
      // White glowing skull & ribcage!
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, -150, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-8, -154, 5, 5); ctx.fillRect(3, -154, 5, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, -134, 6, 56);
      for (let ry = -124; ry <= -94; ry += 10) {
        ctx.fillRect(-16, ry, 32, 4);
      }
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-42, -160); ctx.lineTo(-22, -120); ctx.lineTo(-36, -80);
      ctx.moveTo(42, -150); ctx.lineTo(24, -112); ctx.lineTo(38, -70);
      ctx.stroke();
      ctx.restore();
    }

    // Soft realistic translucent vape mist around slowed fighter
    if (f.slowTimer > 0) {
      ctx.save();
      const mistA = Math.min(0.42, (f.slowTimer / 45) * 0.42);
      const drawWisp = (wx, wy, wr) => {
        const mg = ctx.createRadialGradient(wx, wy, wr * 0.1, wx, wy, wr);
        mg.addColorStop(0, `rgba(236, 240, 252, ${mistA})`);
        mg.addColorStop(0.6, `rgba(198, 206, 224, ${mistA * 0.55})`);
        mg.addColorStop(1, 'rgba(170, 180, 205, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(wx, wy, wr, 0, Math.PI * 2);
        ctx.fill();
      };
      drawWisp(-20, -104 + Math.sin(time * 0.008) * 10, 40);
      drawWisp(18, -76 + Math.cos(time * 0.009) * 10, 44);
      drawWisp(0, -138 + Math.sin(time * 0.006) * 8, 32);
      ctx.restore();
    }

    ctx.restore();

    // LUQUITAS: Two bare black electric cables bursting up from the FLOOR at superTargetX!
    if (f.def.id === 'luquitas' && f.state === 'super' && f.stateTimer >= 6 && f.stateTimer < 46) {
      const tx = f.superTargetX;
      const fy = f.floorY;
      ctx.save();
      // Cracked floor glow
      ctx.fillStyle = '#38e8ff';
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.ellipse(tx, fy + 2, 76, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      const drawFloorCable = (side) => {
        const bx = tx + side * 56;
        const wob = Math.sin(time * 0.05 + side) * 8;
        ctx.strokeStyle = '#090612';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, fy + 4);
        ctx.quadraticCurveTo(bx + side * 14 + wob, fy - 80, tx + side * 26, fy - 122);
        ctx.stroke();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 9;
        ctx.stroke();
        // Exposed orange copper prongs clamping toward center!
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(tx + side * 26, fy - 122);
        ctx.lineTo(tx + side * 10, fy - 134);
        ctx.moveTo(tx + side * 26, fy - 122);
        ctx.lineTo(tx + side * 8, fy - 110);
        ctx.stroke();
      };
      drawFloorCable(-1);
      drawFloorCable(1);

      // Jagged 220V lightning arc jumping between the two bare cables!
      ctx.strokeStyle = Math.floor(time / 45) % 2 === 0 ? '#fde047' : '#38e8ff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(tx - 16, fy - 122);
      ctx.lineTo(tx - 4, fy - 142);
      ctx.lineTo(tx + 8, fy - 106);
      ctx.lineTo(tx + 18, fy - 124);
      ctx.stroke();
      ctx.restore();
    }

    // Training debug hitboxes
    if (debugHitboxes) {
      const hurt = getHurtbox(f);
      ctx.save();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.9)';
      ctx.fillStyle = 'rgba(74, 222, 128, 0.16)';
      ctx.lineWidth = 2;
      ctx.fillRect(hurt.x, hurt.y, hurt.w, hurt.h);
      ctx.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);

      if (combatEngine) {
        const hit = combatEngine.getActiveHitbox(f);
        if (hit) {
          ctx.strokeStyle = 'rgba(255, 59, 107, 0.95)';
          ctx.fillStyle = 'rgba(255, 59, 107, 0.25)';
          ctx.fillRect(hit.x, hit.y, hit.w, hit.h);
          ctx.strokeRect(hit.x, hit.y, hit.w, hit.h);
        }
      }
      ctx.restore();
    }
  }

  drawProjectiles(projectiles, time) {
    const ctx = this.ctx;
    for (const p of projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.facing, 1);

      if (p.kind === 'code') {
        // Glowing cyan </> bracket wave
        ctx.shadowColor = '#38e8ff';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#07223a';
        ctx.strokeStyle = '#38e8ff';
        ctx.lineWidth = 4;
        ctx.fillRect(-30, -24, 60, 48);
        ctx.strokeRect(-30, -24, 60, 48);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.scale(p.facing, 1);
        ctx.fillText('</>', 0, 9);
      } else if (p.kind === 'capacitor') {
        // Spinning electrolytic capacitor (4700µF!) about to explode!
        ctx.rotate(p.rot * 0.65);
        const blink = p.life < 22 && Math.floor(time / 65) % 2 === 0;
        ctx.shadowColor = blink ? '#ff3b6b' : '#38e8ff';
        ctx.shadowBlur = blink ? 22 : 14;
        // Two silver wire leads
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-6, 16); ctx.lineTo(-6, 30);
        ctx.moveTo(6, 16); ctx.lineTo(6, 30);
        ctx.stroke();
        // Dark blue aluminum cylinder
        ctx.fillStyle = blink ? '#b91c1c' : '#1d4ed8';
        ctx.strokeStyle = '#090612';
        ctx.lineWidth = 3.5;
        ctx.fillRect(-14, -16, 28, 32);
        ctx.strokeRect(-14, -16, 28, 32);
        // Silver minus polarity stripe (- - -)
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(4, -14, 7, 28);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(6, -10, 3, 2);
        ctx.fillRect(6, -2, 3, 2);
        ctx.fillRect(6, 6, 3, 2);
        // Metallic scored top vent cap
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-13, -18, 26, 6);
        ctx.strokeRect(-13, -18, 26, 6);
        // Overload spark!
        ctx.fillStyle = blink ? '#ffffff' : '#ffd166';
        ctx.fillRect(-3, -24, 6, 6);
      } else if (p.kind === 'mate') {
        // Spinning Argentine mate gourd with silver bombilla & green yerba
        ctx.rotate(p.rot * 0.45);
        ctx.shadowColor = '#4ade80';
        ctx.shadowBlur = 14;
        // Angled silver bombilla straw
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(2, -4); ctx.lineTo(14, -26);
        ctx.stroke();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Calabaza gourd body
        ctx.fillStyle = '#166534';
        ctx.strokeStyle = '#090612';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 6, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Silver virola rim & yerba mound
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-15, -10, 30, 7);
        ctx.strokeRect(-15, -10, 30, 7);
        ctx.fillStyle = '#4d7c0f';
        ctx.fillRect(-11, -14, 22, 5);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(-8, 1, 5, 9);
      } else if (p.kind === 'macbook') {
        // Spinning open silver Apple MacBook projectile!
        ctx.rotate(p.rot * 0.55);
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 18;
        const s = p.isSuper ? 1.55 : 1.0;
        ctx.scale(s, s);
        // Aluminum lid
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#0b0f1c';
        ctx.lineWidth = 3.5;
        ctx.fillRect(-24, -22, 48, 30);
        ctx.strokeRect(-24, -22, 48, 30);
        // Screen glow
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-20, -18, 40, 22);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-18, -16, 36, 18);
        // Spinning beachball icon
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(0, -7, 6, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(0, -7, 6, Math.PI, Math.PI * 2);
        ctx.fill();
        // Keyboard base
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-28, 8, 56, 8);
        ctx.strokeRect(-28, 8, 56, 8);
      } else if (p.kind === 'hammer') {
        // Spinning carpenter claw hammer (Julito!)
        ctx.rotate(p.rot * 0.75);
        ctx.shadowColor = '#fb923c';
        ctx.shadowBlur = 14;
        // Wooden handle
        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#090612';
        ctx.lineWidth = 3;
        ctx.fillRect(-5, -10, 10, 34);
        ctx.strokeRect(-5, -10, 10, 34);
        // Heavy steel head + curved claw
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-20, -22, 34, 14);
        ctx.strokeRect(-20, -22, 34, 14);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(10, -22, 10, 14);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-16, -20, 18, 4);
      } else if (p.kind === 'folder') {
        // Spinning thick manila folder stamped URGENTE (Alfre!)
        ctx.rotate(p.rot * 0.35);
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#fde68a';
        ctx.strokeStyle = '#090612';
        ctx.lineWidth = 3;
        ctx.fillRect(-24, -18, 48, 36);
        ctx.strokeRect(-24, -18, 48, 36);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-20, -22, 36, 8);
        ctx.strokeRect(-20, -22, 36, 8);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-16, -5, 32, 10);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.scale(p.facing, 1);
        ctx.fillText('URGENTE', 0, 3);
      } else if (p.kind === 'workPaper') {
        // Fluttering work task sheets (Alfre's Boss Paper Storm!)
        ctx.rotate(p.rot * 0.45);
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-16, -20, 32, 40);
        ctx.strokeRect(-16, -20, 32, 40);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-12, -16, 24, 5);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-12, -7, 22, 2.5);
        ctx.fillRect(-12, -1, 18, 2.5);
        ctx.fillRect(-12, 5, 24, 2.5);
        ctx.fillRect(-12, 11, 14, 2.5);
      } else if (p.kind === 'gitTerminal') {
        // Giant crushing terminal window: $ git push --force (Facundo's Super!)
        ctx.shadowColor = '#38e8ff';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#0b1120';
        ctx.strokeStyle = '#38e8ff';
        ctx.lineWidth = 5;
        ctx.fillRect(-110, -96, 220, 192);
        ctx.strokeRect(-110, -96, 220, 192);
        // Window titlebar & dots
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-108, -94, 216, 28);
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(-90, -80, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(-72, -80, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(-54, -80, 6, 0, Math.PI * 2); ctx.fill();
        ctx.scale(p.facing, 1);
        ctx.textAlign = 'left';
        ctx.font = 'bold 18px monospace';
        ctx.fillStyle = '#4ade80';
        ctx.fillText('$ git push', -96, -34);
        ctx.fillStyle = '#ffd166';
        ctx.fillText('  --force', -96, -8);
        ctx.fillStyle = '#f43f5e';
        ctx.font = 'bold 15px monospace';
        ctx.fillText('! OVERWRITING', -96, 28);
        ctx.fillText('  origin/main', -96, 52);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-96, 68, 12, 16);
      } else if (p.kind === 'vapeCloud') {
        // Realistic billowing volumetric vape smoke — ZERO hard outlines!
        const lifeRatio = Math.max(0, p.life / (p.maxLife || 200));
        const fade = lifeRatio < 0.25 ? lifeRatio / 0.25 : 1;
        const puffs = p.puffs || [
          { ox: -36, oy: 0, r: 58, phase: 0, alpha: 0.4 },
          { ox: 0, oy: -18, r: 72, phase: 1.4, alpha: 0.45 },
          { ox: 36, oy: 6, r: 62, phase: 2.8, alpha: 0.38 },
        ];
        ctx.save();
        for (const pf of puffs) {
          const px = pf.ox + Math.sin(pf.phase + time * 0.003) * 12;
          const py = pf.oy + Math.cos(pf.phase * 1.2 + time * 0.0025) * 9;
          const r = Math.min(130, pf.r);
          const a = pf.alpha * fade;
          const grad = ctx.createRadialGradient(px - r * 0.12, py - r * 0.18, r * 0.08, px, py, r);
          grad.addColorStop(0, `rgba(248, 250, 255, ${a})`);
          grad.addColorStop(0.38, `rgba(214, 222, 238, ${a * 0.72})`);
          grad.addColorStop(0.72, `rgba(176, 186, 210, ${a * 0.28})`);
          grad.addColorStop(1, 'rgba(150, 162, 190, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (p.kind === 'cable') {
        // Electric-blue coiled UTP CAT6 cable with glowing RJ45 spark tip!
        ctx.shadowColor = '#60a5fa';
        ctx.shadowBlur = 16;
        ctx.strokeStyle = '#090612';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        for (let px = -20; px <= 16; px += 8) {
          ctx.lineTo(px, Math.sin(px * 0.4 + time * 0.03) * 10);
        }
        ctx.stroke();
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.fillStyle = '#dbeafe';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.fillRect(14, -8, 12, 16);
        ctx.strokeRect(14, -8, 12, 16);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(24, -4, 4, 8);
      } else if (p.kind === 'smoke') {
        // Swirling arcade smoke cloud rings (Alfre)
        ctx.shadowColor = '#a78bfa';
        ctx.shadowBlur = 14;
        const wob = Math.sin(time * 0.02) * 3;
        ctx.fillStyle = 'rgba(203, 213, 225, 0.9)';
        ctx.strokeStyle = '#1e1b2e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-10, wob, 15, 0, Math.PI * 2);
        ctx.arc(6, -6 - wob, 18, 0, Math.PI * 2);
        ctx.arc(14, 6 + wob, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-4, -8, 8, 5);
      } else if (p.kind === 'psychic') {
        // Vivid neon-pink silent shockwave rings (Luquitas)
        ctx.shadowColor = '#f472b6';
        ctx.shadowBlur = 20;
        const pulse = Math.sin(time * 0.03) * 4;
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 22 + pulse, -Math.PI * 0.65, Math.PI * 0.65);
        ctx.stroke();
        ctx.strokeStyle = '#fdf2f8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(8, 0, 14 - pulse * 0.5, -Math.PI * 0.6, Math.PI * 0.6);
        ctx.stroke();
      } else if (p.kind === 'beardWave') {
        // Franco's colossal roaring braided beard-tendril wave!
        const sway = Math.sin(time * 0.025) * 10;
        ctx.shadowColor = '#ff6b35';
        ctx.shadowBlur = 28;
        ctx.fillStyle = '#2d1a0f';
        ctx.strokeStyle = '#ff6b35';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-84, 86);
        ctx.quadraticCurveTo(-40, -90 + sway, 38, -82 - sway);
        ctx.quadraticCurveTo(90, -68, 72, -26 + sway);
        ctx.quadraticCurveTo(106, 6, 68, 38 - sway);
        ctx.quadraticCurveTo(92, 68, 76, 86);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Braided lighter brown hair streaks
        ctx.strokeStyle = '#7c4d30';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-54, 66); ctx.quadraticCurveTo(-6, -24 + sway, 46, -44);
        ctx.moveTo(-36, 76); ctx.quadraticCurveTo(16, 12 - sway, 58, 4);
        ctx.moveTo(-18, 82); ctx.quadraticCurveTo(28, 46, 60, 56);
        ctx.stroke();

        // Fiery highlight edge
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-34, -52 + sway); ctx.lineTo(38, -68 - sway);
        ctx.stroke();
      } else if (p.kind === 'coffee') {
        // Spinning steaming coffee mug
        ctx.rotate(p.rot * 0.45);
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#140c1f';
        ctx.lineWidth = 4;
        ctx.fillRect(-20, -20, 38, 40);
        ctx.strokeRect(-20, -20, 38, 40);
        ctx.beginPath();
        ctx.arc(18, 0, 10, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        ctx.fillStyle = '#4a2511';
        ctx.fillRect(-16, -15, 30, 10);
      } else if (p.kind === 'basketball') {
        // Blazing arcade basketball
        ctx.rotate(p.rot);
        ctx.shadowColor = '#ff6b35';
        ctx.shadowBlur = 20;
        const r = p.isSuper ? 36 : 24;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#180c1c';
        ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.moveTo(0, -r);
        ctx.lineTo(0, r);
        ctx.stroke();
      } else if (p.kind === 'water') {
        // High-pressure Contigo hot water stream
        ctx.shadowColor = '#4ade80';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#67e8f9';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 38, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a7f3d0';
        ctx.fillRect(-30, -6, 52, 12);
      } else if (p.kind === 'quake') {
        // Beard-powered ground seismic wave
        const h = p.isSuper ? 148 : 74;
        const w = p.isSuper ? 120 : 62;
        ctx.shadowColor = '#ff6b35';
        ctx.shadowBlur = 22;
        ctx.fillStyle = '#ff6b35';
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-w / 2, h / 2);
        ctx.lineTo(-w * 0.15, -h / 2);
        ctx.lineTo(w * 0.18, -h * 0.18);
        ctx.lineTo(w * 0.45, -h * 0.45);
        ctx.lineTo(w / 2, h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'tsunami') {
        // Giant boiling mate wave
        const wave = Math.sin(time * 0.02) * 8;
        ctx.shadowColor = '#4ade80';
        ctx.shadowBlur = 28;
        const grad = ctx.createLinearGradient(0, -90, 0, 80);
        grad.addColorStop(0, '#ecfeff');
        grad.addColorStop(0.35, '#22d3ee');
        grad.addColorStop(1, '#15803d');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-70, 80);
        ctx.quadraticCurveTo(-20, -100 + wave, 65, -75 - wave);
        ctx.quadraticCurveTo(35, -5, 70, 80);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawHUD(f1, f2, combat, mode, time) {
    const ctx = this.ctx;
    const isTraining = mode === 'training';
    const isVersus = mode === 'versus';

    // Top bar geometry matching Stream Fighting layout
    const pSize = 86;
    const barY = 38;
    const barH = 30;
    const barW = 420;

    // Helper for angled portrait frame
    const drawPortrait = (f, x, y, borderColor) => {
      ctx.save();
      ctx.fillStyle = '#0d071c';
      ctx.fillRect(x - 4, y - 4, pSize + 8, pSize + 8);
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 5;
      ctx.strokeRect(x - 2, y - 2, pSize + 4, pSize + 4);

      const img = assets.portraits[f.def.id];
      if (img) {
        ctx.drawImage(img, x, y, pSize, pSize);
      } else {
        ctx.fillStyle = f.def.secondaryColor;
        ctx.fillRect(x, y, pSize, pSize);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px "Anton", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(f.def.name[0], x + pSize / 2, y + pSize / 2 + 10);
      }
      ctx.restore();
    };

    drawPortrait(f1, 22, 18, '#38e8ff');
    drawPortrait(f2, 1280 - 22 - pSize, 18, '#ff3b6b');

    // Player labels & names
    ctx.save();
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#12081c';

    // P1 label
    ctx.textAlign = 'left';
    ctx.font = 'italic 700 22px "Anton", sans-serif';
    ctx.strokeText('J1', 120, barY - 4);
    ctx.fillStyle = '#38e8ff';
    ctx.fillText('J1', 120, barY - 4);

    ctx.font = 'italic 700 32px "Anton", sans-serif';
    ctx.strokeText(f1.def.name, 152, barY - 2);
    ctx.fillStyle = '#fff5d6';
    ctx.fillText(f1.def.name, 152, barY - 2);

    // P2 label
    ctx.textAlign = 'right';
    const p2Tag = isVersus ? 'J2' : isTraining ? 'DUMMY' : 'CPU';
    ctx.font = 'italic 700 22px "Anton", sans-serif';
    ctx.strokeText(p2Tag, 1160, barY - 4);
    ctx.fillStyle = '#ff3b6b';
    ctx.fillText(p2Tag, 1160, barY - 4);

    const tagOffset = isTraining ? 78 : 48;
    ctx.font = 'italic 700 32px "Anton", sans-serif';
    ctx.strokeText(f2.def.name, 1160 - tagOffset, barY - 2);
    ctx.fillStyle = '#fff5d6';
    ctx.fillText(f2.def.name, 1160 - tagOffset, barY - 2);
    ctx.restore();

    // Skewed HP Bars with delayed red damage trail
    const drawHpBar = (f, x, alignRight) => {
      const ratio = Math.max(0, Math.min(1, f.hp / f.maxHp));
      const trail = Math.max(0, Math.min(1, f.displayHp / f.maxHp));
      ctx.save();
      ctx.fillStyle = '#140c24';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (!alignRight) {
        ctx.moveTo(x, barY);
        ctx.lineTo(x + barW, barY);
        ctx.lineTo(x + barW - 14, barY + barH);
        ctx.lineTo(x, barY + barH);
      } else {
        ctx.moveTo(x, barY);
        ctx.lineTo(x + barW, barY);
        ctx.lineTo(x + barW, barY + barH);
        ctx.lineTo(x + 14, barY + barH);
      }
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();

      // Red damage trail
      ctx.fillStyle = '#ff2a54';
      const tw = barW * trail;
      if (!alignRight) ctx.fillRect(x, barY, tw, barH);
      else ctx.fillRect(x + barW - tw, barY, tw, barH);

      // Main yellow-orange gradient
      const fillGrad = ctx.createLinearGradient(0, barY, 0, barY + barH);
      if (ratio < 0.25) {
        fillGrad.addColorStop(0, '#ff8752');
        fillGrad.addColorStop(1, '#dc2626');
      } else {
        fillGrad.addColorStop(0, '#fff4a3');
        fillGrad.addColorStop(0.45, '#ffd034');
        fillGrad.addColorStop(1, '#f59e0b');
      }
      ctx.fillStyle = fillGrad;
      const fw = barW * ratio;
      if (!alignRight) ctx.fillRect(x, barY, fw, barH);
      else ctx.fillRect(x + barW - fw, barY, fw, barH);

      // Gloss highlight strip
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(x, barY + 2, barW, 6);
      ctx.restore();
      ctx.stroke();
      ctx.restore();
    };

    drawHpBar(f1, 120, false);
    drawHpBar(f2, 1280 - 120 - barW, true);

    // Round win diamonds beside timer
    const drawDiamonds = (wins, startX, dir) => {
      for (let i = 0; i < 2; i++) {
        const dx = startX + dir * i * 24;
        const dy = barY - 12;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = i < wins ? '#ffd166' : '#1b1429';
        ctx.strokeStyle = i < wins ? '#ffffff' : '#6f6587';
        ctx.lineWidth = 2;
        ctx.fillRect(-7, -7, 14, 14);
        ctx.strokeRect(-7, -7, 14, 14);
        ctx.restore();
      }
    };
    drawDiamonds(f1.wins, 558, -1);
    drawDiamonds(f2.wins, 722, 1);

    // Center angled timer shield
    ctx.save();
    ctx.fillStyle = '#120a24';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(576, 10);
    ctx.lineTo(704, 10);
    ctx.lineTo(686, 86);
    ctx.lineTo(594, 86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const secs = isTraining ? '∞' : String(Math.ceil(combat.roundTimerFrames / 60)).padStart(2, '0');
    ctx.fillStyle = !isTraining && Number(secs) <= 10 ? '#ff3b6b' : '#ffffff';
    ctx.font = 'italic 900 50px "Anton", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(secs, 640, 50);
    ctx.restore();

    // Pause button under P2 portrait (clickable via fightScreen hit-test)
    ctx.save();
    ctx.fillStyle = 'rgba(18, 12, 34, 0.85)';
    ctx.strokeStyle = '#c4b5fd';
    ctx.lineWidth = 2;
    ctx.fillRect(1204, 118, 48, 48);
    ctx.strokeRect(1204, 118, 48, 48);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1218, 130, 7, 24);
    ctx.fillRect(1231, 130, 7, 24);
    ctx.restore();

    // Combo counters
    const drawCombo = (f, x, align) => {
      if (f.comboCount < 2) return;
      ctx.save();
      ctx.textAlign = align;
      ctx.font = 'italic 900 42px "Anton", sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#12081c';
      const txt = `${f.comboCount} HITS!`;
      ctx.strokeText(txt, x, 148);
      ctx.fillStyle = '#ffd166';
      ctx.fillText(txt, x, 148);
      ctx.restore();
    };
    drawCombo(f1, 126, 'left');
    drawCombo(f2, 1154, 'right');

    // Bottom combat quotes (matches Stream Fighting placement)
    const drawQuote = (f, x, align) => {
      if (!f.quote || f.quoteTimer <= 0) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.quoteTimer / 25);
      ctx.font = '700 21px "Chakra Petch", sans-serif';
      ctx.textAlign = align;
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#0c0617';
      ctx.strokeText(f.quote, x, 646);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(f.quote, x, 646);
      ctx.restore();
    };
    drawQuote(f1, 32, 'left');
    drawQuote(f2, 1248, 'right');

    // Bottom 3-segment SÚPER meters
    const drawSuperBar = (f, x, alignRight) => {
      const segW = 92;
      const segGap = 6;
      const segH = 26;
      const y = 664;
      const full = f.meter >= f.maxMeter;

      ctx.save();
      // Background container
      ctx.fillStyle = 'rgba(13, 8, 28, 0.88)';
      ctx.strokeStyle = full ? '#ffd166' : '#5b4b7a';
      ctx.lineWidth = full ? 3 : 2;
      ctx.beginPath();
      if (!alignRight) {
        ctx.moveTo(x - 10, y - 5);
        ctx.lineTo(x + 3 * segW + 2 * segGap + 14, y - 5);
        ctx.lineTo(x + 3 * segW + 2 * segGap + 4, y + segH + 5);
        ctx.lineTo(x - 10, y + segH + 5);
      } else {
        ctx.moveTo(x - 14, y - 5);
        ctx.lineTo(x + 3 * segW + 2 * segGap + 10, y - 5);
        ctx.lineTo(x + 3 * segW + 2 * segGap + 10, y + segH + 5);
        ctx.lineTo(x - 4, y + segH + 5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const segIdx = alignRight ? 2 - i : i;
        const fill = Math.max(0, Math.min(1, (f.meter - segIdx * 100) / 100));
        const sx = x + i * (segW + segGap);
        ctx.fillStyle = '#22183a';
        ctx.fillRect(sx, y, segW, segH);
        if (fill > 0) {
          const grad = ctx.createLinearGradient(sx, y, sx, y + segH);
          if (full) {
            const pulse = Math.floor(time / 90) % 2 === 0;
            grad.addColorStop(0, pulse ? '#ffffff' : '#fff3a1');
            grad.addColorStop(1, '#f59e0b');
          } else {
            grad.addColorStop(0, f.def.accentColor);
            grad.addColorStop(1, '#2563eb');
          }
          ctx.fillStyle = grad;
          const w = segW * fill;
          if (alignRight) ctx.fillRect(sx + segW - w, y, w, segH);
          else ctx.fillRect(sx, y, w, segH);
        }
        ctx.strokeStyle = '#0e071c';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, y, segW, segH);
      }

      // Label
      ctx.font = 'italic 900 20px "Anton", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0c0617';
      ctx.textBaseline = 'middle';
      const label = full ? '¡SÚPER LISTO!' : 'SÚPER';
      ctx.fillStyle = full ? '#ffd166' : '#f1f5f9';
      if (!alignRight) {
        ctx.textAlign = 'left';
        ctx.strokeText(label, x + 2, y + segH / 2 + 1);
        ctx.fillText(label, x + 2, y + segH / 2 + 1);
      } else {
        ctx.textAlign = 'right';
        ctx.strokeText(label, x + 3 * segW + 2 * segGap - 2, y + segH / 2 + 1);
        ctx.fillText(label, x + 3 * segW + 2 * segGap - 2, y + segH / 2 + 1);
      }
      ctx.restore();
    };

    drawSuperBar(f1, 46, false);
    drawSuperBar(f2, 1280 - 46 - (3 * 92 + 2 * 6), true);

    // FACUNDO: Full-screen translucent BSOD (¡PANTALLAZO AZUL!) crash takeover!
    if (combat.bsodOverlay) {
      const b = combat.bsodOverlay;
      const alpha = b.timer < 8 ? b.timer / 8 : 1;
      ctx.save();
      ctx.globalAlpha = 0.78 * alpha;
      ctx.fillStyle = '#0047c7';
      ctx.fillRect(0, 0, 1280, 720);

      // Glitch scanline tears flickering across screen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      for (let i = 0; i < 6; i++) {
        const gy = ((Math.floor(time * 0.4) + i * 119) % 700);
        ctx.fillRect(0, gy, 1280, 3 + (i % 3) * 2);
      }

      ctx.globalAlpha = 0.94 * alpha;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 124px "Chakra Petch", monospace';
      ctx.fillText(':(', 110, 210);

      ctx.font = '700 32px "Chakra Petch", sans-serif';
      ctx.fillText('UPSO_OS encontró un problema crítico y necesita reiniciar.', 110, 280);
      ctx.font = '600 22px monospace';
      ctx.fillStyle = '#dbeafe';
      ctx.fillText('STOP_CODE: FACUNDO_CRITICAL_EXCEPTION (0x00000404)', 110, 326);
      ctx.fillText(`VOLCANDO HP DEL RIVAL... ${b.progress}% completado`, 110, 372);

      // Live crashing progress bar
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(110, 398, 460, 18);
      ctx.fillStyle = '#38e8ff';
      ctx.fillRect(110, 398, (460 * b.progress) / 100, 18);

      // Retro pixel QR error block
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(110, 444, 72, 72);
      ctx.fillStyle = '#0047c7';
      for (let qy = 0; qy < 6; qy++) {
        for (let qx = 0; qx < 6; qx++) {
          if ((qx * 7 + qy * 13 + Math.floor(time / 90)) % 3 === 0) {
            ctx.fillRect(116 + qx * 10, 450 + qy * 10, 8, 8);
          }
        }
      }
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '600 16px monospace';
      ctx.fillText('Si ves esta pantalla, ya perdiste el round.', 202, 476);
      ctx.fillText('Culpable: facundo.exe --sin-tests', 202, 504);
      ctx.restore();
    }

    // Super Cinematic Freeze Banner
    if (combat.superBanner) {
      const sb = combat.superBanner;
      const f = sb.fighter;
      const t = 1 - sb.timer / sb.maxTimer;
      const alpha = t < 0.8 ? 1 : (1 - t) / 0.2;
      ctx.save();
      ctx.globalAlpha = 0.65 * alpha;
      ctx.fillStyle = '#06020f';
      ctx.fillRect(0, 0, 1280, 720);

      ctx.globalAlpha = alpha;
      const bandY = 260;
      const bandH = 165;
      ctx.fillStyle = '#0d061c';
      ctx.fillRect(0, bandY, 1280, bandH);
      ctx.fillStyle = f.def.superMove.color;
      ctx.fillRect(0, bandY, 1280, 8);
      ctx.fillRect(0, bandY + bandH - 8, 1280, 8);

      const slideX = t < 0.18 ? (t / 0.18) * 140 - 140 : 0;
      const pImg = assets.portraits[f.def.id];
      if (pImg) {
        ctx.drawImage(pImg, 130 + slideX, bandY + 12, 140, 140);
      }

      ctx.textAlign = 'left';
      ctx.font = 'italic 900 28px "Chakra Petch", sans-serif';
      ctx.fillStyle = f.def.superMove.accent;
      ctx.fillText(f.def.name, 300 + slideX, bandY + 56);

      ctx.font = 'italic 900 68px "Anton", sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#0b0416';
      ctx.strokeText(f.def.superMove.name, 300 + slideX, bandY + 126);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(f.def.superMove.name, 300 + slideX, bandY + 126);
      ctx.restore();
    }

    // Center Arcade Banner (ROUND 1 / ¡DALE! / ¡K.O.!)
    if (combat.roundBanner) {
      const rb = combat.roundBanner;
      const progress = 1 - rb.timer / rb.maxTimer;
      const scale = progress < 0.12 ? 1.55 - (progress / 0.12) * 0.55 : 1;
      const alpha = progress > 0.8 ? (1 - progress) / 0.2 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(640, 290);
      ctx.scale(scale, scale);
      ctx.transform(1, 0, -0.14, 1, 0, 0);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic 900 112px "Anton", sans-serif';
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#140822';
      ctx.strokeText(rb.text, 0, 0);

      const grad = ctx.createLinearGradient(0, -56, 0, 56);
      grad.addColorStop(0, '#fff7b2');
      grad.addColorStop(0.5, rb.color || '#ffd166');
      grad.addColorStop(1, '#ea580c');
      ctx.fillStyle = grad;
      ctx.fillText(rb.text, 0, 0);

      if (rb.sub) {
        ctx.font = 'italic 700 34px "Chakra Petch", sans-serif';
        ctx.lineWidth = 7;
        ctx.strokeText(rb.sub, 0, 74);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(rb.sub, 0, 74);
      }
      ctx.restore();
    }
  }
}
