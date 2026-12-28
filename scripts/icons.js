// สร้างไอคอนทุกขนาดจาก assets/icon.svg ไฟล์เดียว
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const svg = readFileSync('assets/icon.svg', 'utf8');
const square = svg.replace('rx="104"', 'rx="0"'); // iOS และ Android ตัดมุมเอง
// maskable ต้องเผื่อขอบ 20% ให้ลายไม่โดนตัด
const inner = square.replace(/<!--BG-->.*?<!--\/BG-->/, '').replace(/<svg[^>]*>/, '<g transform="translate(66 66) scale(.742)">').replace('</svg>', '</g>');
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#4a3a72"/>${inner}</svg>`;
const png = (s, n) => sharp(Buffer.from(s), { density: 300 }).resize(n, n).png().toBuffer();

mkdirSync('public', { recursive: true }); mkdirSync('build', { recursive: true });
for (const n of [192, 512]) writeFileSync(`public/icon-${n}.png`, await png(svg, n));
writeFileSync('public/icon-180.png', await png(square, 180));
writeFileSync('public/icon-maskable.png', await png(maskable, 512));
writeFileSync('build/icon.png', await png(svg, 1024));
writeFileSync('assets/icon-only.png', await png(square, 1024));
writeFileSync('assets/icon-foreground.png', await png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${inner}</svg>`, 1024));
writeFileSync('assets/icon-background.png', await png('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#4a3a72"/></svg>', 1024));

// ไฟล์ .ico สำหรับ Windows
const sizes = [16, 24, 32, 48, 64, 128, 256], imgs = await Promise.all(sizes.map((n) => png(svg, n)));
const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let at = head.length;
sizes.forEach((n, i) => {
  const o = 6 + 16 * i; head[o] = head[o + 1] = n % 256;
  head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(imgs[i].length, o + 8); head.writeUInt32LE(at, o + 12); at += imgs[i].length;
});
writeFileSync('build/icon.ico', Buffer.concat([head, ...imgs]));

writeFileSync('public/manifest.webmanifest', JSON.stringify({
  name: 'Organica สถาบันเวทเคมีอินทรีย์', short_name: 'Organica', lang: 'th', start_url: './', scope: './', display: 'fullscreen', orientation: 'any',
  background_color: '#1d2546', theme_color: '#1d2546', categories: ['education', 'games'],
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
}, null, 2));
console.log('icons ok');
