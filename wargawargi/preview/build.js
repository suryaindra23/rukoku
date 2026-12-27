// Menggabungkan semuanya menjadi satu halaman coba: node preview/build.js [tujuan]
const fs = require('node:fs'), path = require('node:path'), r = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const js = f => () => '<script>\n' + r(f) + '</script>';
const extra = '.trial{position:absolute;top:100%;margin-top:12px;left:0;background:var(--yellow);padding:5px 12px;border-radius:8px;font-size:14px;font-weight:600;width:max-content}\n.paneled .trial{display:none}\n@media(max-width:700px){#toast{top:150px}}\n#notice{top:126px}\n';
let out = r('public/index.html').replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + r('public/style.css') + extra + '</style>');
const from = { map: ['shared/map.js'], data: ['shared/data.js', 'shared/world.js', 'shared/social.js', 'shared/play.js', 'preview/coba.js'], sound: ['public/sound.js'], art: ['public/art.js'], app: ['public/app.js'], hp: ['public/hp.js'], games: ['public/games.js'] };
for (const [k, l] of Object.entries(from)) out = out.replace(`<script src="${k}.js"></script>`, () => l.map(f => js(f)()).join('\n'));
const to = process.argv[2] || path.join(__dirname, 'wargawargi.html'); fs.writeFileSync(to, out); console.log(to, out.length);
