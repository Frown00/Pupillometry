import fs from 'fs';
import path from 'path';

const srcNodeModulesPath = path.join(__dirname, '../../src/node_modules');
const appNodeModulesPath = path.join(__dirname, '../../release/app/node_modules');

if (!fs.existsSync(srcNodeModulesPath) && fs.existsSync(appNodeModulesPath)) {
  fs.symlinkSync(appNodeModulesPath, srcNodeModulesPath, 'junction');
}
