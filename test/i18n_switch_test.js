/* 语言来回切换回归：
   顶部标题栏、底部导航是静态骨架，不随 renderAll 重建。
   切到别的语言再切回中文，它们必须回到中文原文，
   否则就是「切不回中文」的 bug。

   用法：node test/i18n_switch_test.js
*/
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  url: 'https://localhost/',
  pretendToBeVisual: true,
  resources: undefined
});
const w = dom.window;

const errors = [];
function check(name, fn) {
  try { fn(); console.log('✓ ' + name); }
  catch (e) { errors.push(name + ': ' + e.message); console.log('✗ ' + name + ' -> ' + e.message); }
}
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
const ev = (code) => { try { return w.eval(code); } catch (e) { errors.push('eval: ' + e.message); return null; } };

const pick = (id) => {
  const el = w.document.getElementById(id);
  return el ? el.textContent.trim() : '(缺失)';
};
const navLabels = () => [...w.document.querySelectorAll('#bottom-nav .nav-item span')]
  .map(s => s.textContent.trim());

(async () => {
  await wait(150);
  ev(`window.showConfirm = (m, ok) => { ok && ok(); }; window.showAlert = m => {};`);
  // jsdom 的 navigator.language 是 en-US，默认语言会跟着变英文；
  // 先强制切到中文，再取基准值。
  ev(`setLanguage('zh')`);
  await wait(50);

  const base = {
    title: pick('header-title'),
    sub: pick('header-subtitle'),
    nav: navLabels()
  };
  console.log('中文基准：', base.title, '|', base.sub, '|', base.nav.join('/'));

  ev(`setLanguage('en')`);
  await wait(50);
  check('切到英文：标题被翻译', () => {
    const t = pick('header-title');
    if (t === '成绩追踪') throw new Error('标题仍是中文');
    if (t !== 'Grade Tracker') throw new Error('标题不是英文: ' + t);
  });

  ev(`setLanguage('zh')`);
  await wait(50);
  check('切回中文：标题还原', () => {
    if (pick('header-title') !== base.title) throw new Error('得到 ' + pick('header-title'));
  });
  check('切回中文：副标题还原', () => {
    if (pick('header-subtitle') !== base.sub) throw new Error('得到 ' + pick('header-subtitle'));
  });
  check('切回中文：底部导航还原', () => {
    const got = navLabels();
    if (got.join('/') !== base.nav.join('/')) throw new Error('得到 ' + got.join('/'));
  });

  ev(`setLanguage('en')`);
  await wait(30);
  ev(`setLanguage('ja')`);
  await wait(30);
  check('英→日：标题是日文', () => {
    const t = pick('header-title');
    if (t === '成绩追踪' || t === 'Grade Tracker') throw new Error('得到 ' + t);
  });
  ev(`setLanguage('zh')`);
  await wait(30);
  check('英→日→中：标题与导航都还原', () => {
    if (pick('header-title') !== base.title) throw new Error('标题 ' + pick('header-title'));
    if (navLabels().join('/') !== base.nav.join('/')) throw new Error('导航 ' + navLabels().join('/'));
  });

  console.log('\n失败项: ' + errors.length);
  if (errors.length) { errors.forEach(e => console.log('• ' + e)); process.exit(1); }
})();
