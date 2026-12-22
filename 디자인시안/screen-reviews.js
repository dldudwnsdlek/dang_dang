/* 댕댕트립 새 디자인 시안 · S06 방문 후기 (목록, 상세, 쓰기·고치기) */
(() => {
  const A = window.App;
  const { P, PHOTO, KIND, AREA, REVIEWS, COMMENTS, COURSES } = window.DD;
  const { $, $$, esc, fmtDateY, I } = A;
  const S = () => A.state;
  const md = (iso) => {
    const p = A.dparts(iso);
    return `${p.m}월 ${p.d}일`;
  };
  const seg = (name, opts, value) =>
    `<div class="seg">${opts.map(([v, l]) => `<label class="seg__opt"><input type="radio" name="${name}" value="${v}"${String(v) === String(value) ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
  const TICK = '<span class="tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span>';
  const gone = (title, text, href, label) => ({
    title,
    html: `<div class="auth"><div class="auth__form"><h1 class="h1">${title}</h1><p class="lead">${text}</p><div class="page-head__actions"><a class="btn btn--primary" href="${href}">${label}</a></div></div></div>`,
  });

  /* ───────── 후기 모델: 시안 자료 + 이 브라우저에서 쓰고 고치고 지운 것 ───────── */
  const edits = () => (S().editedReviews ||= {});
  const removed = () => (S().deletedReviews ||= {});
  const allReviews = () =>
    [...S().newReviews, ...REVIEWS].filter((r) => !removed()[r.id]).map((r) => ({ ...r, ...(edits()[r.id] || {}) }));
  const reviewById = (id) => allReviews().find((r) => r.id === Number(id));
  const isMine = (r) => S().loggedIn && r.author === S().nickname;
  const likeCount = (r) => r.likes + (S().likes[r.id] ? 1 : 0);
  const commentsOf = (id) =>
    [...(COMMENTS[id] || []), ...(S().newComments[id] || [])].filter((c) => !(S().deletedComments[id] || []).includes(c.id));

  /** 지난 코스의 한 장소에 내가 쓴 후기 (S05·S07에서 ‘내 후기 보기’로 쓴다) */
  A.reviewFor = (courseId, placeId) => allReviews().find((r) => isMine(r) && r.course === Number(courseId) && r.place === placeId);
  const pastCourses = () =>
    Object.keys(COURSES)
      .map((k) => A.courseOf(k))
      .filter((c) => !c.deleted && c.date < A.TODAY)
      .sort((a, b) => b.date.localeCompare(a.date));
  const pendingStops = () =>
    pastCourses().flatMap((c) => c.items.filter((it) => !A.reviewFor(c.id, it.place)).map((it) => ({ course: c.id, title: c.title, date: c.date, place: it.place })));

  /* ───────── 목록 ───────── */
  const RF = { size: 'all', multi: false, place: '', sort: 'new' };
  const rf = () => (S().reviewFilter ||= { ...RF });
  function filtered() {
    const f = rf();
    const q = f.place.trim().toLowerCase();
    return allReviews()
      .filter((r) => f.size === 'all' || r.dogs.some((d) => A.sizeOf(d.weight) === f.size))
      .filter((r) => !f.multi || r.dogs.length > 1)
      .filter((r) => !q || P[r.place].name.toLowerCase().includes(q))
      .sort((a, b) => (f.sort === 'likes' ? likeCount(b) - likeCount(a) : 0) || b.date.localeCompare(a.date) || b.id - a.id);
  }
  const thumb = (r) =>
    PHOTO[r.place]
      ? `<img class="rv__photo" src="${PHOTO[r.place].thumb}" alt="" loading="lazy">`
      : `<span class="rv__photo rv__photo--tile" aria-hidden="true">${A.KIND_ICON[P[r.place].kind]}</span>`;
  function rowHTML(r) {
    return `<li class="rv">
      ${thumb(r)}
      <div>
        <div class="rv__head"><h2 class="rv__place"><a href="#/reviews/${r.id}">${esc(P[r.place].name)}</a></h2>${A.stars(r.rating)}</div>
        <p class="rv__by">${esc(r.author)}, ${md(r.date)} 방문, ${AREA[r.zone]} 이용</p>
        <p class="rv__text rv__text--clamp">${esc(r.text)}</p>
        <div class="rv__meta">${r.dogs.map(A.dogPill).join('')}</div>
        <p class="rv__counts num">좋아요 ${likeCount(r)}, 댓글 ${commentsOf(r.id).length}</p>
      </div></li>`;
  }
  function inviteHTML() {
    if (!S().loggedIn)
      return `<section class="panel write-invite" aria-labelledby="wi-title">
        <h2 class="h2" id="wi-title">다녀온 곳을 남겨 주세요</h2>
        <p class="hint">로그인하면 지난 코스의 장소와 날짜를 채운 채로 후기를 쓸 수 있어요.</p>
        <a class="btn btn--primary" href="#/login?next=${encodeURIComponent('/reviews')}">로그인하고 후기 쓰기</a></section>`;
    const todo = pendingStops();
    return `<section class="panel write-invite" aria-labelledby="wi-title">
      <h2 class="h2" id="wi-title">후기를 기다리는 장소</h2>
      ${todo.length
        ? `<p class="hint">지난 코스에서 아직 후기를 쓰지 않은 곳이에요.</p><ul class="todo-list">${todo
            .map((t) => `<li class="todo"><div><p class="todo__name">${esc(P[t.place].name)}</p><p class="hint">${esc(t.title)}, ${md(t.date)}</p></div>
              <a class="btn btn--secondary btn--sm" href="#/reviews/new?course=${t.course}&place=${t.place}&date=${t.date}">후기 쓰기<span class="sr-only">, ${esc(P[t.place].name)}</span></a></li>`)
            .join('')}</ul>`
        : '<p class="hint">지난 코스의 장소마다 후기를 모두 남겼어요.</p>'}
      <a class="btn btn--quiet btn--sm" href="#/reviews/new">다른 장소 후기 쓰기</a></section>`;
  }
  function renderList(root) {
    const list = filtered();
    $('[data-rv-count]', root).innerHTML = `<strong class="num">${list.length}개</strong> 후기`;
    $('[data-rv-list]', root).innerHTML = list.length
      ? list.map(rowHTML).join('')
      : `<li class="empty-state"><p>조건에 맞는 후기가 없어요.</p><button type="button" class="btn btn--secondary btn--sm" style="margin-top:12px" data-rv-reset>필터 모두 풀기</button></li>`;
  }

  A.screens.reviews = () => {
    const f = rf();
    return {
      title: '방문 후기',
      html: `<div class="page-head"><div><h1 class="h1">방문 후기</h1><p class="lead">반려견과 다녀온 보호자들의 경험이에요. 강아지 크기와 마릿수로 골라 볼 수 있어요.</p></div></div>
        <div class="split">
          <div>
            <form class="review-filters" data-rfilters aria-label="후기 거르기">
              <fieldset><legend class="sr-only">강아지 크기</legend>${seg('size', [['all', '전체'], ['small', '소형견'], ['medium', '중형견'], ['large', '대형견']], f.size)}</fieldset>
              <label class="check check--inline"><input type="checkbox" name="multi"${f.multi ? ' checked' : ''}><span>여러 마리와 간 후기</span></label>
              <label class="sr-only" for="rv-place">장소 이름</label><input class="input input--sm" id="rv-place" name="place" value="${esc(f.place)}" placeholder="장소 이름으로 거르기" autocomplete="off">
              <label class="inline-field">정렬<select class="select select--sm" name="sort"><option value="new"${f.sort === 'new' ? ' selected' : ''}>최신순</option><option value="likes"${f.sort === 'likes' ? ' selected' : ''}>좋아요순</option></select></label>
            </form>
            <div class="list-head"><p data-rv-count role="status"></p><span class="hint">방문 당시의 개인 경험이에요</span></div>
            <ol class="rv-list" data-rv-list></ol>
            <p class="hint" style="margin-top:14px">장소 사진은 한국관광공사 자료예요(공공누리 제1·3유형).</p>
          </div>
          <div class="side sticky">${inviteHTML()}</div>
        </div>`,
      mount(root) {
        renderList(root);
        const form = $('[data-rfilters]', root);
        const read = () => {
          const fd = new FormData(form);
          Object.assign(rf(), { size: fd.get('size'), multi: fd.get('multi') === 'on', place: String(fd.get('place') || ''), sort: fd.get('sort') });
          A.persist();
          renderList(root);
        };
        form.addEventListener('change', read);
        form.addEventListener('input', (e) => e.target.name === 'place' && read());
        form.addEventListener('submit', (e) => e.preventDefault());
        root.addEventListener('click', (e) => {
          if (!e.target.closest('[data-rv-reset]')) return;
          S().reviewFilter = { ...RF };
          A.persist();
          A.render();
          $('[name="size"]', root)?.focus();
        });
      },
    };
  };

  /* ───────── 상세 ───────── */
  function actionsHTML(r) {
    if (isMine(r))
      return `<span class="like-count num">${I.heart}좋아요 ${likeCount(r)}</span>
        <a class="btn btn--secondary btn--sm" href="#/reviews/${r.id}/edit">고치기</a>
        <button type="button" class="btn btn--quiet btn--sm" data-del-review>삭제</button>`;
    const reported = !!S().reported[r.id];
    return `<button type="button" class="btn btn--secondary btn--sm like" data-like aria-pressed="${!!S().likes[r.id]}">${I.heart}<span>좋아요</span><span class="num" data-like-count>${likeCount(r)}</span></button>
      <span class="field-error" data-like-error aria-live="polite"></span>
      <button type="button" class="btn btn--quiet btn--sm" data-report${reported ? ' aria-disabled="true"' : ''}>${I.flag}<span data-report-label>${reported ? '신고했어요' : '신고'}</span></button>`;
  }
  function placeCard(p, note = '') {
    return `<section class="panel place-card" aria-labelledby="pc-title">
      <p class="detail-head__meta">${p.gu} ${KIND[p.kind]}</p>
      <h2 class="h3" id="pc-title"><a href="#/places/${p.id}">${esc(p.name)}</a></h2>
      <div class="place-card__badges">${A.badge(p.status)}${A.zoneHTML(p)}${A.flagsHTML(p)}</div>
      <p class="place-card__reason">${esc(A.reasonText(p))}</p>
      <p class="stop__src">${A.srcText(p)}</p>
      ${note}
      <a class="btn btn--secondary btn--sm" href="#/places/${p.id}">장소 정보와 규정 보기</a></section>`;
  }
  function commentHTML(r, c) {
    const mine = S().loggedIn && c.author === S().nickname;
    return `<li class="comment" data-comment="${c.id}">
      <div class="comment__head"><strong>${esc(c.author)}${c.author === r.author ? '<span class="comment__op">작성자</span>' : ''}</strong><span class="hint num">${md(c.date)}</span></div>
      <p class="comment__text">${esc(c.text)}</p>
      ${mine ? `<div class="comment__actions" data-cm-actions><button type="button" class="btn btn--quiet btn--sm" data-cm-del="${c.id}">삭제</button></div>` : ''}</li>`;
  }
  const commentsList = (r) => {
    const list = commentsOf(r.id);
    return list.length ? list.map((c) => commentHTML(r, c)).join('') : '<li class="empty-state">아직 댓글이 없어요. 궁금한 점을 먼저 남겨 보세요.</li>';
  };

  A.screens.review = ({ params }) => {
    const r = reviewById(params[0]);
    if (!r) return gone('삭제했거나 없는 후기예요', '후기 목록에서 다른 후기를 열어 보세요.', '#/reviews', '후기 목록');
    const p = P[r.place];
    const photo = PHOTO[r.place];
    const here = encodeURIComponent(`/reviews/${r.id}`);
    return {
      title: `${p.name} 후기`,
      html: `<a class="back-link" href="#/reviews">${I.back}후기 목록</a>
        <div class="split">
          <div>
            <article class="rv rv--full" aria-labelledby="rv-title">
              ${photo ? `<figure class="rv__photo-lg"><img src="${photo.src}" alt="${esc(p.name)} 풍경">${A.credit(r.place)}</figure>` : ''}
              <div class="rv__head"><h1 class="rv__place" id="rv-title">${esc(p.name)} 후기</h1>${A.stars(r.rating)}</div>
              <p class="rv__by">${esc(r.author)}님, ${fmtDateY(r.date)} 방문, ${AREA[r.zone]} 이용</p>
              <div class="rv__meta">${r.dogs.map(A.dogPill).join('')}<span class="hint">${r.dogs.length}마리와 함께</span></div>
              <p class="rv__text">${esc(r.text)}</p>
              <p class="disclaimer">방문 당시의 개인 경험이에요. 강아지 정보도 그때 기준이고, 동반 규정은 장소 정보에서 다시 확인해 주세요.</p>
              <div class="rv-actions">${actionsHTML(r)}</div>
              <div class="confirm-bar" data-confirm hidden tabindex="-1"></div>
            </article>
            <section class="detail-section" aria-labelledby="cm-title">
              <h2 class="h2" id="cm-title" tabindex="-1">댓글 <span class="num hint" data-cm-count>${commentsOf(r.id).length}</span></h2>
              <ol class="comments" data-comments>${commentsList(r)}</ol>
              ${S().loggedIn
                ? `<form class="comment-form" data-cm-form novalidate>
                    <label class="field__label" for="cm-text">댓글 남기기</label>
                    <textarea class="input" id="cm-text" rows="3" maxlength="300" placeholder="궁금한 점이나 도움이 된 점을 남겨 주세요" aria-describedby="cm-count cm-error"></textarea>
                    <div class="form-foot"><span class="hint num" id="cm-count" data-counter>0/300</span><button class="btn btn--primary btn--sm" type="submit">댓글 남기기</button></div>
                    <p class="field-error" id="cm-error" data-cm-error aria-live="polite"></p></form>`
                : `<p class="note" style="margin-top:18px">댓글은 로그인한 뒤 남길 수 있어요. <a class="text-link" href="#/login?next=${here}">로그인</a></p>`}
            </section>
          </div>
          <aside class="side sticky">${placeCard(p)}</aside>
        </div>`,
      mount(root) {
        const confirm = $('[data-confirm]', root);
        const ask = (text, yes, label) => {
          confirm.innerHTML = `<span>${text}</span><button type="button" class="btn btn--primary btn--sm" data-confirm-yes="${yes}">${label}</button><button type="button" class="btn btn--quiet btn--sm" data-confirm-no>취소</button>`;
          confirm.hidden = false;
          confirm.focus();
        };
        const refreshComments = () => {
          $('[data-comments]', root).innerHTML = commentsList(r);
          $('[data-cm-count]', root).textContent = commentsOf(r.id).length;
        };
        root.addEventListener('click', (e) => {
          const t = e.target;
          const like = t.closest('[data-like]');
          if (like) {
            if (!S().loggedIn) return A.go(`/login?next=${here}`);
            const on = like.getAttribute('aria-pressed') !== 'true';
            like.setAttribute('aria-pressed', String(on));
            S().likes[r.id] = on;
            A.persist();
            $('[data-like-count]', like).textContent = likeCount(r);
            const heart = $('svg', like);
            heart.classList.remove('pop');
            if (on && !A.reduced()) {
              void heart.getBBox();
              heart.classList.add('pop');
            }
            return;
          }
          const rep = t.closest('[data-report]');
          if (rep) {
            if (!S().loggedIn) return A.go(`/login?next=${here}`);
            if (rep.getAttribute('aria-disabled') === 'true') return;
            return ask('이 후기를 신고할까요? 서로 다른 3명이 신고하면 후기를 가리고 관리자가 확인해요.', 'report', '신고');
          }
          if (t.closest('[data-del-review]')) return ask('이 후기를 삭제할까요? 삭제하면 되돌릴 수 없어요.', 'delete', '삭제');
          if (t.closest('[data-confirm-no]')) {
            const was = $('[data-confirm-yes]', confirm).dataset.confirmYes;
            confirm.hidden = true;
            return $(was === 'report' ? '[data-report]' : '[data-del-review]', root)?.focus();
          }
          const yes = t.closest('[data-confirm-yes]');
          if (yes?.dataset.confirmYes === 'report') {
            S().reported[r.id] = true;
            A.persist();
            confirm.hidden = true;
            const b = $('[data-report]', root);
            b.setAttribute('aria-disabled', 'true');
            $('[data-report-label]', b).textContent = '신고했어요';
            b.focus();
            return A.notify('신고를 접수했어요');
          }
          if (yes?.dataset.confirmYes === 'delete') {
            removed()[r.id] = true;
            A.persist();
            A.notify('후기를 삭제했어요');
            return A.go('/reviews');
          }
          const del = t.closest('[data-cm-del]');
          if (del) {
            del.parentElement.innerHTML = `<span class="hint">이 댓글을 삭제할까요?</span><button type="button" class="btn btn--primary btn--sm" data-cm-yes="${del.dataset.cmDel}">삭제</button><button type="button" class="btn btn--quiet btn--sm" data-cm-no="${del.dataset.cmDel}">취소</button>`;
            return $(`[data-cm-yes="${del.dataset.cmDel}"]`, root).focus();
          }
          const no = t.closest('[data-cm-no]');
          if (no) {
            no.parentElement.innerHTML = `<button type="button" class="btn btn--quiet btn--sm" data-cm-del="${no.dataset.cmNo}">삭제</button>`;
            return $(`[data-cm-del="${no.dataset.cmNo}"]`, root).focus();
          }
          const ok = t.closest('[data-cm-yes]');
          if (ok) {
            const list = (S().deletedComments[r.id] ||= []);
            list.push(Number(ok.dataset.cmYes));
            A.persist();
            refreshComments();
            $('#cm-title', root).focus();
            return A.announce('댓글을 삭제했어요.');
          }
        });
        const form = $('[data-cm-form]', root);
        if (!form) return;
        const ta = $('#cm-text', form);
        ta.addEventListener('input', () => ($('[data-counter]', form).textContent = `${ta.value.length}/300`));
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const text = ta.value.trim();
          const err = $('[data-cm-error]', form);
          if (!text) {
            err.textContent = '댓글 내용을 적어 주세요.';
            ta.setAttribute('aria-invalid', 'true');
            return ta.focus();
          }
          err.textContent = '';
          ta.removeAttribute('aria-invalid');
          (S().newComments[r.id] ||= []).push({ id: Date.now(), author: S().nickname, date: A.TODAY, text });
          A.persist();
          refreshComments();
          ta.value = '';
          $('[data-counter]', form).textContent = '0/300';
          A.announce('댓글을 남겼어요.');
        });
      },
    };
  };

  /* ───────── 쓰기 · 고치기 ───────── */
  function placeSelect(selected) {
    const groups = ['attraction', 'restaurant', 'cafe']
      .map((k) => {
        const list = Object.values(P).filter((p) => p.kind === k).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
        return `<optgroup label="${KIND[k]}">${list.map((p) => `<option value="${p.id}"${p.id === selected ? ' selected' : ''}>${esc(p.name)} (${p.gu})</option>`).join('')}</optgroup>`;
      })
      .join('');
    return `<select class="select" id="rf-place" name="place" aria-describedby="err-place"><option value="">장소를 골라 주세요</option>${groups}</select>`;
  }
  function coursePlaces(c, selected) {
    const times = A.timesOf(c.start);
    return `<div class="dog-options">${c.items
      .map((it, i) => {
        const done = A.reviewFor(c.id, it.place);
        return `<label class="dog-option${done ? ' is-done' : ''}"><input type="radio" name="place" value="${it.place}"${it.place === selected && !done ? ' checked' : ''}${done ? ' disabled' : ''}>${TICK.replace('tick"', 'tick tick--round"')}
          <span class="dog-option__name">${esc(P[it.place].name)}<span>${times[i]} ${KIND[it.kind]}</span></span><span class="dog-option__size">${done ? '후기 있음' : ''}</span></label>`;
      })
      .join('')}</div>`;
  }

  A.screens.reviewForm = ({ params, q }) => {
    const editing = params[0] ? reviewById(params[0]) : null;
    if (params[0] && !editing) return gone('삭제했거나 없는 후기예요', '후기 목록에서 다른 후기를 열어 보세요.', '#/reviews', '후기 목록');
    if (editing && !isMine(editing)) return gone('내가 쓴 후기만 고칠 수 있어요', '다른 보호자의 후기는 읽기만 할 수 있어요.', `#/reviews/${editing.id}`, '후기로 돌아가기');
    const cid = editing ? editing.course : Number(q.get('course')) || null;
    const course = cid && COURSES[cid] ? A.courseOf(cid) : null;
    const fromCourse = !editing && course && !course.deleted && course.date < A.TODAY ? course : null;
    const v = editing || {
      place: Number(q.get('place')) || null,
      date: q.get('date') || fromCourse?.date || '',
      dogs: [],
      zone: null,
      rating: 0,
      text: '',
    };
    if (fromCourse && !fromCourse.items.some((it) => it.place === v.place)) v.place = null;
    const dogs = S().dogs;
    const cancel = editing ? `#/reviews/${editing.id}` : fromCourse ? `#/courses/${fromCourse.id}` : '#/reviews';
    const err = (k) => `<p class="field-error" id="err-${k}" data-err="${k}"></p>`;
    return {
      title: editing ? '후기 고치기' : '후기 쓰기',
      html: `<a class="back-link" href="${cancel}">${I.back}${editing ? '후기로 돌아가기' : fromCourse ? '지난 코스로 돌아가기' : '후기 목록'}</a>
        <div class="page-head"><div><h1 class="h1">${editing ? '후기 고치기' : '후기 쓰기'}</h1><p class="lead">다음 보호자가 미리 알 수 있게 함께 머문 곳과 분위기를 남겨 주세요.</p></div></div>
        <div class="split">
          <form class="review-form" data-review-form novalidate>
            ${fromCourse ? `<p class="from-course"><strong>${esc(fromCourse.title)}</strong>에서 이어 쓰는 후기예요. 코스의 방문일과 장소를 채워 뒀어요.</p>` : ''}
            ${editing
              ? `<div class="field"><span class="field__label">장소</span><p class="fixed-value">${esc(P[editing.place].name)} <span class="hint">${KIND[P[editing.place].kind]}, 장소는 바꿀 수 없어요</span></p><input type="hidden" name="place" value="${editing.place}"></div>`
              : fromCourse
                ? `<fieldset class="field"><legend class="legend">어느 곳 후기인가요?</legend>${coursePlaces(fromCourse, v.place)}${err('place')}</fieldset>`
                : `<div class="field"><label class="field__label" for="rf-place">장소</label>${placeSelect(v.place)}${err('place')}</div>`}
            <div class="field"><label class="field__label" for="rf-date">방문일</label><input class="input input--date" type="date" id="rf-date" name="date" max="${A.TODAY}" value="${v.date}" aria-describedby="err-date">${fromCourse ? '<span class="hint">지난 코스 날짜로 채웠어요.</span>' : ''}${err('date')}</div>
            <fieldset class="field"><legend class="legend">함께 간 강아지<span class="legend__aside">여러 마리 고를 수 있어요</span></legend>
              ${dogs.length
                ? `<div class="dog-options">${dogs
                    .map((d) => `<label class="dog-option"><input type="checkbox" name="dog" value="${d.id}"${v.dogs.some((x) => x.name === d.name) ? ' checked' : ''}>${TICK}<span class="dog-option__name">${esc(d.name)}<span>${A.kg(d.weight)}</span></span><span class="dog-option__size">${window.DD.SIZE[A.sizeOf(d.weight)]}</span></label>`)
                    .join('')}</div><p class="hint">방문 당시의 이름과 몸무게, 크기가 후기에 그대로 남아요. 나중에 프로필을 고쳐도 바뀌지 않아요.</p>`
                : `<p class="note">등록한 강아지가 없어요. <a class="text-link" href="#/dogs/new">내 강아지 등록하기</a></p>`}
              ${err('dogs')}</fieldset>
            <fieldset class="field"><legend class="legend">어디에서 머물렀나요?</legend>${seg('zone', [['indoor', '실내'], ['outdoor', '야외']], v.zone)}${err('zone')}</fieldset>
            <fieldset class="field"><legend class="legend">평점</legend>
              <div class="rating" data-rating>${[1, 2, 3, 4, 5].map((n) => `<label class="${n <= v.rating ? 'is-on' : ''}"><input type="radio" name="rating" value="${n}"${n === v.rating ? ' checked' : ''} aria-label="5점 중 ${n}점">${I.star}</label>`).join('')}
                <span class="rating__value num" data-rating-value>${v.rating ? `${v.rating}점` : '별을 눌러 골라 주세요'}</span></div>${err('rating')}</fieldset>
            <div class="field"><label class="field__label" for="rf-text">후기</label>
              <textarea class="input" id="rf-text" name="text" rows="7" maxlength="1000" placeholder="들어간 구역, 붐볐던 시간, 직원 안내처럼 다음 보호자에게 도움이 될 이야기를 적어 주세요." aria-describedby="rf-count err-text">${esc(v.text)}</textarea>
              <span class="hint num" id="rf-count" data-counter>${v.text.length.toLocaleString()}/1,000</span>${err('text')}</div>
            <div class="form-actions"><button class="btn btn--primary btn--lg" type="submit" data-submit>${editing ? '고친 내용 저장' : '후기 올리기'}</button><a class="btn btn--quiet" href="${cancel}">취소</a></div>
          </form>
          <aside class="side sticky" data-place-side></aside>
        </div>`,
      mount(root) {
        const form = $('[data-review-form]', root);
        const side = $('[data-place-side]', root);
        const showPlace = () => {
          const id = Number(new FormData(form).get('place'));
          side.innerHTML = P[id]
            ? placeCard(P[id], '<p class="hint">후기는 장소 정보 화면에도 함께 보여요.</p>')
            : '<section class="panel"><p class="hint">장소를 고르면 동반 구역과 규정을 여기에 보여 드려요.</p></section>';
        };
        showPlace();
        const clearErr = (input) => {
          const el = $(`[data-err="${input.name === 'dog' ? 'dogs' : input.name}"]`, form);
          if (el) el.textContent = '';
          input.removeAttribute('aria-invalid');
        };
        form.addEventListener('change', (e) => {
          clearErr(e.target);
          if (e.target.name === 'place') showPlace();
          if (e.target.name === 'rating') {
            const n = Number(e.target.value);
            $$('[data-rating] label', form).forEach((l, i) => l.classList.toggle('is-on', i < n));
            $('[data-rating-value]', form).textContent = `${n}점`;
          }
        });
        const ta = $('#rf-text', form);
        ta.addEventListener('input', () => {
          $('[data-counter]', form).textContent = `${ta.value.length.toLocaleString()}/1,000`;
          if (ta.value.trim()) clearErr(ta);
        });
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = $('[data-submit]', form);
          if (btn.getAttribute('aria-busy') === 'true') return;
          const fd = new FormData(form);
          const place = Number(fd.get('place'));
          const date = String(fd.get('date') || '');
          const dogIds = fd.getAll('dog').map(Number);
          const zone = fd.get('zone');
          const rating = Number(fd.get('rating'));
          const text = String(fd.get('text') || '').trim();
          const errs = {};
          if (!place) errs.place = '후기를 남길 장소를 골라 주세요.';
          else if (!editing && fromCourse && A.reviewFor(fromCourse.id, place)) errs.place = '이 장소에는 이미 후기를 남겼어요.';
          if (!date) errs.date = '방문일을 골라 주세요.';
          else if (date > A.TODAY) errs.date = '방문일은 오늘이나 그 전 날짜만 고를 수 있어요.';
          if (!dogIds.length) errs.dogs = '함께 간 강아지를 한 마리 이상 골라 주세요.';
          if (!zone) errs.zone = '실내와 야외 중 머문 곳을 골라 주세요.';
          if (!rating) errs.rating = '별을 눌러 평점을 골라 주세요.';
          if (!text) errs.text = '후기 내용을 적어 주세요.';
          $$('[data-err]', form).forEach((el) => (el.textContent = errs[el.dataset.err] || ''));
          [['place', '#rf-place'], ['date', '#rf-date'], ['text', '#rf-text']].forEach(([k, s]) => {
            const el = $(s, form);
            if (el) errs[k] ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid');
          });
          const firstBad = Object.keys(errs)[0];
          if (firstBad) {
            const target = { place: '[name="place"]:not([disabled])', date: '#rf-date', dogs: '[name="dog"]', zone: '[name="zone"]', rating: '[name="rating"]', text: '#rf-text' }[firstBad];
            $(target, form)?.focus();
            return A.announce(`입력을 확인해 주세요. 고칠 곳이 ${Object.keys(errs).length}곳이에요.`);
          }
          btn.setAttribute('aria-busy', 'true');
          btn.textContent = editing ? '저장하고 있어요' : '올리고 있어요';
          await A.sleep(600);
          const copies = S().dogs.filter((d) => dogIds.includes(d.id)).map((d) => ({ name: d.name, weight: d.weight }));
          if (editing) {
            edits()[editing.id] = { date, dogs: copies, zone, rating, text };
            A.persist();
            A.notify('후기를 고쳤어요');
            return A.go(`/reviews/${editing.id}`);
          }
          const id = Math.max(100, ...S().newReviews.map((x) => x.id)) + 1;
          S().newReviews.unshift({ id, place, author: S().nickname, date, course: fromCourse?.id ?? null, dogs: copies, zone, rating, likes: 0, text });
          A.persist();
          A.notify('후기를 올렸어요');
          A.go(`/reviews/${id}`);
        });
      },
    };
  };
})();
