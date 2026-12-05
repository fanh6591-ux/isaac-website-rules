(() => {
  'use strict';
  if (window.IsaacArticleList) { window.IsaacArticleList.refresh(); return; }

  const API = '/wp-json/isaac-social/v1/';
  const ROW = 'article.article-row[data-list-item]';
  const pendingLikes = new Set(), pendingShares = new WeakSet(), searchForms = new WeakSet();
  const validId = id => /^(?:post:[1-9][0-9]{0,17}|library:(?:[A-Za-z0-9]{1,64}|legacy-[a-z0-9-]{1,96}))$/.test(id || '');
  const buttonsFor = id => Array.from(document.querySelectorAll(ROW + ' button[data-list-like]'))
    .filter(button => button.dataset.listLike === id && button.closest(ROW).dataset.listItem === id);

  function feedback(row, text) {
    let node = row.querySelector('.article-row-feedback');
    if (!node) { node = document.createElement('div'); node.className = 'article-row-feedback'; row.append(node); }
    node.setAttribute('role', 'status'); node.setAttribute('aria-live', 'polite');
    node.textContent = text;
    return node;
  }
  function accessLink(row, loggedIn, message) {
    const node = feedback(row, message + ' '), link = document.createElement('a');
    link.textContent = loggedIn ? '查看阅读权益' : '登录后参与';
    link.href = loggedIn ? '/membership/' : '/auth/?redirect=' + encodeURIComponent(location.pathname + location.search);
    node.append(link);
  }
  function clearSession(promise) {
    if (promise && window.__isaacMembershipPromise === promise) delete window.__isaacMembershipPromise;
  }
  function failure(message, status = 0) { return Object.assign(new Error(message), {status}); }
  async function request(url, method = 'GET', data, nonce = '') {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
    const headers = {};
    if (nonce) headers['X-WP-Nonce'] = nonce;
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    try {
      const response = await fetch(url, {method, headers, credentials: 'same-origin', cache: 'no-store',
        signal: controller.signal, body: data === undefined ? undefined : JSON.stringify(data)});
      let body;
      try { body = await response.json(); } catch { throw failure('服务暂不可用，请重试。', response.status); }
      if (!response.ok) throw failure(typeof body?.message === 'string' ? body.message.slice(0, 300) : '操作未完成，请重试。', response.status);
      return body;
    } catch (error) {
      if (error.name === 'AbortError') throw failure('请求超时，请重试。');
      throw error;
    } finally { clearTimeout(timer); }
  }
  // A shared promise from another component may stall or reject; release this UI and permit a fresh attempt.
  async function sessionResult(promise) {
    let timer;
    try {
      const data = await Promise.race([promise, new Promise((_, reject) => {
        timer = setTimeout(() => reject(failure('登录信息请求超时，请重试。')), 15000);
      })]);
      if (typeof data?.loggedIn !== 'boolean' || (data.loggedIn && (typeof data.nonce !== 'string' || !data.nonce))) {
        throw failure('登录信息暂不可用，请重试。');
      }
      return data;
    } catch (error) { clearSession(promise); throw error; }
    finally { clearTimeout(timer); }
  }
  function validateLike(data, id) {
    if (data?.item_id !== id || typeof data.liked !== 'boolean' || !Number.isSafeInteger(data.like_count) || data.like_count < 0) {
      throw failure('点赞状态暂不可用，请重试。');
    }
  }
  function paintLike(id, data) {
    buttonsFor(id).forEach(button => {
      button.setAttribute('aria-pressed', String(data.liked));
      button.setAttribute('aria-label', (data.liked ? '取消点赞' : '点赞') + '，' + data.like_count + ' 个赞');
    });
    document.querySelectorAll(ROW + ' [data-list-like-count]').forEach(node => {
      if (node.dataset.listLikeCount !== id || node.closest(ROW).dataset.listItem !== id) return;
      node.textContent = data.like_count.toLocaleString('zh-CN');
      node.setAttribute('aria-label', data.like_count + ' 个赞');
    });
  }
  async function like(row, button) {
    const id = row.dataset.listItem;
    if (!validId(id) || button.dataset.listLike !== id) { feedback(row, '文章编号不可用，请刷新后重试。'); return; }
    if (pendingLikes.has(id)) return;
    pendingLikes.add(id);
    const controls = buttonsFor(id).map(node => ({node, disabled: node.disabled, busy: node.getAttribute('aria-busy')}));
    controls.forEach(({node}) => { node.disabled = true; node.setAttribute('aria-busy', 'true'); });
    feedback(row, '');
    let promise, session;
    try {
      promise = window.__isaacMembershipPromise;
      if (!promise) { promise = request('/api/membership/status'); window.__isaacMembershipPromise = promise; }
      session = await sessionResult(promise);
      const context = await request(API + 'context?item_id=' + encodeURIComponent(id), 'GET', undefined, session.loggedIn ? session.nonce : '');
      validateLike(context, id);
      if (typeof context.logged_in !== 'boolean' || typeof context.can_read !== 'boolean' || typeof context.can_interact !== 'boolean') {
        throw failure('阅读权限暂不可用，请重试。');
      }
      paintLike(id, context); // Only server-confirmed state; never increment optimistically.
      if (!context.logged_in || !context.can_read || !context.can_interact) {
        clearSession(promise);
        accessLink(row, context.logged_in, context.logged_in ? '获得这篇文章的阅读权限后即可点赞。' : '登录后即可点赞。');
        return;
      }
      if (typeof context.nonce !== 'string' || !context.nonce) throw failure('登录状态已过期，请重试。');
      const result = await request(API + 'like', 'POST', {item_id: id, liked: !context.liked}, context.nonce);
      validateLike(result, id);
      paintLike(id, result);
      feedback(row, result.liked ? '已点赞。' : '已取消点赞。');
    } catch (error) {
      clearSession(promise);
      const message = error.status ? error.message : (error.message?.includes('请') ? error.message : '网络暂不可用，请重试。');
      if (error.status === 401) accessLink(row, false, message);
      else if (error.status === 403) accessLink(row, !!session?.loggedIn, message);
      else feedback(row, message);
    } finally {
      controls.forEach(({node, disabled, busy}) => {
        node.disabled = disabled;
        if (busy === null) node.removeAttribute('aria-busy'); else node.setAttribute('aria-busy', busy);
      });
      pendingLikes.delete(id);
    }
  }
  function articleUrl(row) {
    // The canonical article URL is supplied by the server, never inferred from the current listing URL.
    if (!validId(row.dataset.listItem) || !row.dataset.url?.trim()) throw failure('文章链接不可用，请刷新后重试。');
    const url = new URL(row.dataset.url, location.origin);
    if (!/^https?:$/.test(url.protocol) || url.origin !== location.origin || url.username || url.password || url.pathname === '/') {
      throw failure('文章链接不可用，请刷新后重试。');
    }
    return url.href;
  }
  async function copyLink(row, url) {
    try {
      if (typeof navigator.clipboard?.writeText !== 'function') throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      feedback(row, '文章链接已复制。');
    } catch {
      const node = feedback(row, '无法自动复制，请选中并复制链接：'), input = document.createElement('input');
      input.type = 'text'; input.readOnly = true; input.value = url; input.className = 'article-copy-url';
      input.setAttribute('aria-label', '文章链接，可选中复制');
      node.append(input); input.focus({preventScroll: true}); input.select();
    }
  }
  async function share(row, button) {
    if (pendingShares.has(button)) return;
    let url;
    try { url = articleUrl(row); } catch { feedback(row, '文章链接不可用，请刷新后重试。'); return; }
    pendingShares.add(button);
    const disabled = button.disabled; button.disabled = true;
    feedback(row, '');
    try {
      if (typeof navigator.share === 'function') {
        try {
          // Called synchronously from the click handler, before any await/network request.
          await navigator.share({title: row.dataset.title || document.title, url});
          return;
        } catch (error) { if (error?.name === 'AbortError') return; }
      }
      await copyLink(row, url);
    } finally { button.disabled = disabled; pendingShares.delete(button); }
  }
  function searchControls() {
    const panel = document.querySelector('form#article-search-panel');
    if (!panel) return null;
    return {panel, toggles: Array.from(document.querySelectorAll('.article-search-toggle')), input: panel.querySelector('input[name="q"]')};
  }
  function setSearch(controls, open) {
    controls.panel.hidden = !open;
    controls.toggles.forEach(toggle => { toggle.setAttribute('aria-controls', controls.panel.id); toggle.setAttribute('aria-expanded', String(open)); });
  }
  function alignTabs() {
    document.querySelectorAll('.article-mobile-tabs').forEach(tabs => {
      const active = tabs.querySelector('[aria-current="page"]');
      if (!active || !tabs.clientWidth || tabs.scrollWidth <= tabs.clientWidth) return;
      const outer = tabs.getBoundingClientRect(), inner = active.getBoundingClientRect();
      const left = outer.left + tabs.clientLeft, right = left + tabs.clientWidth;
      if (inner.left < left) tabs.scrollLeft += inner.left - left;
      else if (inner.right > right) tabs.scrollLeft += inner.right - right;
    });
  }
  let frame = 0;
  function scheduleTabs() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; alignTabs(); });
  }
  const disclosures = new WeakSet();
  let disclosureId = 0;
  function bindDisclosures() {
    document.querySelectorAll('main.article-hub details.directory-group,main.article-hub details.directory-learning,main.article-hub details.article-mobile-filters').forEach(details => {
      if (disclosures.has(details)) return;
      const summary = details.querySelector(':scope > summary');
      const panel = summary?.nextElementSibling;
      if (!summary || !panel) return;
      disclosures.add(details);
      if (!panel.id) {
        do { panel.id = 'article-directory-panel-' + (++disclosureId); } while (document.querySelectorAll('#' + panel.id).length > 1);
      }
      summary.setAttribute('aria-controls', panel.id);
      const sync = () => summary.setAttribute('aria-expanded', details.dataset.openTarget || String(details.open));
      details.addEventListener('toggle', sync);
      sync();
    });
  }
  function refresh() {
    bindDisclosures();
    const controls = searchControls();
    if (controls && !searchForms.has(controls.panel)) {
      searchForms.add(controls.panel);
      setSearch(controls, !!controls.input?.value.trim());
      controls.toggles.forEach(toggle => { toggle.hidden = false; });
    }
    scheduleTabs();
  }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const toggle = event.target.closest('.article-search-toggle');
    if (toggle) {
      const controls = searchControls();
      if (!controls) return;
      event.preventDefault();
      setSearch(controls, controls.panel.hidden);
      if (!controls.panel.hidden) controls.input?.focus({preventScroll: true});
      return;
    }
    const button = event.target.closest('button[data-list-like],button[data-list-share]');
    const row = button?.closest(ROW);
    if (!row || button.disabled) return;
    event.preventDefault();
    if (button.hasAttribute('data-list-like')) void like(row, button);
    else void share(row, button);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const controls = searchControls();
    if (!controls || controls.panel.hidden || !(controls.panel.contains(event.target) || controls.toggles.some(toggle => toggle.contains(event.target)))) return;
    event.preventDefault(); setSearch(controls, false);
    controls.toggles[0]?.focus({preventScroll: true});
  });
  window.addEventListener('resize', scheduleTabs, {passive: true});
  window.addEventListener('pageshow', refresh);
  // Only the two article listing routes are enhanced; normal article links stay native.
  const hub = document.querySelector('main.article-hub');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let navigating = 0, loadController = null, restoring = false, scrollFrame = 0;
  const animations = new WeakMap();
  const stateKey = d => (d.closest('.article-mobile-filters') ? 'mobile:' : 'desktop:') + d.dataset.directoryKey;
  function listingURL(value) {
    try { const u = new URL(value, location.href);
      return u.origin === location.origin && !u.username && !u.password && /^\/(?:strategy|writing)\/?$/.test(u.pathname) && !u.hash ? u : null;
    } catch { return null; }
  }
  function currentState() {
    const open = {};
    hub?.querySelectorAll('details[data-directory-key]').forEach(d => { open[stateKey(d)] = d.dataset.openTarget ? d.dataset.openTarget === 'true' : d.open; });
    return {url: location.pathname + location.search, open, scroll: scrollY};
  }
  function remember() {
    if (!hub || restoring) return;
    history.replaceState({...history.state, isaacDirectory: currentState()}, '', location.href);
  }
  function restoreOpen(open) {
    if (!open) return;
    hub.querySelectorAll('details[data-directory-key]').forEach(d => {
      if (Object.prototype.hasOwnProperty.call(open, stateKey(d))) {
        animations.get(d)?.cancel(); d.style.height = ''; d.style.overflow = '';
        d.open = !!open[stateKey(d)];
        d.querySelector(':scope > summary')?.setAttribute('aria-expanded', String(d.open));
      }
    });
  }
  function fold(d, open) {
    const pending = animations.get(d); const from = d.getBoundingClientRect().height;
    pending?.cancel(); d.style.height = ''; d.style.overflow = '';
    const summary = d.querySelector(':scope > summary');
    if (motion.matches || typeof d.animate !== 'function') {
      d.open = open; summary?.setAttribute('aria-expanded', String(open)); remember(); return;
    }
    d.open = true;
    const to = open ? d.getBoundingClientRect().height : summary.getBoundingClientRect().height;
    d.style.overflow = 'hidden';
    summary?.setAttribute('aria-expanded', String(open));
    d.dataset.openTarget = String(open);
    const a = d.animate([{height: from + 'px'}, {height: to + 'px'}], {duration: Math.min(300, 200 + Math.abs(to - from) * .05), easing: 'cubic-bezier(.2,.7,.2,1)'});
    animations.set(d, a);
    a.onfinish = () => { animations.delete(d); delete d.dataset.openTarget; d.open = open; d.style.overflow = ''; remember(); };
    a.oncancel = () => { delete d.dataset.openTarget; d.style.overflow = ''; };
  }
  function syncDirectory(incoming) {
    const fresh = new Map();
    incoming.querySelectorAll('.article-directory a,.article-mobile-tabs a,.article-mobile-filters a').forEach(a => fresh.set(a.getAttribute('href'), a.hasAttribute('aria-current')));
    hub.querySelectorAll('.article-directory a,.article-mobile-tabs a,.article-mobile-filters a').forEach(a => {
      if (fresh.get(a.getAttribute('href'))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const summaries = new Map();
    incoming.querySelectorAll('details[data-directory-key]').forEach(d => summaries.set(stateKey(d), d.querySelector(':scope > summary')?.classList.contains('is-current')));
    hub.querySelectorAll('details[data-directory-key]').forEach(d => d.querySelector(':scope > summary')?.classList.toggle('is-current', !!summaries.get(stateKey(d))));
    const mobile = hub.querySelector('.article-mobile-filters'), nextMobile = incoming.querySelector('.article-mobile-filters');
    if (mobile && nextMobile) mobile.hidden = nextMobile.hidden;
    hub.querySelectorAll('[data-mobile-tree]').forEach(el => {
      el.hidden = incoming.querySelector('[data-mobile-tree="' + el.dataset.mobileTree + '"]').hidden;
    });
  }
  async function navigate(url, options = {}) {
    if (!hub || !listingURL(url)) return;
    if (!options.restore && !restoring) remember();
    restoring = !!options.restore;
    const sequence = ++navigating;
    loadController?.abort(); loadController = new AbortController();
    const controller = loadController, timeout = setTimeout(() => controller.abort(), 15000);
    const content = hub.querySelector('.article-content'), status = hub.querySelector('[data-catalog-status]');
    content.setAttribute('aria-busy', 'true'); status.textContent = '正在加载文章';
    try {
      const res = await fetch(url, {credentials: 'same-origin', cache: 'no-store', signal: controller.signal, headers: {'Accept':'text/html'}});
      if (!res.ok || !res.headers.get('content-type')?.includes('text/html')) throw Error('listing response');
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      if (sequence !== navigating) return;
      const next = doc.querySelector('main.article-hub'), results = next?.querySelector('.article-results'), heading = next?.querySelector('.article-heading');
      const target = listingURL(res.url || url);
      if (!results || !heading || !target || doc.querySelectorAll('main.article-hub').length !== 1) throw Error('listing shape');
      results.querySelectorAll('script,iframe,object,embed').forEach(el => el.remove());
      const hadFocus = content.querySelector('.article-results')?.contains(document.activeElement);
      const oldPage = Number(new URL(location.href).searchParams.get('page') || 1), newPage = Number(target.searchParams.get('page') || 1);
      const direction = newPage === oldPage ? 0 : (newPage > oldPage ? 1 : -1);
      content.querySelector('.article-results').replaceWith(results);
      content.querySelector('.article-heading').replaceWith(heading);
      content.dataset.catalogActive = next.querySelector('.article-content').dataset.catalogActive;
      syncDirectory(next);
      document.title = doc.title;
      const desc = document.querySelector('meta[name="description"]'), nextDesc = doc.querySelector('meta[name="description"]');
      if (desc && nextDesc) desc.content = nextDesc.content;
      const canonical = document.querySelector('link[rel="canonical"]'), nextCanonical = doc.querySelector('link[rel="canonical"]');
      if (canonical && nextCanonical) canonical.href = nextCanonical.href;
      if (options.restore) { restoring = true; restoreOpen(options.restore.open); }
      else if (target.href !== location.href) history.pushState({...history.state, isaacDirectory: null}, '', target.pathname + target.search);
      refresh();
      status.textContent = heading.querySelector('h1').textContent + '，' + (results.querySelector('.article-meta')?.textContent || '文章已更新');
      if (options.restore) { scrollTo({top: options.restore.scroll || 0, behavior:'instant'}); restoring = false; }
      else {
        if (hadFocus) heading.querySelector('h1').focus({preventScroll:true});
        if (heading.getBoundingClientRect().top < 72) heading.scrollIntoView({block:'start',behavior:'instant'});
      }
      if (!motion.matches && results.animate) {
        results.animate([{opacity:.3, transform:direction ? 'translateX(' + (direction * 12) + 'px)' : 'translateY(8px)'},{opacity:1, transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.7,.2,1)'});
      }
      remember(); scheduleTabs();
    } catch (error) {
      if (sequence === navigating) { restoring = false; location.assign(url); }
    } finally {
      clearTimeout(timeout);
      if (sequence === navigating) content.removeAttribute('aria-busy');
    }
  }
  function cancelPending() {
    ++navigating; loadController?.abort(); loadController = null;
    hub.querySelector('.article-content').removeAttribute('aria-busy');
    hub.querySelector('[data-catalog-status]').textContent = '';
  }
  if (hub && hub.querySelector('.article-results')) {
    try { history.scrollRestoration = 'manual'; } catch {}
    restoreOpen(history.state?.isaacDirectory?.url === location.pathname + location.search ? history.state.isaacDirectory.open : null);
    remember();
    hub.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const summary = event.target.closest('details[data-directory-key] > summary');
      if (summary && hub.contains(summary)) {
        event.preventDefault(); event.stopPropagation();
        const d = summary.parentElement, open = !(d.dataset.openTarget ? d.dataset.openTarget === 'true' : d.open);
        fold(d, open);
        const url = listingURL(summary.dataset.directoryUrl);
        if (open && url) {
          if (url.href === location.href && !restoring) cancelPending(); else void navigate(url.href);
        } else if (!open && !restoring) cancelPending();
        return;
      }
      const a = event.target.closest('a[href]');
      if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
      const url = listingURL(a.href); if (!url) return;
      event.preventDefault(); event.stopPropagation();
      if (url.href === location.href && !restoring) cancelPending(); else void navigate(url.href);
    }, true);
    hub.addEventListener('submit', event => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || !form.matches('.article-search') || event.defaultPrevented) return;
      const url = listingURL(form.action); if (!url) return;
      event.preventDefault(); url.search = new URLSearchParams(new FormData(form)).toString(); void navigate(url.href);
    });
    hub.addEventListener('toggle', () => { if (!restoring) remember(); }, true);
    window.addEventListener('scroll', () => { if (!scrollFrame) scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; remember(); }); }, {passive:true});
    window.addEventListener('popstate', event => {
      const url = listingURL(location.href); if (!url) return;
      void navigate(url.href, {restore: event.state?.isaacDirectory || {open:{},scroll:0}});
    });
    window.addEventListener('pagehide', remember);
  }

  window.IsaacArticleList = {refresh};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh, {once: true});
  else refresh();
})();
