/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
// Generates extension icons from assets/brand/logo.png (trims transparent padding first).
// Run: npm run icons
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const SIZES = [16, 32, 48, 128];
mkdirSync('public/icon', { recursive: true });

const trimmed = await sharp('assets/brand/logo.png').trim({ threshold: 1 }).toBuffer();
for (const size of SIZES) {
  await sharp(trimmed)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(`public/icon/${size}.png`);
}
// Larger copy for the popup header.
await sharp(trimmed)
  .resize(96, 96, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toFile('assets/logo-96.png');
console.log('Icons written to public/icon/');
