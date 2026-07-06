import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const resDir = path.join('android', 'app', 'src', 'main', 'res');
const dirs = fs.readdirSync(resDir);
const sourceIcon = fs.readFileSync('app_icon_source.png');

async function fixSplash() {
  for (const dir of dirs) {
    if (dir.startsWith('drawable') && fs.existsSync(path.join(resDir, dir, 'splash.png'))) {
      const splashPath = path.join(resDir, dir, 'splash.png');
      console.log(`Replacing ${splashPath}...`);
      try {
        // Create a basic splash screen (black background with centered icon)
        const newBuffer = await sharp({
          create: {
            width: 1080,
            height: 1920,
            channels: 4,
            background: { r: 0, g: 0, b: 0, alpha: 255 }
          }
        })
        .composite([{
          input: await sharp(sourceIcon).resize(400, 400).png().toBuffer(),
          gravity: 'center'
        }])
        .png()
        .toBuffer();
        
        fs.writeFileSync(splashPath, newBuffer);
        console.log(`Saved ${splashPath}`);
      } catch (err) {
        console.error(`Error with ${splashPath}:`, err);
      }
    }
  }
}

fixSplash();
