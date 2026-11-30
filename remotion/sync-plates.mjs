// Copy 3D plates rendered by web/ (renders/plates/*.mp4) into Remotion's public folder.
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
const src = new URL('../renders/plates/', import.meta.url);
const dst = new URL('./public/plates/', import.meta.url);
mkdirSync(dst, { recursive: true });
if (existsSync(src)) for (const f of readdirSync(src)) if (f.endsWith('.mp4')) cpSync(new URL(f, src), new URL(f, dst));
