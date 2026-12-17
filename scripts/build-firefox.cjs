'use strict';
const fs = require('node:fs');
const path = require('node:path');

const source = path.resolve(__dirname, '../extension');
function buildFirefox(output) {
  const manifest = JSON.parse(fs.readFileSync(path.join(source,'manifest.json'),'utf8'));
  delete manifest.minimum_chrome_version;
  manifest.background = {scripts:['updates.js','party-worker.js']};
  manifest.browser_specific_settings = {gecko:{
    id:'arcane-session@gabrielmazz.github.io',
    strict_min_version:'140.0'
  }};
  fs.mkdirSync(output);
  fs.cpSync(source,output,{recursive:true});
  fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
}
if (require.main === module) {
  if (!process.argv[2]) {
    console.error('Uso: node scripts/build-firefox.cjs <diretório novo>');
    process.exitCode = 1;
  } else buildFirefox(path.resolve(process.argv[2]));
}
module.exports = {buildFirefox};
