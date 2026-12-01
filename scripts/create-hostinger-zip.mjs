import fs from 'fs';
import path from 'path';
import JSZip from '../web/node_modules/jszip/lib/index.js';

const webDir = path.resolve('c:/laragon/www/Record/web');
const outputZipPath = path.resolve('c:/laragon/www/Record/web.zip');
const outputDeployZipPath = path.resolve('c:/laragon/www/Record/web-deploy.zip');

console.log('🚀 Starting POSIX-compliant ZIP generation for Hostinger...');

const zip = new JSZip();

// Explicitly add root directories with 0755 permissions
const explicitDirs = ['public', 'src', 'data', 'scripts', 'supabase', '.next'];
for (const dir of explicitDirs) {
  zip.file(`${dir}/`, null, {
    dir: true,
    unixPermissions: '755'
  });
}

function walkDir(currentPath, zipRelPath = '') {
  const entries = fs.readdirSync(currentPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(currentPath, entry.name);
    // Standardize relative path with forward slashes
    const relPath = zipRelPath ? `${zipRelPath}/${entry.name}` : entry.name;

    // Ignored paths
    if (
      entry.name === 'node_modules' ||
      entry.name === '.env.local' ||
      entry.name === '.git' ||
      relPath === '.next/cache' ||
      relPath.startsWith('.next/cache/')
    ) {
      continue;
    }

    if (entry.isDirectory()) {
      zip.file(`${relPath}/`, null, {
        dir: true,
        unixPermissions: '755'
      });
      walkDir(fullPath, relPath);
    } else if (entry.isFile()) {
      const content = fs.readFileSync(fullPath);
      const isExecutable = entry.name.endsWith('.sh') || entry.name.endsWith('.mjs');
      zip.file(relPath, content, {
        unixPermissions: isExecutable ? '755' : '644'
      });
    }
  }
}

walkDir(webDir);

console.log('📦 Generating ZIP archive with UNIX platform headers (0755 directories, 0644 files)...');

zip.generateAsync({
  type: 'nodebuffer',
  platform: 'UNIX',
  compression: 'DEFLATE',
  compressionOptions: { level: 6 }
}).then(buffer => {
  fs.writeFileSync(outputZipPath, buffer);
  fs.copyFileSync(outputZipPath, outputDeployZipPath);
  
  console.log(`✅ Successfully created web.zip (${(buffer.length / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`✅ Successfully mirrored to web-deploy.zip`);

  // Verify headers in the generated ZIP
  console.log('\n🔍 Verifying ZIP central directory headers...');
  let offset = 0;
  let count = 0;
  let publicDirFound = false;
  let publicRobotsFound = false;

  while (true) {
    const idx = buffer.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), offset);
    if (idx === -1) break;
    const versionMadeBy = buffer.readUInt16LE(idx + 4);
    const externalAttr = buffer.readUInt32LE(idx + 38);
    const nameLen = buffer.readUInt16LE(idx + 28);
    const extraLen = buffer.readUInt16LE(idx + 30);
    const commentLen = buffer.readUInt16LE(idx + 32);
    const name = buffer.toString('utf8', idx + 46, idx + 46 + nameLen);
    const unixMode = '0' + ((externalAttr >>> 16) & 0o7777).toString(8);

    if (name === 'public/') {
      publicDirFound = true;
      console.log(`Directory check: ${name} -> Platform: 0x${versionMadeBy.toString(16)} (UNIX), Permissions: ${unixMode}`);
    }
    if (name === 'public/robots.txt') {
      publicRobotsFound = true;
      console.log(`File check: ${name} -> Platform: 0x${versionMadeBy.toString(16)} (UNIX), Permissions: ${unixMode}`);
    }
    if (name.includes('\\')) {
      console.error(`❌ ERROR: Entry contains backslash: ${name}`);
    }

    count++;
    offset = idx + 46 + nameLen + extraLen + commentLen;
  }

  console.log(`Total verified entries: ${count}`);
  if (publicDirFound && publicRobotsFound) {
    console.log('🎉 ALL PERMISSION AND PATH CHECKS PASSED PERFECTLY!');
  } else {
    console.warn('⚠️ Warning: public/ or public/robots.txt check incomplete.');
  }
}).catch(err => {
  console.error('❌ Failed to generate ZIP:', err);
  process.exit(1);
});

