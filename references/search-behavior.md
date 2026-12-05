# 搜索交互的现有实现片段

来源：article-list.js（SHA见ui-baseline.json）。下面是原方法与事件体的逐段摘录，不是可独立执行的脚本。既有目录加载原脚本一次；新页面复用时补齐所属root与幂等初始化，不能同时安装这段事件和原有事件。

## 选取面板与开合

```js
  function searchControls() {
    const panel = document.querySelector('form#article-search-panel');
    if (!panel) return null;
    return {panel, toggles: Array.from(document.querySelectorAll('.article-search-toggle')), input: panel.querySelector('input[name="q"]')};
  }
  function setSearch(controls, open) {
    controls.panel.hidden = !open;
    controls.toggles.forEach(toggle => { toggle.setAttribute('aria-controls', controls.panel.id); toggle.setAttribute('aria-expanded', String(open)); });
  }
```

## 原refresh内的初始化分支

searchForms是原模块WeakSet；无关键词才收起，服务端不隐藏表单。

```js
    const controls = searchControls();
    if (controls && !searchForms.has(controls.panel)) {
      searchForms.add(controls.panel);
      setSearch(controls, !!controls.input?.value.trim());
      controls.toggles.forEach(toggle => { toggle.hidden = false; });
    }
```

## 原click事件内的搜索分支

```js
    const toggle = event.target.closest('.article-search-toggle');
    if (toggle) {
      const controls = searchControls();
      if (!controls) return;
      event.preventDefault();
      setSearch(controls, controls.panel.hidden);
      if (!controls.panel.hidden) controls.input?.focus({preventScroll: true});
      return;
    }
```

## Escape处理

```js
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const controls = searchControls();
    if (!controls || controls.panel.hidden || !(controls.panel.contains(event.target) || controls.toggles.some(toggle => toggle.contains(event.target)))) return;
    event.preventDefault(); setSearch(controls, false);
    controls.toggles[0]?.focus({preventScroll: true});
  });
```

Skill搜索使用GET，保持常显，无需复制这些开合事件。实际请求与URL参数仍由原owner负责。

## 同页列表更新（1.2.0）

上述搜索控件仍由原article-list.js初始化；当前writing/strategy列表表单提交经同一目录导航增强处理，更新结果区域和URL，并重新幂等初始化新搜索panel。参数由服务端表单保留，分页重置行为不变。前进后退、取消过期请求与恢复状态规则见ui-templates.md的同页目录；不要把这些旧摘录复制成第二套全局监听器。无JS仍提交GET；Skill提示词目录的搜索保持自身owner，不受文章目录增强接管。

1.3.0数字分页沿用以上搜索表单与同页控制器；切换数字保留q/sort/分类，重新搜索不带旧页码。目录展开保留状态，不把搜索命中数与目录总元数据数混为一个计数。
