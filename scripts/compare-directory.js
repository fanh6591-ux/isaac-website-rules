// 用法：在后台「文章管理」页（isaac-article-hub）的浏览器控制台粘贴运行。
// 作用：把后台目录树和前台 /strategy/ 侧栏逐行比对（名称、层级、顺序、数字）。
// 通过标准：返回 identical:true。后台多出的「全部文章」工具行会被忽略。
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const root = document.getElementById('iah');
  for (let k = 0; k < 6; k++) { root.querySelectorAll('.iah-tg').forEach(t => { if (t.textContent === '▸') t.click(); }); await wait(150); }
  const walkHub = (ul, d) => { const o = []; [...ul.children].forEach(li => { const n = li.querySelector(':scope > .iah-node');
    o.push({ d, label: n.querySelector('.iah-lb').textContent.trim(), n: n.querySelector('.iah-n').textContent.trim() });
    const sub = li.querySelector(':scope > ul'); if (sub) o.push(...walkHub(sub, d + 1)); }); return o; };
  const hub = walkHub(root.querySelector('#iah-tree > ul'), 0).filter(x => x.label !== '全部文章');
  const html = await (await fetch('/strategy/', { credentials: 'omit', cache: 'no-store' })).text();
  const nav = new DOMParser().parseFromString(html, 'text/html').querySelector('.article-directory nav');
  const walkFe = (c, d) => { const o = []; [...c.children].forEach(ch => {
    if (ch.tagName === 'DETAILS') {
      const lab = (ch.querySelector(':scope > summary a span') || ch.querySelector(':scope > summary > span') || {}).textContent;
      const cnt = (ch.querySelector(':scope > summary small') || {}).textContent || '';
      o.push({ d, label: (lab || '').trim(), n: cnt.trim() });
      const body = ch.querySelector(':scope > .directory-children, :scope > .directory-branch'); if (body) o.push(...walkFe(body, d + 1));
    } else if (ch.tagName === 'A') o.push({ d, label: ch.querySelector('span').textContent.trim(), n: (ch.querySelector('small') || {}).textContent || '' });
    else if (ch.classList.contains('directory-folders')) o.push(...walkFe(ch, d)); }); return o; };
  const fe = walkFe(nav, 0), fmt = a => a.map(x => '  '.repeat(x.d) + x.label + (x.n ? ' ' + x.n : ''));
  const A = fmt(fe), B = fmt(hub), diff = [];
  for (let i = 0; i < Math.max(A.length, B.length); i++) if (A[i] !== B[i]) diff.push({ i, front: A[i], hub: B[i] });
  return { frontLines: A.length, hubLines: B.length, identical: diff.length === 0, diffs: diff.slice(0, 10) };
})();
