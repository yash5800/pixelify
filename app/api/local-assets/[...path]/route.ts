import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';

const CANDIDATE_ROOTS: Record<string, string[]> = {
  '3dicons.co': ['Assets_uploaded/3dicons.co', 'Real_Assests/3dicons.co'],
  '3dicons': ['Assets_uploaded/3dicons.co', 'Real_Assests/3dicons.co'],
  'kitbitz.art': ['Assets_uploaded/kitbitz.art', 'Real_Assests/kitbitz.art'],
  kitbitz: ['Assets_uploaded/kitbitz.art', 'Real_Assests/kitbitz.art'],
  'fluentui-emoji': ['Assets_uploaded/fluentui-emoji', 'Real_Assests/fluentui-emoji'],
  'free-gophers-pack': ['Assets_uploaded/free-gophers-pack', 'Real_Assests/free-gophers-pack'],
  'open-doodles': ['Assets_uploaded/open-doodles', 'Real_Assests/open-doodles'],
  Audio: ['Assets_uploaded/Audio', 'Real_Assests/Audio'],
  Shapes: ['Assets_uploaded/Shapes', 'Real_Assests/Shapes'],
  packs: ['Assets_uploaded/packs', 'Real_Assests/packs'],
  illustrations: ['Assets_uploaded/illustrations', 'public/illustrations'],
  'pixabots-pack': ['Assets_uploaded/pixabots-pack', 'public/pixabots-pack'],
  'icon-library': ['Assets_uploaded/icon-library', 'public/icon-library'],
  'shapes-packs': ['Assets_uploaded/shapes-packs', 'public/shapes'],
  model3d: ['Assets_uploaded/model3d', 'public/model3d'],
  meteocons: ['Assets_uploaded/meteocons', 'public/meteocons'],
  'kubai-icons': ['Assets_uploaded/kubai-icons', 'public/kubai-icons'],
  kineticons: ['Assets_uploaded/kineticons', 'public/kineticons'],
  useanimations: ['Assets_uploaded/useanimations', 'public/useanimations'],
  bgremove: ['Assets_uploaded/bgremove', 'public/bgremove'],
  'template-assets': ['Assets_uploaded/template-assets', 'public/template-assets'],
  'mockup-photos': ['Assets_uploaded/mockup-photos', 'public/mockup-photos'],
};

const MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.fbx': 'application/octet-stream',
  '.hdr': 'application/octet-stream',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
};

export async function GET(
  _req: Request,
  context: { params: { path?: string[] } }
) {
  // Dev-only convenience route so uploaded/staged folders can be previewed
  // on localhost before or after moving them into Assets_uploaded/.
  if (process.env.NODE_ENV !== 'development') {
    return new NextResponse('Not found', { status: 404 });
  }

  const segments = context.params?.path || [];
  if (segments.length < 2) {
    return new NextResponse('Not found', { status: 404 });
  }

  const [prefix, ...rest] = segments;
  const roots = CANDIDATE_ROOTS[prefix];
  if (!roots) {
    return new NextResponse('Unknown asset pack', { status: 404 });
  }

  const decodedRest = rest.map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });

  if (decodedRest.some((s) => !s || s === '.' || s === '..' || s.includes('\0'))) {
    return new NextResponse('Invalid path', { status: 400 });
  }

  for (const relRoot of roots) {
    const baseDir = path.resolve(process.cwd(), relRoot);
    const absPath = path.resolve(baseDir, ...decodedRest);
    if (!absPath.startsWith(baseDir + path.sep)) {
      return new NextResponse('Forbidden', { status: 403 });
    }
    if (fs.existsSync(absPath) && fs.statSync(absPath).isFile()) {
      const ext = path.extname(absPath).toLowerCase();
      const contentType = MIME_MAP[ext] || 'application/octet-stream';
      const buf = fs.readFileSync(absPath);
      return new NextResponse(buf, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'no-cache',
          'X-Asset-Source': 'local-dev',
        },
      });
    }
  }

  return new NextResponse('Asset not found locally', { status: 404 });
}
