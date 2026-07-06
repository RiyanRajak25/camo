import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SOURCE_IMAGE = path.join(__dirname, 'app_icon_source.png');
const ANDROID_RES = path.join(__dirname, 'android', 'app', 'src', 'main', 'res');

// Android icon sizes per density
const MIPMAP_CONFIGS = [
  { dir: 'mipmap-mdpi',    ic_launcher: 48,  ic_launcher_round: 48  },
  { dir: 'mipmap-hdpi',    ic_launcher: 72,  ic_launcher_round: 72  },
  { dir: 'mipmap-xhdpi',   ic_launcher: 96,  ic_launcher_round: 96  },
  { dir: 'mipmap-xxhdpi',  ic_launcher: 144, ic_launcher_round: 144 },
  { dir: 'mipmap-xxxhdpi', ic_launcher: 192, ic_launcher_round: 192 },
];

// Foreground image for adaptive icons (108dp with safe zone)
const FOREGROUND_CONFIGS = [
  { dir: 'mipmap-mdpi',    size: 108 },
  { dir: 'mipmap-hdpi',    size: 162 },
  { dir: 'mipmap-xhdpi',   size: 216 },
  { dir: 'mipmap-xxhdpi',  size: 324 },
  { dir: 'mipmap-xxxhdpi', size: 432 },
];

async function generateRoundIcon(inputBuffer, size) {
  // Create a circular mask
  const circle = Buffer.from(
    `<svg><circle cx="${size/2}" cy="${size/2}" r="${size/2}"/></svg>`
  );
  return sharp(inputBuffer)
    .resize(size, size, { fit: 'cover', position: 'centre' })
    .composite([{ input: circle, blend: 'dest-in' }])
    .png()
    .toBuffer();
}

async function main() {
  if (!fs.existsSync(SOURCE_IMAGE)) {
    console.error('❌ Source image not found:', SOURCE_IMAGE);
    console.error('Please place your icon image at: app_icon_source.png');
    process.exit(1);
  }

  console.log('🎨 Generating Android app icons from:', SOURCE_IMAGE);

  const sourceBuffer = fs.readFileSync(SOURCE_IMAGE);

  // Generate standard and round launcher icons
  for (const config of MIPMAP_CONFIGS) {
    const dirPath = path.join(ANDROID_RES, config.dir);
    if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });

    // ic_launcher.png (square with rounded corners via resize)
    const launcherPath = path.join(dirPath, 'ic_launcher.png');
    await sharp(sourceBuffer)
      .resize(config.ic_launcher, config.ic_launcher, { fit: 'cover', position: 'centre' })
      .png()
      .toFile(launcherPath);
    console.log(`✅ ${config.dir}/ic_launcher.png (${config.ic_launcher}x${config.ic_launcher})`);

    // ic_launcher_round.png (circular)
    const roundBuffer = await generateRoundIcon(sourceBuffer, config.ic_launcher_round);
    const roundPath = path.join(dirPath, 'ic_launcher_round.png');
    fs.writeFileSync(roundPath, roundBuffer);
    console.log(`✅ ${config.dir}/ic_launcher_round.png (${config.ic_launcher_round}x${config.ic_launcher_round})`);
  }

  // Generate foreground images for adaptive icons
  for (const config of FOREGROUND_CONFIGS) {
    const dirPath = path.join(ANDROID_RES, config.dir);
    if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });

    const fgPath = path.join(dirPath, 'ic_launcher_foreground.png');
    // Foreground: place the icon centered, slightly smaller for safe area (72% of full size)
    const innerSize = Math.round(config.size * 0.72);
    const padding = Math.round((config.size - innerSize) / 2);
    
    await sharp({
      create: {
        width: config.size,
        height: config.size,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      }
    })
    .composite([{
      input: await sharp(sourceBuffer)
        .resize(innerSize, innerSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer(),
      top: padding,
      left: padding
    }])
    .png()
    .toFile(fgPath);
    console.log(`✅ ${config.dir}/ic_launcher_foreground.png (${config.size}x${config.size})`);
  }

  // Check for drawable-v24 foreground (used by adaptive icon)
  const drawableV24Dir = path.join(ANDROID_RES, 'drawable-v24');
  if (fs.existsSync(drawableV24Dir)) {
    const fgPath = path.join(drawableV24Dir, 'ic_launcher_foreground.png');
    const innerSize = Math.round(432 * 0.72);
    const padding = Math.round((432 - innerSize) / 2);
    await sharp({
      create: {
        width: 432,
        height: 432,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      }
    })
    .composite([{
      input: await sharp(sourceBuffer)
        .resize(innerSize, innerSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer(),
      top: padding,
      left: padding
    }])
    .png()
    .toFile(fgPath);
    console.log(`✅ drawable-v24/ic_launcher_foreground.png`);
  }

  console.log('\n🎉 All Android icons generated successfully!');
  console.log('📱 Rebuild your Android app with: npx cap sync android && npx cap open android');
}

main().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});
