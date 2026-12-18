// Dựng skills/lottie-preview/lottie-lab.html từ template.html + hooks/engine.ts (biên dịch sang JS).
// Chạy: node tools/build-chat-html.mjs   (Node 24+)
import fs from 'fs'; import module from 'module'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ts = fs.readFileSync(path.join(root, 'hooks/engine.ts'), 'utf8');
const js = module.stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/^export /gm, '');
const tpl = fs.readFileSync(path.join(root, 'skills/lottie-preview/template.html'), 'utf8');
const out = tpl.replace('/*__ENGINE__*/', () => js);
fs.writeFileSync(path.join(root, 'skills/lottie-preview/lottie-lab.html'), out);
console.log('đã dựng lottie-lab.html', out.length, 'ký tự');
