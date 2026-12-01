const path = require('node:path');
async function createDemoPhoto() {
  const sharp = require('sharp');
  return sharp(path.join(__dirname, '../../demo/fleet/bus-demo.svg')).png().toBuffer();
}
module.exports = createDemoPhoto;
