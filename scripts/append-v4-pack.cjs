/* 只追加本轮新素材键；保留旧包。重复执行结果一致。 */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'src/pack.js');
const source = fs.readFileSync(target, 'utf8');
const marker = 'Island.PACK = ';
const start = source.indexOf(marker) + marker.length;
const pack = JSON.parse(source.slice(start).trim().replace(/;$/, ''));
const entries = {
  'bg-workshop': 'bg/map-workshop-1280x800.jpg',
  'bg-bench': 'bg/l-bench-1280x800.jpg',
  'prop-frame': 'props/frame.png', 'prop-brush': 'props/brush.png',
  'prop-scissors': 'props/scissors.png', 'prop-wand': 'props/wand.png'
};
for (const [key, relative] of Object.entries(entries)) {
  const from = path.join(root, '.codex-work/v4-assets', relative);
  const to = path.join(root, 'assets/ui-v1', relative);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  pack[key] = 'data:image/' + (relative.endsWith('.jpg') ? 'jpeg' : 'png') + ';base64,' + fs.readFileSync(to).toString('base64');
}
fs.writeFileSync(target, source.slice(0, start) + JSON.stringify(pack) + ';\n');
