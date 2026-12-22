/* 댕댕트립 새 디자인 시안 · S01 홈, S05 댕댕 코스, 공유 코스 */
(() => {
  const A = window.App;
  const { P, WX, KIND, AREA, DISTRICTS, REVIEWS, PHOTO } = window.DD;
  const { $, $$, esc, josa, fmtDate, I } = A;
  const S = () => A.state;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const EXAMPLES = ['산책하고 점심 먹은 뒤 야외 테라스 카페에 가고 싶어요', '넓은 공원에서 오래 걷고 싶어요', '실내에서 쉴 수 있는 카페를 넣어 주세요'];
  const DATES = Array.from({ length: 7 }, (_, i) => A.addDays(A.TODAY, i));
  const DEFAULT = { date: '2026-12-26', start: '10:00', region: '서울 도봉구', radius: 3, tags: ['산책'], zone: 'any', stale: true, ask: '' };
  const newDraft = (v = {}) => {
    const d = { ...DEFAULT, ...v };
    return { ...d, title: `도봉구에서 보내는 ${A.dparts(d.date).w}요일` };
  };

  /* ───────── 입력 조각 ───────── */
  function dateSummary(d) {
    if (WX[d]?.demo) return `${fmtDate(d)}, 시연용 예보가 있어요.`;
    if (WX[d]) return `${fmtDate(d)}, 기상청 단기예보가 있어요.`;
    return `${josa(fmtDate(d), '은')} 예보 범위 밖이라 날씨 없이 추천해요.`;
  }
  function dateChips(name, selected) {
    return `<div class="dates">${DATES.map((d) => {
      const p = A.dparts(d);
      return `<label class="date-chip"><input type="radio" name="${name}" value="${d}" aria-label="${fmtDate(d)}"${d === selected ? ' checked' : ''}><span class="date-chip__top">${d === A.TODAY ? '오늘' : p.w}</span><span class="date-chip__day num">${p.d}</span></label>`;
    }).join('')}<label class="date-other"><span class="hint">다른 날</span><input type="date" name="${name}-other" min="${A.TODAY}" value="${DATES.includes(selected) ? '' : selected}" aria-label="다른 날짜 고르기"></label></div>
    <p class="date-summary" data-date-summary>${dateSummary(selected)}</p>`;
  }
  function regionOptions(selected) {
    return Object.entries(DISTRICTS)
      .map(([sido, list]) => `<optgroup label="${sido}"><option value="${sido}"${selected === sido ? ' selected' : ''}>${sido} 전체</option>${list
        .map((gu) => `<option${`${sido} ${gu}` === selected ? ' selected' : ''}>${sido} ${gu}</option>`)
        .join('')}</optgroup>`)
      .join('');
  }
  const seg = (name, opts, value) =>
    `<div class="seg">${opts.map(([v, l]) => `<label class="seg__opt"><input type="radio" name="${name}" value="${v}"${String(v) === String(value) ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>`;

  /** 조건 입력. S01과 S05가 함께 쓴다. */
  function plannerHTML(v, { ask = true, dates = true, submit = 'AI 일정 추천받기', id = 'planner' } = {}) {
    return `<form class="planner" id="${id}" novalidate>
      ${ask ? `<div class="planner__ask">
        <label class="field__label" for="${id}-ask">원하는 하루를 적어 주세요</label>
        <div class="ask"><input class="ask__input" id="${id}-ask" name="ask" maxlength="200" autocomplete="off" value="${esc(v.ask)}" placeholder="예: 산책하고 점심 먹은 뒤 카페에서 쉬고 싶어요">
          <button class="ask__send" type="submit" aria-label="요청 보내고 추천받기"${v.ask ? '' : ' aria-disabled="true"'}>${I.arrowUp}</button></div>
        <div class="examples"><span class="examples__label">예시</span>${EXAMPLES.map((e) => `<button type="button" class="example" aria-pressed="${e === v.ask}">${e}</button>`).join('')}</div>
      </div>` : ''}
      <div class="planner__body">
        ${dates ? `<fieldset><legend class="legend">언제 떠나볼까요?</legend>${dateChips('pdate', v.date)}</fieldset>` : ''}
        <div class="planner__row">
          <div class="field"><label class="field__label" for="${id}-region">지역</label><select class="select" id="${id}-region" name="region">${regionOptions(v.region)}</select></div>
          <div class="field"><label class="field__label" for="${id}-start">출발 시각</label><input class="input" type="time" id="${id}-start" name="start" value="${v.start}" step="1800"></div>
          <fieldset><legend class="legend">반경</legend>${seg('radius', [1, 2, 3, 5].map((r) => [r, r + 'km']), v.radius)}</fieldset>
        </div>
        <div class="planner__row planner__row--two">
          <fieldset><legend class="legend">선호 활동<span class="legend__aside">여러 개 고를 수 있어요</span></legend>
            <div class="chips">${['산책', '자연', '문화'].map((t) => `<label class="chip"><input type="checkbox" name="tag" value="${t}"${v.tags.includes(t) ? ' checked' : ''}><span>${A.svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', { size: 14, sw: 2.6, cls: 'chip__tick' })}${t}</span></label>`).join('')}</div></fieldset>
          <fieldset><legend class="legend">이용 구역</legend>${seg('zone', [['any', '모두'], ['indoor', '실내'], ['outdoor', '야외']], v.zone)}</fieldset>
        </div>
        <label class="check"><input type="checkbox" name="stale"${v.stale ? ' checked' : ''}><span>오래된 자료도 포함<small>작성한 지 2년이 넘은 동반 규정도 후보에 넣어요. 방문 전에 꼭 확인해 주세요.</small></span></label>
        <div class="planner__foot">
          <p class="hint">강아지를 등록하지 않아도 추천받을 수 있어요.</p>
          <button class="btn btn--primary btn--lg" type="submit" data-generate>${submit}</button>
        </div>
      </div>
    </form>`;
  }
  function readPlanner(form, base) {
    const fd = new FormData(form);
    return {
      ...base,
      ask: fd.has('ask') ? String(fd.get('ask')).trim() : base.ask,
      date: fd.get('pdate-other') || fd.get('pdate') || base.date,
      region: fd.get('region') || base.region,
      start: fd.get('start') || base.start,
      radius: Number(fd.get('radius') || base.radius),
      tags: fd.getAll('tag'),
      zone: fd.get('zone') || base.zone,
      stale: fd.get('stale') === 'on',
    };
  }
  /** 날짜 칩·예시·요청 칸의 공통 동작 */
  function wirePlanner(form, onChange) {
    form.addEventListener('click', (e) => {
      const ex = e.target.closest('.example');
      if (!ex) return;
      const input = $('[name="ask"]', form);
      input.value = ex.textContent;
      $$('.example', form).forEach((b) => b.setAttribute('aria-pressed', String(b === ex)));
      $('.ask__send', form).removeAttribute('aria-disabled');
      input.focus();
    });
    form.addEventListener('input', (e) => {
      if (e.target.name === 'ask') {
        $('.ask__send', form).toggleAttribute('aria-disabled', !e.target.value.trim());
        if ($('.ask__send', form).hasAttribute('aria-disabled')) $('.ask__send', form).setAttribute('aria-disabled', 'true');
        $$('.example', form).forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === e.target.value)));
      }
    });
    form.addEventListener('change', (e) => {
      if (e.target.name === 'pdate-other' && e.target.value) $$('[name="pdate"]', form).forEach((r) => (r.checked = false));
      if (e.target.name === 'pdate') $('[name="pdate-other"]', form).value = '';
      const d = $('[name="pdate-other"]', form)?.value || $('[name="pdate"]:checked', form)?.value;
      if (d && $('[data-date-summary]', form)) $('[data-date-summary]', form).textContent = dateSummary(d);
      onChange?.(readPlanner(form, DEFAULT));
    });
  }

  /* ───────── 하루 예보 시트 (S01) ───────── */
  function daysheetHTML(v, placeLabel) {
    const slots = A.slotsFor(v.date, false);
    const times = A.timesOf(v.start);
    const head = `<h2 class="daysheet__date" id="ds-title">${fmtDate(v.date)}</h2><p class="daysheet__place">${esc(placeLabel)} 기준 시간대별 예보</p>`;
    if (!slots)
      return `${head}<p class="daysheet__note" style="margin-top:16px">방문일이 단기예보 범위를 벗어났어요. 날씨 점수 없이 추천해요.</p><p class="daysheet__src">기상청 단기예보는 오늘부터 사흘 뒤까지 나와요.</p>`;
    const wet = slots.map((s, i) => (A.isWet(s) ? i : -1)).filter((i) => i >= 0);
    return `${head}<ol class="daysheet__rows">${slots
      .map(
        (s, i) => `<li class="dsrow${A.isWet(s) ? ' dsrow--wet' : ''}"><span class="dsrow__time num">${times[i]}</span><span class="dsrow__kind">${['여행지', '식당', '카페'][i]}</span>
        <span class="dsrow__wx">${A.WX_ICON[s.sky]}${s.cond} <b class="num">${s.tmp}℃</b></span>
        <span class="dsrow__pop"><span class="num">강수 ${s.pop}%</span><span class="popbar"><i style="width:${s.pop}%"></i></span></span></li>`,
      )
      .join('')}</ol>
      <p class="daysheet__note">${wet.length ? `${wet.map((i) => times[i]).join(', ')} ${A.wetLabel(slots[wet[0]])} 예보예요. 이 시각에는 실내 동반 장소를 우선해요.` : '세 시각 모두 비·눈 예보가 없고 영하로 내려가지 않아요.'}</p>
      <p class="daysheet__src">${WX[v.date].demo ? '시연용 예보예요. 실제 기상청 발표가 아니에요.' : `기상청 단기예보, ${WX[v.date].issued}`}</p>`;
  }

  /* ───────── 예보 패널과 비 예보 안내 (S05) ───────── */
  function cafeAdvice(c) {
    const slots = A.slotsFor(c.date, c.rain);
    const idx = c.items.findIndex((it) => it.kind === 'cafe');
    if (!slots || idx < 0) return null;
    const p = P[c.items[idx].place];
    const s = slots[idx];
    if (!A.isWet(s) || ['indoor', 'both'].includes(p.area)) return null;
    return { idx, p, s, time: A.timesOf(c.start)[idx] };
  }
  function adviceHTML(c, mode) {
    const a = cafeAdvice(c);
    if (!a) return `<p class="hint" style="margin-top:10px">예보가 바뀌어도 직접 교체하기 전까지 일정은 유지돼요.</p>`;
    const what = a.s.pop >= 60 ? `강수확률 ${a.s.pop}%` : `기온 ${a.s.tmp}℃`;
    const zone = a.p.area === 'outdoor' ? '자료에서 확인한 동반 구역은 야외예요.' : '이 카페의 실내 동반 여부는 확인되지 않았어요.';
    const actions =
      mode === 'saved'
        ? `<div class="advice__actions"><button type="button" class="btn btn--primary btn--sm" data-indoor>실내 카페 찾기</button><button type="button" class="btn btn--secondary btn--sm" data-prefill>AI 요청문 채우기</button></div>`
        : `<p class="hint" style="margin-top:4px">코스를 저장하면 이 카페만 실내로 바꿀 수 있어요.</p>`;
    return `<div class="advice__box">${I.umbrella}<p class="advice__text"><strong>${a.time} ${esc(a.p.name)}</strong> ${what} 예보예요. ${zone}</p>${actions}</div>`;
  }
  function summaryHTML(c) {
    const slots = A.slotsFor(c.date, c.rain);
    if (!slots) return '방문일이 단기예보 범위를 벗어났어요. 날씨 점수 없이 추천했어요.';
    const times = A.timesOf(c.start);
    const wet = slots.map((s, i) => (A.isWet(s) ? i : -1)).filter((i) => i >= 0);
    const tmps = slots.map((s) => s.tmp);
    const lo = Math.min(...tmps);
    const hi = Math.max(...tmps);
    const line = wet.length
      ? `<strong>${wet.map((i) => times[i]).join(', ')} ${A.wetLabel(slots[wet[0]])} 예보</strong>예요. 이 시각에는 실내 동반 장소를 우선해요.`
      : '방문 시각에 비·눈 예보가 없고 영하로 내려가지 않아요.';
    return `${line}<br><span class="num">기온 ${lo === hi ? lo : `${lo}~${hi}`}℃, 강수확률 최고 ${Math.max(...slots.map((s) => s.pop))}%</span>`;
  }
  function forecastHTML(c, mode) {
    const slots = A.slotsFor(c.date, c.rain);
    const demo = WX[c.date]?.demo;
    const wet = slots?.some(A.isWet);
    const src = !slots ? '단기예보 범위 밖' : `${demo ? '시연용 예보' : '기상청 단기예보'}, ${A.issuedOf(c.date, c.rain)}`;
    return `<section class="forecast${wet ? ' forecast--wet' : ''}" aria-label="예보와 일정 변경" data-forecast>
      <div class="forecast__head"><h2 class="forecast__title">시간대별 예보</h2><span class="forecast__src" data-issued>${src}</span></div>
      <p class="forecast__summary" data-summary>${summaryHTML(c)}</p>
      ${demo && mode !== 'shared' ? `<div class="advice__actions" style="margin-top:12px">
        <button type="button" class="btn btn--secondary btn--sm btn--demo" data-demo-rain>${c.rain ? '시연용: 맑음으로 되돌리기' : '시연용: 오후 비 예보로 바꾸기'}</button>
        <button type="button" class="btn btn--quiet btn--sm" data-refresh>${I.refresh}예보 새로고침</button></div>` : ''}
      ${mode === 'shared' ? '' : `<div class="advice" data-advice>${adviceHTML(c, mode)}</div>`}
      ${mode === 'saved' ? `<form class="ai-edit" data-ai-form novalidate>
        <label class="field__label" for="ai-msg">AI로 한 곳 바꾸기</label>
        <div class="ai-edit__row"><input class="input" id="ai-msg" maxlength="200" autocomplete="off" placeholder="공원과 식당은 그대로 두고 카페만 실내로 바꿔 줘">
          <button class="btn btn--primary" type="submit" data-ai-submit>한 곳 바꾸기</button></div>
        <div class="ai-edit__foot"><span class="hint">한 번에 한 장소만 바꿔요. 나머지 일정은 그대로예요.</span><span class="hint num" data-ai-left>오늘 남은 횟수 ${c.aiLeft}회</span></div>
        <p class="ai-status" data-ai-status></p>
      </form>` : ''}
    </section>`;
  }
  const sourceNote = (c) =>
    `<p class="source-note"><span class="source-note__label">${c.source === 'llm' ? 'AI 추천' : '점수순 추천'}</span><span>${esc(c.reason)}</span></p>`;
  const courseMeta = (c) =>
    `<p class="course-meta" style="margin-top:8px"><strong>${fmtDate(c.date)}</strong><span>${c.region}</span><span>반경 ${c.radius}km</span><span class="num">${c.start} 출발</span></p>`;

  /* ───────── 날씨 전환 · 교체 · 되돌리기 ───────── */
  function toggleRain(root, key, mode) {
    const before = A.courseOf(key);
    const old = A.slotsFor(before.date, before.rain);
    A.patchCourse(key, (o) => (o.rain = !before.rain));
    const c = A.courseOf(key);
    const slots = A.slotsFor(c.date, c.rain);
    const times = A.timesOf(c.start);
    let changed = '';
    slots.forEach((s, i) => {
      if (JSON.stringify(s) === JSON.stringify(old[i])) return;
      const cell = $(`[data-stop="${i}"] [data-wx]`, root);
      cell.innerHTML = A.wxCell(s);
      $('.wx__icon', cell).classList.add('icon-swap');
      changed = `${times[i]} 예보가 ${josa(s.cond, '로')} 바뀌었어요.`;
      const det = $(`[data-stop="${i}"] .score`, root);
      if (det) det.outerHTML = A.scoreDetails(c, i, mode === 'saved');
    });
    $('[data-issued]', root).textContent = `시연용 예보, ${A.issuedOf(c.date, c.rain)}`;
    $('[data-summary]', root).innerHTML = summaryHTML(c);
    $('[data-forecast]', root).classList.toggle('forecast--wet', slots.some(A.isWet));
    $('[data-advice]', root).innerHTML = adviceHTML(c, mode);
    $('[data-demo-rain]', root).textContent = c.rain ? '시연용: 맑음으로 되돌리기' : '시연용: 오후 비 예보로 바꾸기';
    A.announce(`${changed} ${cafeAdvice(c) ? '카페를 실내로 바꿀지 확인해 주세요.' : '일정은 그대로예요.'}`);
  }

  async function crossfade(box, html) {
    if (A.reduced()) {
      box.innerHTML = html;
      return;
    }
    box.style.height = box.offsetHeight + 'px';
    box.style.overflow = 'hidden';
    box.classList.add('is-hidden');
    await wait(170);
    box.innerHTML = html;
    const h = box.scrollHeight;
    box.style.transition = 'height var(--dur-3) var(--ease-out), opacity var(--dur-3) var(--ease-out)';
    requestAnimationFrame(() => {
      box.style.height = h + 'px';
      box.classList.remove('is-hidden');
    });
    await wait(420);
    box.removeAttribute('style');
  }

  /** 한 칸이 바뀐 뒤 시간표·지도·준비물을 함께 고친다. */
  async function refreshStop(root, key, idx, changed, prevPlace) {
    const c = A.courseOf(key);
    const stop = $(`[data-stop="${idx}"]`, root);
    $('[data-alts]', stop).innerHTML = '';
    $(`[data-alts-open="${idx}"]`, root)?.setAttribute('aria-expanded', 'false');
    await crossfade($('[data-content]', stop), A.stopContent(c, idx));
    stop.classList.remove('is-changed');
    void stop.offsetWidth;
    stop.classList.toggle('is-changed', changed);
    const st = $('[data-state]', stop);
    st.className = 'stop__state' + (changed ? ' stop__state--changed' : '');
    st.innerHTML = changed ? `${I.swap}변경됨` : '';
    const det = $('.score', stop);
    if (det) det.outerHTML = A.scoreDetails(c, idx, true);
    [idx, idx + 1].forEach((i) => {
      const el = $(`[data-leg="${i}"]`, root);
      if (el && c.items[i]) el.textContent = `직선 ${A.km(A.dist(P[c.items[i - 1].place], P[c.items[i].place]))}`;
    });
    const svg = $('[data-course-map] svg', root);
    if (svg) window.DDMap.moveStop(svg, A.coursePoints(c), c.items[idx].order);
    const row = $(`[data-supply="${c.items[idx].order}"]`, root);
    let supplyNote = '';
    if (row) {
      row.outerHTML = A.supplyRow(A.supplyGroups(c)[idx]);
      $(`[data-supply="${c.items[idx].order}"]`, root).classList.add('is-updated');
      const itemsAt = (course) => {
        const g = A.supplyGroups(course)[idx];
        return new Set([...g.rules, ...g.tips]);
      };
      const now = itemsAt(c);
      const before = itemsAt({ ...c, items: c.items.map((it, i) => (i === idx ? { ...it, place: prevPlace } : it)) });
      const count = [...now].filter((t) => !before.has(t)).length + [...before].filter((t) => !now.has(t)).length;
      supplyNote = count ? ` 준비물이 ${count}가지 바뀌었어요.` : ' 준비물은 그대로예요.';
    }
    const adv = $('[data-advice]', root);
    if (adv) adv.innerHTML = adviceHTML(c, 'saved');
    const ub = $(`[data-undo="${idx}"]`, root);
    if (ub) ub.hidden = !c.items[idx].prev;
    return supplyNote;
  }

  async function applySwap(root, key, idx, newId, why) {
    const before = A.courseOf(key);
    const prevId = before.items[idx].place;
    A.setItem(key, idx, { place: newId, prev: prevId, why });
    const note = await refreshStop(root, key, idx, true, prevId);
    $(`[data-undo="${idx}"]`, root).focus();
    A.announce(`${josa(P[prevId].name, '을')} ${josa(P[newId].name, '로')} 바꿨어요.${note}`);
  }

  function setPending(root, idx, text) {
    const stop = $(`[data-stop="${idx}"]`, root);
    stop.classList.add('is-pending');
    const t = setTimeout(() => ($('[data-wait]', stop).innerHTML = `<span class="shimmer">${esc(text)}</span>`), 400);
    return () => {
      clearTimeout(t);
      stop.classList.remove('is-pending');
      $('[data-wait]', stop).innerHTML = '';
    };
  }

  async function undo(root, key, idx) {
    const it = A.courseOf(key).items[idx];
    if (!it.prev) return;
    const done = setPending(root, idx, '이전 장소를 다시 확인하고 있어요.');
    A.announce('이전 장소를 다시 확인하고 있어요.');
    await A.sleep(900);
    done();
    A.setItem(key, idx, { place: it.prev, prev: null, why: '' });
    const note = await refreshStop(root, key, idx, false, it.place);
    $(`[data-alts-open="${idx}"]`, root)?.focus();
    A.announce(`${josa(P[it.prev].name, '로')} 되돌렸어요.${note}`);
  }

  const STEPS = [1, 2, 3, 5];
  const wider = (r) => STEPS.find((s) => s > r) || null;
  function emptyText(c, idx, zone, radius) {
    const cond = zone === 'any' ? '조건에 맞는 다른' : `${AREA[zone]} 동반이 확인된`;
    return `반경 ${radius}km 안에 ${cond} ${josa(KIND[c.items[idx].kind], '이')} 없어요. 기존 일정은 그대로예요. ${wider(radius) ? '반경을 넓혀 보세요.' : zone !== 'any' ? '구역 조건을 바꿔 보세요.' : '다른 여행지를 기준으로 코스를 새로 만들어 보세요.'}`;
  }
  function altsHTML(c, idx, zone, radius) {
    const cur = P[c.items[idx].place];
    const list = A.alternatives(c, idx, zone, radius);
    const more = wider(radius);
    return `<div class="alts" tabindex="-1" role="group" aria-label="${esc(cur.name)} 대안" data-alts-panel data-idx="${idx}" data-zone="${zone}" data-radius="${radius}">
      <div class="alts__head"><h4 class="h3">같은 종류 다른 곳</h4>
        <label class="inline-field">동반 구역<select class="select select--sm" data-alt-zone>${['any', 'indoor', 'outdoor'].map((z) => `<option value="${z}"${z === zone ? ' selected' : ''}>${AREA[z]}</option>`).join('')}</select></label></div>
      ${list.length
        ? `<ul>${list.map((x) => `<li class="alt"><div><p class="alt__name">${esc(x.p.name)}${A.badge(x.p.status)}${A.flagsHTML(x.p)}</p><p class="alt__reason">${A.zoneHTML(x.p)}${esc(A.reasonText(x.p))}</p><p class="alt__meta num">기준지에서 ${A.km(x.d)}, ${x.score}점</p></div>
            <button type="button" class="btn btn--primary btn--sm" data-pick="${x.p.id}" aria-label="${esc(josa(x.p.name, '로'))} 교체">이곳으로 교체</button></li>`).join('')}</ul>
           ${radius > c.radius ? `<p class="hint">선택하면 코스 반경도 ${radius}km로 넓어져요. 되돌리기는 장소만 복원해요.</p>` : ''}`
        : `<p class="alts__empty">${emptyText(c, idx, zone, radius)}</p>${more ? `<button type="button" class="btn btn--secondary btn--sm alts__more" data-wider="${more}">반경 ${more}km까지 더 찾기</button>` : ''}`}
      <div style="margin-top:10px"><button type="button" class="btn btn--quiet btn--sm" data-alts-close>닫기</button></div>
    </div>`;
  }
  function openAlts(root, key, idx, zone = 'any', radius) {
    const c = A.courseOf(key);
    $$('[data-alts]', root).forEach((el) => (el.innerHTML = ''));
    $$('[data-alts-open]', root).forEach((b) => b.setAttribute('aria-expanded', 'false'));
    const host = $(`[data-stop="${idx}"] [data-alts]`, root);
    host.innerHTML = altsHTML(c, idx, zone, radius ?? c.radius);
    $(`[data-alts-open="${idx}"]`, root).setAttribute('aria-expanded', 'true');
    $('[data-alts-panel]', host).focus();
  }

  function explain(c, idx, np, zone) {
    const time = A.timesOf(c.start)[idx];
    const slot = A.slotsFor(c.date, c.rain)?.[idx];
    const fixed = c.items.filter((_, i) => i !== idx).map((it) => P[it.place].name);
    const keep = fixed.length === 2 ? `${josa(fixed[0], '와')} ${josa(fixed[1], '은')} 그대로예요.` : `${josa(fixed[0], '은')} 그대로예요.`;
    const head =
      zone === 'indoor' && A.isWet(slot)
        ? `${Number(time.slice(0, 2))}시에 ${A.wetLabel(slot)} 예보가 있어 실내 동반이 확인된 ${josa(np.name, '로')} 바꿨어요.`
        : zone === 'indoor'
          ? `실내 동반이 확인된 ${josa(np.name, '로')} 바꿨어요.`
          : `요청에 맞는 ${josa(np.name, '로')} 바꿨어요.`;
    return `${head} ${keep}`;
  }

  async function aiEdit(root, key) {
    const form = $('[data-ai-form]', root);
    const input = $('#ai-msg', root);
    const status = $('[data-ai-status]', root);
    if (form.dataset.busy) return;
    const text = input.value.trim();
    const c = A.courseOf(key);
    status.className = 'ai-status';
    if (!text) {
      status.textContent = '바꾸고 싶은 장소와 이유를 적어 주세요.';
      input.focus();
      return;
    }
    if (c.aiLeft <= 0) {
      status.textContent = '오늘은 다른 곳 보기에서 직접 골라 주세요.';
      return;
    }
    const find = (kind) => c.items.findIndex((it) => it.kind === kind);
    const idx = /카페/.test(text) ? find('cafe') : /식당|점심|밥/.test(text) ? find('restaurant') : /공원|산책|여행지/.test(text) && !/그대로/.test(text) ? 0 : -1;
    if (idx >= 0 && c.items[idx].prev) {
      status.textContent = '이미 바꾼 칸이에요. 되돌리기로 이전 장소를 복원한 뒤 다시 요청해 주세요.';
      return;
    }
    const zone = /실내/.test(text) ? 'indoor' : /야외|테라스/.test(text) ? 'outdoor' : 'any';
    form.dataset.busy = '1';
    $('[data-ai-submit]', form).setAttribute('aria-disabled', 'true');
    c.items.forEach((_, i) => {
      if (i === idx) return;
      $(`[data-stop="${i}"] [data-state]`, root).innerHTML = `${I.lock}그대로 둬요`;
    });
    const kindName = idx >= 0 ? KIND[c.items[idx].kind] : '';
    const done =
      idx >= 0
        ? setPending(root, idx, `${zone === 'indoor' ? '실내 동반이 확인된' : '조건에 맞는'} ${josa(kindName, '을')} 찾고 있어요.`)
        : (() => {
            const t = setTimeout(() => (status.innerHTML = '<span class="shimmer">요청을 해석하고 있어요.</span>'), 400);
            return () => clearTimeout(t);
          })();
    A.announce('요청에 맞는 대안을 찾고 있어요.');
    await A.sleep(1700);
    done();
    $$('[data-state]', root).forEach((el) => {
      if (!el.classList.contains('stop__state--changed')) el.innerHTML = '';
    });
    delete form.dataset.busy;
    $('[data-ai-submit]', form).removeAttribute('aria-disabled');
    if (idx < 0) {
      status.textContent = '요청을 이해하지 못했어요. 바꾸려는 장소의 ‘다른 곳 보기’에서 직접 고를 수 있어요.';
      A.announce(status.textContent);
      return;
    }
    const best = A.alternatives(c, idx, zone)[0];
    if (!best) {
      status.textContent = emptyText(c, idx, zone, c.radius);
      A.announce(status.textContent);
      return;
    }
    A.patchCourse(key, (o) => (o.aiLeft = c.aiLeft - 1));
    $('[data-ai-left]', root).textContent = `오늘 남은 횟수 ${c.aiLeft - 1}회`;
    status.textContent = '';
    await applySwap(root, key, idx, best.p.id, explain(c, idx, best.p, zone));
  }

  /** S05 편집 동작 (저장한 코스) */
  function wireEditing(root, key) {
    root.addEventListener('click', async (e) => {
      const t = e.target;
      if (t.closest('[data-demo-rain]')) return toggleRain(root, key, 'saved');
      if (t.closest('[data-refresh]')) {
        A.announce('예보를 확인하고 있어요.');
        await A.sleep(600);
        return A.announce('바뀐 예보가 없어요.');
      }
      if (t.closest('[data-prefill]')) {
        const input = $('#ai-msg', root);
        input.value ||= '공원과 식당은 그대로 두고 카페만 실내로 바꿔 줘.';
        input.focus();
        return;
      }
      if (t.closest('[data-indoor]')) return openAlts(root, key, A.courseOf(key).items.findIndex((i) => i.kind === 'cafe'), 'indoor');
      const open = t.closest('[data-alts-open]');
      if (open) {
        const idx = Number(open.dataset.altsOpen);
        if (open.getAttribute('aria-expanded') === 'true') {
          $(`[data-stop="${idx}"] [data-alts]`, root).innerHTML = '';
          return open.setAttribute('aria-expanded', 'false');
        }
        return openAlts(root, key, idx);
      }
      if (t.closest('[data-alts-close]')) {
        const idx = Number(t.closest('[data-alts-panel]').dataset.idx);
        $(`[data-stop="${idx}"] [data-alts]`, root).innerHTML = '';
        $(`[data-alts-open="${idx}"]`, root).setAttribute('aria-expanded', 'false');
        return $(`[data-alts-open="${idx}"]`, root).focus();
      }
      const more = t.closest('[data-wider]');
      if (more) {
        const panel = more.closest('[data-alts-panel]');
        panel.classList.add('is-refreshing');
        panel.setAttribute('aria-busy', 'true');
        await A.sleep(600);
        return openAlts(root, key, Number(panel.dataset.idx), panel.dataset.zone, Number(more.dataset.wider));
      }
      const pick = t.closest('[data-pick]');
      if (pick) {
        const panel = pick.closest('[data-alts-panel]');
        const idx = Number(panel.dataset.idx);
        const c = A.courseOf(key);
        const np = P[pick.dataset.pick];
        const done = setPending(root, idx, '선택한 장소의 방문 조건을 확인하고 있어요.');
        panel.classList.add('is-refreshing');
        await A.sleep(800);
        done();
        if (Number(panel.dataset.radius) > c.radius) A.patchCourse(key, (o) => (o.radius = Number(panel.dataset.radius)));
        return applySwap(root, key, idx, np.id, `${P[c.items[idx].place].name}에서 방문 조건에 맞는 ${josa(np.name, '로')} 바꿨어요.`);
      }
      const ub = t.closest('[data-undo]');
      if (ub) return undo(root, key, Number(ub.dataset.undo));
    });
    root.addEventListener('change', (e) => {
      if (!e.target.matches('[data-alt-zone]')) return;
      const panel = e.target.closest('[data-alts-panel]');
      openAlts(root, key, Number(panel.dataset.idx), e.target.value, Number(panel.dataset.radius));
      $('[data-alt-zone]', root).focus();
    });
    root.addEventListener('submit', (e) => {
      if (!e.target.matches('[data-ai-form]')) return;
      e.preventDefault();
      aiEdit(root, key);
    });
  }

  /* ───────── S01 홈 ───────── */
  function picksHTML() {
    return [213, 386, 442]
      .map((id) => {
        const p = P[id];
        const size = (p.policy.match(/입장 가능 크기: (.+)/) || [])[1];
        const sizeText = size === '모두 가능' ? '크기 제한이 없어요' : `${size}견만 들어갈 수 있어요`;
        const need = p.supplies.length ? ` ${josa(p.supplies.join(', '), '을')} 챙겨 주세요.` : '';
        return `<article class="pick">
          <p class="pick__meta"><span>${KIND[p.kind]}, ${p.gu}</span>${A.badge(p.status)}</p>
          <h3 class="pick__name"><a href="#/places/${p.id}">${esc(p.name)}</a></h3>
          <p class="pick__body">${p.hours} 열려 있고, ${sizeText}.${need}</p>
          <p class="pick__src">${A.srcText(p)}</p>
          ${id === 213 ? `<a class="btn btn--secondary btn--sm" href="#/courses/new?draft=1">이 여행지에서 코스 시작</a>` : `<a class="btn btn--quiet btn--sm" href="#/places/${p.id}">규정 보기</a>`}
        </article>`;
      })
      .join('');
  }
  function quotesHTML() {
    return REVIEWS.slice(0, 3)
      .map((r) => {
        const p = P[r.place];
        return `<article class="quote">
          <a class="quote__photo" href="#/reviews/${r.id}" aria-label="${esc(p.name)} 후기 보기"><img src="${PHOTO[r.place].thumb}" alt="" loading="lazy">${A.credit(r.place)}</a>
          <div class="quote__head"><h3 class="quote__place">${esc(p.name)}</h3>${A.stars(r.rating)}</div>
          <p class="quote__text">${esc(r.text)}</p>
          <p class="quote__by"><span>${esc(r.author)}</span>${r.dogs.map(A.dogPill).join('')}</p>
        </article>`;
      })
      .join('');
  }
  function resultHTML(c) {
    return `<div class="result__head">
        <div><h2 class="h1" id="result-title" tabindex="-1">${esc(c.title)}</h2>${courseMeta(c)}</div>
        <a class="btn btn--primary" href="#/courses/new">자세히 보고 저장하기</a>
      </div>
      ${sourceNote(c)}
      <div class="split"><div>${A.stopsHTML(c, 'home')}</div><div class="side">${A.courseMap(c)}</div></div>`;
  }

  A.screens.home = () => {
    const st = S();
    const v = st.draft ? { ...DEFAULT, ...st.draft } : DEFAULT;
    const who = st.loggedIn && st.dogs.length ? st.dogs.map((d) => d.name).join(', ') : '댕댕이';
    const shown = !!st.draft?.shown;
    return {
      title: '홈',
      html: `<section aria-labelledby="hero-title">
          <h1 class="display hero__title" id="hero-title">오늘 ${esc(josa(who, '와'))} 함께 어디로 떠나볼까요?</h1>
          <p class="lead">동반 구역과 방문 시각을 확인한 실제 장소로 산책, 점심, 카페까지 하루 일정을 짜 드려요.</p>
          <div class="hero__grid">
            ${plannerHTML(v)}
            <aside class="daysheet" aria-labelledby="ds-title" data-daysheet>${daysheetHTML(v, shown ? '발바닥공원' : v.region)}</aside>
          </div>
        </section>
        <section class="result" id="result" aria-labelledby="result-title"${shown ? '' : ' hidden'}>${shown ? resultHTML(A.courseOf('draft')) : ''}</section>
        <section class="section" aria-labelledby="picks-title">
          <div class="section-head"><h2 class="h2" id="picks-title">이번 주 추천 여행지</h2><span class="hint">${esc(v.region)} 근처, 동반 규정이 있는 곳</span></div>
          <div class="picks">${picksHTML()}</div>
        </section>
        <section class="section" aria-labelledby="quotes-title">
          <div class="section-head"><h2 class="h2" id="quotes-title">최근 방문 후기</h2><a class="text-link" href="#/reviews">후기 모두 보기</a></div>
          <div class="quotes">${quotesHTML()}</div>
        </section>`,
      mount(root) {
        const form = $('#planner', root);
        A.wirePins(root);
        wirePlanner(form, (nv) => ($('[data-daysheet]', root).innerHTML = daysheetHTML(nv, nv.region)));
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (e.submitter?.matches('.ask__send[aria-disabled="true"]')) return $('[name="ask"]', form).focus();
          const btn = $('[data-generate]', form);
          if (btn.getAttribute('aria-busy') === 'true') return;
          const nv = readPlanner(form, DEFAULT);
          S().draft = { ...newDraft(nv), shown: false };
          A.persist();
          btn.setAttribute('aria-busy', 'true');
          btn.textContent = '추천을 찾고 있어요';
          const result = $('#result', root);
          const t = setTimeout(() => {
            result.hidden = false;
            result.innerHTML = `<div class="result__head"><div><h2 class="h1" id="result-title">추천 일정을 만들고 있어요</h2><p class="course-meta" style="margin-top:8px">${fmtDate(nv.date)} 조건으로 실제 장소를 찾는 중이에요.</p></div></div>
              <div class="split"><div>${A.skeletonRoute(nv.start)}</div><div class="side"><span class="skel" style="aspect-ratio:1.24;border-radius:16px"></span></div></div>`;
          }, 400);
          A.announce('추천 일정을 찾고 있어요.');
          await A.sleep(1600);
          clearTimeout(t);
          S().draft.shown = true;
          A.persist();
          const c = A.courseOf('draft');
          result.hidden = false;
          result.innerHTML = resultHTML(c);
          result.firstElementChild.parentElement.classList.add('fade-in');
          $('[data-daysheet]', root).innerHTML = daysheetHTML(nv, '발바닥공원');
          btn.removeAttribute('aria-busy');
          btn.textContent = 'AI 일정 추천받기';
          $('#result-title', root).focus({ preventScroll: true });
          result.scrollIntoView({ behavior: A.reduced() ? 'auto' : 'smooth', block: 'start' });
          A.announce(`추천 일정을 만들었어요. ${c.items.map((it) => P[it.place].name).join(', ')} 순서예요.`);
        });
      },
    };
  };

  /* ───────── S05 댕댕 코스 · 새 코스 ───────── */
  let refocus = null;
  A.screens.courseNew = ({ q }) => {
    const st = S();
    if (q.get('fresh')) st.draft = null;
    if (q.get('draft') && !st.draft) st.draft = { ...newDraft(), shown: true };
    A.persist();
    if (!st.draft) {
      return {
        title: '댕댕 코스',
        html: `<div class="page-head"><div><h1 class="h1">댕댕 코스</h1><p class="lead">조건을 정하면 동반 구역과 방문 시각을 확인한 실제 장소로 하루 일정을 짜 드려요. 로그인하지 않아도 미리 볼 수 있어요.</p></div></div>
          <div class="split"><div data-left>${plannerHTML(DEFAULT, { id: 'cplanner' })}</div>
            <div class="side sticky"><div class="map">${window.DDMap.course({ points: [], bounds: A.courseOf(12).bounds, label: '서울 도봉구 지도' })}<p class="map__empty">조건을 정하고 추천받으면 순서 지도가 여기에 그려져요.</p></div></div></div>`,
        mount(root) {
          const form = $('#cplanner', root);
          wirePlanner(form);
          form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const nv = readPlanner(form, DEFAULT);
            S().draft = { ...newDraft(nv), shown: true };
            A.persist();
            $('[data-generate]', form).setAttribute('aria-busy', 'true');
            $('[data-generate]', form).textContent = '추천을 찾고 있어요';
            const t = setTimeout(() => ($('[data-left]', root).innerHTML = `<h2 class="h2">추천 일정을 만들고 있어요</h2>${A.skeletonRoute(nv.start)}`), 400);
            A.announce('추천 일정을 찾고 있어요.');
            await A.sleep(1500);
            clearTimeout(t);
            A.render();
          });
        },
      };
    }
    const c = A.courseOf('draft');
    const li = st.loggedIn;
    return {
      title: '미리 보기',
      keepFocus: !!refocus,
      html: `<div class="page-head">
          <div><p class="course-meta"><span class="state-tag">미리 보기</span><span>저장하기 전에는 이 브라우저에만 남아요</span></p>
            <h1 class="h1" style="margin-top:12px">${esc(c.title)}</h1>${courseMeta(c)}</div>
          <div class="page-head__actions"><a class="btn btn--secondary btn--sm" href="#/courses/new?fresh=1">조건 새로 입력</a></div>
        </div>
        <fieldset class="date-row"><legend class="legend">언제 떠나볼까요?</legend>${dateChips('cdate', c.date)}</fieldset>
        <div class="split">
          <div>${forecastHTML(c, 'draft')}${sourceNote(c)}${A.stopsHTML(c, 'draft')}
            <details class="more conditions"><summary>여행 조건 고치기, 반경 넓히기</summary>${plannerHTML({ ...DEFAULT, ...st.draft }, { ask: false, dates: false, submit: '이 조건으로 다시 추천받기', id: 'replan' })}</details>
          </div>
          <div class="side sticky">${A.courseMap(c)}${A.suppliesHTML(c)}
            <section class="panel save-box" aria-labelledby="save-title">
              <h2 class="h2" id="save-title">이 코스 저장하기</h2>
              <div class="field" style="margin-top:14px"><label class="field__label" for="course-title">코스 이름</label>
                <input class="input" id="course-title" maxlength="50" value="${esc(c.title)}" aria-describedby="title-hint save-error"><span class="hint" id="title-hint">50자까지 쓸 수 있어요.</span></div>
              <button type="button" class="btn btn--primary btn--lg btn--block" data-save>${li ? '내 코스에 저장' : '로그인하고 저장하기'}</button>
              <p class="field-error" id="save-error" data-save-error style="margin-top:8px"></p>
              <p class="hint" style="margin-top:10px">${li ? '저장한 뒤에는 한 곳씩 바꾸고 공유할 수 있어요.' : '로그인해도 지금 고른 일정과 조건은 그대로 이어져요.'}</p>
            </section>
          </div>
        </div>`,
      mount(root) {
        A.wirePins(root);
        A.wireSupplies(root, () => A.courseOf('draft'));
        if (refocus) {
          $(refocus, root)?.focus();
          refocus = null;
        }
        root.addEventListener('change', (e) => {
          if (e.target.name !== 'cdate' && e.target.name !== 'cdate-other') return;
          const d = e.target.value;
          if (!d) return;
          S().draft = { ...S().draft, date: d, title: `도봉구에서 보내는 ${A.dparts(d).w}요일` };
          A.persist();
          refocus = e.target.name === 'cdate' ? `[name="cdate"][value="${d}"]` : '[name="cdate-other"]';
          A.render();
          A.announce(`${fmtDate(d)} 예보로 다시 확인했어요.`);
        });
        root.addEventListener('click', async (e) => {
          if (e.target.closest('[data-demo-rain]')) return toggleRain(root, 'draft', 'draft');
          if (e.target.closest('[data-refresh]')) return A.announce('바뀐 예보가 없어요.');
          if (!e.target.closest('[data-save]')) return;
          const btn = e.target.closest('[data-save]');
          const input = $('#course-title', root);
          const err = $('[data-save-error]', root);
          const title = input.value.trim();
          if (!title) {
            err.textContent = '코스 이름을 적어 주세요.';
            input.setAttribute('aria-invalid', 'true');
            return input.focus();
          }
          S().draft.title = title;
          A.persist();
          if (!S().loggedIn) return A.go('/login?next=' + encodeURIComponent('/courses/new'));
          if (btn.getAttribute('aria-busy') === 'true') return;
          btn.setAttribute('aria-busy', 'true');
          btn.textContent = '저장하고 있어요';
          await A.sleep(700);
          const d = A.courseOf('draft');
          // 미리 보기에서 고른 장소·순서·시각을 그대로 저장해요. 시안은 저장한 코스를 12번 자리에 둬요.
          S().courses['12'] = { title, date: d.date, start: d.start, rain: d.rain, deleted: false, aiLeft: 5, share: null, items: d.items.map((it) => ({ place: it.place })) };
          delete S().courses.draft;
          S().draft = null;
          S().justSaved = true;
          A.persist();
          A.go('/courses/12');
        });
        const replan = $('#replan', root);
        wirePlanner(replan);
        replan.addEventListener('submit', async (e) => {
          e.preventDefault();
          S().draft = { ...S().draft, ...readPlanner(replan, S().draft) };
          A.persist();
          $('[data-route]', root).outerHTML = A.skeletonRoute(S().draft.start);
          A.announce('바뀐 조건으로 다시 찾고 있어요.');
          await A.sleep(1200);
          A.render();
        });
      },
    };
  };

  /* ───────── S05 댕댕 코스 · 저장한 코스 ───────── */
  const shareURL = (token) => `${location.href.split('#')[0]}#/shared/${token}`;
  function shareHTML(c) {
    return c.share
      ? `<div class="copyrow"><label class="sr-only" for="share-url">공유 링크</label><input class="input" id="share-url" readonly value="${esc(shareURL(c.share))}"><button type="button" class="btn btn--secondary" data-copy>${I.copy}복사</button></div>
         <div class="confirm-bar" data-unshare-confirm hidden><span>공유를 해제하면 기존 링크로 코스를 열 수 없어요.</span><button type="button" class="btn btn--primary btn--sm" data-unshare-yes>해제</button><button type="button" class="btn btn--quiet btn--sm" data-unshare-no>취소</button></div>
         <button type="button" class="btn btn--quiet btn--sm" style="margin-top:6px" data-unshare>공유 해제</button>`
      : `<button type="button" class="btn btn--secondary btn--sm" style="margin-top:12px" data-share>공유 링크 만들기</button>`;
  }

  A.screens.course = ({ params }) => {
    const key = params[0];
    const c = A.courseOf(key);
    if (!c || c.deleted)
      return { title: '코스 없음', html: `<div class="auth"><div class="auth__form"><h1 class="h1">삭제했거나 없는 코스예요</h1><p class="lead">내 코스에서 다른 코스를 열어 보세요.</p><div class="page-head__actions"><a class="btn btn--primary" href="#/my/courses">내 코스</a></div></div></div>` };
    const past = c.date < A.TODAY;
    const mode = past ? 'past' : 'saved';
    return {
      title: c.title,
      html: `<a class="back-link" href="#/my/courses${past ? '?status=past' : ''}">${I.back}내 코스</a>
        <div class="page-head">
          <div><p class="course-meta"><span class="state-tag state-tag--saved">${past ? '지난 코스' : '내 코스'}</span>${past ? '<span>다녀온 장소마다 후기를 남길 수 있어요</span>' : '<span>나만 고칠 수 있어요</span>'}</p>
            <h1 class="h1" style="margin-top:12px" data-title>${esc(c.title)}</h1>
            <form class="rename" data-rename hidden><label class="sr-only" for="rename-input">코스 이름</label><input class="input" id="rename-input" maxlength="50" value="${esc(c.title)}"><button class="btn btn--primary btn--sm" type="submit">이름 저장</button><button class="btn btn--quiet btn--sm" type="button" data-rename-cancel>취소</button></form>
            ${courseMeta(c)}</div>
          <div class="page-head__actions"><button type="button" class="btn btn--secondary btn--sm" data-rename-open>이름 바꾸기</button><button type="button" class="btn btn--quiet btn--sm" data-delete-open>삭제</button></div>
        </div>
        <div class="confirm-bar" data-delete-confirm hidden tabindex="-1"><span>저장한 코스를 삭제할까요? 작성한 후기는 그대로 남아요.</span><button type="button" class="btn btn--primary btn--sm" data-delete-yes>삭제</button><button type="button" class="btn btn--quiet btn--sm" data-delete-no>취소</button></div>
        <div class="split">
          <div>${past ? '' : forecastHTML(c, 'saved')}${sourceNote(c)}${A.stopsHTML(c, mode)}</div>
          <div class="side sticky">${A.courseMap(c)}${past ? '' : A.suppliesHTML(c)}
            <section class="panel save-box" aria-labelledby="share-title">
              <div class="save-box__done" style="margin-top:0">${I.check}저장 완료</div>
              <h2 class="h3" id="share-title" style="margin-top:18px">공유 링크</h2>
              <p class="hint" style="margin-top:4px">링크를 받은 사람은 로그인하지 않아도 일정과 장소만 볼 수 있어요.</p>
              <div data-share-box>${shareHTML(c)}</div>
            </section>
          </div>
        </div>`,
      mount(root) {
        A.wirePins(root);
        if (!past) {
          A.wireSupplies(root, () => A.courseOf(key));
          wireEditing(root, key);
        }
        if (S().justSaved) {
          delete S().justSaved;
          A.persist();
          $('.save-box__done .draw-check', root).classList.add('is-drawing');
          A.notify('내 코스에 저장했어요');
        }
        root.addEventListener('click', async (e) => {
          const t = e.target;
          const rename = $('[data-rename]', root);
          if (t.closest('[data-rename-open]')) {
            rename.hidden = false;
            return $('#rename-input', root).select();
          }
          if (t.closest('[data-rename-cancel]')) {
            rename.hidden = true;
            return $('[data-rename-open]', root).focus();
          }
          const del = $('[data-delete-confirm]', root);
          if (t.closest('[data-delete-open]')) {
            del.hidden = false;
            return del.focus();
          }
          if (t.closest('[data-delete-no]')) {
            del.hidden = true;
            return $('[data-delete-open]', root).focus();
          }
          if (t.closest('[data-delete-yes]')) {
            A.patchCourse(key, (o) => (o.deleted = true));
            A.notify('코스를 삭제했어요');
            return A.go('/my/courses');
          }
          const box = $('[data-share-box]', root);
          if (t.closest('[data-share]')) {
            A.patchCourse(key, (o) => (o.share = 'k3p9x'));
            box.innerHTML = shareHTML(A.courseOf(key));
            $('[data-copy]', root).focus();
            return A.notify('공유 링크를 만들었어요');
          }
          if (t.closest('[data-copy]')) {
            const ok = await A.copyText($('#share-url', root).value, $('#share-url', root));
            return ok ? A.notify('공유 링크를 복사했어요.') : A.announce('선택된 링크를 직접 복사해 주세요.');
          }
          if (t.closest('[data-unshare]')) {
            $('[data-unshare-confirm]', root).hidden = false;
            return $('[data-unshare-yes]', root).focus();
          }
          if (t.closest('[data-unshare-no]')) {
            $('[data-unshare-confirm]', root).hidden = true;
            return $('[data-unshare]', root).focus();
          }
          if (t.closest('[data-unshare-yes]')) {
            A.patchCourse(key, (o) => (o.share = null));
            box.innerHTML = shareHTML(A.courseOf(key));
            $('[data-share]', root).focus();
            return A.notify('공유를 해제했어요.');
          }
        });
        root.addEventListener('submit', (e) => {
          if (!e.target.matches('[data-rename]')) return;
          e.preventDefault();
          const v = $('#rename-input', root).value.trim();
          if (!v) return $('#rename-input', root).focus();
          A.patchCourse(key, (o) => (o.title = v));
          $('[data-title]', root).textContent = v;
          e.target.hidden = true;
          $('[data-title]', root).tabIndex = -1;
          $('[data-title]', root).focus();
          A.notify('코스 이름을 바꿨어요');
        });
      },
    };
  };

  /* ───────── 공유 코스 (F29, 공개 읽기 전용) ───────── */
  A.screens.shared = ({ params }) => {
    const c = A.courseOf(12);
    if (params[0] !== 'k3p9x' || !c.share && S().courses['12']?.share === null)
      return { title: '공유 코스', html: `<div class="auth"><div class="auth__form"><h1 class="h1">공유가 해제된 링크예요</h1><p class="lead">코스를 만든 사람이 공유를 해제했어요.</p><div class="page-head__actions"><a class="btn btn--primary" href="#/courses/new">새 코스 만들기</a></div></div></div>` };
    return {
      title: '공유 코스',
      html: `<div class="page-head"><div><p class="course-meta"><span class="state-tag">공유받은 코스</span><span>읽기 전용</span></p>
          <h1 class="h1" style="margin-top:12px">${esc(c.title)}</h1>${courseMeta(c)}</div>
          <div class="page-head__actions"><button type="button" class="btn btn--primary btn--sm" data-copy-course>내 코스로 가져오기</button></div></div>
        <div class="split"><div>${forecastHTML(c, 'shared')}${A.stopsHTML(c, 'shared')}
          <p class="note" style="margin-top:8px">가져오면 내 계정에서 같은 조건으로 장소와 방문 시각을 다시 확인해요.</p></div>
          <div class="side sticky">${A.courseMap(c)}</div></div>`,
      mount(root) {
        A.wirePins(root);
        root.addEventListener('click', (e) => {
          if (!e.target.closest('[data-copy-course]')) return;
          if (!S().loggedIn) return A.go('/login?next=' + encodeURIComponent('/shared/k3p9x'));
          A.notify('내 코스로 가져왔어요. 같은 조건으로 다시 확인했어요.');
        });
      },
    };
  };

  A.daysheetHTML = daysheetHTML;
})();
