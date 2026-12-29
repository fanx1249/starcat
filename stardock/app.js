(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const main = $('#main'),
    sheet = $('#sheet'),
    nav = $('#nav'),
    art = $('#art').innerHTML;
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const dollars = (u) =>
    '$' +
    (u / 10000)
      .toFixed(4)
      .replace(/(\.\d\d)0+$/, '$1')
      .replace(/(\.\d\d\d)0$/, '$1');
  const percent = (r) => (r == null ? '暂无统计' : r + '%');
  const left = (s) => [Math.floor(s / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
  const icons = {
    home: 'M5 4h14v16H5z M8 8h8 M8 12h5 M8 16h3',
    inbox: 'M3 14l3-9h12l3 9v5H3z M3 14h5l2 2h4l2-2h5',
    time: 'M3 12a9 9 0 1 1 9 9 9 9 0 0 1-9-9 M12 6v6l4 2',
    me: 'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M4 21a8 7 0 0 1 16 0',
    search: 'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0 M16 16l5 5',
    right: 'M9 5l7 7-7 7',
    close: 'M6 6l12 12 M6 18L18 6',
    refresh: 'M20 9A8 8 0 1 0 20 16 M20 4v5h-5',
    price: 'M3 4h9l9 9-8 8-10-10z M8 8h.2',
    copy: 'M9 8h11v13H9z M5 16H3V3h11v2',
    sky: 'M4 5h16v12H11l-5 4v-4H4z M8 10h8',
    ink: 'M6 3h13v18H6z M10 8h5 M10 12h4 M4 8h3 M4 14h3',
    hub: 'M7 7l-5 5 5 5 M17 7l5 5-5 5 M14 4l-4 16',
    pod: 'M3 12v2 M7 6v12 M12 3v18 M17 7v10 M21 10v4',
    box: 'M3 5h18v14H3z M3 5l9 8 9-8',
    check: 'M4 12l5 5L20 6',
  };
  const icon = (name, size = 19) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name] || icons.box}"/></svg>`;
  function flag(iso) {
    const flags = {
      CA: '<path fill="#e73640" d="M0 0h7v22H0zm23 0h7v22h-7zM15 3l2 5 2-1-1 4 3-1-1 3 1 1-5 2v3h-2v-3l-5-2 1-1-1-3 3 1-1-4 2 1z"/>',
      GB: '<path fill="#26419a" d="M0 0h30v22H0z"/><path stroke="white" stroke-width="5" d="M0 0l30 22M0 22L30 0"/><path stroke="#dd3347" stroke-width="2" d="M0 0l30 22M0 22L30 0"/><path stroke="white" stroke-width="8" d="M15 0v22M0 11h30"/><path stroke="#de2740" stroke-width="5" d="M15 0v22M0 11h30"/>',
      NL: '<path stroke="#bf3042" stroke-width="8" d="M0 3.5h30"/><path stroke="#2454ac" stroke-width="8" d="M0 18.5h30"/>',
      DE: '<path fill="#191e28" d="M0 0h30v8H0z"/><path fill="#ef4742" d="M0 7h30v8H0z"/><path fill="#ffcb35" d="M0 15h30v7H0z"/>',
      JP: '<circle fill="#cb1641" cx="15" cy="11" r="6"/>',
      FR: '<path fill="#2145a4" d="M0 0h10v22H0z"/><path fill="#ed4049" d="M20 0h10v22H20z"/>',
    };
    return `<span class="flag">${flags[iso] ? `<svg viewBox="0 0 30 22" preserveAspectRatio="none"><rect width="30" height="22" fill="white"/>${flags[iso]}</svg>` : esc(iso || '•')}</span>`;
  }
  const states = {
    placing: '正在下单',
    waiting: '等待短信',
    received: '已收码',
    review: '待核对',
    closing: '处理中',
    done: '已完成',
    refunded: '已返还额度',
    failed: '未成交',
  };
  let me,
    page = 'home',
    svc,
    sort = 'smart',
    hours = 24,
    markets = [],
    choices = [],
    country,
    generation = 0,
    poll,
    ticker,
    toastId,
    members = [],
    modal = 0;
  const preview = typeof window.offlineAPI === 'function';
  const sessionBus =
    !preview && 'BroadcastChannel' in window ? new BroadcastChannel('stardock-auth') : null;
  if (sessionBus) sessionBus.onmessage = () => loginForm();
  function toast(msg) {
    if (sheet.open && sheet.querySelector('.err')) {
      sheet.querySelector('.err').textContent = msg;
      return;
    }
    $('#toast').textContent = msg;
    clearTimeout(toastId);
    toastId = setTimeout(() => ($('#toast').textContent = ''), 3500);
  }
  async function api(path, data) {
    if (preview) return window.offlineAPI(path, data);
    let res;
    try {
      res = await fetch('/api/' + path, {
        method: data ? 'POST' : 'GET',
        headers: { 'X-Stardock': '1', 'Content-Type': 'application/json' },
        body: data ? JSON.stringify(data) : undefined,
        cache: 'no-store',
        signal: AbortSignal.timeout(30000),
      });
    } catch {
      throw Error('连接中断，请先查看接码台，核对订单状态。');
    }
    let v = await res.json();
    if (res.status === 401 && path !== 'login') {
      loginForm();
      throw Error('请登录后继续。');
    }
    if (!res.ok) throw Error(v.error || '暂时不可用');
    return v;
  }
  function show(title, html) {
    modal++;
    sheet.innerHTML = `<div class="between"><h2>${esc(title)}</h2><button data-act="dismiss" class="ghost" aria-label="关闭">${icon('close', 22)}</button></div>${html}<div class="err" role="alert"></div>`;
    if (!sheet.open) sheet.showModal();
  }
  function dismiss() {
    modal++;
    sheet.close();
    sheet.innerHTML = '';
  }
  function cleanup() {
    hideBalance();
    clearTimeout(poll);
    clearInterval(ticker);
    dismiss();
    return ++generation;
  }
  const edge=!!document.querySelector('meta[name=stardock]')
  async function setupForm(){
    const toHex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join('')
    let key=sessionStorage.getItem('dock-owner')
    if(!/^[0-9a-f]{48}$/.test(key)){
      key=toHex(crypto.getRandomValues(new Uint8Array(24)))
      sessionStorage.setItem('dock-owner',key)
    }
    const digest=toHex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))))
    const form=$('#auth')
    form.querySelector('.sort').innerHTML='<h2>站长首次注册</h2>'
    form.querySelector('label').outerHTML=`<div class="note">把本页公开编号发给维护助手，确认后在此标签页设置密码。<code id="public-id" style="display:block;overflow-wrap:anywhere">${digest}</code><button type="button" class="outline wide" data-act="copy" data-key="${digest}">复制公开编号</button></div>`
    form.querySelector('.primary').textContent='创建站长账号'
    form.dataset.owner='yes'
  }
  function loginForm(register = false) {
    cleanup();
    me = null;
    members = [];
    period = 'all';
    choices = [];
    markets = [];
    $('#user').innerHTML = '';
    svc = null;
    nav.innerHTML = '';
    $('#mode').textContent = '';
    $('#user').hidden = true;
    main.innerHTML = `<div class="login"><div class="sky"><h1>星码头</h1>${art}</div><form class="panel" id="auth">
 <div class="sort"><button type="button" data-act="login" class="${register ? '' : 'on'}">登录</button><button type="button" data-act="register" class="${register ? 'on' : ''}">受邀注册</button></div>
 ${register ? '<label>一次性邀请码<input name="invite" required autocomplete="off" placeholder="请输入站长发来的邀请码"></label>' : ''}
 <label>用户名<input name="name" required maxlength="28" minlength="2" autocomplete="username" placeholder="输入用户名"></label>
 <label>密码<input name="password" type="password" required minlength="10" maxlength="128" autocomplete="${register ? 'new' : 'current'}-password" placeholder="至少 10 位"></label>
 <button class="primary wide">${register ? '创建账号' : '登录星码头'}</button><p class="err" role="alert"></p>
 ${edge?'<div class="dock-demo"><a href="/experience" target="_blank" rel="noopener noreferrer">免登录体验 →</a><p class="fine">当前为模拟模式，号码和短信均为示例，不会扣费。</p></div>':'<p class="fine">仅限受邀成员使用，请遵守目标服务的使用规则。</p>'}</form></div>`;
    $('#auth').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.currentTarget,
        b = f.querySelector('.primary');
      b.disabled = true;
      try {
        const d = Object.fromEntries(new FormData(f));
        if (register) {
          if(f.dataset.owner)d.invite=sessionStorage.getItem('dock-owner')
          await api('register', d);
          if(f.dataset.owner){sessionStorage.removeItem('dock-owner');window.history.replaceState(null,'','/')}
          delete d.invite;
        }
        await api('login', d);
        sessionBus?.postMessage('changed');
        await go('home');
      } catch (err) {
        f.querySelector('.err').textContent = err.message;
      } finally {
        b.disabled = false;
      }
    };
  }
  function renderNav() {
    $('#mode').textContent = {
      demo: preview ? '模拟体验' : '模拟模式',
      read: '只读模式',
      live: '真实订单',
    }[me.mode];
    $('#user').hidden = false;
    $('#user').innerHTML =
      `<small>额度</small>${dollars(me.user.credit)}<span>${esc(me.user.name[0])}</span>`;
    nav.innerHTML = [
      ['home', '选号'],
      ['inbox', '接码台'],
      ['time', '订单'],
      ['me', '我的'],
    ]
      .map(
        ([k, n]) =>
          `<button class="${page === k ? 'on' : ''}" data-act="${k}">${icon(k, 21)}${n}${k === 'inbox' && me.active ? '<i></i>' : ''}</button>`,
      )
      .join('');
  }
  const empty = (msg, button = '') =>
    `<div class="empty">${icon('inbox', 38)}${esc(msg)}${button ? `<div>${button}</div>` : ''}</div>`;
  const cta = (act, text) => `<button class="primary" data-act="${act}">${text}</button>`;
  async function go(dest) {
    const gen = cleanup();
    page = dest;
    try {
      const info = await api('me');
      if (gen !== generation) return;
      me = info;
      renderNav();
      window.scrollTo(0, 0);
      if (!svc || !me.services[svc]) svc = Object.keys(me.services)[0];
      if (dest === 'home') {
        home();
        await load();
      }
      if (dest === 'inbox') await inbox(gen);
      if (dest === 'time') await historyList(gen);
      if (dest === 'me') await account(gen);
    } catch (err) {
      if (gen === generation) main.innerHTML = empty(err.message, cta('home', '重试'));
    }
  }
  function home() {
    main.innerHTML = `<section class="sky"><div><h1>短期接码</h1><div class="subtitle"><span>${icon('time', 17)}有效期 <b>20 分钟</b></span><span>${icon('price', 17)}单号上限 <b>$0.20</b></span></div></div>${art}</section>
 <div class="layout"><aside class="panel aside"><h3>选择软件</h3><div class="search">${icon('search')}<input type="search" aria-label="搜索软件" placeholder="搜索软件"></div><div class="services"></div></aside>
 <section class="panel"><div class="head"><div><h2>选择国家或地区</h2><small id="total"></small></div><button class="ghost" data-act="refresh" aria-label="刷新报价">${icon('refresh', 18)}刷新</button></div>
 <div class="sort">${[
   ['smart', '综合推荐'],
   ['rate', '送达率'],
   ['price', '价格'],
 ]
   .map(
     ([k, v]) =>
       `<button data-act="sort" data-key="${k}" class="${sort === k ? 'on' : ''}">${v}</button>`,
   )
   .join('')}
 <select id="hours" aria-label="统计窗口"><option value="24">近 24 小时</option><option value="12">近 12 小时</option></select></div>
 <div class="hint"></div><div class="rows"></div></section></div>
 <p class="fine">${me.mode === 'demo' ? '体验数据均为模拟，不会扣费。' : '报价以运营商确认页为准。'}送达率仅反映短信接收情况，不代表注册成功率。</p>`;
    $('.search input').oninput = services;
    $('#hours').value = hours;
    $('#hours').onchange = () => {
      hours = Number($('#hours').value);
      load();
    };
    services();
  }
  function services() {
    const query = $('.search input').value.trim().toLowerCase();
    $('.services').innerHTML =
      Object.entries(me.services)
        .filter(([id, n]) => (n + id).toLowerCase().includes(query))
        .map(
          ([id, n]) =>
            `<button data-act="service" data-key="${esc(id)}" class="service ${id === svc ? 'on' : ''}"><span class="appicon ${esc(id)}Icon">${icon(id)}</span><span class="name">${esc(n)}</span>${id === svc ? icon('check', 15) : ''}</button>`,
        )
        .join('') || '<p class="small">没有匹配的软件</p>';
  }
  async function load() {
    const gen = ++generation;
    markets = [];
    $('.rows').innerHTML = empty('正在核对价格和库存…');
    $('#total').textContent = '';
    $('.hint').textContent = me.services[svc];
    try {
      let v = await api(`markets?svc=${encodeURIComponent(svc)}&hours=${hours}`);
      if (gen !== generation) return;
      markets = v.rows;
      render();
    } catch (err) {
      if (gen === generation) $('.rows').innerHTML = empty(err.message, cta('refresh', '重新查询'));
    }
  }
  function render() {
    const points = (m) =>
      m.rate == null ? -1 : 0.7 * m.rate + 25 * (1 - m.price / 2000) + 5 * Math.min(1, m.count / 100);
    const rank = (m) => (sort === 'smart' ? points(m) : sort === 'price' ? -m.price : (m.rate ?? -1));
    markets.sort((a, b) => rank(b) - rank(a) || a.price - b.price);
    $('#total').textContent = markets.length + ' 个';
    $('.hint').textContent =
      me.services[svc] +
      ' · ' +
      { smart: '综合送达率、价格和库存排序', price: '按最低在售价格排序', rate: '按近期送达率排序' }[
        sort
      ];
    $('.rows').innerHTML = !markets.length
      ? empty('暂无符合限价的地区。可以换个软件或稍后刷新。')
      : `<div class="row labels"><span>国家或地区</span><span>送达率</span><span>库存</span><span>单号价格</span><span></span></div>` +
        markets
          .map(
            (
              m,
              i,
            ) => `<div class="row"><div class="country">${flag(m.iso)}<div><b>${esc(m.name)}</b>${i === 0 && sort === 'smart' && m.rate != null ? '<span class="best">推荐</span>' : ''}<small class="mobile">送达 ${percent(m.rate)}</small></div></div>
 <div class="desktop rate">${percent(m.rate)}${m.rate == null ? '' : `<span class="track"><i style="width:${m.rate}%"></i></span>`}</div>
 <span class="desktop">${m.count}</span><div class="price">${dollars(m.price)}<small>起</small><small class="mobile">库存 ${m.count}</small></div>
 <button class="outline" data-act="select" data-key="${m.country}">选号${icon('right', 15)}</button></div>`,
          )
          .join('');
  }

  async function select(key) {
    country = markets.find((m) => m.country === Number(key));
    choices = [];
    show(country.name, empty('正在核对 20 分钟档位…'));
    const stamp = modal;
    try {
      const data = await api(`offers?svc=${svc}&hours=${hours}&country=${country.country}`);
      if (stamp !== modal || !sheet.open) return;
      choices = data.rows.sort((a, b) => a.price - b.price);
      const blocked = me.mode === 'read' || me.active;
      show(
        country.name + ' · ' + me.services[svc],
        `<p class="small topgap">仅提供 20 分钟短信号码，报价保留 60 秒。</p>
  ${
    !choices.length
      ? empty('当前没有符合时长和限价的运营商。')
      : choices
          .map(
            (o, i) => `<div class="choice"><div><b>${esc(o.op === 'any' ? '随机运营商' : o.op)}</b>
  <small>送达 ${percent(o.rate)} · 该价库存 ${o.count}</small>
  ${Number.isInteger(o.physical) ? `<small>同档期实体号库存 ${o.physical}</small>` : ''}</div>
  <button class="primary" data-act="pick" data-key="${i}" ${blocked || me.user.credit < o.price ? 'disabled' : ''}>${dollars(o.price)} ${icon('right', 14)}</button></div>`,
          )
          .join('')
  }
  <div class="note">${me.mode === 'read' ? '只读模式，未开放购买。' : me.active ? '你还有一笔订单需要处理。' : choices.length && choices[0].price > me.user.credit ? '可用额度不足，请联系站长。' : '实体号库存仅供参考，无法保证分配的号码类型。'}</div>${me.active ? '<button class="outline wide" data-act="inbox">打开接码台</button>' : ''}`,
      );
    } catch (err) {
      if (stamp === modal) show('报价暂不可用', empty(err.message));
    }
  }
  function confirmOrder(idx) {
    const q = choices[idx];
    const line = (k, v) => `<div class="item"><span>${k}</span><b>${esc(v)}</b></div>`;
    show(
      '确认单号费用',
      line('软件', me.services[svc]) +
        line('地区与运营商', country.name + ' / ' + q.op) +
        line('接收方式', '短信 · 20 分钟') +
        line('本次费用', dollars(q.price)) +
        line('剩余额度', dollars(me.user.credit - q.price)) +
        `<div class="note ${me.mode === 'demo' ? '' : 'warn'}">${me.mode === 'demo' ? '模拟订单，无真实扣费。' : '将从上游账户按确认价购买 1 个号码。'}价格变化时停止下单。仅用于允许临时号码的自有账号或授权测试，请勿绑定重要账号。</div>
 <button class="primary wide" data-act="buy" data-key="${idx}">${me.mode === 'demo' ? '模拟购买' : '确认购买'} · ${dollars(q.price)}</button>`,
    );
  }
  async function inbox(gen) {
    if (!me.active) {
      main.innerHTML = `<section class="panel narrow">${empty('还没有待接收的短信', cta('home', '去选号'))}</section>`;
      return;
    }
    const oid = me.active;
    main.innerHTML = empty('正在获取订单…');
    async function sync() {
      if (gen !== generation) return;
      try {
        const r = await api('orders/' + oid);
        if (gen !== generation) return;
        const age = r.server - r.created,
          t = Date.now(),
          active = ['waiting', 'received'].includes(r.state);
        me.user.credit = r.credit;
        if (!active && !['placing', 'closing', 'review'].includes(r.state)) me.active = null;
        renderNav();
        clearInterval(ticker);
        const copy = (v) =>
          `<button class="outline" data-act="copy" data-key="${esc(v)}">${icon('copy', 17)}复制</button>`;
        const review = r.state === 'review';
        main.innerHTML = `<section class="panel ticket"><div class="sky"><div><p>${states[r.state]}</p><h1 id="timer">${active ? left(Math.max(0, r.expires - r.server)) : dollars(r.price)}</h1></div>${art}</div>
    <div class="section"><div class="between"><h2>${esc(me.services[r.svc] || r.svc)}</h2><b>${dollars(r.price)}</b></div>
    <p class="small">${esc(r.label)} · ${esc(r.op)} · 20 分钟</p>
    ${
      active
        ? `<hr><small>临时手机号</small><div class="between"><strong>${esc(r.phone)}</strong>${copy(r.phone)}</div>
    <div class="code"><small>短信验证码</small><div class="between"><strong>${esc(r.code || '— — — —')}</strong>${r.code ? copy(r.code) : '<small>自动更新中</small>'}</div></div>
    ${me.mode === 'demo' ? '<p class="small">模拟号码无法用于注册。下单约 10 秒后会收到演示验证码。</p>' : ''}
    ${r.state === 'received' ? '<button class="primary wide" data-act="finish">完成订单</button>' : `<button class="outline wide" data-act="cancel" ${me.mode !== 'demo' && age < 120 ? 'disabled' : ''}>${me.mode !== 'demo' && age < 120 ? '购买满 2 分钟可申请取消' : '取消订单'}</button>`}`
        : review
          ? `<p class="note warn">订单结果待核实，额度已预留。请联系站长核对，切勿重复下单。</p><small class="topgap">订单号 ${esc(oid)}</small><button class="outline wide" data-act="inbox">刷新状态</button>`
          : me.active
            ? '<p class="note">正在核对上游结果，请勿重复提交。</p>'
            : '<button class="primary wide" data-act="home">返回选号</button>'
    }
    </div></section>`;
        if (active) {
          ticker = setInterval(() => {
            const remaining = Math.max(0, r.expires - r.server - Math.floor((Date.now() - t) / 1000));
            if ($('#timer')) $('#timer').textContent = left(remaining);
            if (!remaining) {
              main.innerHTML = empty('正在核对到期结果…');
              clearInterval(ticker);
            }
          }, 500);
        }
        if (me.active && !review) poll = setTimeout(sync, me.mode === 'demo' ? 2200 : 6000);
      } catch (err) {
        if (gen === generation) {
          clearInterval(ticker);
          main.innerHTML = empty(err.message, cta('inbox', '重新查询'));
        }
      }
    }
    await sync();
  }
  async function historyList(gen) {
    const { rows } = await api('history');
    if (gen !== generation) return;
    main.innerHTML = `<section class="narrow panel section"><h2>我的订单</h2><p class="small">最近 100 笔 · 历史记录不显示号码和验证码</p>
 ${rows.map((r) => `<div class="item"><div><b>${esc(me.services[r.svc] || r.svc)} · ${esc(r.label)}</b><small>${new Date(r.created * 1000).toLocaleString('zh-CN', { hour12: false })}</small></div><div>${r.id === me.active ? '<button data-act="inbox" class="link">查看订单</button>' : `<b>${dollars(r.price)}</b>`}<small>${states[r.state]}</small></div></div>`).join('') || empty('暂无订单', cta('home', '去选号'))}</section>`;
  }

  let period = 'all',
    billingVersion = 0,
    balanceTimer;
  function moneySummary(m) {
    return `<div class="numbers"><div><small>已消费</small><b>${dollars(m.spent)}</b></div><div><small>预留中</small><b>${dollars(m.held)}</b></div><div><small>已返还</small><b>${dollars(m.refunded)}</b></div></div>`;
  }
  function hideBalance() {
    clearTimeout(balanceTimer);
    if ($('#balance') && $('#reveal')) {
      $('#balance').textContent = '••••••';
      $('#reveal').textContent = '查看';
    }
  }
  async function toggleBalance() {
    if ($('#balance').textContent !== '••••••') {
      hideBalance();
      return;
    }
    const gen = generation;
    const data = await api('admin/balance', {});
    if (gen !== generation || !me?.user.admin || !$('#balance') || document.hidden) return;
    $('#balance').textContent = '$' + data.balance;
    $('#reveal').textContent = '隐藏';
    balanceTimer = setTimeout(hideBalance, 15000);
  }
  async function ledger() {
    const gen = generation,
      version = ++billingVersion;
    const data = await api('admin/usage?period=' + period);
    if (gen !== generation || version !== billingVersion || !me?.user.admin || !$('#ledger')) return;
    const totals = { paid: 0, spent: 0, held: 0, refunded: 0 };
    data.rows.forEach((row) => {
      for (const key of Object.keys(totals)) totals[key] += row[key];
    });
    $('#ledger').innerHTML = `<div class="between"><h2>成员账本</h2><small>仅站长可见</small></div>
    <div class="sort period">${[
      ['today', '今天'],
      ['month', '本月'],
      ['all', '累计'],
    ]
      .map(
        ([k, n]) =>
          `<button data-act="period" data-key="${k}" class="${k === period ? 'on' : ''}">${n}</button>`,
      )
      .join('')}</div>
    ${moneySummary(totals)}
    ${data.rows
      .sort((a, b) => b.spent - a.spent)
      .map(
        (m) =>
          `<button class="bill" data-act="detail" data-key="${m.id}"><span><b>${esc(m.name)}</b><small>完成 ${m.paid} 笔${m.reviews ? ' · 待核对 ' + m.reviews + ' 笔' : ''}</small></span><span><b>${dollars(m.spent)}</b><small>预留 ${dollars(m.held)} · 退 ${dollars(m.refunded)}</small></span>${icon('right', 15)}</button>`,
      )
      .join('')}
    <p class="small topgap">按北京时间下单日统计。待核对的费用计入预留，已返还的金额不计入消费。</p>`;
  }
  async function billingDetail(uid, num = 0) {
    const name = members.find((m) => m.id === uid)?.name;
    const version = modal,
      gen = generation;
    const { rows, more } = await api('admin/usage/' + uid + '?period=' + period + '&page=' + num);
    if (gen !== generation || version !== modal || !me?.user.admin) return;
    show(
      name + ' · 费用明细',
      `<p class="small topgap">仅显示下单时间、单据号、金额和状态。</p>
    ${rows.map((r) => `<div class="item detail"><div>${new Date(r.created * 1000).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })}<small>${esc(r.id)}</small></div><div><b>${dollars(r.price)}</b><small>${states[r.state]}</small></div></div>`).join('') || empty('所选周期暂无订单。')}
    <div class="between">${num ? `<button data-act="detail" data-key="${uid}" data-num="${num - 1}">上一页</button>` : ''}${more ? `<button data-act="detail" data-key="${uid}" data-num="${num + 1}">下一页</button>` : ''}</div>`,
    );
  }

  async function account(gen) {
    const u = me.user;
    main.innerHTML = `<section class="narrow"><div class="panel section"><div class="between"><h2>${esc(u.name)}</h2><small>${u.admin ? '管理员' : '成员'}</small></div>
 <div class="meter"><div style="width:${(100 * u.used) / u.budget}%"></div></div>
 <div class="between topgap"><div><small>个人可用额度</small><h2>${dollars(u.credit)}</h2></div><div><small>个人总额度</small><b>${dollars(u.budget)}</b></div></div>${moneySummary(u)}
 <p class="note">每次限购 1 个号码，单价不超过 $0.20。未收到短信的订单按上游确认结果返还额度。</p></div>
 ${
   u.admin
     ? `<section class="panel section" id="ledger"><p class="small">读取账本…</p></section>
 <section class="panel section between"><div><small>上游账户余额 · 仅站长</small><b id="balance">••••••</b></div>
 ${me.mode === 'demo' ? '<small>模拟环境未连接</small>' : '<button class="outline" id="reveal" data-act="balance">查看</button>'}</section>`
     : ''
 }
 <div id="members"></div>${preview ? '<p class="fine">离线体验不会保存账号或订单。重新打开即可重置。</p>' : '<button class="outline wide" data-act="logout">退出登录</button>'}</section>`;
    if (!u.admin) return;
    const data = await api('admin');
    if (gen !== generation) return;
    members = data.members;
    $('#members').innerHTML =
      `<section class="panel section"><div class="between"><h2>成员管理</h2><button class="primary" data-act="invite">邀请朋友</button></div><p class="small">${data.pending} 个未使用的有效邀请码</p>${members.map((m) => `<div class="item"><div><b>${esc(m.name)} ${m.enabled ? '' : ' · 停用'}</b><small>可用 ${dollars(m.credit)} / ${dollars(m.budget)}</small></div><button class="outline" data-act="edit" data-key="${m.id}">设置</button></div>`).join('')}</section>`;
    await ledger();
  }
  function budgetForm(m) {
    show(
      m ? '成员设置' : '邀请朋友',
      `<label>总额度（美元）<input type="number" id="budget" step=".0001" min=".0001" max="1000" value="${m ? m.budget / 10000 : 1}"></label>${m && m.id !== me.user.id ? `<label>账号状态<select id="enabled"><option value="1">启用</option><option value="0" ${m.enabled ? '' : 'selected'}>停用</option></select></label>` : ''}<p class="note">${m ? '额度包含已消费和预留的金额。' : '邀请码仅能使用一次，24 小时内有效。请单独发给受邀人。'}</p>
 <button class="primary wide" data-act="${m ? 'save' : 'issue'}" data-key="${m?.id || ''}">${m ? '保存' : '生成邀请码'}</button>`,
    );
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const { act, key } = b.dataset;
    b.disabled = true;
    try {
      if (['home', 'inbox', 'time', 'me'].includes(act)) {
        if (me) await go(act);
        else loginForm();
      }
      if (act === 'login' || act === 'register') loginForm(act === 'register');
      if (act === 'logout') {
        loginForm();
        sessionBus?.postMessage('changed');
        const form = $('#auth');
        form.querySelector('.primary').disabled = true;
        try {
          await api('logout', {});
        } catch {
          toast('未确认服务器已注销，请重新登录后再退出。');
        } finally {
          form.querySelector('.primary').disabled = false;
        }
      }
      if (act === 'dismiss') dismiss();
      if (act === 'refresh') await load();
      if (act === 'service') {
        svc = key;
        services();
        await load();
      }
      if (act === 'sort') {
        sort = key;
        document.querySelectorAll('.sort button').forEach((x) => x.classList.toggle('on', x === b));
        render();
      }
      if (act === 'select') await select(key);
      if (act === 'pick') confirmOrder(Number(key));
      if (act === 'buy') {
        const id = choices[key].id;
        dismiss();
        cleanup();
        main.innerHTML = empty('正在核对限价和时长，请勿重复下单…');
        try {
          await api('buy', { quote: id });
        } catch (err) {
          toast(err.message);
        }
        await go('inbox');
      }
      if (act === 'finish' || act === 'cancel') {
        show(
          act === 'finish' ? '完成订单？' : '申请取消订单？',
          `<div class="note">${act === 'finish' ? '结束后无法再查看验证码，请确认已使用。' : '取消成功后才会释放额度。已收到验证码的订单无法取消。'}</div>
   <button class="primary wide" data-act="closeorder" data-key="${act}">确认${act === 'finish' ? '完成' : '取消'}</button>`,
        );
      }
      if (act === 'closeorder') {
        const id = me.active;
        cleanup();
        try {
          await api('orders/' + id, { action: key });
        } catch (err) {
          toast(err.message);
        }
        await go('inbox');
      }
      if (act === 'period') {
        period = key;
        await ledger();
      }
      if (act === 'detail') await billingDetail(Number(key), Number(b.dataset.num || 0));
      if (act === 'balance') await toggleBalance();
      if (act === 'invite') budgetForm();
      if (act === 'edit') budgetForm(members.find((m) => m.id === Number(key)));
      if (act === 'issue' || act === 'save') {
        const budget = $('#budget').value;
        if (!$('#budget').checkValidity() || !budget) throw Error('请输入有效美元额度。');
        if (act === 'save') {
          await api('admin/member', { id: Number(key), budget, enabled: $('#enabled')?.value !== '0' });
          await go('me');
        } else {
          const d = await api('admin/invite', { budget });
          await go('me');
          show(
            preview ? '模拟邀请码' : '邀请码已生成',
            `<p class="note invitebox">${esc(d.invite)}</p><p class="small topgap">${preview ? '仅供预览，无法用于注册。' : '有效期 24 小时，关闭后将无法再次查看。'}</p><button class="outline wide" data-act="copy" data-key="${esc(d.invite)}">复制邀请码</button>`,
          );
        }
      }
      if (act === 'copy') {
        try {
          await navigator.clipboard.writeText(key);
          b.textContent = '已复制';
        } catch {
          throw Error('请长按内容手动复制。');
        }
      }
    } catch (err) {
      toast(err.message);
    } finally {
      b.disabled = false;
    }
  });
  sheet.addEventListener('cancel', () => {
    modal++;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hideBalance();
    if (!document.hidden && me && page === 'inbox' && !sheet.open) go('inbox');
  });
  window.addEventListener('pagehide', hideBalance);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && !preview) go('home');
  });
  if(edge && location.hash==='#setup'){
    loginForm(true)
    setupForm().catch(()=>toast('请允许此网站使用会话存储'))
  } else go('home');
})();
