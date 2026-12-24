// Dessine public/repere.png, l'image que la télé affiche et que les iPhone reconnaissent pour partager le même repère : node outils/repere.js
// Beaucoup de coins, du contraste, aucune symétrie ni motif répété : c'est ce qu'ARKit suit le mieux. Le tirage est fixe : même image à chaque fois.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const nav = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }), page = await nav.newPage();
const url = await page.evaluate(() => {
  let g = 20261224; const r = () => ((g = (g * 48271) % 2147483647) / 2147483647), c = document.createElement('canvas'); c.width = c.height = 1000; const x = c.getContext('2d'), C = ['#10231f', '#ff6a4d', '#ffc94a', '#7fd8b4', '#f6efdc', '#2f5fa8', '#5b1f46'];
  x.fillStyle = '#f6efdc'; x.fillRect(0, 0, 1000, 1000);
  for (let i = 0; i < 190; i++) { const X = r() * 1000, Y = r() * 1000, t = 28 + r() * 110 * (1 - i / 260), n = 3 + Math.floor(r() * 4), a = r() * 6.28; x.fillStyle = C[Math.floor(r() * C.length)]; x.beginPath(); for (let k = 0; k < n; k++) { const q = a + k / n * 6.28 + r() * 0.5, d = t * (0.5 + r() * 0.6); x.lineTo(X + Math.cos(q) * d, Y + Math.sin(q) * d); } x.closePath(); x.fill(); }
  // la Bête, de travers, pour que l'image ait un haut et un bas
  x.save(); x.translate(520, 540); x.rotate(-0.12); x.fillStyle = '#ff6a4d'; x.strokeStyle = '#10231f'; x.lineWidth = 26; x.beginPath(); for (let k = 0; k <= 22; k++) { const q = k / 22 * 6.28, d = k % 2 ? 268 : 212 + r() * 24; x.lineTo(Math.cos(q) * d, Math.sin(q) * d * 0.92); } x.closePath(); x.fill(); x.stroke();
  x.fillStyle = '#f6efdc'; x.beginPath(); x.arc(-20, -40, 112, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#10231f'; x.beginPath(); x.arc(14, -26, 54, 0, 7); x.fill(); x.fillStyle = '#ffc94a'; x.beginPath(); x.arc(34, -48, 18, 0, 7); x.fill();
  x.fillStyle = '#10231f'; x.beginPath(); x.moveTo(-130, 100); x.lineTo(140, 84); x.lineTo(96, 170); x.lineTo(-84, 176); x.fill(); x.fillStyle = '#f6efdc'; [-92, -36, 24, 84].forEach((d, i) => { x.beginPath(); x.moveTo(d - 22, 100 - i * 3); x.lineTo(d + 24, 97 - i * 3); x.lineTo(d + 2, 142 - i * 6); x.fill(); }); x.restore();
  x.strokeStyle = '#10231f'; x.lineWidth = 36; x.strokeRect(18, 18, 964, 964); return c.toDataURL('image/png');
});
await nav.close(); writeFileSync(new URL('../public/repere.png', import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
