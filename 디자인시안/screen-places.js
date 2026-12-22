/* 댕댕트립 새 디자인 시안 · S03 장소 찾기, S04 장소 상세 */
(() => {
  const A = window.App;
  const { P, KIND, AREA, PHOTO, REVIEWS, DISTRICTS } = window.DD;
  const { $, $$, esc, josa, fmtDate, I } = A;
  const S = () => A.state;
  const DEFAULT = { gu: '종로구', date: '2026-12-26', time: '12:00', kind: 'all', zone: 'any', verdict: 'ok,check', q: '', selected: null };
  const search = () => (S().search ||= { ...DEFAULT });
  const ORDER = { ok: 0, check: 1, no: 2 };
  const tick = () => A.svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', { size: 14, sw: 2.6, cls: 'chip__tick' });
  const radioChips = (name, opts, value) =>
    `<div class="chips">${opts.map(([v, l]) => `<label class="chip"><input type="radio" name="${name}" value="${v}"${v === value ? ' checked' : ''}><span>${tick()}${l}</span></label>`).join('')}</div>`;

  function results(f) {
    const zones = { indoor: ['indoor', 'both'], outdoor: ['outdoor', 'both'] }[f.zone];
    const allowed = f.verdict.split(',');
    return Object.values(P)
      .filter((p) => p.sido === '서울' && (!f.gu || p.gu === f.gu))
      .filter((p) => f.kind === 'all' || p.kind === f.kind)
      .filter((p) => !zones || zones.includes(p.area))
      .filter((p) => allowed.includes(p.status))
      .filter((p) => !f.q || p.name.toLowerCase().includes(f.q.toLowerCase()))
      .sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name, 'ko'));
  }

  function rowHTML(p, i, selected) {
    const photo = PHOTO[p.id];
    return `<li class="prow${p.id === selected ? ' is-selected' : ''}" data-row="${p.id}">
      <button type="button" class="prow__select" data-select="${p.id}" aria-pressed="${p.id === selected}">
        <span class="prow__idx prow__idx--${p.status} num" aria-hidden="true">${i + 1}</span>
        <span class="prow__meta">${p.gu} ${KIND[p.kind]}</span>
        <span class="prow__name">${esc(p.name)}</span>
        <span class="prow__reason">${A.zoneHTML(p)}${esc(A.reasonText(p))}</span>
        <span class="prow__src">${A.srcText(p)}${A.flagsHTML(p)}</span>
      </button>
      <div class="prow__side">${A.badge(p.status)}${photo ? `<img class="prow__thumb" src="${photo.thumb}" alt="${esc(p.name)} 사진, 한국관광공사" loading="lazy">` : ''}
        <a class="text-link prow__link" href="#/places/${p.id}">자세히<span class="sr-only">, ${esc(p.name)}</span></a></div>
    </li>`;
  }

  function mapCard(p) {
    if (!p) return '';
    return `<div class="map__card"><div><strong>${esc(p.name)}</strong><span class="hint">${p.gu} ${KIND[p.kind]}</span></div>${A.badge(p.status)}<a class="btn btn--primary btn--sm" href="#/places/${p.id}">자세히 보기</a></div>`;
  }

  function renderResults(root) {
    const f = search();
    const list = results(f);
    if (f.selected && !list.some((p) => p.id === f.selected)) f.selected = null;
    const rows = $('[data-rows]', root);
    rows.classList.remove('is-refreshing');
    rows.setAttribute('aria-busy', 'false');
    const where = `서울 ${f.gu || '전체'}, ${fmtDate(f.date)} ${f.time} 기준`;
    $('[data-count]', root).innerHTML = `<strong class="num">${list.length}곳</strong>${where}`;
    const count = (s) => list.filter((p) => p.status === s).length;
    $('[data-tally]', root).innerHTML = ['ok', 'check', 'no']
      .filter((s) => f.verdict.includes(s))
      .map((s) => `<span class="badge badge--${s}">${window.DD.STATUS[s]} <span class="num">${count(s)}</span></span>`)
      .join('');
    rows.innerHTML = list.length
      ? list.map((p, i) => rowHTML(p, i, f.selected)).join('')
      : `<li class="empty-state"><p>${f.q ? `‘${esc(f.q)}’에 맞는 장소가 없어요.` : '조건에 맞는 장소가 없어요.'}</p><p class="hint">이름을 줄이거나 필터를 풀어 보세요.</p><button type="button" class="btn btn--secondary btn--sm" style="margin-top:12px" data-reset>필터 모두 풀기</button></li>`;
    $('[data-pager]', root).hidden = !list.length;
    $('[data-search-map]', root).innerHTML = window.DDMap.search({ places: list, selected: f.selected }) + mapCard(P[f.selected]);
    A.persist();
  }

  function select(root, id, from) {
    const f = search();
    f.selected = f.selected === id && from === 'list' ? null : id;
    A.persist();
    $$('[data-row]', root).forEach((r) => {
      const on = Number(r.dataset.row) === f.selected;
      r.classList.toggle('is-selected', on);
      $('[data-select]', r).setAttribute('aria-pressed', String(on));
    });
    const map = $('[data-search-map]', root);
    $$('.mk', map).forEach((m) => m.classList.toggle('is-selected', Number(m.dataset.mk) === f.selected));
    const sel = $(`.mk[data-mk="${f.selected}"]`, map);
    sel?.parentNode.appendChild(sel);
    $('.map__card', map)?.remove();
    map.insertAdjacentHTML('beforeend', mapCard(P[f.selected]));
    if (from === 'map' && f.selected) $(`[data-row="${id}"]`, root)?.scrollIntoView({ block: 'nearest', behavior: A.reduced() ? 'auto' : 'smooth' });
  }

  A.screens.places = () => {
    const f = search();
    return {
      title: '장소 찾기',
      html: `<div class="page-head"><div><h1 class="h1">장소 찾기</h1><p class="lead">방문할 날짜와 시각에 반려견과 함께 들어갈 수 있는지 장소마다 판정해 보여 드려요.</p></div></div>
        <div class="search-layout">
          <form class="filters" data-filters aria-label="검색 조건">
            <div class="filters__head"><h2 class="h3">조건</h2><button type="button" class="btn btn--quiet btn--sm" data-reset>초기화</button></div>
            <div class="field"><label class="field__label" for="f-sido">지역</label><select class="select" id="f-sido" name="sido"><option>서울</option><option>경기</option><option>인천</option></select></div>
            <div class="field"><label class="field__label" for="f-gu">시·군·구</label><select class="select" id="f-gu" name="gu"><option value="">서울 전체</option>${DISTRICTS.서울.map((g) => `<option${g === f.gu ? ' selected' : ''}>${g}</option>`).join('')}</select></div>
            <div class="field"><label class="field__label" for="f-date">방문일</label><input class="input" type="date" id="f-date" name="date" value="${f.date}" min="${A.TODAY}"></div>
            <div class="field"><label class="field__label" for="f-time">방문 시각</label><input class="input" type="time" id="f-time" name="time" value="${f.time}" step="1800"></div>
            <fieldset><legend class="legend">장소 종류</legend>${radioChips('kind', [['all', '전체'], ['attraction', '여행지'], ['restaurant', '식당'], ['cafe', '카페']], f.kind)}</fieldset>
            <fieldset><legend class="legend">동반 구역</legend>${radioChips('zone', [['any', '상관없음'], ['indoor', '실내'], ['outdoor', '야외']], f.zone)}</fieldset>
            <div class="field"><label class="field__label" for="f-verdict">판정 결과</label><select class="select" id="f-verdict" name="verdict">
              ${[['ok', '조건 충족만'], ['ok,check', '조건 충족과 확인 필요'], ['ok,check,no', '조건 불일치까지 모두']].map(([v, l]) => `<option value="${v}"${v === f.verdict ? ' selected' : ''}>${l}</option>`).join('')}</select>
              <span class="hint">구역 조건을 고르면 구역을 아직 모르는 곳은 빠져요.</span></div>
          </form>
          <div class="results">
            <form class="searchbar" role="search" data-searchbar><label class="sr-only" for="q">장소 이름</label><input class="input" id="q" name="q" value="${esc(f.q)}" placeholder="장소 이름으로 찾기" autocomplete="off"><button class="btn btn--primary" type="submit">찾기</button></form>
            <div class="results__head"><p class="results__count" data-count role="status"></p><div class="tally" data-tally></div></div>
            <ol class="prows" data-rows aria-busy="false" aria-label="검색 결과"></ol>
            <div class="pager" data-pager><button type="button" class="btn btn--quiet btn--sm" aria-disabled="true">이전</button><span class="num">1 / 1 페이지</span><button type="button" class="btn btn--quiet btn--sm" aria-disabled="true">다음</button></div>
          </div>
          <div class="search-map"><div class="map" data-search-map></div></div>
        </div>`,
      mount(root) {
        renderResults(root);
        if (f.selected) $(`[data-row="${f.selected}"]`, root)?.scrollIntoView({ block: 'center' });
        let seq = 0;
        const research = async () => {
          const id = ++seq;
          const rows = $('[data-rows]', root);
          const t = setTimeout(() => {
            rows.classList.add('is-refreshing');
            rows.setAttribute('aria-busy', 'true');
            $('[data-count]', root).textContent = '검색 중';
          }, 400);
          await A.sleep(650);
          clearTimeout(t);
          if (id === seq) renderResults(root);
        };
        $('[data-filters]', root).addEventListener('change', (e) => {
          const el = e.target;
          if (el.name in DEFAULT || el.name === 'gu') search()[el.name] = el.value;
          research();
        });
        $('[data-searchbar]', root).addEventListener('submit', (e) => {
          e.preventDefault();
          search().q = $('#q', root).value.trim();
          research();
        });
        root.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-select]');
          if (btn) return select(root, Number(btn.dataset.select), 'list');
          const mk = e.target.closest('[data-search-map] .mk');
          if (mk) return select(root, Number(mk.dataset.mk), 'map');
          if (e.target.closest('[data-reset]')) {
            S().search = { ...DEFAULT, verdict: 'ok,check,no', gu: '', q: '' };
            A.persist();
            A.render();
            $('#q').focus();
          }
        });
      },
    };
  };

  /* ───────── S04 장소 상세 ───────── */
  function nearbyOf(p) {
    return Object.values(P)
      .filter((o) => o.kind !== p.kind && o.id !== p.id)
      .map((o) => ({ o, d: A.dist(p, o) }))
      .filter((x) => x.d <= 1000)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);
  }
  function inquiryText(p, f) {
    const asks = [];
    if (p.flags.includes('시간 미확인') || !p.hours) asks.push('그날 영업하시는지');
    if (!p.area) asks.push('실내와 야외 중 어디까지 함께 들어갈 수 있는지');
    if (p.reasons.some((r) => r.includes('오래'))) asks.push('지금도 반려견과 함께 들어갈 수 있는지');
    return `안녕하세요. ${fmtDate(f.date)} ${Number(f.time.slice(0, 2))}시쯤 반려견과 방문하려고 해요. ${asks.join(', ')} 알려 주실 수 있을까요?`;
  }

  A.screens.place = ({ params }) => {
    const p = P[params[0]];
    if (!p) return A.screens.notFound();
    const f = search();
    const photo = PHOTO[p.id];
    const near = nearbyOf(p);
    const size = (p.policy.match(/입장 가능 크기: (.+)/) || [])[1];
    const codes = new Set(p.supplies.map((s) => window.DD.SUPPLY_CODE[s]).filter(Boolean));
    const tips = window.DD.KIND_TIPS[p.kind].filter((t) => !t.codes?.some((c) => codes.has(c))).map((t) => t.text);
    const reviews = [...S().newReviews, ...REVIEWS].filter((r) => r.place === p.id);
    const startHref = p.id === 213 ? '#/courses/new?draft=1' : '#/courses/new?fresh=1';
    return {
      title: p.name,
      html: `<a class="back-link" href="#/places">${I.back}장소 목록으로</a>
        <div class="split">
          <div>
            ${photo ? `<figure class="detail-photo"><img src="${photo.src}" alt="${esc(p.name)} 풍경">${A.credit(p.id)}</figure>` : ''}
            <div class="detail-head">${photo ? '' : A.kindTile(p.kind)}<div>
              <p class="detail-head__meta">${p.sido} ${p.gu} ${KIND[p.kind]}</p>
              <h1 class="h1" style="margin-top:4px">${esc(p.name)}</h1>
              <p class="detail-head__addr">${esc(p.addr || '도로명주소가 자료에 없어요.')}</p></div></div>
            <section class="verdict" aria-labelledby="verdict-title">
              <div class="verdict__head"><h2 class="verdict__when" id="verdict-title">${fmtDate(f.date)} ${f.time}에 간다면</h2>${A.badge(p.status)}</div>
              <dl class="facts">
                <div class="fact"><dt>영업시간</dt><dd>${p.hours || '자료에 없어요'}</dd></div>
                <div class="fact"><dt>쉬는 날</dt><dd>${p.closed || '자료에 없어요'}</dd></div>
                <div class="fact"><dt>동반 구역</dt><dd>${p.area ? A.zoneHTML(p) : '아직 확인하지 못했어요'}${p.areaNote ? `<span class="hint" style="display:block">${esc(p.areaNote)}</span>` : ''}</dd></div>
                <div class="fact"><dt>입장 가능 크기</dt><dd>${size || '자료에 없어요'}</dd></div>
              </dl>
              <div class="verdict__body">
                <ul class="verdict__reasons">${(p.status === 'ok' ? ['방문 시각에 문을 열고, 동반 규정을 확인했어요.'] : p.reasons).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
                ${p.status === 'check' ? `<div class="inquiry"><label class="field__label" for="inq">방문 전에 물어볼 말</label><textarea class="input" id="inq" rows="3" readonly>${esc(inquiryText(p, f))}</textarea><div><button type="button" class="btn btn--secondary btn--sm" data-copy-inq>${I.copy}문구 복사</button></div></div>` : ''}
              </div>
            </section>
            <section class="rule" aria-labelledby="rule-title"><h2 class="h2" id="rule-title">동반 규정 원문</h2>
              <div class="rule__box"><p class="rule__text">${esc(p.policy)}</p><p class="rule__src">${A.srcText(p)}</p></div></section>
            <section class="detail-section" aria-labelledby="bring-title"><h2 class="h2" id="bring-title">챙길 것</h2>
              <ul class="supply-list"><li class="supply"><span class="supply__icon">${I.paw}</span><div>
                <div class="supply__line" style="margin-top:0"><span class="supply__kind">규정</span>${p.supplies.length ? `<div class="supply__tags">${p.supplies.map((s) => `<span class="tag">${esc(s)}</span>`).join('')}${p.supplies.includes('이동장') ? '<span class="alert-tag">이동장 필수</span>' : ''}</div>` : '<span>장소 자료에 적힌 준비물이 없어요.</span>'}</div>
                <div class="supply__line"><span class="supply__kind">추천</span><span>${tips.join(', ')}</span></div></div></li></ul></section>
            <section class="detail-section" aria-labelledby="prv-title"><h2 class="h2" id="prv-title">이 장소 후기 <span class="hint num">${reviews.length}개</span></h2>
              ${reviews.length ? reviews.map((r) => `<article class="rv" style="grid-template-columns:minmax(0,1fr)"><div><div class="rv__head"><p class="rv__place"><a href="#/reviews/${r.id}">${esc(r.author)}님의 후기</a></p>${A.stars(r.rating)}</div><p class="rv__by">${A.fmtDateY(r.date)} 방문</p><p class="rv__text">${esc(r.text)}</p><div class="rv__meta">${r.dogs.map(A.dogPill).join('')}</div></div></article>`).join('')
                : `<p class="empty-state">아직 이 장소 후기가 없어요. 다녀왔다면 첫 후기를 남겨 주세요. <a class="text-link" href="#/reviews/new?place=${p.id}">후기 쓰기</a></p>`}
            </section>
          </div>
          <div class="side sticky">
            <div class="map">${window.DDMap.place({ place: p, nearby: near.map((x) => x.o) })}<p class="map__caption">1km 안 다른 종류 장소</p></div>
            <section class="panel" aria-labelledby="near-title"><h2 class="h3" id="near-title">1km 안 다른 종류</h2>
              ${near.length ? `<ol class="nearby" style="margin-top:10px">${near.map((x, i) => `<li class="nearby__row"><div><a class="nearby__name" href="#/places/${x.o.id}"><span class="num">${i + 1}.</span> ${esc(x.o.name)}</a><p class="nearby__meta">${KIND[x.o.kind]}, 직선 ${A.km(x.d)}</p></div>${A.badge(x.o.status)}</li>`).join('')}</ol>`
                : '<p class="hint" style="margin-top:8px">1km 안에 다른 종류 장소가 없어요.</p>'}
            </section>
            ${p.kind === 'attraction' ? `<a class="btn btn--primary btn--lg btn--block" href="${startHref}">이 여행지에서 댕댕 코스 시작</a>` : ''}
          </div>
        </div>`,
      mount(root) {
        root.addEventListener('click', async (e) => {
          if (!e.target.closest('[data-copy-inq]')) return;
          const ok = await A.copyText($('#inq', root).value, $('#inq', root));
          ok ? A.notify('문의 문구를 복사했어요.') : A.announce('선택된 문구를 직접 복사해 주세요.');
        });
      },
    };
  };
})();
