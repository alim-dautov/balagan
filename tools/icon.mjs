// Рисует иконки приложения
import sharp from 'sharp';
const ray = (r, cx, cy, n) => Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n, b = a + Math.PI / n; return `<path d="M${cx} ${cy}L${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)}L${cx + r * Math.cos(b)} ${cy + r * Math.sin(b)}z" fill="#941c26"/>`; }).join('');
const tent = `<path d="M256 118v-46" stroke="#fdf0dc" stroke-width="10" stroke-linecap="round"/><path d="M258 72c28-12 42 14 74 0v36c-32 14-46-12-74 0z" fill="#ffe3ac"/>
<path d="M132 250h248v152H132z" fill="#fdf0dc"/><path d="M132 250h42v152h-42zM338 250h42v152h-42z" fill="#2465b5"/><path d="M256 236c-10 78-34 128-64 166h128c-30-38-54-88-64-166z" fill="#1f0d29"/>
<path d="M256 112c-28 62-84 108-160 132 0 28 40 28 40 0 0 28 40 28 40 0 0 28 40 28 40 0 0 28 80 28 80 0 0 28 40 28 40 0 0 28 40 28 40 0 0 28 40 28 40 0-76-24-132-70-160-132z" fill="#fdf0dc"/>
<path d="M256 112c-24 60-68 106-120 132 0 28 40 28 40 0 34-32 62-78 80-132zM256 112c24 60 68 106 120 132 0 28-40 28-40 0-34-32-62-78-80-132zM256 112c-6 54-18 98-40 132 0 28 80 28 80 0-22-34-34-78-40-132z" fill="#2465b5"/>`;
const svg = k => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#b5262f" d="M0 0h512v512H0z"/>${ray(420, 256, 270, 14)}<g transform="translate(256 256) scale(${k}) translate(-256 -246)">${tent}</g></svg>`);
for (const [f, s, k] of [['icon-192', 192, 1.15], ['icon-512', 512, 1.15], ['maskable-512', 512, .9], ['apple-touch-icon', 180, 1.05]])
  await sharp(svg(k), { density: 144 }).resize(s, s).png({ compressionLevel: 9 }).toFile(new URL(`../icons/${f}.png`, import.meta.url).pathname);
