import { useEffect, useRef } from 'react';
import type { CanvasArtId } from '../../../data/memoryDecks';

interface MemoryCanvasArtProps {
  artId: CanvasArtId;
  className?: string;
}

/**
 * Pure HTML5 Canvas 2D high-contrast vector illustrations for Memory Pairs cards.
 * Drawn in a normalized 160x160 coordinate space scaled to crisp Retina DPR so
 * every card illustration looks huge, vivid, sharp, and immediately recognizable.
 */
function drawIllustration(ctx: CanvasRenderingContext2D, artId: CanvasArtId): void {
  const S = 160;
  ctx.clearRect(0, 0, S, S);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (artId) {
    case 'rocket': {
      // Deep space radial badge
      const bg = ctx.createRadialGradient(80, 74, 10, 80, 80, 76);
      bg.addColorStop(0, '#1e3a8a');
      bg.addColorStop(1, '#0b1024');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      // Twinkling stars
      ctx.fillStyle = '#fef08a';
      [
        [34, 42, 3.2],
        [124, 38, 2.8],
        [130, 96, 2.5],
        [28, 104, 2.6],
        [52, 26, 2],
      ].forEach(([x, y, r]) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.save();
      ctx.translate(80, 82);
      ctx.rotate(-0.62);

      // Flame exhaust
      const fl = ctx.createLinearGradient(0, 26, 0, 62);
      fl.addColorStop(0, '#fef08a');
      fl.addColorStop(0.5, '#f97316');
      fl.addColorStop(1, '#ef4444');
      ctx.fillStyle = fl;
      ctx.beginPath();
      ctx.moveTo(-12, 26);
      ctx.quadraticCurveTo(0, 66, 12, 26);
      ctx.closePath();
      ctx.fill();

      // Side fins
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(-20, 6);
      ctx.lineTo(-36, 30);
      ctx.lineTo(-16, 26);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(20, 6);
      ctx.lineTo(36, 30);
      ctx.lineTo(16, 26);
      ctx.closePath();
      ctx.fill();

      // Rocket body
      const body = ctx.createLinearGradient(-22, 0, 22, 0);
      body.addColorStop(0, '#ffffff');
      body.addColorStop(0.7, '#e2e8f0');
      body.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.quadraticCurveTo(26, -18, 20, 28);
      ctx.lineTo(-20, 28);
      ctx.quadraticCurveTo(-26, -18, 0, -52);
      ctx.closePath();
      ctx.fill();

      // Red nose cone
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.quadraticCurveTo(14, -34, 15, -24);
      ctx.lineTo(-15, -24);
      ctx.quadraticCurveTo(-14, -34, 0, -52);
      ctx.closePath();
      ctx.fill();

      // Porthole window
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, -2, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-3.5, -5.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'compass': {
      const bg = ctx.createRadialGradient(80, 74, 8, 80, 80, 76);
      bg.addColorStop(0, '#fef3c7');
      bg.addColorStop(1, '#f59e0b');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      // Top ring
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(80, 22, 11, 0, Math.PI * 2);
      ctx.stroke();

      // Outer brass bezel
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(80, 86, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(80, 86, 46, 0, Math.PI * 2);
      ctx.fill();

      // Tick marks
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const inner = i % 3 === 0 ? 32 : 38;
        ctx.strokeStyle = i % 3 === 0 ? '#0f172a' : '#94a3b8';
        ctx.lineWidth = i % 3 === 0 ? 3.5 : 2;
        ctx.beginPath();
        ctx.moveTo(80 + Math.cos(a) * inner, 86 + Math.sin(a) * inner);
        ctx.lineTo(80 + Math.cos(a) * 43, 86 + Math.sin(a) * 43);
        ctx.stroke();
      }

      // Needle rotated diagonally
      ctx.save();
      ctx.translate(80, 86);
      ctx.rotate(0.58);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(0, -35);
      ctx.lineTo(11, 0);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(0, 35);
      ctx.lineTo(11, 0);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'fox': {
      const bg = ctx.createRadialGradient(80, 70, 10, 80, 80, 76);
      bg.addColorStop(0, '#ffedd5');
      bg.addColorStop(1, '#fb923c');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      // Ears
      ctx.fillStyle = '#c2410c';
      ctx.beginPath();
      ctx.moveTo(30, 74);
      ctx.lineTo(36, 22);
      ctx.lineTo(72, 54);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(130, 74);
      ctx.lineTo(124, 22);
      ctx.lineTo(88, 54);
      ctx.closePath();
      ctx.fill();

      // Inner ears
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath();
      ctx.moveTo(40, 62);
      ctx.lineTo(43, 35);
      ctx.lineTo(62, 54);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(120, 62);
      ctx.lineTo(117, 35);
      ctx.lineTo(98, 54);
      ctx.closePath();
      ctx.fill();

      // Face orange base
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(24, 78);
      ctx.quadraticCurveTo(80, 32, 136, 78);
      ctx.lineTo(80, 134);
      ctx.closePath();
      ctx.fill();

      // White cheeks
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(24, 78);
      ctx.quadraticCurveTo(60, 84, 80, 134);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(136, 78);
      ctx.quadraticCurveTo(100, 84, 80, 134);
      ctx.closePath();
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(57, 83, 8, 0, Math.PI * 2);
      ctx.arc(103, 83, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(54.5, 80, 3, 0, Math.PI * 2);
      ctx.arc(100.5, 80, 3, 0, Math.PI * 2);
      ctx.fill();

      // Nose
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(80, 121, 11, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'saturn': {
      const bg = ctx.createRadialGradient(80, 80, 8, 80, 80, 76);
      bg.addColorStop(0, '#312e81');
      bg.addColorStop(1, '#090d22');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      [
        [36, 36, 2.2],
        [124, 42, 3],
        [44, 122, 2.5],
        [126, 114, 2],
      ].forEach(([x, y, r]) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Back ring arc
      ctx.save();
      ctx.translate(80, 80);
      ctx.rotate(-0.42);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.ellipse(0, 0, 62, 18, 0, Math.PI, Math.PI * 2);
      ctx.stroke();

      // Planet sphere
      const pl = ctx.createLinearGradient(-34, -34, 34, 34);
      pl.addColorStop(0, '#fef08a');
      pl.addColorStop(0.45, '#f59e0b');
      pl.addColorStop(1, '#b45309');
      ctx.fillStyle = pl;
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.fill();

      // Subtle stripe bands
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-40, -18, 80, 8);
      ctx.fillStyle = 'rgba(120,53,15,0.28)';
      ctx.fillRect(-40, 8, 80, 9);
      ctx.restore();

      // Front ring arc
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.ellipse(0, 0, 62, 18, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 56, 15, 0, 0.08, Math.PI - 0.08);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'crystal': {
      const bg = ctx.createRadialGradient(80, 80, 8, 80, 80, 76);
      bg.addColorStop(0, '#cffafe');
      bg.addColorStop(1, '#0284c7');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      // Outer diamond silhouette
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(46, 40);
      ctx.lineTo(114, 40);
      ctx.lineTo(136, 72);
      ctx.lineTo(80, 136);
      ctx.lineTo(24, 72);
      ctx.closePath();
      ctx.fill();

      // Facets
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(46, 40);
      ctx.lineTo(80, 40);
      ctx.lineTo(62, 72);
      ctx.lineTo(24, 72);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(62, 72);
      ctx.lineTo(98, 72);
      ctx.lineTo(80, 40);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.moveTo(62, 72);
      ctx.lineTo(98, 72);
      ctx.lineTo(80, 136);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0369a1';
      ctx.beginPath();
      ctx.moveTo(98, 72);
      ctx.lineTo(136, 72);
      ctx.lineTo(80, 136);
      ctx.closePath();
      ctx.fill();

      // Sparkle star
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(118, 24);
      ctx.lineTo(121, 33);
      ctx.lineTo(130, 36);
      ctx.lineTo(121, 39);
      ctx.lineTo(118, 48);
      ctx.lineTo(115, 39);
      ctx.lineTo(106, 36);
      ctx.lineTo(115, 33);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'lighthouse': {
      const bg = ctx.createLinearGradient(0, 10, 0, 150);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(0.7, '#1e3a8a');
      bg.addColorStop(1, '#0284c7');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      // Golden sweeping light beams
      ctx.save();
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.36)';
      ctx.beginPath();
      ctx.moveTo(80, 46);
      ctx.lineTo(160, 20);
      ctx.lineTo(160, 68);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(80, 46);
      ctx.lineTo(0, 20);
      ctx.lineTo(0, 68);
      ctx.closePath();
      ctx.fill();

      // Rock base
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(24, 154);
      ctx.quadraticCurveTo(80, 114, 136, 154);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Tower white & red stripes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(64, 58);
      ctx.lineTo(96, 58);
      ctx.lineTo(106, 132);
      ctx.lineTo(54, 132);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(61, 78);
      ctx.lineTo(99, 78);
      ctx.lineTo(102, 98);
      ctx.lineTo(58, 98);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(56, 114);
      ctx.lineTo(104, 114);
      ctx.lineTo(106, 132);
      ctx.lineTo(54, 132);
      ctx.closePath();
      ctx.fill();

      // Lantern room
      ctx.fillStyle = '#fde047';
      ctx.fillRect(67, 36, 26, 20);
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(61, 38);
      ctx.lineTo(80, 18);
      ctx.lineTo(99, 38);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'owl': {
      const bg = ctx.createRadialGradient(80, 74, 10, 80, 80, 76);
      bg.addColorStop(0, '#c7d2fe');
      bg.addColorStop(1, '#4338ca');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      // Body
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(80, 92, 46, 48, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ear tufts
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(42, 60);
      ctx.lineTo(36, 26);
      ctx.lineTo(66, 48);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(118, 60);
      ctx.lineTo(124, 26);
      ctx.lineTo(94, 48);
      ctx.closePath();
      ctx.fill();

      // Cream belly
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(80, 108, 28, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Big bright eyes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(60, 70, 21, 0, Math.PI * 2);
      ctx.arc(100, 70, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(60, 70, 14, 0, Math.PI * 2);
      ctx.arc(100, 70, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(60, 70, 8, 0, Math.PI * 2);
      ctx.arc(100, 70, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(57, 67, 3, 0, Math.PI * 2);
      ctx.arc(97, 67, 3, 0, Math.PI * 2);
      ctx.fill();

      // Beak
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(71, 82);
      ctx.lineTo(89, 82);
      ctx.lineTo(80, 99);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'sailboat': {
      const bg = ctx.createLinearGradient(0, 6, 0, 154);
      bg.addColorStop(0, '#bae6fd');
      bg.addColorStop(0.68, '#38bdf8');
      bg.addColorStop(1, '#1d4ed8');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      // Sun
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(116, 44, 15, 0, Math.PI * 2);
      ctx.fill();

      // Mast
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(77, 26, 5, 76);

      // Large main sail
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(82, 28);
      ctx.lineTo(126, 94);
      ctx.lineTo(82, 94);
      ctx.closePath();
      ctx.fill();

      // Left red jib sail
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(76, 40);
      ctx.lineTo(40, 94);
      ctx.lineTo(76, 94);
      ctx.closePath();
      ctx.fill();

      // Boat hull
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(30, 100);
      ctx.lineTo(130, 100);
      ctx.lineTo(114, 124);
      ctx.lineTo(46, 124);
      ctx.closePath();
      ctx.fill();

      // Waves
      ctx.save();
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.moveTo(0, 122);
      ctx.quadraticCurveTo(40, 110, 80, 122);
      ctx.quadraticCurveTo(120, 134, 160, 122);
      ctx.lineTo(160, 160);
      ctx.lineTo(0, 160);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'lightning': {
      const bg = ctx.createRadialGradient(80, 80, 10, 80, 80, 76);
      bg.addColorStop(0, '#451a03');
      bg.addColorStop(1, '#090d16');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      // Glowing outer aura
      const glow = ctx.createRadialGradient(80, 80, 4, 80, 80, 58);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(80, 80, 58, 0, Math.PI * 2);
      ctx.fill();

      // Sharp electric bolt
      const bolt = ctx.createLinearGradient(50, 20, 110, 140);
      bolt.addColorStop(0, '#fef9c3');
      bolt.addColorStop(0.5, '#facc15');
      bolt.addColorStop(1, '#f97316');
      ctx.fillStyle = bolt;
      ctx.beginPath();
      ctx.moveTo(94, 18);
      ctx.lineTo(42, 86);
      ctx.lineTo(76, 86);
      ctx.lineTo(64, 142);
      ctx.lineTo(120, 70);
      ctx.lineTo(84, 70);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'mountain': {
      const bg = ctx.createLinearGradient(0, 8, 0, 152);
      bg.addColorStop(0, '#fde68a');
      bg.addColorStop(0.55, '#fb7185');
      bg.addColorStop(1, '#334155');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.clip();

      // Rising sun
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(80, 62, 26, 0, Math.PI * 2);
      ctx.fill();

      // Back peak
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(64, 154);
      ctx.lineTo(118, 66);
      ctx.lineTo(166, 154);
      ctx.closePath();
      ctx.fill();

      // Main front peak
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(2, 154);
      ctx.lineTo(70, 46);
      ctx.lineTo(138, 154);
      ctx.closePath();
      ctx.fill();

      // Snow cap
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(70, 46);
      ctx.lineTo(93, 82);
      ctx.lineTo(80, 74);
      ctx.lineTo(70, 85);
      ctx.lineTo(60, 74);
      ctx.lineTo(47, 82);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'sprout': {
      const bg = ctx.createRadialGradient(80, 74, 8, 80, 80, 76);
      bg.addColorStop(0, '#d1fae5');
      bg.addColorStop(1, '#059669');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      // Stem
      ctx.strokeStyle = '#064e3b';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(80, 134);
      ctx.quadraticCurveTo(78, 92, 80, 64);
      ctx.stroke();

      // Left lush leaf
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.moveTo(78, 92);
      ctx.quadraticCurveTo(22, 92, 26, 46);
      ctx.quadraticCurveTo(72, 42, 78, 92);
      ctx.closePath();
      ctx.fill();

      // Right bright leaf
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.moveTo(82, 78);
      ctx.quadraticCurveTo(136, 78, 134, 34);
      ctx.quadraticCurveTo(86, 30, 82, 78);
      ctx.closePath();
      ctx.fill();

      // Leaf veins
      ctx.strokeStyle = '#ecfdf5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(72, 84);
      ctx.lineTo(42, 58);
      ctx.moveTo(88, 72);
      ctx.lineTo(118, 48);
      ctx.stroke();
      break;
    }

    case 'robot': {
      const bg = ctx.createRadialGradient(80, 74, 10, 80, 80, 76);
      bg.addColorStop(0, '#e0f2fe');
      bg.addColorStop(1, '#2563eb');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();

      // Antenna
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(80, 48);
      ctx.lineTo(80, 26);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(80, 24, 9, 0, Math.PI * 2);
      ctx.fill();

      // Side ears
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(22, 72, 16, 28);
      ctx.fillRect(122, 72, 16, 28);

      // Head box (rounded)
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(36, 48, 88, 76, 20);
      ctx.fill();
      ctx.stroke();

      // Visor screen
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(48, 62, 64, 34, 11);
      ctx.fill();

      // Glowing cyan LED eyes
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(65, 79, 9, 0, Math.PI * 2);
      ctx.arc(95, 79, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(62.5, 76, 3, 0, Math.PI * 2);
      ctx.arc(92.5, 76, 3, 0, Math.PI * 2);
      ctx.fill();

      // Smile bars
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(60, 106, 40, 8);
      break;
    }
  }
}

export function MemoryCanvasArt({ artId, className = 'w-full h-full' }: MemoryCanvasArtProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const baseSize = 160;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = baseSize * dpr;
    canvas.height = baseSize * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawIllustration(ctx, artId);
  }, [artId]);

  return <canvas ref={ref} className={`block object-contain ${className}`} aria-hidden="true" />;
}
