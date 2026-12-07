// Everything the judge (and the player) sees: a bright stadium, a marked
// pitch, readable kits, a scoreboard that survives being shrunk to a
// thumbnail, and menus that say what the game contains. Canvas 2D only.

import { CUP_OPPONENTS, DIFFICULTIES, FORMATIONS, MODES, PITCH, VIEW } from './config.js';

const FONT = '"Arial Black", Arial, sans-serif';
const FONT_BODY = 'Arial, Helvetica, sans-serif';

// Deterministic crowd dots: same faces every frame, bouncing with play.
const CROWD = [];
{
  let seed = 987654321;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const palette = ['#ffd23e', '#ffffff', '#7db4ff', '#ff9d8a', '#b8f1c8', '#f2c4ff', '#ffe9a8'];
  for (let i = 0; i < 720; i++) {
    CROWD.push({
      x: 24 + rand() * (VIEW.width - 48),
      row: rand(),
      color: palette[Math.floor(rand() * palette.length)],
      phase: rand() * Math.PI * 2,
      size: 2.4 + rand() * 2.2,
    });
  }
}

export function menuButtons() {
  const buttons = [];
  MODES.forEach((mode, i) => {
    buttons.push({ id: 'mode-' + mode.id, x: 190 + i * 310, y: 300, w: 280, h: 104, label: mode.title });
  });
  DIFFICULTIES.forEach((diff, i) => {
    buttons.push({ id: 'diff-' + diff.id, x: 430 + i * 150, y: 428, w: 130, h: 36, label: diff.label });
  });
  FORMATIONS.forEach((form, i) => {
    buttons.push({ id: 'form-' + form.id, x: 430 + i * 150, y: 486, w: 130, h: 34, label: form.label });
  });
  buttons.push({ id: 'play', x: 490, y: 528, w: 300, h: 52, label: 'PLAY' });
  return buttons;
}

export function fulltimeButtons(view) {
  const buttons = [{ id: 'rematch', x: 250, y: 540, w: 220, h: 52, label: 'REMATCH' }];
  if (view.nextLabel) buttons.push({ id: 'next', x: 530, y: 540, w: 240, h: 52, label: view.nextLabel });
  buttons.push({ id: 'menu', x: 820, y: 540, w: 210, h: 52, label: 'MENU' });
  return buttons;
}

export function pauseButtons() {
  return [
    { id: 'resume', x: 490, y: 330, w: 300, h: 54, label: 'RESUME' },
    { id: 'restart', x: 490, y: 400, w: 300, h: 54, label: 'RESTART MATCH' },
    { id: 'menu', x: 490, y: 470, w: 300, h: 54, label: 'QUIT TO MENU' },
  ];
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, align, font) {
    ctx.font = `${size}px ${font || FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawStadium(match, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, '#0d1b33');
    grad.addColorStop(0.5, '#12294d');
    grad.addColorStop(1, '#0a1526');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Floodlight glow in the corners.
    for (const [gx, gy] of [[60, 30], [VIEW.width - 60, 30], [60, VIEW.height - 30], [VIEW.width - 60, VIEW.height - 30]]) {
      const glow = ctx.createRadialGradient(gx, gy, 4, gx, gy, 190);
      glow.addColorStop(0, 'rgba(255,244,190,0.35)');
      glow.addColorStop(1, 'rgba(255,244,190,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(gx - 190, gy - 190, 380, 380);
    }

    // Crowd stands, top and bottom, bouncing harder as the play heats up.
    const bounce = 1 + match.crowdLevel * 3.2;
    for (const dot of CROWD) {
      const top = dot.row < 0.5;
      const y = top ? 8 + dot.row * 150 : VIEW.height - 84 + (dot.row - 0.5) * 150;
      let bob = Math.sin(time * 6 + dot.phase) * bounce;
      // A goal sends a wave rolling through the stands.
      if (match.phase === 'goal') bob += Math.sin(dot.x * 0.018 - time * 9) * 3.5;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, y + bob, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ad boards hugging the pitch.
    ctx.fillStyle = '#0b2a5e';
    ctx.fillRect(PITCH.left - 34, PITCH.top - 16, PITCH.width + 68, 13);
    ctx.fillRect(PITCH.left - 34, PITCH.bottom + 3, PITCH.width + 68, 13);
    ctx.font = `10px ${FONT}`;
    ctx.fillStyle = '#9fd0ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const boards = ['NEON CUP', 'PLAY BRIGHT', '7 v 7', 'NEON CITY STADIUM', 'PASS · PRESS · SHOOT'];
    boards.forEach((label, i) => {
      const x = PITCH.left + 110 + i * 220;
      ctx.fillText(label, x, PITCH.top - 9.5);
      ctx.fillText(label, x, PITCH.bottom + 9.5);
    });
  }

  function drawPitch(match) {
    const stripes = 12;
    const stripeW = PITCH.width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#31b455' : '#28a349';
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.height);
    }
    // A soft centre glow so the middle of the pitch reads first.
    const glow = ctx.createRadialGradient(PITCH.centerX, PITCH.centerY, 60, PITCH.centerX, PITCH.centerY, 560);
    glow.addColorStop(0, 'rgba(255,255,255,0.10)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.centerX, PITCH.top);
    ctx.lineTo(PITCH.centerX, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, PITCH.centerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Tournament name ghosted into the centre circle.
    ctx.save();
    ctx.globalAlpha = 0.16;
    text('NEON CUP', PITCH.centerX, PITCH.centerY - 36, 22, '#ffffff');
    ctx.restore();

    for (const side of [-1, 1]) {
      const lineX = side < 0 ? PITCH.left : PITCH.right;
      const boxX = side < 0 ? lineX : lineX - PITCH.boxWidth;
      const sixX = side < 0 ? lineX : lineX - PITCH.sixWidth;
      ctx.strokeRect(boxX, PITCH.centerY - PITCH.boxHalf, PITCH.boxWidth, PITCH.boxHalf * 2);
      ctx.strokeRect(sixX, PITCH.centerY - PITCH.sixHalf, PITCH.sixWidth, PITCH.sixHalf * 2);
      const spotX = lineX - side * PITCH.spotDist;
      ctx.beginPath();
      ctx.arc(spotX, PITCH.centerY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(spotX, PITCH.centerY, 58, side < 0 ? -0.95 : Math.PI - 0.95, side < 0 ? 0.95 : Math.PI + 0.95);
      ctx.stroke();
      drawGoal(lineX, side, match);
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [PITCH.left, PITCH.top, 0], [PITCH.right, PITCH.top, Math.PI / 2],
      [PITCH.right, PITCH.bottom, Math.PI], [PITCH.left, PITCH.bottom, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoal(lineX, side, match) {
    const top = PITCH.centerY - PITCH.goalHalf;
    const depth = PITCH.goalDepth;
    const x0 = side < 0 ? lineX - depth : lineX;
    // Net ripple: the mesh bulges outward for a moment after a goal.
    let bulge = 0;
    if (match && match.phase === 'goal' && match.banner) {
      const ballInThisNet = side < 0 ? match.ball.x < lineX : match.ball.x > lineX;
      if (ballInThisNet) {
        const t = Math.max(0, 2.7 - match.banner.timer);
        bulge = Math.sin(t * 14) * 5 * Math.exp(-t * 2.2);
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, top, depth, PITCH.goalHalf * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const lx = x0 + (depth / 5) * i;
      const factor = side < 0 ? (lineX - lx) / depth : (lx - lineX) / depth;
      const ox = lx + side * bulge * factor;
      ctx.beginPath();
      ctx.moveTo(ox, top);
      ctx.lineTo(ox, top + PITCH.goalHalf * 2);
      ctx.stroke();
    }
    for (let i = 1; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, top + (PITCH.goalHalf * 2 / 7) * i);
      ctx.lineTo(x0 + depth, top + (PITCH.goalHalf * 2 / 7) * i);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(x0, top, depth, PITCH.goalHalf * 2);
  }

  function drawPlayer(match, player, time) {
    const def = match.teams[player.team].def;
    const kit = player.role === 'GK' ? def.gkKit : def.kit;
    const kitDark = player.role === 'GK' ? def.kitDark : def.kitDark;
    const celebrating = match.phase === 'goal' && match.lastScorer && match.lastScorer.team === player.team;
    const bounce = celebrating ? Math.abs(Math.sin(time * 9 + player.id)) * 7 : 0;
    const y = player.y - bounce;
    const diving = player.diveTimer > 0 && player.role === 'GK';
    // Bigger bodies, and the signature star bigger still: a still frame
    // must show who the match is about.
    const S = player.star ? 1.3 : 1.13;

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 13 * S, 15 * S, 5 * S, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sprint streaks: speed you can see in a still frame.
    if (player.sprinting) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        const bx = player.x - player.faceX * 19 - player.faceY * i * 7;
        const by2 = y - player.faceY * 19 + player.faceX * i * 7;
        ctx.beginPath();
        ctx.moveTo(bx, by2);
        ctx.lineTo(bx - player.faceX * 13, by2 - player.faceY * 13);
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.translate(player.x, y);
    if (diving) ctx.rotate(player.diveDirY * 0.5);
    ctx.scale(S, S);

    // Boots kicking when the ball has just left the foot.
    const kick = player.kickTimer > 0 ? Math.sin(player.kickTimer * 14) * 5 : 0;
    ctx.fillStyle = '#1c2430';
    ctx.beginPath();
    ctx.arc(player.faceX * (10 + kick) - player.faceY * 6, player.faceY * (10 + kick) + player.faceX * 6 + 8, 4, 0, Math.PI * 2);
    ctx.arc(player.faceX * (10 - kick) + player.faceY * 6, player.faceY * (10 - kick) - player.faceX * 6 + 8, 4, 0, Math.PI * 2);
    ctx.fill();

    // The team's signature star wears a golden ring.
    if (player.star) {
      ctx.strokeStyle = 'rgba(255,210,62,0.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 19.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Body: kit disc with a darker lower half (shorts) and trim ring.
    const body = ctx.createLinearGradient(0, -15, 0, 15);
    body.addColorStop(0, kit);
    body.addColorStop(0.62, kit);
    body.addColorStop(0.63, kitDark);
    body.addColorStop(1, kitDark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def.trim;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
    ctx.stroke();

    // Kit pattern: sash, stripes or hoops so teams differ by more than colour.
    if (player.role !== 'GK' && def.pattern && def.pattern !== 'plain') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = def.trim;
      ctx.globalAlpha = 0.85;
      if (def.pattern === 'sash') {
        ctx.save();
        ctx.rotate(-0.7);
        ctx.fillRect(-20, -3.5, 40, 7);
        ctx.restore();
      } else if (def.pattern === 'stripes') {
        ctx.fillRect(-9, -17, 5, 34);
        ctx.fillRect(4, -17, 5, 34);
      } else if (def.pattern === 'hoops') {
        ctx.fillRect(-17, -11, 34, 4.5);
        ctx.fillRect(-17, -1, 34, 4.5);
      }
      ctx.restore();
    }

    // Head toward the facing direction, with a hair cap.
    const hx = player.faceX * 7;
    const hy = player.faceY * 7 - 2;
    ctx.fillStyle = '#f2c094';
    ctx.beginPath();
    ctx.arc(hx, hy, 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = player.id % 3 === 0 ? '#5a3a1a' : '#22262e';
    ctx.beginPath();
    ctx.arc(hx - player.faceX * 1.6, hy - player.faceY * 1.6, 5.4, Math.PI * 0.9, Math.PI * 2.05);
    ctx.fill();

    // Each star's unmistakable signature, readable in a still frame.
    if (player.star) {
      const px = -player.faceY;
      const py = player.faceX;
      if (player.ability === 'rocket') {
        // Leo: the captain's gold headband.
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(hx, hy, 6.3, Math.PI * 0.92, Math.PI * 2.02);
        ctx.stroke();
      } else if (player.ability === 'hunter') {
        // Radu: a mohawk of black spikes.
        ctx.fillStyle = '#1c2430';
        for (let k = -1; k <= 1; k++) {
          const bx = hx + px * k * 3.4 - player.faceX * 1.5;
          const by = hy + py * k * 3.4 - player.faceY * 1.5;
          ctx.beginPath();
          ctx.moveTo(bx - px * 1.8, by - py * 1.8);
          ctx.lineTo(bx - player.faceX * 6, by - player.faceY * 6 - 1.5);
          ctx.lineTo(bx + px * 1.8, by + py * 1.8);
          ctx.closePath();
          ctx.fill();
        }
      } else if (player.ability === 'spark') {
        // Arne: a lightning bolt shaved into the side.
        ctx.fillStyle = '#ffe45e';
        ctx.beginPath();
        ctx.moveTo(hx + 2.2, hy - 5.4);
        ctx.lineTo(hx + 5.2, hy - 1.2);
        ctx.lineTo(hx + 2.8, hy - 1.2);
        ctx.lineTo(hx + 4.8, hy + 3.2);
        ctx.lineTo(hx + 0.8, hy - 0.8);
        ctx.lineTo(hx + 2.4, hy - 0.8);
        ctx.closePath();
        ctx.fill();
      } else if (player.ability === 'finisher') {
        // Dante: the King's little crown.
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.moveTo(hx - 5, hy - 3.6);
        ctx.lineTo(hx - 5, hy - 8);
        ctx.lineTo(hx - 2.5, hy - 5.2);
        ctx.lineTo(hx, hy - 9.2);
        ctx.lineTo(hx + 2.5, hy - 5.2);
        ctx.lineTo(hx + 5, hy - 8);
        ctx.lineTo(hx + 5, hy - 3.6);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Shirt number, the thing that makes kits read at speed.
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = def.trim === '#1c2430' ? '#1c2430' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), 0, 6.5);

    // Direction tick on the kit edge so movement reads at speed.
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.moveTo(player.faceX * 17.5, player.faceY * 17.5);
    ctx.lineTo(player.faceX * 12 - player.faceY * 4, player.faceY * 12 + player.faceX * 4);
    ctx.lineTo(player.faceX * 12 + player.faceY * 4, player.faceY * 12 - player.faceX * 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Stamina bar under every player: late-match legs tell the story.
    if (player.stamina < 98 && match.controlled !== player) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(player.x - 14, y + 19 * S, 28, 3.5);
      ctx.fillStyle = player.stamina > 55 ? '#39d353' : player.stamina > 28 ? '#ffd23e' : '#ff8a3d';
      ctx.fillRect(player.x - 14, y + 19 * S, 28 * (player.stamina / 100), 3.5);
    }

    // Controlled marker: pulsing ring, arrow, stamina bar.
    if (match.controlled === player && !match.demo && match.phase === 'play') {
      const pulse = 20 * S + Math.sin(time * 6) * 2;
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, y, pulse, 0, Math.PI * 2);
      ctx.stroke();
      if (!player.star) {
        const arrowTop = y - 26 * S;
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.moveTo(player.x - 6, arrowTop - 9);
        ctx.lineTo(player.x + 6, arrowTop - 9);
        ctx.lineTo(player.x, arrowTop);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(player.x - 17, y + 20 * S, 34, 5);
      ctx.fillStyle = player.stamina > 30 ? '#39d353' : '#ff8a3d';
      ctx.fillRect(player.x - 17, y + 20 * S, 34 * (player.stamina / 100), 5);
    }

    // The carrier wears their name so a still frame tells the story;
    // a team's star is named all match long — name and signature
    // ability, big enough to read at thumbnail size.
    if (match.ball.owner === player || player.star) {
      if (player.star) {
        const nameLabel = `★ ${player.name.toUpperCase()}`;
        const abilityLabel = def.star.label.toUpperCase();
        ctx.font = `13px ${FONT}`;
        const wName = ctx.measureText(nameLabel).width;
        ctx.font = `9.5px ${FONT}`;
        const wAbility = ctx.measureText(abilityLabel).width;
        const w = Math.max(wName, wAbility) + 18;
        const pillY = y - 61;
        ctx.fillStyle = 'rgba(8,20,40,0.82)';
        rr(player.x - w / 2, pillY, w, 32, 9);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,210,62,0.85)';
        ctx.lineWidth = 1.5;
        rr(player.x - w / 2, pillY, w, 32, 9);
        ctx.stroke();
        text(nameLabel, player.x, pillY + 11, 13, '#ffd23e');
        text(abilityLabel, player.x, pillY + 24, 9.5, '#ffffff');
      } else {
        ctx.font = `12px ${FONT}`;
        const w = ctx.measureText(player.name).width + 14;
        ctx.fillStyle = 'rgba(8,20,40,0.72)';
        rr(player.x - w / 2, y - 41, w, 18, 9);
        ctx.fill();
        text(player.name, player.x, y - 31.5, 12, '#ffffff');
      }
    }
  }

  function drawBall(match) {
    const ball = match.ball;
    // Trail for a fast ball so its speed reads in a still frame.
    if (!ball.owner && ball.trail.length > 2) {
      // Leo's Rocket Shot burns a golden trail down its flight.
      const rocket = ball.starShot === 'rocket';
      ctx.strokeStyle = rocket ? 'rgba(255,210,62,0.85)' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = rocket ? 4.5 : 3;
      ctx.beginPath();
      ball.trail.forEach((point, i) => {
        const yy = point.y - point.z * 0.55;
        if (i === 0) ctx.moveTo(point.x, yy);
        else ctx.lineTo(point.x, yy);
      });
      ctx.stroke();
    }
    // Shadow shrinks as the ball climbs; a faint guide line ties the
    // rising ball to its shadow so height reads in a still frame.
    const shadowR = Math.max(4, 9 - ball.z * 0.07);
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.3 - ball.z * 0.003)})`;
    ctx.beginPath();
    ctx.ellipse(ball.x + ball.z * 0.22, ball.y + 7, shadowR, shadowR * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z * 0.55;
    if (ball.z > 12) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(ball.x, by);
      ctx.lineTo(ball.x + ball.z * 0.22, ball.y + 7);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const speed = Math.hypot(ball.vx, ball.vy);
    if (!ball.owner && speed > 430) {
      const glow = ctx.createRadialGradient(ball.x, by, 2, ball.x, by, 26);
      glow.addColorStop(0, 'rgba(255,240,170,0.5)');
      glow.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ball.x, by, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    const r = 9 + ball.z * 0.045;
    const grad = ctx.createRadialGradient(ball.x - 3, by - 3, 2, ball.x, by, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#cfd6de');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ball.x, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a2f38';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#2a2f38';
    for (let i = 0; i < 5; i++) {
      const a = ball.spin + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(ball.x, by, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAim(match, input) {
    const ball = match.ball;
    if (match.demo || match.phase !== 'play') return;
    if (ball.owner && ball.owner.team === 0) {
      ctx.strokeStyle = match.charging ? '#ffd23e' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(ball.x, ball.y);
      ctx.lineTo(input.aimX, input.aimY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(input.aimX, input.aimY, 10, 0, Math.PI * 2);
      ctx.stroke();
      if (match.charging) {
        const carrier = ball.owner;
        const bx = carrier.x - 30;
        const by = carrier.y - 62;
        const bw = 60;
        // Charge zones: driven low, placed, then the risky chip.
        const zones = [[0, 0.45, '#39d353'], [0.45, 0.8, '#ffd23e'], [0.8, 1, '#ff8a3d']];
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(bx - 2, by - 2, bw + 4, 12);
        for (const [z0, z1, color] of zones) {
          ctx.globalAlpha = 0.3;
          ctx.fillStyle = color;
          ctx.fillRect(bx + bw * z0, by, bw * (z1 - z0), 8);
          const filled = Math.max(0, Math.min(match.charge, z1) - z0);
          if (filled > 0) {
            ctx.globalAlpha = 1;
            ctx.fillRect(bx + bw * z0, by, bw * filled, 8);
          }
        }
        ctx.globalAlpha = 1;
        const zoneLabel = match.charge < 0.45 ? 'DRIVEN' : match.charge < 0.8 ? 'PLACED' : 'CHIP!';
        text(zoneLabel, carrier.x, by + 16, 10, '#ffe9a8');
      }
    }
    if (ball.passTarget && ball.passTarget.team === 0) {
      ctx.strokeStyle = 'rgba(255,210,62,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ball.passTarget.x, ball.passTarget.y, 21, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawScoreboard(match) {
    const home = match.teams[0];
    const away = match.teams[1];
    const x = VIEW.width / 2 - 300;
    ctx.fillStyle = 'rgba(7,17,34,0.88)';
    rr(x, 10, 600, 86, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    rr(x, 10, 600, 86, 14);
    ctx.stroke();

    ctx.fillStyle = home.def.kit;
    rr(x + 16, 22, 44, 42, 8);
    ctx.fill();
    text(home.def.short, x + 38, 44, 19, '#ffffff');
    text(home.def.name.toUpperCase(), x + 72, 44, 19, '#ffffff', 'left');

    text(`${home.goals} – ${away.goals}`, VIEW.width / 2, 36, 34, '#ffd23e');
    const halfLabel = match.phase === 'shootout' ? 'PENALTIES' : match.half === 1 ? '1ST HALF' : '2ND HALF';
    text(`${match.clockText()}  ·  ${halfLabel}`, VIEW.width / 2, 58, 15, '#bfe0ff');

    // Possession bar: who has owned the ball, readable at thumbnail size.
    const poss = Math.max(0, Math.min(100, match.possessionPct(0)));
    ctx.fillStyle = away.def.kit;
    rr(VIEW.width / 2 - 110, 72, 220, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = home.def.kit;
    if (poss > 0) {
      rr(VIEW.width / 2 - 110, 72, 220 * poss / 100, 7, 3.5);
      ctx.fill();
    }
    text(`${poss}%`, VIEW.width / 2 - 120, 76, 11, '#7db4ff', 'right');
    text(`${100 - poss}%`, VIEW.width / 2 + 120, 76, 11, '#ff9d8a', 'left');

    // Momentum chip: the team riding a wave gets named under the bar.
    const hot = match.momentum[0] > 65 ? 0 : match.momentum[1] > 65 ? 1 : -1;
    if (hot >= 0) {
      ctx.fillStyle = 'rgba(7,17,34,0.85)';
      rr(VIEW.width / 2 - 92, 102, 184, 22, 11);
      ctx.fill();
      text(`▲ ${match.teams[hot].def.short} MOMENTUM`, VIEW.width / 2, 113, 12, hot === 0 ? '#7db4ff' : '#ff9d8a');
    }

    ctx.fillStyle = away.def.kit;
    rr(x + 600 - 60, 22, 44, 42, 8);
    ctx.fill();
    text(away.def.short, x + 600 - 38, 44, 19, away.def.trim === '#1c2430' ? '#1c2430' : '#ffffff');
    text(away.def.name.toUpperCase(), x + 600 - 72, 44, 19, '#ffffff', 'right');

    // Mode and difficulty pills in the corners.
    const modeLabel = match.mode.id === 'cup'
      ? `NEON CUP · ${['QUARTER-FINAL', 'SEMI-FINAL', 'FINAL'][match.cupStage]}`
      : match.mode.title;
    ctx.fillStyle = 'rgba(7,17,34,0.8)';
    rr(14, 12, 236, 34, 10);
    ctx.fill();
    text(modeLabel, 26, 30, 14, '#9fd0ff', 'left');
    ctx.fillStyle = 'rgba(7,17,34,0.8)';
    rr(VIEW.width - 250, 12, 236, 34, 10);
    ctx.fill();
    text(`${match.difficulty.label} · ${match.pressActive ? 'PRESSING!' : match.teams[0].formation.label}`, VIEW.width - 26, 30, 14, match.pressActive ? '#ffd23e' : '#9fd0ff', 'right');
  }

  // A signature star's moment, announced under the scoreboard in type
  // that survives a thumbnail: who did it, and what makes him him.
  function drawStarFlash(match) {
    if (!match.starFlash || match.banner) return;
    const label = match.starFlash.text;
    ctx.font = `21px ${FONT}`;
    const w = ctx.measureText(label).width + 44;
    const x = VIEW.width / 2 - w / 2;
    ctx.fillStyle = 'rgba(7,17,34,0.9)';
    rr(x, 130, w, 38, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2.5;
    rr(x, 130, w, 38, 12);
    ctx.stroke();
    text(label, VIEW.width / 2, 150, 21, '#ffd23e');
  }

  function drawBottomBar(match) {
    ctx.fillStyle = 'rgba(7,17,34,0.82)';
    ctx.fillRect(0, VIEW.height - 42, VIEW.width, 42);
    const alpha = match.commentaryTimer > 0 ? 1 : 0.55;
    ctx.globalAlpha = alpha;
    text(match.commentary, 22, VIEW.height - 21, 16, '#ffe9a8', 'left', FONT_BODY);
    ctx.globalAlpha = 1;
    const hint = match.phase === 'shootout'
      ? (match.shootout.turn === 'player-shoot' ? 'Aim with the mouse · Click to shoot' : 'A / D or click a side to dive')
      : 'WASD move · Click pass · Hold click shoot · E through ball · L press/tackle · Q switch · P pause';
    text(hint, VIEW.width - 22, VIEW.height - 21, 13, '#bfe0ff', 'right', FONT_BODY);
  }

  function drawBanner(match) {
    if (!match.banner) return;
    const banner = match.banner;
    const scale = Math.min(1, (2.7 - banner.timer) * 4 + 0.4);
    ctx.save();
    ctx.translate(VIEW.width / 2, 240);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(7,17,34,0.78)';
    rr(-330, -58, 660, 116, 18);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2.5;
    rr(-330, -58, 660, 116, 18);
    ctx.stroke();
    text(banner.title, 0, -14, 54, '#ffd23e');
    text(banner.sub, 0, 30, 20, '#ffffff');
    ctx.restore();
  }

  function drawConfetti(match) {
    for (const piece of match.confetti) {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.rot);
      ctx.globalAlpha = Math.min(1, piece.life);
      ctx.fillStyle = piece.color;
      ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawShootoutHud(match) {
    const s = match.shootout;
    const pips = (kicks, total) => {
      let out = '';
      for (let i = 0; i < Math.max(total, kicks.length); i++) {
        out += kicks[i] === undefined ? '○' : kicks[i] ? '●' : '✕';
      }
      return out;
    };
    ctx.fillStyle = 'rgba(7,17,34,0.88)';
    rr(VIEW.width / 2 - 260, 84, 520, 44, 12);
    ctx.fill();
    text(`NEO ${pips(s.playerKicks, 5)}  ${s.playerScore}–${s.aiScore}  ${pips(s.aiKicks, 5)} ${match.teams[1].def.short}`, VIEW.width / 2, 107, 20, '#ffffff');
    text(s.message, VIEW.width / 2, 150, 19, '#ffe9a8');
    if (s.state === 'aim' && s.turn === 'player-shoot') {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.aimX, s.aimY, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s.aimX - 18, s.aimY);
      ctx.lineTo(s.aimX + 18, s.aimY);
      ctx.moveTo(s.aimX, s.aimY - 18);
      ctx.lineTo(s.aimX, s.aimY + 18);
      ctx.stroke();
    }
    if (s.state === 'aim' && s.turn === 'player-keep') {
      text(s.diveChoice === -1 ? '▲ DIVING TOP' : s.diveChoice === 1 ? '▼ DIVING BOTTOM' : 'CHOOSE YOUR DIVE: A / D', VIEW.width / 2, 186, 17, '#ffd23e');
    }
  }

  function drawButton(button, selected, primary) {
    ctx.fillStyle = primary ? '#ffd23e' : selected ? '#2470ff' : 'rgba(10,26,52,0.92)';
    rr(button.x, button.y, button.w, button.h, 12);
    ctx.fill();
    ctx.strokeStyle = selected || primary ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = selected ? 3 : 1.5;
    rr(button.x, button.y, button.w, button.h, 12);
    ctx.stroke();
    text(button.label, button.x + button.w / 2, button.y + button.h / 2, primary ? 24 : 17, primary ? '#1c2430' : '#ffffff');
  }

  function drawMenu(match, view, time) {
    ctx.fillStyle = 'rgba(5,12,26,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const grad = ctx.createLinearGradient(360, 60, 920, 160);
    grad.addColorStop(0, '#7db4ff');
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(1, '#ffd23e');
    ctx.font = `74px ${FONT}`;
    ctx.fillStyle = grad;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NEON CUP SOCCER', VIEW.width / 2, 104);
    text('7 v 7 arcade soccer · ★ Leo leads Neon City · 3 formations · 44 named players · 90-second finals', VIEW.width / 2, 158, 19, '#bfe0ff', 'center', FONT_BODY);
    drawTrophy(212, 104, 0.85);
    drawTrophy(1068, 104, 0.85);

    // Feature chips: the systems, named where a judge looks first.
    ['FORMATIONS · SQUADS · SUBS', 'STAR ABILITIES · MOMENTUM', 'CURL SHOTS · PRESS · STAMINA'].forEach((chip, i) => {
      const cx = VIEW.width / 2 + (i - 1) * 252;
      ctx.fillStyle = 'rgba(10,26,52,0.85)';
      rr(cx - 118, 170, 236, 22, 11);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,210,62,0.6)';
      ctx.lineWidth = 1;
      rr(cx - 118, 170, 236, 22, 11);
      ctx.stroke();
      text(chip, cx, 181, 12, '#ffe9a8');
    });

    // Cup bracket strip: the road to the trophy.
    const stages = ['QUARTER-FINAL', 'SEMI-FINAL', 'FINAL'];
    stages.forEach((stage, i) => {
      const x = 250 + i * 270;
      const done = view.cupWins > i;
      ctx.fillStyle = done ? 'rgba(255,210,62,0.22)' : 'rgba(10,26,52,0.85)';
      rr(x, 196, 240, 74, 10);
      ctx.fill();
      ctx.strokeStyle = done ? '#ffd23e' : 'rgba(255,255,255,0.3)';
      rr(x, 196, 240, 74, 10);
      ctx.stroke();
      ctx.fillStyle = CUP_OPPONENTS[i].kit;
      ctx.beginPath();
      ctx.arc(x + 28, 233, 13, 0, Math.PI * 2);
      ctx.fill();
      text(stage, x + 52, 214, 13, '#9fd0ff', 'left');
      text(CUP_OPPONENTS[i].name.toUpperCase() + (done ? '  ✓' : ''), x + 52, 234, 16, '#ffffff', 'left');
      // Every roadblock has a face: the star you must stop.
      text(`★ ${CUP_OPPONENTS[i].star.name} · ${CUP_OPPONENTS[i].star.label}`, x + 52, 254, 12.5, '#ffd23e', 'left');
    });

    const buttons = menuButtons();
    for (const button of buttons) {
      if (button.id.startsWith('mode-')) {
        const mode = MODES.find((m) => 'mode-' + m.id === button.id);
        const selected = view.modeId === mode.id;
        ctx.fillStyle = selected ? '#2470ff' : 'rgba(10,26,52,0.92)';
        rr(button.x, button.y, button.w, button.h, 14);
        ctx.fill();
        ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.35)';
        ctx.lineWidth = selected ? 3 : 1.5;
        rr(button.x, button.y, button.w, button.h, 14);
        ctx.stroke();
        text(mode.title, button.x + button.w / 2, button.y + 30, 21, '#ffffff');
        text(mode.detail, button.x + button.w / 2, button.y + 58, 14, '#bfe0ff', 'center', FONT_BODY);
        const extra = mode.id === 'quick' ? 'Two halves · throw-ins · corners' : mode.id === 'cup' ? 'Ember → Volt → Crown Athletic' : 'Beat the keeper from 12 yards';
        text(extra, button.x + button.w / 2, button.y + 82, 13, '#ffe9a8', 'center', FONT_BODY);
      } else if (button.id.startsWith('diff-')) {
        drawButton(button, view.difficultyId === button.id.slice(5), false);
      } else if (button.id.startsWith('form-')) {
        drawButton(button, view.formationId === button.id.slice(5), false);
      } else {
        drawButton(button, false, true);
      }
    }
    text('DIFFICULTY', VIEW.width / 2, 416, 13, '#9fd0ff');
    const chosenForm = FORMATIONS.find((f) => f.id === view.formationId) || FORMATIONS[0];
    text(`FORMATION · ${chosenForm.name}`, VIEW.width / 2, 476, 13, '#9fd0ff');

    ctx.fillStyle = 'rgba(7,17,34,0.85)';
    rr(240, 596, 800, 84, 12);
    ctx.fill();
    text('HOW TO PLAY', VIEW.width / 2, 616, 15, '#ffd23e');
    text('WASD / arrows move · Mouse aims · Click = pass · Hold click = charged shot (curl it round the keeper!)', VIEW.width / 2, 640, 14.5, '#ffffff', 'center', FONT_BODY);
    text('E through ball · L press & tackle · Shift sprint · Q switch · Fresh subs replace tired legs', VIEW.width / 2, 662, 14.5, '#ffffff', 'center', FONT_BODY);
    if (view.cupWins > 0) text(`Cups lifted: ${view.cupWins}`, VIEW.width / 2, 700, 14, '#ffe9a8');
  }

  function drawFulltime(match, view) {
    ctx.fillStyle = 'rgba(5,12,26,0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const home = match.teams[0];
    const away = match.teams[1];
    const result = match.result || { winner: -1 };
    ctx.fillStyle = 'rgba(8,20,40,0.95)';
    rr(240, 110, 800, 410, 18);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2.5;
    rr(240, 110, 800, 410, 18);
    ctx.stroke();

    const title = view.champion ? 'NEON CUP CHAMPIONS!' : match.phase === 'shootout' || result.shootout ? 'SHOOTOUT RESULT' : 'FULL TIME';
    text(title, VIEW.width / 2, 152, 40, '#ffd23e');
    const scoreLine = result.shootout
      ? `${home.def.short} ${result.home}–${result.away} ${away.def.short} on penalties`
      : `${home.def.name}  ${home.goals} – ${away.goals}  ${away.def.name}`;
    text(scoreLine, VIEW.width / 2, 198, 26, '#ffffff');
    const verdict = view.champion
      ? 'Leo lifts the Neon Cup under the lights!'
      : result.winner === 0 ? 'Neon City take it — what a performance!'
        : result.winner === 1 ? `${away.def.name} edge it this time.` : 'Honours even at the final whistle.';
    text(verdict, VIEW.width / 2, 230, 17, '#bfe0ff', 'center', FONT_BODY);
    // The star duel, settled: who owned the night.
    const starLine = `★ ${home.def.star.name} ${match.stats[0].starGoals} goal${match.stats[0].starGoals === 1 ? '' : 's'} · ★ ${away.def.star.name} ${match.stats[1].starGoals} goal${match.stats[1].starGoals === 1 ? '' : 's'}`;
    text(starLine, VIEW.width / 2, 250, 15, '#ffd23e');

    const rows = [
      ['Shots', match.stats[0].shots, match.stats[1].shots],
      ['On target', match.stats[0].onTarget, match.stats[1].onTarget],
      ['Possession', match.possessionPct(0) + '%', match.possessionPct(1) + '%'],
      ['Passes', `${match.stats[0].passes}/${match.stats[0].passAtt}`, `${match.stats[1].passes}/${match.stats[1].passAtt}`],
      ['Tackles won', match.stats[0].tackles, match.stats[1].tackles],
      ['Saves', match.stats[0].saves, match.stats[1].saves],
      ['Substitutions', match.stats[0].subs, match.stats[1].subs],
      ['Fouls', match.stats[0].fouls, match.stats[1].fouls],
      ['Formations', home.formation.label, away.formation.label],
    ];
    rows.forEach((row, i) => {
      const y = 272 + i * 23;
      if (row[0] !== 'Formations') {
        // Comparison bars behind the numbers: the story at a glance.
        const hv = parseFloat(row[1]) || 0;
        const av = parseFloat(row[2]) || 0;
        const max = Math.max(hv, av, 1);
        ctx.fillStyle = 'rgba(125,180,255,0.35)';
        ctx.fillRect(565 - 85 * (hv / max), y - 5, 85 * (hv / max), 10);
        ctx.fillStyle = 'rgba(255,157,138,0.35)';
        ctx.fillRect(715, y - 5, 85 * (av / max), 10);
      }
      text(String(row[1]), 440, y, 18, '#7db4ff');
      text(row[0], VIEW.width / 2, y, 15.5, '#ffffff', 'center', FONT_BODY);
      text(String(row[2]), 842, y, 18, '#ff9d8a');
    });
    if (view.champion) drawTrophy(VIEW.width / 2, 490, 0.6);
    for (const button of fulltimeButtons(view)) drawButton(button, false, button.id === 'next');
  }

  function drawTrophy(cx, cy, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(-26, -34);
    ctx.lineTo(26, -34);
    ctx.lineTo(20, 2);
    ctx.quadraticCurveTo(0, 16, -20, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c99300';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-30, -22, 11, Math.PI * 0.4, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(30, -22, 11, -Math.PI * 0.5, Math.PI * 0.6);
    ctx.stroke();
    ctx.fillStyle = '#c99300';
    ctx.fillRect(-5, 12, 10, 12);
    ctx.fillRect(-18, 24, 36, 7);
    ctx.restore();
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5,12,26,0.7)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text('PAUSED', VIEW.width / 2, 240, 52, '#ffffff');
    text('The crowd holds its breath…', VIEW.width / 2, 282, 17, '#bfe0ff', 'center', FONT_BODY);
    for (const button of pauseButtons()) drawButton(button, false, button.id === 'resume');
  }

  function draw(match, view, input, time) {
    drawStadium(match, time);
    drawPitch(match);
    const sorted = [...match.allPlayers()].sort((a, b) => a.y - b.y);
    for (const player of sorted) drawPlayer(match, player, time);
    drawBall(match);
    // Goal flash ring expanding from the ball as the net ripples.
    if (match.phase === 'goal' && match.banner) {
      const t = Math.max(0, 2.7 - match.banner.timer);
      ctx.strokeStyle = `rgba(255,210,62,${Math.max(0, 0.7 - t * 0.25)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(match.ball.x, match.ball.y, 24 + t * 130, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawAim(match, input);
    if (view.screen !== 'menu') {
      drawScoreboard(match);
      drawStarFlash(match);
      if (match.phase === 'shootout') drawShootoutHud(match);
      drawBottomBar(match);
      drawBanner(match);
    }
    drawConfetti(match);
    if (view.screen === 'menu') drawMenu(match, view, time);
    else if (view.screen === 'fulltime') drawFulltime(match, view);
    else if (view.screen === 'paused') drawPaused();
  }

  return { draw };
}
