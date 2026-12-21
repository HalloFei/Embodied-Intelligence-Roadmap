(() => {
  'use strict';

  const DATA = JSON.parse(document.getElementById('guide-data').textContent);
  const STORE_KEY = 'embodied-intelligence-roadmap-v1';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (value) => String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const rich = (value) => esc(value).replace(/`([^`]+)`/g, '<code>$1</code>');
  const pad2 = (n) => String(n).padStart(2, '0');

  const missionById = new Map(DATA.missions.map((m) => [m.id, m]));
  const actById = new Map(DATA.acts.map((a) => [a.id, a]));
  const projectById = new Map(DATA.projects.map((p) => [p.id, p]));
  const resourceById = new Map([...DATA.projects, ...DATA.anchors].map((p) => [p.id, p]));
  const validEvidence = new Set(DATA.missions.flatMap((m) => m.pass.map((p) => p.id)));
  const validViva = new Set(DATA.viva.map((v) => v.id));
  const trackIds = Object.keys(DATA.tracks);
  const totalEvidence = validEvidence.size;
  const totalHours = DATA.missions.reduce((sum, m) => sum + m.hours, 0);
  const motionReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const freshState = () => ({ checks: {}, viva: {}, track: 'learning', hours: 10 });

  function sanitizeState(raw) {
    const base = freshState();
    if (!raw || typeof raw !== 'object') return base;
    const source = raw.state && typeof raw.state === 'object' ? raw.state : raw;
    const out = freshState();

    if (source.checks && typeof source.checks === 'object' && !Array.isArray(source.checks)) {
      validEvidence.forEach((id) => {
        if (source.checks[id] === true) out.checks[id] = true;
      });
    }
    if (source.viva && typeof source.viva === 'object' && !Array.isArray(source.viva)) {
      validViva.forEach((id) => {
        if (source.viva[id] === 'ok' || source.viva[id] === 'stuck') out.viva[id] = source.viva[id];
      });
    }
    if (typeof source.track === 'string' && trackIds.includes(source.track)) out.track = source.track;
    if (typeof source.hours === 'number' && DATA.hoursOptions.includes(source.hours)) out.hours = source.hours;
    return out;
  }

  let state;
  let storageWorks = true;
  try {
    const saved = localStorage.getItem(STORE_KEY);
    state = saved ? sanitizeState(JSON.parse(saved)) : freshState();
  } catch (error) {
    state = freshState();
    storageWorks = false;
  }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (error) {
      storageWorks = false;
    }
  }

  let toastTimer = null;
  function toast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('show'), 2400);
  }

  function countEvidence() {
    return Array.from(validEvidence).filter((id) => state.checks[id] === true).length;
  }

  function missionDone(mission) {
    return mission.pass.every((p) => state.checks[p.id] === true);
  }

  function actStats(act) {
    const missions = act.missions.map((id) => missionById.get(id));
    const total = missions.reduce((sum, m) => sum + m.pass.length, 0);
    const done = missions.reduce((sum, m) => sum + m.pass.filter((p) => state.checks[p.id] === true).length, 0);
    return { total, done };
  }

  // ---------- static-ish content renderers ----------
  function renderLayers() {
    const layers = DATA.layers.map((layer) => {
      const missionLinks = layer.missions.map((id) => {
        const mission = missionById.get(id);
        return `<a href="#mission-${id}" aria-label="${id} ${esc(mission.title)}">${id}</a>`;
      }).join('');
      return `
        <article class="layer" style="--layer-color:${layer.color}">
          <span class="layer-n">${layer.id}</span>
          <h3 class="layer-name">${esc(layer.name)}<small>${esc(layer.en)}</small></h3>
          <p class="layer-question"><b>${esc(layer.question)}</b>${esc(layer.detail)}</p>
          <div class="layer-missions">${missionLinks}</div>
        </article>`;
    }).join('');
    $('#layers').innerHTML = `<div class="layer-stack">${layers}</div>
      <p class="scope-note"><b>范围边界</b>这张图以操作、控制与机器人学习为主线，覆盖从仿真到真机的核心闭环；它不是同步定位与建图（Simultaneous Localization and Mapping, SLAM）、机械结构设计、嵌入式硬件或三维视觉的完整专业课程。若目标岗位偏这些方向，需要补对应专项；本图的迁移、评测与工程证据仍然适用。</p>`;
  }

  // ---------- route builder ----------
  function routeHTML() {
    const track = DATA.tracks[state.track];
    const focus = DATA.tracksFocus[state.track];
    const focusLabels = DATA.tracksFocusLabels;
    const weeks = Math.ceil(totalHours / state.hours);
    const months = (weeks / 4.345).toFixed(1).replace(/\.0$/, '');
    const trackButtons = trackIds.map((id) => {
      const item = DATA.tracks[id];
      return `<button type="button" class="select-btn" data-track="${id}" aria-pressed="${state.track === id}" title="${esc(item.name)}">${esc(item.short)}</button>`;
    }).join('');
    const hourButtons = DATA.hoursOptions.map((h) => `<button type="button" class="select-btn" data-hours="${h}" aria-pressed="${state.hours === h}">${h} 小时 / 周</button>`).join('');
    const focusChips = focus.map((id) => {
      const mission = missionById.get(id);
      return `<span><b>${id}</b>${esc(focusLabels[id] || mission.title)}</span>`;
    }).join('');

    return `
      <div class="route-shell">
        <div class="route-inner">
          <div class="route-controls">
            <fieldset>
              <legend>① 我想主攻的方向</legend>
              <div class="select-row">${trackButtons}</div>
            </fieldset>
            <fieldset>
              <legend>② 每周能稳定投入的时间</legend>
              <div class="select-row">${hourButtons}</div>
            </fieldset>
            <p class="route-how">所有方向共用 13 关主干，不跳过控制、学习、迁移与交付；选择只改变“加练哪些任务、旗舰作品怎么选题”。周数是排期工具，不是录用保证；设备、补课、算力排队与求职时间另算。</p>
          </div>
          <div class="route-live" aria-live="polite">
            <p class="k">YOUR ROUTE · 投入估算</p>
            <div class="eta-wrap"><span class="eta-number">${weeks}</span><span class="eta-unit">周</span></div>
            <p class="eta-copy">按每周 ${state.hours} 小时：约 ${months} 个月完成核心路线。13 个任务共 ${totalHours} 小时，不含补课、等设备、算力排队与求职。</p>
            <div class="eta-meta">
              <span class="chip">${esc(track.name)}</span>
              <span class="chip">${focus.length} 个加练点</span>
              <span class="chip">13 关共同主干</span>
            </div>
            <div class="focus-block">
              <h4>${esc(track.blurb)}</h4>
              <p>${esc(track.add)}</p>
              <div class="focus-list">${focusChips}</div>
              <p style="margin-top:10px">${esc(track.role)}</p>
            </div>
          </div>
        </div>
        <div class="route-start">
          <strong>今天就起步：</strong><span>跑通 Gymnasium 的 Pendulum 随机策略</span><span class="arrow" aria-hidden="true">→</span><span>48 小时内完成 M01</span><span class="arrow" aria-hidden="true">→</span><span>14 天内交出 M02 的控制对比</span>
        </div>
      </div>`;
  }

  function renderRoute() {
    $('#route-app').innerHTML = routeHTML();
  }

  // ---------- missions ----------
  const shortTitles = {
    M01: '数学与代码', M02: '闭环控制', M03: '强化学习', M04: '示范学习', M05: '可信评测',
    M06: '适配 VLA', M07: '读懂 VLA', M08: '仿真到现实', M09: '上真机', M10: '推理时序',
    M11: '压力测试', M12: '旗舰作品', M13: '求职口试'
  };

  function renderRoadmapStrip() {
    $('#roadmap-strip').innerHTML = DATA.missions.map((m) => `
      <a class="road-item" data-road="${m.id}" href="#mission-${m.id}" title="${esc(m.title)}">
        <span class="dot">${m.id.slice(1)}</span>${esc(shortTitles[m.id])}
      </a>`).join('');
  }

  function projectChips(repoIds) {
    return repoIds.map((id) => {
      const resource = resourceById.get(id);
      if (!resource) return '';
      return `<a class="project-link" href="${esc(resource.url)}" target="_blank" rel="noopener noreferrer" title="${esc(resource.kind || '')}">${esc(resource.name)} <span aria-hidden="true">↗</span></a>`;
    }).join('');
  }

  function missionHTML(m) {
    const act = actById.get(m.act);
    const solutions = m.solutions.map((s) => `<tr><td>${rich(s.name)}</td><td>${rich(s.how)}</td><td>${rich(s.limit)}</td></tr>`).join('');
    const questions = m.questions.map((q) => `<li>${rich(q)}</li>`).join('');
    const constraints = m.constraints.map((c) => `<li>${rich(c)}</li>`).join('');
    const steps = m.steps.map((s) => `<li>${rich(s)}</li>`).join('');
    const tags = m.learnTags.map((t) => `<span class="chip">${esc(t)}</span>`).join('');
    const proofs = m.pass.map((p) => `
      <label class="proof">
        <input type="checkbox" data-check="${p.id}" ${state.checks[p.id] ? 'checked' : ''}>
        <span class="proof-copy">
          <span class="proof-text">${rich(p.text)}</span>
          <span class="proof-proof"><b>验收物</b>${rich(p.proof)}</span>
        </span>
      </label>`).join('');

    return `
      <details class="mission" id="mission-${m.id}" data-id="${m.id}" ${m.id === 'M01' ? 'open' : ''}>
        <summary>
          <span class="mission-no">${m.id}</span>
          <span class="mission-title">
            <span class="mini-kicker">${esc(act.kicker)}<span class="focus-flag">当前路线加练</span></span>
            <h4>${esc(m.title)}</h4>
          </span>
          <span class="mission-meta">
            <span class="mh">≈ ${m.hours} h</span>
            <span class="pr">先修：${esc(m.prereq)}</span>
          </span>
          <span class="mission-status" data-status>0 / ${m.pass.length}</span>
          <span class="mission-plus" aria-hidden="true"></span>
        </summary>
        <div class="mission-body">
          <div class="mission-cols">
            <div>
              <div class="prose-block">
                <h5 class="mini-title">真实问题 <span class="en">Problem</span></h5>
                <p class="problem-text">${rich(m.problem)}</p>
              </div>
              <div class="prose-block">
                <h5 class="mini-title">上桌要能回答 <span class="en">Questions</span></h5>
                <ol class="q-list">${questions}</ol>
              </div>
              <div class="prose-block">
                <h5 class="mini-title">解法不是一条 <span class="en">Solution spectra</span></h5>
                <p class="scroll-hint">表格可左右滑动，查看完整的“失效边界” →</p>
                <div class="sol-scroll">
                  <table class="sol-table">
                    <thead><tr><th>路线</th><th>机制与收益</th><th>失效边界 / 代价</th></tr></thead>
                    <tbody>${solutions}</tbody>
                  </table>
                </div>
              </div>
            </div>
            <aside>
              <div class="side-box">
                <h5 class="mini-title">约束 <span class="en">Constraints</span></h5>
                <ul>${constraints}</ul>
              </div>
              <div class="side-box">
                <h5 class="mini-title">动手交付 <span class="en">Build</span></h5>
                <p><strong>${esc(m.projectTitle)}</strong></p>
                <ul>${steps}</ul>
                <p class="project-caption">公开项目与理论锚点（选一个主线，不要全装）：</p>
                <div class="project-links">${projectChips(m.repos)}</div>
              </div>
              <div class="side-box">
                <h5 class="mini-title">知识抓手 <span class="en">Ideas</span></h5>
                <div class="learn-tags"><div class="tag-row">${tags}</div></div>
              </div>
            </aside>
          </div>
          <div class="evidence-box">
            <div class="evidence-head">
              <h4><span class="ico" aria-hidden="true">✓</span>过关证据</h4>
              <small>勾选即存到本机 · 没有 可核验产物 不勾</small>
            </div>
            ${proofs}
          </div>
        </div>
      </details>`;
  }

  function renderMissions() {
    const groups = DATA.acts.map((act) => {
      const missions = act.missions.map((id) => missionById.get(id));
      const hours = missions.reduce((sum, m) => sum + m.hours, 0);
      const total = actStats(act).total;
      const cards = missions.map(missionHTML).join('');
      return `
        <section class="act" style="--act-color:${act.color}" aria-labelledby="act-${act.id}">
          <div class="act-head">
            <span class="act-roman" aria-hidden="true">${act.id}</span>
            <div class="act-copy">
              <span class="act-kicker">Act ${act.id} · ${esc(act.en)}</span>
              <h3 id="act-${act.id}">${esc(act.title)}</h3>
              <p>${esc(act.summary)}</p>
            </div>
            <div class="act-meta">
              <span class="hours">${missions.length} 个任务 · 约 ${hours} h</span>
              <span class="act-progress"><span class="bar"><i data-act-bar="${act.id}"></i></span><span><b data-act-frac="${act.id}">0</b> / ${total}</span></span>
            </div>
          </div>
          <div class="mission-list">${cards}</div>
        </section>`;
    }).join('');
    $('#missions-app').innerHTML = groups;
    syncProgressUI();
  }

  function syncMissionFocus() {
    const focus = new Set(DATA.tracksFocus[state.track] || []);
    $$('.mission[data-id]').forEach((node) => {
      node.classList.toggle('is-focus', focus.has(node.dataset.id));
    });
  }

  function syncProgressUI() {
    const done = countEvidence();
    $$('[data-nav-done]').forEach((el) => { el.textContent = done; });
    $$('[data-total-evidence]').forEach((el) => { el.textContent = totalEvidence; });

    DATA.missions.forEach((m) => {
      const node = document.getElementById(`mission-${m.id}`);
      if (!node) return;
      const passDone = m.pass.filter((p) => state.checks[p.id] === true).length;
      const isDone = missionDone(m);
      node.classList.toggle('is-done', isDone);
      const status = $('[data-status]', node);
      if (status) status.textContent = `${passDone} / ${m.pass.length}`;
      $$(`[data-road="${m.id}"]`).forEach((link) => link.classList.toggle('is-done', isDone));
    });

    DATA.acts.forEach((act) => {
      const stats = actStats(act);
      const bar = $(`[data-act-bar="${act.id}"]`);
      if (bar) bar.style.width = `${stats.total ? Math.round((stats.done / stats.total) * 100) : 0}%`;
      const frac = $(`[data-act-frac="${act.id}"]`);
      if (frac) frac.textContent = stats.done;
    });

    syncMissionFocus();
  }

  // ---------- project library ----------
  let projectFilter = 'all';

  function gateClass(label) {
    if (/GPU|显存|NVIDIA|Linux|Windows/.test(label)) return ' gpu';
    if (/真机|SO-101|硬件/.test(label)) return ' hardware';
    return '';
  }

  function countsForProjectCategory(cat) {
    return cat === 'all' ? DATA.projects.length : DATA.projects.filter((p) => p.cats.includes(cat)).length;
  }

  function renderProjects() {
    const buttons = DATA.projectCats.map(([id, label]) => `<button type="button" class="filter-btn" data-project-filter="${id}" aria-pressed="${projectFilter === id}">${esc(label)} <span>${countsForProjectCategory(id)}</span></button>`).join('');
    const cards = DATA.projects.map((p) => {
      const gates = p.gates.map((g) => `<span class="gate${gateClass(g)}">${esc(g)}</span>`).join('');
      return `
        <article class="project-card" data-project="${p.id}" data-cats="${p.cats.join(' ')}">
          <div class="project-card-top"><span class="project-kind">${esc(p.kind)}</span><span class="project-role">${esc(p.role)}</span></div>
          <h3><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.name)} <span aria-hidden="true">↗</span></a></h3>
          <p class="project-why">${rich(p.why)}</p>
          <p class="project-first"><b>第一件事</b>${rich(p.first)}</p>
          <div class="project-gate">${gates}</div>
          <div class="project-foot"><a class="btn btn-small btn-primary" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">打开官方仓库 <span aria-hidden="true">↗</span></a></div>
        </article>`;
    }).join('');
    $('#projects-app').innerHTML = `
      <div class="project-toolbar" role="group" aria-label="按类别筛选开放项目">${buttons}</div>
      <div class="project-grid">${cards}</div>
      <p class="viva-tip">上手顺序建议：Gymnasium + Stable-Baselines3 → MuJoCo Playground → LeRobot / ManiSkill → LIBERO → OpenVLA 或 openpi（按算力二选一）。先熟一个栈，再横向读。信息快照：2026-12-21。</p>`;
    syncProjectFilter();
  }

  function syncProjectFilter() {
    $$('#projects-app [data-project-filter]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.projectFilter === projectFilter));
    });
    $$('#projects-app .project-card').forEach((card) => {
      card.hidden = !(projectFilter === 'all' || card.dataset.cats.split(' ').includes(projectFilter));
    });
  }

  // ---------- frontier ----------
  function renderFrontiers() {
    const cards = DATA.frontiers.map((f, i) => {
      const links = f.missions.map((id) => `<a href="#mission-${id}">${id} ${esc(shortTitles[id])} →</a>`).join('<span aria-hidden="true"> · </span>');
      return `
        <article class="frontier-card">
          <span class="frontier-index">DEBATE ${pad2(i + 1)} / ${pad2(DATA.frontiers.length)}</span>
          <h3>${esc(f.title)}</h3>
          <div class="frontier-now"><b>现在已经有什么</b>${rich(f.now)}</div>
          <div class="frontier-open"><b>还没解决什么</b>${rich(f.open)}</div>
          <div class="frontier-foot"><span>动手碰它：</span><span>${links}</span></div>
        </article>`;
    }).join('');
    $('#frontiers').innerHTML = `<div class="frontier-grid">${cards}</div>`;
  }

  // ---------- oral defense ----------
  function vivaHTML() {
    const cards = DATA.viva.map((v) => `
      <details class="viva-card" id="viva-${v.id}" data-viva="${v.id}">
        <summary>
          <span class="viva-no">${v.id}</span>
          <span><span class="viva-q">${esc(v.q)}</span><span class="viva-stage">${esc(v.stage)}</span></span>
          <span class="viva-chev" aria-hidden="true"></span>
        </summary>
        <div class="viva-answer">
          <div class="label">答题骨架</div>
          <p>${rich(v.a)}</p>
          <div class="viva-rate" role="group" aria-label="自评 ${v.id}">
            <button type="button" class="rate-btn" data-viva-rate="${v.id}" data-rating="ok" aria-pressed="false">能讲清</button>
            <button type="button" class="rate-btn" data-viva-rate="${v.id}" data-rating="stuck" aria-pressed="false">还卡住</button>
          </div>
        </div>
      </details>`).join('');

    return `
      <div class="viva-top">
        <div class="viva-status">
          <b data-viva-ok>0</b><span>/ ${DATA.viva.length} 题能讲清</span>
          <span class="sub">｜ 还卡住 <span data-viva-stuck>0</span> 题</span>
        </div>
        <div class="viva-actions">
          <button type="button" class="btn btn-small btn-primary" data-action="random-viva">随机抽一题 <span aria-hidden="true">↗</span></button>
        </div>
      </div>
      <div class="viva-grid">${cards}</div>
      <p class="viva-tip">建议节奏：先口述 60–90 秒，再展开对答案；答不完整就标“还卡住”，回到对应任务的“动手交付”补作品。能复述答案不是目标，能换一个例子、换一个约束仍然讲对才是。</p>`;
  }

  function renderViva() {
    $('#viva-app').innerHTML = vivaHTML();
    syncVivaUI();
  }

  function syncVivaUI() {
    let ok = 0;
    let stuck = 0;
    DATA.viva.forEach((v) => {
      const rating = state.viva[v.id];
      if (rating === 'ok') ok += 1;
      if (rating === 'stuck') stuck += 1;
      const card = document.getElementById(`viva-${v.id}`);
      if (!card) return;
      card.classList.toggle('is-mastered', rating === 'ok');
      card.classList.toggle('is-stuck', rating === 'stuck');
      $$('[data-viva-rate]', card).forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.dataset.rating === rating));
      });
    });
    $$('[data-viva-ok]').forEach((el) => { el.textContent = ok; });
    $$('[data-viva-stuck]').forEach((el) => { el.textContent = stuck; });
  }

  function randomViva() {
    const unmastered = DATA.viva.filter((v) => state.viva[v.id] !== 'ok');
    const pool = unmastered.length ? unmastered : DATA.viva;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const card = document.getElementById(`viva-${pick.id}`);
    if (!card) return;
    card.open = true;
    card.scrollIntoView({ behavior: motionReduced ? 'auto' : 'smooth', block: 'center' });
    const summary = $('summary', card);
    if (summary) window.setTimeout(() => summary.focus({ preventScroll: true }), motionReduced ? 0 : 380);
    toast(`抽到 ${pick.id} · ${pick.stage}`);
  }

  // ---------- careers & progress dashboard ----------
  function renderCareers() {
    const cards = DATA.careers.map((c) => `
      <article class="role-card">
        <div class="role-no">${esc(c.no)}</div>
        <h3>${esc(c.title)}</h3>
        <p><b>面试信号：</b>${esc(c.signal)}</p>
        <p><b>拿什么证明：</b>${esc(c.proof)}</p>
        <p class="plus">${esc(c.plus)}</p>
      </article>`).join('');
    $('#careers').innerHTML = `<div class="role-grid">${cards}</div>
      <p class="viva-tip"><b>现实边界：</b>只靠这条路线和本科学历，通常对应的是机器人学习、仿真、控制或评测方向的实习与初级应用岗位；若要冲前沿研究科学家岗位，通常还需要研究生训练、论文或很强的研究作品。不同地区、公司与团队的岗位描述差异很大，以真实招聘要求为准。</p>`;
  }

  function renderDashboard() {
    const done = countEvidence();
    const rows = DATA.acts.map((act) => {
      const stats = actStats(act);
      const pct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
      return `
        <div class="dash-row">
          <span class="dn">${act.id} · ${esc(act.kicker)}</span>
          <span class="dbar" aria-hidden="true"><i style="width:${pct}%"></i></span>
          <span class="dv">${stats.done} / ${stats.total}</span>
        </div>`;
    }).join('');

    $('#dashboard').innerHTML = `
      <div class="dash">
        <section class="dash-panel" aria-labelledby="dash-title">
          <h3 id="dash-title">我的证据板</h3>
          <p class="dash-sub">只算你亲自勾选的“过关证据”，不算浏览时长、收藏链接或读完的论文。每关至少两条都过关，才算该任务完成。</p>
          <div class="dash-big"><b>${done}</b><span>/ ${totalEvidence} 条证据已存证</span></div>
          ${rows}
          <div class="mini-boundary">真机证据（m09a）没有硬件时保持未完成，不拿仿真替代。面试里能讲清“没做到什么”比虚构一次成功更可信。</div>
        </section>
        <section class="dash-panel" aria-labelledby="data-title">
          <h3 id="data-title">把进度带走</h3>
          <p class="dash-sub">进度只存在当前浏览器，不会上传。换设备前点“导出进度”，会下载一份 JavaScript 对象表示法（JavaScript Object Notation, JSON）文件；导入只接受本页已知的任务与口试编号。</p>
          <div class="dash-actions">
            <button type="button" class="btn btn-small btn-primary" data-action="export">导出进度 JSON</button>
            <button type="button" class="btn btn-small" data-action="import">导入进度</button>
            <button type="button" class="btn btn-small btn-ghost" data-action="reset">清空进度</button>
            <input type="file" id="import-file" accept="application/json,.json" hidden>
          </div>
          <p class="dash-note">${storageWorks ? '本地存储当前可用。刷新后勾选和口试自评仍在。' : '浏览器禁用了本地存储；本次勾选只在当前页面有效，请及时导出。'}导出文件不含任何个人信息，只有路线选择、勾选与自评。</p>
          <p class="dash-note">想要更硬的证据？把每条勾选对应的代码、命令、图表或视频链接放进你的项目 README，让面试官能独立核对。</p>
        </section>
      </div>
      <div class="finish">
        <div>
          <h3>不必先成为全才，再开始。</h3>
          <p>这套路线刻意把“先学完所有数学、再学控制、再学学习、最后碰机器人”的线性执念拆掉：每一关都先交付一个最小闭环，再补理论深度。你会在做 M04 时重新理解 M01 的梯度，在 M08 时回头重读 M02 的延迟。</p>
          <ul class="not-list">
            <li>不必先买人形机器人：仿真、桌面臂 SO-101 与公开数据足以走完前八关的大部分。</li>
            <li>不必同时装五个仿真器、刷遍所有基础模型：先熟一条主线栈，再用别的做对照。</li>
            <li>不必把每个基准刷到第一：一个有公平基线、消融和失败分析的改进，比虚高的分数更能证明你。</li>
            <li>也不主张纯仿真在所有岗位都能替代真机：偏部署、迁移和机器人学习时，真机证据很重要；没有就诚实留白，并补上可核验的替代证据。</li>
          </ul>
        </div>
        <div class="first-14">
          <h4>头 14 天：只交三件小东西</h4>
          <ol>
            <li><strong>第 1–3 天：</strong>建好 Python 环境，跑通 Gymnasium 的 Pendulum 随机策略循环，记录张量形状与回报。</li>
            <li><strong>第 4–7 天：</strong>完成 M01 的坐标变换测试与数值梯度检查；写成半页 README，让别人能重跑。</li>
            <li><strong>第 8–14 天：</strong>完成 M02 的 PID / LQR 对比，至少 20 组初值与一个延迟注入实验；把图交给同伴挑错。</li>
          </ol>
          <p style="margin-top:10px">做完后，回到 M01、M02 勾选证据。不要等“准备好了”再开始。</p>
        </div>
      </div>`;
  }

  // ---------- state mutations ----------
  function refreshAfterStateChange() {
    saveState();
    syncProgressUI();
    renderDashboard();
  }

  function resetAll() {
    state = freshState();
    saveState();
    renderRoute();
    renderMissions();
    renderViva();
    renderDashboard();
    toast('已清空本机进度');
  }

  function exportProgress() {
    const payload = { app: 'embodied-intelligence-roadmap', version: 1, exportedAt: new Date().toISOString(), state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'embodied-roadmap-progress.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('已生成进度文件');
  }

  function importProgress(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        state = sanitizeState(parsed);
        saveState();
        renderRoute();
        renderMissions();
        renderViva();
        renderDashboard();
        toast('已导入进度：只接受本页已知的任务与口试编号');
      } catch (error) {
        toast('导入失败：不是有效的进度文件');
      }
    };
    reader.onerror = () => toast('导入失败：文件无法读取');
    reader.readAsText(file);
  }

  // ---------- events ----------
  const routeApp = $('#route-app');
  const projectsApp = $('#projects-app');
  const vivaApp = $('#viva-app');
  const dashboard = $('#dashboard');

  routeApp.addEventListener('click', (event) => {
    const trackButton = event.target.closest('[data-track]');
    if (trackButton) {
      const next = trackButton.dataset.track;
      if (!trackIds.includes(next)) return;
      state.track = next;
      saveState();
      renderRoute();
      syncMissionFocus();
      toast(`已切换到 ${DATA.tracks[next].short} 方向`);
      return;
    }
    const hoursButton = event.target.closest('[data-hours]');
    if (hoursButton) {
      const next = Number(hoursButton.dataset.hours);
      if (!DATA.hoursOptions.includes(next)) return;
      state.hours = next;
      saveState();
      renderRoute();
      toast(`已按每周 ${next} 小时估算`);
    }
  });

  projectsApp.addEventListener('click', (event) => {
    const button = event.target.closest('[data-project-filter]');
    if (!button) return;
    projectFilter = button.dataset.projectFilter;
    syncProjectFilter();
  });

  vivaApp.addEventListener('click', (event) => {
    const randomButton = event.target.closest('[data-action="random-viva"]');
    if (randomButton) {
      randomViva();
      return;
    }
    const rateButton = event.target.closest('[data-viva-rate]');
    if (!rateButton) return;
    const id = rateButton.dataset.vivaRate;
    const rating = rateButton.dataset.rating;
    if (!validViva.has(id) || (rating !== 'ok' && rating !== 'stuck')) return;
    state.viva[id] = rating;
    saveState();
    syncVivaUI();
    toast(`${id} 已标记：${rating === 'ok' ? '能讲清' : '还卡住'}`);
  });

  dashboard.addEventListener('click', (event) => {
    const actionButton = event.target.closest('[data-action]');
    if (!actionButton) return;
    const action = actionButton.dataset.action;
    if (action === 'export') exportProgress();
    if (action === 'import') {
      const input = document.getElementById('import-file');
      if (input) input.click();
    }
    if (action === 'reset') {
      if (window.confirm('清空全部证据勾选、口试自评与路线选择？此操作不可撤销。')) resetAll();
    }
  });

  document.addEventListener('change', (event) => {
    const target = event.target;
    if (target && target.matches && target.matches('input[data-check]')) {
      const id = target.dataset.check;
      if (!validEvidence.has(id)) return;
      if (target.checked) state.checks[id] = true;
      else delete state.checks[id];
      saveState();
      syncProgressUI();
      renderDashboard();
      const mission = DATA.missions.find((m) => m.pass.some((p) => p.id === id));
      if (mission) toast(`${mission.id} · 已存证 ${countEvidence()} / ${totalEvidence}`);
      return;
    }
    if (target && target.id === 'import-file') {
      const file = target.files && target.files[0];
      importProgress(file);
      target.value = '';
    }
  });

  function openHashTarget() {
    if (!location.hash || !location.hash.startsWith('#mission-')) return;
    const target = document.getElementById(location.hash.slice(1));
    if (target && target.tagName === 'DETAILS') target.open = true;
  }
  window.addEventListener('hashchange', () => window.setTimeout(openHashTarget, 0));

  // ---------- boot ----------
  renderLayers();
  renderRoute();
  renderRoadmapStrip();
  renderMissions();
  renderProjects();
  renderFrontiers();
  renderViva();
  renderCareers();
  syncProgressUI();
  renderDashboard();
  window.setTimeout(openHashTarget, 0);

  if (!storageWorks) toast('浏览器禁用了本地存储：进度只在当前页面有效，请及时导出');
})();
