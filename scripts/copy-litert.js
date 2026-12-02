import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const srcDir = path.resolve(__dirname, '../node_modules/@litertjs/core/wasm');
const destDir = path.resolve(__dirname, '../public/litert/wasm');

if (fs.existsSync(srcDir)) {
  fs.mkdirSync(destDir, { recursive: true });
  // Copy every artifact the LiteRT loaders may request, including the WASM
  // binaries. Serving them from our own origin avoids a multi-megabyte
  // Hugging Face round-trip before the upscaler runtime can start.
  const entries = fs.readdirSync(srcDir);
  for (const entry of entries) {
    if (!entry.endsWith('.js') && !entry.endsWith('.wasm')) {
      continue;
    }
    const srcFile = path.join(srcDir, entry);
    const destFile = path.join(destDir, entry);
    let shouldCopy = false;
    if (!fs.existsSync(destFile)) {
      shouldCopy = true;
    } else if (entry.endsWith('.wasm')) {
      // Refresh binaries when the installed package changes; sizes are stable
      // otherwise, so a normal dev start does not copy ~45 MB again.
      shouldCopy = fs.statSync(srcFile).size !== fs.statSync(destFile).size;
    }
    // Don't overwrite existing JS loaders that contain Hugging Face remote resolution logic
    if (shouldCopy) {
      fs.copyFileSync(srcFile, destFile);
      console.log(`[copy-litert] Copied ${entry} to public/litert/wasm`);
    }
  }
  console.log('[copy-litert] Verified LiteRT JS loaders and WASM binaries in public/litert/wasm');
} else {
  console.warn('[copy-litert] Warning: source directory not found at', srcDir);
}
