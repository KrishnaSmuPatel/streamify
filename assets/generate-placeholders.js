#!/usr/bin/env node
/**
 * Generates placeholder PNG assets for Jollify
 * Run: node assets/generate-placeholders.js
 * Then replace with real assets before publishing.
 */

const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const assets = [
  { name: 'icon.png',          w: 1024, h: 1024 },
  { name: 'adaptive-icon.png', w: 1024, h: 1024 },
  { name: 'splash.png',        w: 1242, h: 2436 },
  { name: 'favicon.png',       w: 32,   h: 32   },
];

assets.forEach(({ name, w, h }) => {
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, w, h);

  // Cloud icon
  const cx = w / 2, cy = h / 2;
  const r = Math.min(w, h) * 0.2;

  ctx.fillStyle = '#00d4aa';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0d1117';
  ctx.font = `bold ${r * 1.2}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('☁', cx, cy + 4);

  // Text (for larger icons)
  if (w >= 512) {
    ctx.fillStyle = '#e6edf3';
    ctx.font = `bold ${r * 0.5}px Arial`;
    ctx.fillText('JOLLIFY', cx, cy + r * 1.5);
  }

  const outPath = path.join(__dirname, name);
  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(outPath, buffer);
  console.log(`✅ Generated ${name} (${w}×${h})`);
});
