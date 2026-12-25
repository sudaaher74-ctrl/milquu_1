// Makes a light WebP copy of a picture:
//   node scripts/compress-picture.js public/img/products/new.png [width=720] [quality=80]
import fs from 'node:fs';
import sharp from 'sharp';

const [src, width = '720', quality = '80'] = process.argv.slice(2);
if (!src) { console.error('Give the picture to compress.'); process.exit(1); }
const out = src.replace(/\.\w+$/, '.webp');

const { data, info } = await sharp(src).resize({ width: Number(width), withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
// Nearly invisible specks in the see-through layer can double the file size.
let solid = true;
for (let i = 3; i < data.length; i += 4) {
  data[i] = data[i] <= 10 ? 0 : data[i] >= 245 ? 255 : data[i];
  if (data[i] < 255) solid = false;
}
let picture = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } });
if (solid) picture = picture.removeAlpha();
const file = await picture.webp({ quality: Number(quality), alphaQuality: 70, effort: 6 }).toBuffer();
fs.writeFileSync(out, file);
console.log(`${out}: ${Math.round(file.length / 1024)} KB`);
