/*
 * 댕댕트립 새 디자인 시안 · 공통 도구, 상태, 공통 조각, 라우터
 * 화면별 코드는 screen-*.js가 App.screens에 등록한다.
 */
window.App = (() => {
  const { KIND, AREA, SOURCE, STATUS, SIZE, SUPPLY_CODE, P, PHOTO, WX, DOGS, COURSES, KIND_TIPS, SIZE_TIPS } = window.DD;
  const { dist, km } = window.DDMap;

  /* ───────── 작은 도구 ───────── */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TODAY = '2026-12-21';

  // frontend/src/utils/josa.js와 같은 규칙
  const FORMS = { 로: ['로', '으로'], 이: ['가', '이'], 을: ['를', '을'], 은: ['는', '은'], 와: ['와', '과'] };
  function josa(word, form) {
    const last = String(word).at(-1) ?? '';
    const syllable = /[0-9]/.test(last) ? '영일이삼사오육칠팔구'[last] : last;
    const final = /[가-힣]/.test(syllable) ? (syllable.charCodeAt(0) - 0xac00) % 28 : 0;
    const useFinal = final !== 0 && !(form === '로' && final === 8);
    return word + FORMS[form][useFinal ? 1 : 0];
  }

  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  function dparts(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return { y, m, d, w: WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] };
  }
  const fmtDate = (iso) => {
    const p = dparts(iso);
    return `${p.m}월 ${p.d}일 ${p.w}요일`;
  };
  const fmtDateY = (iso) => {
    const p = dparts(iso);
    return `${p.y}년 ${p.m}월 ${p.d}일`;
  };
  const addDays = (iso, n) => {
    const p = dparts(iso);
    return new Date(Date.UTC(p.y, p.m - 1, p.d + n)).toISOString().slice(0, 10);
  };
  const sizeOf = (w) => (w < 10 ? 'small' : w < 25 ? 'medium' : 'large');
  const kg = (w) => `${Number(w).toFixed(1).replace(/\.0$/, '')}kg`;
  const timesOf = (start) => {
    const [h, m] = start.split(':').map(Number);
    return [0, 2, 4].map((d) => `${String(h + d).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  };

  /* ───────── 아이콘 ───────── */
  const svg = (d, { size = 16, sw = 1.8, vb = 24, cls = '' } = {}) =>
    `<svg${cls ? ` class="${cls}"` : ''} width="${size}" height="${size}" viewBox="0 0 ${vb} ${vb}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const I = {
    ok: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', { size: 14, sw: 2.6 }),
    warn: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.6v5.2"/><path d="M12 16.4h.01" stroke-width="3"/>', { size: 14, sw: 2.2 }),
    no: svg('<circle cx="12" cy="12" r="8.5"/><path d="M7.8 12h8.4"/>', { size: 14, sw: 2.2 }),
    outdoor: svg('<path d="M12 3.5 6.5 11h3L6 15.5h12L14.5 11h3Z"/><path d="M12 15.5v5"/>'),
    indoor: svg('<path d="M4 10.5 12 4l8 6.5"/><path d="M6 9v10.5h12V9"/><path d="M10 19.5v-5h4v5"/>'),
    lock: svg('<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>', { size: 14, sw: 2 }),
    swap: svg('<path d="M4 8h13l-3.5-3.5"/><path d="M20 16H7l3.5 3.5"/>', { size: 14, sw: 2 }),
    umbrella: svg('<path d="M3.5 12a8.5 8.5 0 0 1 17 0Z"/><path d="M12 12v6.5a2 2 0 0 1-4 0"/><path d="M12 3.5V2.5"/>', { size: 24 }),
    arrowUp: svg('<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>', { size: 20, sw: 2.2 }),
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.3s-7.8-4.6-7.8-10.6A4.4 4.4 0 0 1 12 7.1a4.4 4.4 0 0 1 7.8 2.6c0 6-7.8 10.6-7.8 10.6Z" stroke-linejoin="round"/></svg>',
    flag: svg('<path d="M5.5 21V4"/><path d="M5.5 4.5h11l-2 4 2 4h-11"/>'),
    copy: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>'),
    close: svg('<path d="m6 6 12 12M18 6 6 18"/>', { size: 18, sw: 2 }),
    back: svg('<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>', { size: 16, sw: 2 }),
    plus: svg('<path d="M12 5v14M5 12h14"/>', { size: 16, sw: 2 }),
    star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z"/></svg>',
    paw: svg('<circle cx="7" cy="10" r="1.8"/><circle cx="10.5" cy="6.2" r="1.8"/><circle cx="14.5" cy="6.2" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M12.5 11.5c-2.6 0-5 3.2-5 5.3 0 1.6 1.2 2.4 2.6 2.4 1 0 1.6-.5 2.4-.5s1.4.5 2.4.5c1.4 0 2.6-.8 2.6-2.4 0-2.1-2.4-5.3-5-5.3Z"/>', { size: 16, sw: 1.6 }),
    logout: svg('<path d="M14 4.5H6.5A1.5 1.5 0 0 0 5 6v12a1.5 1.5 0 0 0 1.5 1.5H14"/><path d="M10.5 12H20m-3.5-3.5L20 12l-3.5 3.5"/>'),
    user: svg('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/>'),
    list: svg('<path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20"/><path d="M4 6.5h.01M4 12h.01M4 17.5h.01" stroke-width="2.6"/>'),
    refresh: svg('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>', { size: 15, sw: 2 }),
    check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', { size: 18, sw: 2.4, cls: 'draw-check' }),
  };
  const WX_ICON = {
    sun: svg('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5 7 7M17 17l1.5 1.5M5.5 18.5 7 17M17 7l1.5-1.5"/>', { size: 24 }),
    partly: svg('<path d="M8.6 3.6v1.6M3.4 8.8H5M4.9 5.1 6 6.2M12.3 5.1l-1.1 1.1"/><path d="M5.9 11.4a3.5 3.5 0 0 1 6.3-2.6"/><path d="M9.5 19.6h7.9a3.4 3.4 0 0 0 .3-6.8 4.8 4.8 0 0 0-9.3 1.2 2.8 2.8 0 0 0 1.1 5.6Z"/>', { size: 24 }),
    overcast: svg('<path d="M7.3 18.5h9.9a3.9 3.9 0 0 0 .4-7.8 5.6 5.6 0 0 0-10.8 1.3 3.3 3.3 0 0 0 .5 6.5Z"/>', { size: 24 }),
    rain: svg('<path d="M7.3 14.5h9.9a3.9 3.9 0 0 0 .4-7.8 5.6 5.6 0 0 0-10.8 1.3 3.3 3.3 0 0 0 .5 6.5Z"/><path d="m9 17.3-.9 2.6M13 17.3l-.9 2.6M17 17.3l-.9 2.6"/>', { size: 24 }),
    snow: svg('<path d="M7.3 14.5h9.9a3.9 3.9 0 0 0 .4-7.8 5.6 5.6 0 0 0-10.8 1.3 3.3 3.3 0 0 0 .5 6.5Z"/><path d="M8.5 18.6h.01M12.5 19.8h.01M16.5 18.6h.01" stroke-width="2.8"/>', { size: 24 }),
  };
  const KIND_ICON = {
    attraction: svg('<path d="M12 3 6 11.5h3.2L5.5 16.5h13L14.8 11.5H18Z"/><path d="M12 16.5V21"/>', { size: 24, sw: 1.5 }),
    restaurant: svg('<path d="M7 3v7.5a2 2 0 0 0 2 2V21M5 3v6M9 3v6"/><path d="M17 21V3c-2.2 1-3.5 3.6-3.5 7v3H17"/>', { size: 24, sw: 1.5 }),
    cafe: svg('<path d="M5 9h11v5.5A4.5 4.5 0 0 1 11.5 19h-2A4.5 4.5 0 0 1 5 14.5Z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8.5 3.5c-.7 1 .7 1.8 0 3M12 3.5c-.7 1 .7 1.8 0 3"/>', { size: 24, sw: 1.5 }),
  };
  const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path d="M9.4 6.6C5.8 5.2 2.9 7.8 3 11.9c.1 3.4 2 5.8 4.4 5.6Z" style="fill:var(--berry-deep)"/>
    <path d="M22.6 6.6c3.6-1.4 6.5 1.2 6.4 5.3-.1 3.4-2 5.8-4.4 5.6Z" style="fill:var(--berry-deep)"/>
    <path d="M16 4.6a10.2 10.2 0 0 0-10.2 10.2c0 5.6 6 11 9.2 13.6a1.6 1.6 0 0 0 2 0c3.2-2.6 9.2-8 9.2-13.6A10.2 10.2 0 0 0 16 4.6Z" style="fill:var(--berry)"/>
    <circle cx="16" cy="14.6" r="3.6" fill="#fff"/></svg>`;

  /* ───────── 상태 ───────── */
  const KEY = 'dd-design-proto-v1';
  const fresh = () => ({
    loggedIn: false,
    nickname: '콩이네',
    draft: null,
    courses: {},
    dogs: DOGS.map((d) => ({ ...d })),
    sizes: null,
    newReviews: [],
    likes: {},
    reported: {},
    newComments: {},
    deletedComments: {},
    search: null,
  });
  let state;
  try {
    state = { ...fresh(), ...JSON.parse(sessionStorage.getItem(KEY)) };
  } catch {
    state = fresh();
  }
  const persist = () => sessionStorage.setItem(KEY, JSON.stringify(state));
  function resetState() {
    sessionStorage.removeItem(KEY);
    state = fresh();
  }

  /* ───────── 날씨 ───────── */
  /** 코스 날짜의 세 시각 예보. 범위 밖이면 null */
  function slotsFor(date, rain) {
    const day = WX[date];
    if (!day) return null;
    const slots = day.slots.map((s) => ({ ...s }));
    if (day.demo && rain) Object.entries(day.rain.slots).forEach(([i, s]) => (slots[i] = { ...s }));
    return slots;
  }
  const issuedOf = (date, rain) => (WX[date]?.demo && rain ? WX[date].rain.issued : WX[date]?.issued);
  const isWet = (w) => !!w && (w.pty !== 0 || w.pop >= 60 || w.tmp <= 0);
  const wetLabel = (w) =>
    ({ 1: '비', 2: '비·눈', 3: '눈', 4: '소나기' })[w.pty] || (w.pop >= 60 ? '강수' : '영하');

  /* ───────── 코스 모델 ───────── */
  function courseOf(key) {
    key = String(key);
    const base = COURSES[key === 'draft' ? 12 : key];
    if (!base) return null;
    const o = state.courses[key] || {};
    const d = key === 'draft' ? state.draft || {} : {};
    const items = base.items.map((it, i) => ({
      ...it,
      place: o.items?.[i]?.place ?? it.place,
      prev: o.items?.[i]?.prev ?? null,
      why: o.items?.[i]?.why ?? '',
    }));
    return {
      ...base,
      key,
      id: key === 'draft' ? null : base.id,
      title: d.title ?? o.title ?? base.title,
      date: d.date ?? o.date ?? base.date,
      start: d.start ?? o.start ?? base.start,
      rain: !!o.rain,
      aiLeft: o.aiLeft ?? 5,
      share: o.share ?? null,
      deleted: !!o.deleted,
      items,
    };
  }
  function patchCourse(key, fn) {
    fn((state.courses[key] ||= {}));
    persist();
  }
  function setItem(key, idx, data) {
    patchCourse(key, (o) => {
      o.items ||= [];
      o.items[idx] = { ...(o.items[idx] || {}), ...data };
    });
  }

  const WEIGHT = { preference: 30, weather: 25, distance: 20, review: 15, info: 10 };
  const PART_LABEL = { preference: '선호', weather: '날씨', distance: '거리', review: '후기', info: '정보' };
  const round2 = (v) => Math.round(v * 100) / 100;
  function infoScore(p) {
    const years = (Date.parse(TODAY) - Date.parse(p.written)) / 31557600000;
    if (p.source === 'team' && years <= 2) return 1;
    return years <= 1 ? 0.8 : years <= 2 ? 0.5 : 0.3;
  }
  /** AGENTS.md ‘통과한 후기의 순위를 정한다’ 규칙. 쓸 수 없는 항목은 빼고 환산한다. */
  function partsFor(p, c, idx, slot, basePlace) {
    const parts = {};
    if (p.kind === 'attraction' && c.tags?.length && p.tags.length)
      parts.preference = round2(c.tags.filter((t) => p.tags.includes(t)).length / c.tags.length);
    if (slot && p.area) {
      const indoor = ['indoor', 'both'].includes(p.area);
      const outdoor = ['outdoor', 'both'].includes(p.area);
      parts.weather = isWet(slot) ? (indoor ? 1 : 0.2) : outdoor ? 1 : 0.7;
    }
    if (idx > 0 || basePlace.id !== p.id) parts.distance = round2(Math.max(0, 1 - dist(basePlace, p) / (c.radius * 1000)));
    parts.info = infoScore(p);
    return parts;
  }
  const scoreOf = (parts) => {
    const keys = Object.keys(parts);
    const sum = keys.reduce((a, k) => a + WEIGHT[k] * parts[k], 0);
    return Math.round((100 * sum) / keys.reduce((a, k) => a + WEIGHT[k], 0));
  };
  function itemScore(c, idx) {
    const slot = slotsFor(c.date, c.rain)?.[idx] ?? null;
    const parts = partsFor(P[c.items[idx].place], c, idx, slot, P[c.items[0].place]);
    return { parts, score: scoreOf(parts) };
  }
  function alternatives(c, idx, zone = 'any', radiusKm = c.radius) {
    const it = c.items[idx];
    const basePlace = P[c.items[0].place];
    const used = new Set(c.items.map((i) => i.place));
    const slot = slotsFor(c.date, c.rain)?.[idx] ?? null;
    const zones = { indoor: ['indoor', 'both'], outdoor: ['outdoor', 'both'] }[zone];
    return Object.values(P)
      .filter((p) => p.kind === it.kind && !used.has(p.id) && p.status !== 'no')
      .filter((p) => !zones || zones.includes(p.area))
      .map((p) => ({ p, d: dist(basePlace, p) }))
      .filter((x) => x.d <= radiusKm * 1000)
      .map((x) => ({ ...x, score: scoreOf(partsFor(x.p, c, idx, slot, basePlace)) }))
      .sort((a, b) => b.score - a.score || a.d - b.d)
      .slice(0, 3);
  }

  /* ───────── 공통 조각 ───────── */
  const BADGE_ICON = { ok: I.ok, check: I.warn, no: I.no };
  const badge = (s) => `<span class="badge badge--${s}">${BADGE_ICON[s]}${STATUS[s]}</span>`;
  const flagsHTML = (p) => p.flags.map((f) => `<span class="flag">${f}</span>`).join('');
  const zoneHTML = (p) =>
    p.area ? `<span class="zone">${p.area === 'indoor' ? I.indoor : I.outdoor}${AREA[p.area]}</span>` : '';
  const OK_TEXT = '방문 시각에 문을 열고, 동반 규정을 확인했어요.';
  const reasonText = (p) =>
    (p.areaNote ? p.areaNote + '. ' : '') + (p.status === 'ok' ? OK_TEXT : p.reasons.join(' '));
  const srcText = (p) => `${SOURCE[p.source]} 자료, ${fmtDateY(p.written)} 작성`;
  const placeArea = (p) => `${p.sido} ${p.gu}`;
  const kindTile = (kind, cls = '') => `<span class="kind-tile ${cls}" aria-hidden="true">${KIND_ICON[kind]}</span>`;
  const credit = (id) => `<span class="credit">사진 한국관광공사, ${PHOTO[id].license}</span>`;
  const stars = (n) =>
    `<span class="stars" aria-label="별점 5점 중 ${n}점">${[1, 2, 3, 4, 5]
      .map((i) => `<span class="${i <= n ? '' : 'off'}">${I.star}</span>`)
      .join('')}<b class="num" aria-hidden="true">${n}.0</b></span>`;
  const dogPill = (d) => `<span class="dogpill">${esc(d.name)} <span>${kg(d.weight)} ${SIZE[sizeOf(d.weight)]}</span></span>`;

  function wxCell(w) {
    if (w === undefined) return `<div class="wx wx--none">예보 없음<span class="wx__note">단기예보 범위 밖이에요</span></div>`;
    return `<div class="wx${isWet(w) ? ' wx--wet' : ''}">
      <span class="wx__icon">${WX_ICON[w.sky]}</span>
      <span class="wx__cond">${w.cond}</span>
      <span class="wx__temp num">${w.tmp}℃</span>
      <span class="wx__pop num">강수 ${w.pop}%</span>
      <span class="wx__flag">실내 우선</span>
    </div>`;
  }

  function stopContent(c, idx) {
    const it = c.items[idx];
    const p = P[it.place];
    return `<div class="stop__titleline"><h3 class="stop__name"><a href="#/places/${p.id}">${esc(p.name)}</a></h3>${badge(p.status)}${flagsHTML(p)}</div>
      <p class="stop__reason">${zoneHTML(p)}${esc(reasonText(p))}</p>
      <p class="stop__src">${srcText(p)}</p>
      ${it.prev ? `<p class="stop__previous">이전: <s>${esc(P[it.prev].name)}</s></p><p class="stop__why">${esc(it.why)}</p>` : ''}`;
  }

  function scoreDetails(c, idx, saved) {
    const { parts, score } = itemScore(c, idx);
    const bars = Object.entries(parts)
      .map(
        ([k, v]) =>
          `<div class="score__bar"><span>${PART_LABEL[k]}</span><span class="score__track"><i style="width:${Math.round(v * 100)}%"></i></span><span class="num">${v.toFixed(2)}</span></div>`,
      )
      .join('');
    return `<details class="score"><summary><span>${saved ? '저장 당시' : '추천'} <b class="num" data-score>${score}점</b> 근거</span></summary>
      <div class="score__bars">${bars}</div>
      <p class="score__note">쓸 수 있는 항목만 가중치(선호 30, 날씨 25, 거리 20, 후기 15, 정보 10)로 100점에 맞췄어요.</p></details>`;
  }

  /** 하루 시간표. mode: home · draft · saved · shared · past */
  function stopsHTML(c, mode) {
    const times = timesOf(c.start);
    const slots = mode === 'past' ? null : slotsFor(c.date, c.rain);
    const n = c.items.length;
    return `<ol class="route" data-route>${c.items
      .map((it, i) => {
        const p = P[it.place];
        const leg = i > 0 ? dist(P[c.items[i - 1].place], p) : null;
        const slot = slots ? slots[i] : undefined;
        let actions = '';
        if (mode === 'draft') actions = `<div class="stop__actions">${scoreDetails(c, i, false)}</div>`;
        if (mode === 'saved')
          actions = `<div class="stop__actions">${scoreDetails(c, i, true)}<div class="stop__buttons">
            <button type="button" class="btn btn--secondary btn--sm" data-alts-open="${i}" aria-expanded="false">다른 곳 보기</button>
            <button type="button" class="btn btn--secondary btn--sm" data-undo="${i}"${it.prev ? '' : ' hidden'}>되돌리기</button></div></div>`;
        if (mode === 'past') {
          const done = window.App.reviewFor?.(c.id, p.id);
          actions = `<div class="stop__actions"><span></span><div class="stop__buttons">${
            done
              ? `<a class="btn btn--secondary btn--sm" href="#/reviews/${done.id}">내 후기 보기</a>`
              : `<a class="btn btn--primary btn--sm" href="#/reviews/new?course=${c.id}&place=${p.id}&date=${c.date}">후기 쓰기</a>`
          }</div></div>`;
        }
        return `<li class="stop${i === n - 1 ? ' stop--last' : ''}" data-stop="${i}">
          <div class="stop__time num">${times[i]}</div>
          <div class="stop__rail"><button type="button" class="pin num" data-pin="${it.order}" aria-pressed="false" aria-label="지도에서 ${it.order}번 장소 보기">${it.order}</button></div>
          <div class="stop__body">
            <div class="stop__top">
              <p class="stop__kind"><span>${KIND[it.kind]}</span>${leg != null ? `<span class="sr-only">앞 장소에서 직선 ${km(leg)}</span>` : ''}</p>
              <span class="stop__state" data-state></span>
            </div>
            <div class="stop__content" data-content>${stopContent(c, i)}</div>
            ${actions}
            <p class="stop__wait" data-wait></p>
            <div data-alts></div>
          </div>
          <div class="stop__wx" data-wx>${mode === 'past' ? '' : wxCell(slot)}</div>
        </li>${
          i < n - 1
            ? `<li class="leg" aria-hidden="true"><span></span><span class="stop__rail"></span><p class="leg__text num" data-leg="${i + 1}">직선 ${km(dist(p, P[c.items[i + 1].place]))}</p></li>`
            : ''
        }`;
      })
      .join('')}</ol>`;
  }

  function skeletonRoute(start) {
    const times = timesOf(start);
    const kinds = ['여행지', '식당', '카페'];
    return `<ol class="route" aria-hidden="true">${kinds
      .map(
        (k, i) => `<li class="stop${i === 2 ? ' stop--last' : ''}">
          <div class="stop__time num">${times[i]}</div>
          <div class="stop__rail"><span class="pin num">${i + 1}</span></div>
          <div class="stop__body"><div class="stop__top"><p class="stop__kind">${k}</p></div>
            <span class="skel skel--name"></span><span class="skel skel--line"></span><span class="skel skel--line short"></span></div>
          <div class="stop__wx"><span class="skel skel--wx"></span></div>
        </li>${i < 2 ? '<li class="leg" aria-hidden="true"><span></span><span class="stop__rail"></span><p class="leg__text">&nbsp;</p></li>' : ''}`,
      )
      .join('')}</ol>`;
  }

  const coursePoints = (c) =>
    c.items.map((it) => ({ order: it.order, lat: P[it.place].lat, lng: P[it.place].lng, name: P[it.place].name }));
  function courseMap(c) {
    const pts = coursePoints(c);
    const label = `${c.title} 순서 지도. ${pts.map((p) => `${p.order}번 ${p.name}`).join(', ')}`;
    return `<div class="map" data-course-map>${window.DDMap.course({ points: pts, bounds: c.bounds, label })}<p class="map__caption">번호 순서와 직선거리만 표시해요</p></div>`;
  }

  /** 시간표의 번호 핀과 지도 마커를 잇는다. */
  function wirePins(root) {
    const select = (order, from) => {
      const same = $(`[data-pin="${order}"]`, root)?.getAttribute('aria-pressed') === 'true';
      $$('[data-pin]', root).forEach((b) => b.setAttribute('aria-pressed', String(!same && b.dataset.pin === String(order))));
      $$('[data-course-map] .mk', root).forEach((m) => m.classList.toggle('is-selected', !same && m.dataset.mk === String(order)));
      if (from === 'map' && !same) $(`[data-pin="${order}"]`, root)?.closest('.stop').scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
    };
    root.addEventListener('click', (e) => {
      const pin = e.target.closest('[data-pin]');
      if (pin) return select(pin.dataset.pin, 'list');
      const mk = e.target.closest('[data-course-map] .mk');
      if (mk) select(mk.dataset.mk, 'map');
    });
  }

  /* 준비물 */
  function supplyGroups(c) {
    return c.items.map((it) => {
      const p = P[it.place];
      const codes = new Set(p.supplies.map((s) => SUPPLY_CODE[s]).filter(Boolean));
      const tips = KIND_TIPS[p.kind].filter((t) => !t.codes?.some((code) => codes.has(code))).map((t) => t.text);
      return { order: it.order, p, rules: p.supplies, tips, carrier: p.supplies.includes('이동장') };
    });
  }
  const supplyRow = (g) => `<li class="supply" data-supply="${g.order}">
      <span class="supply__icon num">${g.order}</span>
      <div><p class="supply__place"><b>${esc(g.p.name)}</b><span>${KIND[g.p.kind]}</span>${g.carrier ? '<span class="alert-tag">이동장 필수</span>' : ''}</p>
        <div class="supply__line"><span class="supply__kind">규정</span>${
          g.rules.length
            ? `<div class="supply__tags">${g.rules.map((r) => `<span class="tag">${esc(r)}</span>`).join('')}</div>`
            : '<span>장소 자료에 적힌 준비물이 없어요. 방문 전 규정을 확인해 주세요.</span>'
        }</div>
        <div class="supply__line"><span class="supply__kind">추천</span><span>${g.tips.length ? g.tips.join(', ') : '장소 규정 준비물로 충분해요.'}</span></div>
      </div></li>`;
  function chosenSizes() {
    if (state.sizes) return state.sizes;
    return state.loggedIn ? [...new Set(state.dogs.map((d) => sizeOf(d.weight)))] : [];
  }
  function sizeNote() {
    if (state.sizes) return '직접 고른 크기 기준이에요.';
    if (!state.loggedIn) return '크기를 고르면 크기별로 챙길 것도 함께 보여 드려요.';
    const ds = state.dogs.slice(0, 3).map((d) => `${d.name} ${kg(d.weight)} ${SIZE[sizeOf(d.weight)]}`);
    return `${ds.join(', ')}${state.dogs.length > 3 ? ` 외 ${state.dogs.length - 3}마리` : ''} 기준이에요.`;
  }
  function sizeRow(c) {
    const codes = new Set(c.items.flatMap((it) => P[it.place].supplies.map((s) => SUPPLY_CODE[s])).filter(Boolean));
    const sizes = ['small', 'medium', 'large'].filter((s) => chosenSizes().includes(s));
    if (!sizes.length) return '';
    return `<span class="supply__icon">${I.paw}</span><div><p class="supply__place"><b>크기별로 더 챙길 것</b></p>${sizes
      .map((s) => {
        const tips = SIZE_TIPS[s].filter((t) => !t.codes?.some((code) => codes.has(code))).map((t) => t.text);
        return `<div class="supply__line"><span class="supply__kind">${SIZE[s].slice(0, 2)}</span><span>${tips.join(', ')}</span></div>`;
      })
      .join('')}</div>`;
  }
  function suppliesHTML(c) {
    const sizes = chosenSizes();
    return `<section class="panel" aria-labelledby="sup-title" data-supplies>
      <h2 class="h2" id="sup-title">함께 챙길 준비물</h2>
      <fieldset class="supplies__sizes" style="margin-top:14px">
        <legend class="legend">우리 강아지 크기</legend>
        <div class="chips">${['small', 'medium', 'large']
          .map(
            (s) => `<label class="chip"><input type="checkbox" name="size" value="${s}"${sizes.includes(s) ? ' checked' : ''}><span>${svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', { size: 14, sw: 2.6, cls: 'chip__tick' })}${SIZE[s]}</span></label>`,
          )
          .join('')}</div>
        <p class="hint" style="margin-top:8px" data-size-note>${esc(sizeNote())}</p>
      </fieldset>
      <ul class="supply-list">${supplyGroups(c).map(supplyRow).join('')}<li class="supply" data-size-row${sizes.length ? '' : ' hidden'}>${sizeRow(c)}</li></ul>
      <p class="hint" style="margin-top:14px">‘규정’은 장소 자료에 적힌 준비물이고 ‘추천’은 일반 안내예요. 공공장소에서 목줄·가슴줄은 2m 이내로 잡아 주세요.</p>
    </section>`;
  }
  function wireSupplies(root, getCourse) {
    root.addEventListener('change', (e) => {
      if (e.target.name !== 'size') return;
      state.sizes = $$('input[name="size"]:checked', root).map((i) => i.value);
      persist();
      const row = $('[data-size-row]', root);
      row.innerHTML = sizeRow(getCourse());
      row.hidden = !state.sizes.length;
      $('[data-size-note]', root).textContent = sizeNote();
    });
  }

  /* ───────── 알림 · 이동 ───────── */
  let toastTimer;
  function notify(text) {
    const toast = $('#toast');
    $('#toast-text').textContent = '';
    requestAnimationFrame(() => {
      $('#toast-text').textContent = text;
      toast.classList.add('is-shown');
      $('#toast-close').hidden = false;
    });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 4200);
  }
  function hideToast() {
    $('#toast').classList.remove('is-shown');
    $('#toast-close').hidden = true;
  }
  function announce(text) {
    const live = $('#live');
    live.textContent = '';
    setTimeout(() => (live.textContent = text), 60);
  }
  const go = (path) => (location.hash = '#' + path);
  let navId = 0;
  /** 화면을 떠나면 이어지지 않는 대기 */
  const sleep = (ms) => {
    const id = navId;
    return new Promise((res) => setTimeout(() => id === navId && res(), ms));
  };
  async function copyText(text, input) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      input?.select();
      return false;
    }
  }

  /* ───────── 라우터 ───────── */
  const screens = {};
  const ROUTES = [
    { re: /^\/$/, screen: 'home', nav: 'home' },
    { re: /^\/places$/, screen: 'places', nav: 'places' },
    { re: /^\/places\/(\d+)$/, screen: 'place', nav: 'places' },
    { re: /^\/courses\/new$/, screen: 'courseNew', nav: 'courses' },
    { re: /^\/courses\/(\d+)$/, screen: 'course', nav: 'courses', auth: true },
    { re: /^\/reviews$/, screen: 'reviews', nav: 'reviews' },
    { re: /^\/reviews\/new$/, screen: 'reviewForm', nav: 'reviews', auth: true },
    { re: /^\/reviews\/(\d+)$/, screen: 'review', nav: 'reviews' },
    { re: /^\/reviews\/(\d+)\/edit$/, screen: 'reviewForm', nav: 'reviews', auth: true },
    { re: /^\/my\/courses$/, screen: 'myCourses', nav: 'my', auth: true },
    { re: /^\/dogs(?:\/new|\/(\d+)\/edit)?$/, screen: 'dogs', auth: true },
    { re: /^\/login$/, screen: 'login' },
    { re: /^\/signup$/, screen: 'signup' },
    { re: /^\/shared\/(\w+)$/, screen: 'shared' },
  ];
  let first = true;
  let current = null;

  function renderAccount() {
    $('#account').innerHTML = state.loggedIn
      ? `<span class="account__who">${esc(state.nickname)}님</span>
         <a class="btn btn--quiet btn--sm" href="#/dogs" aria-label="내 강아지">${I.paw}<span>내 강아지</span></a>
         <button type="button" class="btn btn--quiet btn--sm" data-logout aria-label="로그아웃">${I.logout}<span>로그아웃</span></button>`
      : `<a class="btn btn--quiet btn--sm" href="#/login" aria-label="로그인">${I.user}<span>로그인</span></a>
         <a class="btn btn--primary btn--sm" href="#/signup">회원가입</a>`;
    const box = $('#proto-login');
    if (box) box.checked = state.loggedIn;
  }

  function render() {
    navId += 1;
    const raw = location.hash.replace(/^#/, '') || '/';
    const [path, qs = ''] = raw.split('?');
    const q = new URLSearchParams(qs);
    const r = ROUTES.find((x) => x.re.test(path));
    if (r?.auth && !state.loggedIn) {
      location.replace('#/login?next=' + encodeURIComponent(raw));
      return;
    }
    const params = r ? path.match(r.re).slice(1) : [];
    const screen = (r && screens[r.screen]) || screens.notFound;
    current = { path, raw, q, route: r };
    const out = screen({ params, q, path, raw });
    // 화면마다 새 #main을 쓴다. 이전 화면이 붙인 이벤트 처리기가 남지 않게 한다.
    const old = $('#main');
    const main = old.cloneNode(false);
    old.replaceWith(main);
    main.innerHTML = out.html;
    document.title = `${out.title ? out.title + ' · ' : ''}댕댕트립 새 디자인 시안`;
    $$('.nav a').forEach((a) => (a.dataset.nav === r?.nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    $$('.proto__list a').forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + raw)));
    renderAccount();
    out.mount?.(main);
    if (!first && !out.keepFocus) {
      window.scrollTo(0, 0);
      const h = $('h1', main);
      if (h) {
        h.tabIndex = -1;
        h.focus({ preventScroll: true });
      }
    }
    first = false;
  }

  function boot() {
    $('#brand-logo').innerHTML = LOGO;
    $('#proto-toggle').insertAdjacentHTML('afterbegin', I.list);
    $('#toast-close').innerHTML = I.close;
    window.addEventListener('hashchange', render);
    document.addEventListener('click', (e) => {
      if (e.target.closest('.skip-link')) {
        e.preventDefault();
        $('#main').focus();
      }
      if (e.target.closest('[data-logout]')) {
        state.loggedIn = false;
        state.sizes = null;
        persist();
        notify('로그아웃했어요');
        current?.route?.auth ? go('/') : render();
      }
      const link = e.target.closest('[data-login]');
      if (link) {
        state.loggedIn = true;
        persist();
      }
    });
    $('#toast-close').addEventListener('click', hideToast);
    const toggle = $('#proto-toggle');
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      $('#proto-panel').hidden = !open;
    });
    $('#proto-login').addEventListener('change', (e) => {
      state.loggedIn = e.target.checked;
      state.sizes = null;
      persist();
      current?.route?.auth && !state.loggedIn ? go('/') : render();
    });
    $('#proto-reset').addEventListener('click', () => {
      resetState();
      location.hash === '#/' ? render() : go('/');
      notify('처음 상태로 되돌렸어요');
    });
    render();
  }
  window.addEventListener('DOMContentLoaded', boot);

  return {
    $, $$, esc, reduced, josa, fmtDate, fmtDateY, dparts, addDays, sizeOf, kg, timesOf, km, dist, TODAY,
    I, WX_ICON, KIND_ICON, svg,
    get state() { return state; },
    persist, slotsFor, issuedOf, isWet, wetLabel,
    courseOf, patchCourse, setItem, itemScore, alternatives, coursePoints,
    badge, flagsHTML, zoneHTML, reasonText, srcText, placeArea, kindTile, credit, stars, dogPill,
    wxCell, stopContent, scoreDetails, stopsHTML, skeletonRoute, courseMap, wirePins,
    supplyGroups, supplyRow, suppliesHTML, wireSupplies,
    notify, announce, go, sleep, copyText, render, screens,
    get current() { return current; },
  };
})();
