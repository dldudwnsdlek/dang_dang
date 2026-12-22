/* 댕댕트립 새 디자인 시안 · S07 내 코스, S02 내 강아지, S08 로그인·가입, 없는 화면 */
(() => {
  const A = window.App;
  const { P, KIND, SIZE, COURSES } = window.DD;
  const { $, $$, esc, josa, I } = A;
  const S = () => A.state;
  const goOrRender = (path) => (location.hash === '#' + path ? A.render() : A.go(path));
  function setErrors(form, errs) {
    $$('[data-err]', form).forEach((el) => {
      el.textContent = errs[el.dataset.err] || '';
      const input = el.closest('.field')?.querySelector('.input');
      if (input) errs[el.dataset.err] ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid');
    });
  }
  const err = (k, id) => `<p class="field-error" id="${id}" data-err="${k}"></p>`;
  const WEIGHT_RE = /^\d{1,2}(\.\d)?$/;
  const weightOk = (raw) => WEIGHT_RE.test(raw) && Number(raw) >= 0.5 && Number(raw) <= 99.9;

  /* ───────── S07 내 코스 ───────── */
  function tripHTML(c, past) {
    const d = A.dparts(c.date);
    const times = A.timesOf(c.start);
    const days = Math.round((Date.parse(c.date) - Date.parse(A.TODAY)) / 86400000);
    const when = past ? '다녀온 코스' : days === 0 ? '오늘 떠나요' : `${days}일 남았어요`;
    return `<article class="trip">
      <div class="trip__date"><span class="trip__day num">${d.d}</span><span class="trip__month">${d.y !== 2026 ? `${d.y}년 ` : ''}${d.m}월 ${d.w}요일</span></div>
      <div>
        <h3 class="trip__title"><a href="#/courses/${c.id}">${esc(c.title)}</a></h3>
        <p class="trip__meta">${c.region}, 반경 ${c.radius}km, ${when}</p>
        <ol class="mini-route${past ? ' mini-route--past' : ''}">${c.items
          .map((it, i) => {
            const p = P[it.place];
            let act = '';
            if (past) {
              const done = A.reviewFor?.(c.id, p.id);
              act = done
                ? `<a class="text-link" href="#/reviews/${done.id}">내 후기 보기<span class="sr-only">, ${esc(p.name)}</span></a>`
                : `<a class="btn btn--secondary btn--sm" href="#/reviews/new?course=${c.id}&place=${p.id}&date=${c.date}">후기 쓰기<span class="sr-only">, ${esc(p.name)}</span></a>`;
            }
            return `<li><span class="mini-route__time num">${times[i]}</span><span class="mini-route__dot" aria-hidden="true"></span><span class="mini-route__name">${esc(p.name)}<span class="mini-route__kind">${KIND[it.kind]}</span></span><span>${act}</span></li>`;
          })
          .join('')}</ol>
      </div></article>`;
  }
  const emptyTrips = (key) =>
    key === 'upcoming'
      ? `<div class="empty-state"><p>예정된 코스가 없어요.</p><a class="btn btn--secondary btn--sm" style="margin-top:12px" href="#/courses/new?fresh=1">댕댕 코스 만들기</a></div>`
      : '<div class="empty-state"><p>아직 다녀온 코스가 없어요. 방문일이 지나면 여기로 옮겨져요.</p></div>';

  A.screens.myCourses = ({ q }) => {
    const all = Object.keys(COURSES).map((k) => A.courseOf(k)).filter((c) => !c.deleted);
    const lists = {
      upcoming: all.filter((c) => c.date >= A.TODAY).sort((a, b) => a.date.localeCompare(b.date)),
      past: all.filter((c) => c.date < A.TODAY).sort((a, b) => b.date.localeCompare(a.date)),
    };
    let tab = q.get('status') === 'past' ? 'past' : 'upcoming';
    const LABEL = { upcoming: '예정된 코스', past: '지난 코스' };
    return {
      title: '내 코스',
      html: `<div class="page-head"><div><h1 class="h1">내 코스</h1><p class="lead">저장한 하루 일정을 날짜순으로 모았어요. 다녀온 코스에서는 장소마다 후기를 남길 수 있어요.</p></div>
          <div class="page-head__actions"><a class="btn btn--primary btn--sm" href="#/courses/new?fresh=1">${I.plus}새 코스 만들기</a></div></div>
        <div class="tabs" role="tablist" aria-label="코스 구분">${['upcoming', 'past']
          .map((k) => `<button type="button" class="tabs__btn" role="tab" id="tab-${k}" data-tab="${k}" aria-controls="panel-${k}" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}">${LABEL[k]}<span class="tabs__count num">${lists[k].length}</span></button>`)
          .join('')}<span class="tabs__bar" aria-hidden="true"></span></div>
        ${['upcoming', 'past']
          .map((k) => `<div class="trips" role="tabpanel" id="panel-${k}" aria-labelledby="tab-${k}" tabindex="0"${k === tab ? '' : ' hidden'}>${lists[k].length ? lists[k].map((c) => tripHTML(c, k === 'past')).join('') : emptyTrips(k)}</div>`)
          .join('')}`,
      mount(root) {
        const tabs = $('.tabs', root);
        const bar = $('.tabs__bar', root);
        const place = (animate) => {
          if (!bar.isConnected) return ro.disconnect();
          const btn = $(`[data-tab="${tab}"]`, root);
          const still = !animate || A.reduced();
          if (still) bar.style.transition = 'none';
          bar.style.width = `${btn.offsetWidth}px`;
          bar.style.transform = `translateX(${btn.offsetLeft}px)`;
          if (still) {
            void bar.offsetWidth;
            bar.style.transition = '';
          }
        };
        const ro = new ResizeObserver(() => place(false));
        ro.observe(tabs);
        document.fonts?.ready.then(() => place(false));
        place(false);
        const select = (key, focus) => {
          tab = key;
          $$('[role="tab"]', root).forEach((b) => {
            const on = b.dataset.tab === key;
            b.setAttribute('aria-selected', String(on));
            b.tabIndex = on ? 0 : -1;
          });
          $$('[role="tabpanel"]', root).forEach((p) => (p.hidden = p.id !== `panel-${key}`));
          place(true);
          history.replaceState(null, '', `#/my/courses?status=${key}`);
          if (focus) $(`[data-tab="${key}"]`, root).focus();
        };
        tabs.addEventListener('click', (e) => {
          const b = e.target.closest('[data-tab]');
          if (b) select(b.dataset.tab);
        });
        tabs.addEventListener('keydown', (e) => {
          const other = tab === 'upcoming' ? 'past' : 'upcoming';
          const next = { ArrowRight: other, ArrowLeft: other, Home: 'upcoming', End: 'past' }[e.key];
          if (!next) return;
          e.preventDefault();
          select(next, true);
        });
      },
    };
  };

  /* ───────── S02 내 강아지 ───────── */
  const MAX_DOGS = 10;
  const RANGE = { small: '10kg 미만', medium: '10kg 이상 25kg 미만', large: '25kg 이상' };
  function sizeText(raw) {
    raw = String(raw ?? '').trim();
    if (!raw) return '몸무게를 적으면 크기를 알려 드려요.';
    if (!weightOk(raw)) return '0.5kg부터 99.9kg까지 적을 수 있어요.';
    const s = A.sizeOf(Number(raw));
    return `<strong>${SIZE[s]}</strong>${RANGE[s]}`;
  }
  function dogItem(d, editId) {
    const facts = [`${A.kg(d.weight)} ${SIZE[A.sizeOf(d.weight)]}`, d.breed, d.age !== '' && d.age != null ? `${d.age}살` : ''].filter(Boolean).join(', ');
    return `<li class="dog${d.id === editId ? ' is-editing' : ''}" data-dog="${d.id}">
      <span class="dog__avatar" aria-hidden="true">${esc(String(d.name).trim().charAt(0))}</span>
      <div><p class="dog__name">${esc(d.name)}</p><p class="dog__facts">${esc(facts)}</p>${d.temper ? `<p class="dog__note">${esc(d.temper)}</p>` : ''}</div>
      <div class="dog__actions"><a class="btn btn--quiet btn--sm" href="#/dogs/${d.id}/edit">고치기<span class="sr-only">, ${esc(d.name)}</span></a><button type="button" class="btn btn--quiet btn--sm" data-dog-del>삭제<span class="sr-only">, ${esc(d.name)}</span></button></div>
      <div class="dog__confirm" data-dog-confirm hidden><span>${esc(josa(d.name, '을'))} 삭제할까요? ${esc(josa(d.name, '와'))} 함께 쓴 후기는 그대로 남아요.</span>
        <button type="button" class="btn btn--primary btn--sm" data-dog-yes="${d.id}">삭제</button><button type="button" class="btn btn--quiet btn--sm" data-dog-no>취소</button></div>
    </li>`;
  }
  function dogForm(d) {
    const v = d || { name: '', weight: '', breed: '', age: '', temper: '', intro: '' };
    const open = d && (d.breed || d.age || d.temper || d.intro);
    return `<form class="panel dog-form" data-dog-form novalidate aria-labelledby="form-title">
      <h2 class="h2" id="form-title" tabindex="-1">${d ? `${esc(d.name)} 정보 고치기` : '새 강아지 등록'}</h2>
      <div class="field"><label class="field__label" for="dg-name">이름</label><input class="input" id="dg-name" name="name" maxlength="20" value="${esc(v.name)}" autocomplete="off" aria-describedby="err-name">${err('name', 'err-name')}</div>
      <div class="field"><label class="field__label" for="dg-weight">몸무게</label>
        <div class="weight-field"><input class="input" id="dg-weight" name="weight" inputmode="decimal" value="${v.weight}" placeholder="예: 5.2" aria-describedby="dg-size err-weight"><span class="weight-field__unit">kg</span></div>
        <p class="size-readout" id="dg-size" data-size aria-live="polite">${sizeText(v.weight)}</p>${err('weight', 'err-weight')}</div>
      <details class="more"${open ? ' open' : ''}><summary>사진, 견종, 나이, 성격 더 적기 (선택)</summary>
        <div class="stack">
          <div class="field"><label class="field__label" for="dg-photo">사진</label><input class="input input--file" type="file" id="dg-photo" name="photo" accept="image/*"></div>
          <div class="form-row">
            <div class="field"><label class="field__label" for="dg-breed">견종</label><input class="input" id="dg-breed" name="breed" maxlength="30" value="${esc(v.breed)}"></div>
            <div class="field"><label class="field__label" for="dg-age">나이</label><div class="weight-field"><input class="input" id="dg-age" name="age" inputmode="numeric" value="${v.age ?? ''}" aria-describedby="err-age"><span class="weight-field__unit">살</span></div>${err('age', 'err-age')}</div>
          </div>
          <div class="field"><label class="field__label" for="dg-temper">성격</label><input class="input" id="dg-temper" name="temper" maxlength="60" value="${esc(v.temper)}" placeholder="예: 낯선 강아지를 조금 무서워해요"></div>
          <div class="field"><label class="field__label" for="dg-intro">소개</label><textarea class="input" id="dg-intro" name="intro" rows="3" maxlength="300">${esc(v.intro)}</textarea></div>
        </div></details>
      <div class="form-actions"><button class="btn btn--primary" type="submit">${d ? '고친 내용 저장' : '등록하기'}</button>${d ? '<a class="btn btn--quiet" href="#/dogs">취소</a>' : ''}</div>
    </form>`;
  }

  A.screens.dogs = ({ params }) => {
    const dogs = S().dogs;
    const editId = params[0] ? Number(params[0]) : null;
    const editing = editId ? dogs.find((d) => d.id === editId) : null;
    const full = !editing && dogs.length >= MAX_DOGS;
    return {
      title: '내 강아지',
      keepFocus: !!editing,
      html: `<div class="page-head"><div><h1 class="h1">내 강아지</h1><p class="lead">등록한 강아지는 후기를 쓸 때 고를 수 있고, 준비물을 크기에 맞춰 알려 드려요. 장소 추천에는 쓰지 않아요.</p></div></div>
        <div class="split">
          <section aria-labelledby="list-title">
            <div class="list-head list-head--flush"><h2 class="h3" id="list-title" tabindex="-1">등록한 강아지</h2><span class="hint num">${dogs.length}/${MAX_DOGS}마리</span></div>
            ${dogs.length ? `<ul class="dog-list">${dogs.map((d) => dogItem(d, editId)).join('')}</ul>` : '<p class="empty-state">아직 등록한 강아지가 없어요. 첫 강아지를 등록해 주세요.</p>'}
          </section>
          <div class="side sticky">
            ${editId && !editing ? '<p class="note" style="margin-bottom:12px">찾는 강아지가 없어서 새로 등록하는 화면을 보여 드려요.</p>' : ''}
            ${full ? `<section class="panel"><h2 class="h2">더 등록할 수 없어요</h2><p class="hint" style="margin-top:8px">강아지는 최대 ${MAX_DOGS}마리까지 등록할 수 있어요. 다른 강아지를 삭제하면 다시 등록할 수 있어요.</p></section>` : dogForm(editing)}
          </div>
        </div>`,
      mount(root) {
        if (editing) {
          $('#form-title', root).focus({ preventScroll: true });
          // 넓은 화면에서는 폼이 옆에 붙어 있으니 그대로 두고, 폼이 목록 아래로 내려간 좁은 화면에서만 폼으로 내려가요.
          const form = $('[data-dog-form]', root);
          if (form.getBoundingClientRect().top > innerHeight * 0.6) form.scrollIntoView({ block: 'start', behavior: A.reduced() ? 'auto' : 'smooth' });
        }
        root.addEventListener('click', (e) => {
          const li = e.target.closest('.dog');
          if (e.target.closest('[data-dog-del]')) {
            $('[data-dog-confirm]', li).hidden = false;
            return $('[data-dog-yes]', li).focus();
          }
          if (e.target.closest('[data-dog-no]')) {
            $('[data-dog-confirm]', li).hidden = true;
            return $('[data-dog-del]', li).focus();
          }
          const yes = e.target.closest('[data-dog-yes]');
          if (!yes) return;
          const id = Number(yes.dataset.dogYes);
          const d = S().dogs.find((x) => x.id === id);
          S().dogs = S().dogs.filter((x) => x.id !== id);
          S().sizes = null;
          A.persist();
          A.notify(`${josa(d.name, '을')} 삭제했어요`);
          goOrRender('/dogs');
        });
        const form = $('[data-dog-form]', root);
        if (!form) return;
        const w = $('#dg-weight', form);
        w.addEventListener('input', () => ($('[data-size]', form).innerHTML = sizeText(w.value)));
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          const name = String(fd.get('name') || '').trim();
          const raw = String(fd.get('weight') || '').trim();
          const age = String(fd.get('age') || '').trim();
          const errs = {};
          if (!name) errs.name = '이름을 적어 주세요.';
          if (!raw) errs.weight = '몸무게를 적어 주세요.';
          else if (!weightOk(raw)) errs.weight = '0.5kg부터 99.9kg까지, 소수점 아래 한 자리까지 적어 주세요.';
          if (age && !/^\d{1,2}$/.test(age)) errs.age = '나이는 숫자로 적어 주세요.';
          setErrors(form, errs);
          if (errs.age) form.querySelector('details').open = true;
          const bad = { name: '#dg-name', weight: '#dg-weight', age: '#dg-age' }[Object.keys(errs)[0]];
          if (bad) return $(bad, form).focus();
          const data = { name, weight: Number(raw), breed: String(fd.get('breed') || '').trim(), age: age ? Number(age) : '', temper: String(fd.get('temper') || '').trim(), intro: String(fd.get('intro') || '').trim() };
          if (editing) Object.assign(editing, data);
          else S().dogs.push({ id: Math.max(0, ...S().dogs.map((d) => d.id)) + 1, ...data });
          S().sizes = null;
          A.persist();
          A.notify(editing ? `${name} 정보를 고쳤어요` : `${josa(name, '을')} 등록했어요`);
          goOrRender('/dogs');
        });
      },
    };
  };

  /* ───────── S08 로그인 · 가입 ───────── */
  const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/');
  const nextNote = (n) =>
    n.startsWith('/courses/new')
      ? '로그인하면 만들던 코스를 그대로 이어서 저장할 수 있어요.'
      : n.startsWith('/reviews/new') || n.endsWith('/edit')
        ? '로그인하면 쓰려던 후기 화면으로 돌아가요.'
        : n !== '/'
          ? '로그인하면 보던 화면으로 돌아가요.'
          : '';
  const withNext = (path, next) => (next !== '/' ? `${path}?next=${encodeURIComponent(next)}` : path);
  const TAKEN_NICK = ['콩이네', '모카랑', '두부엄마', '해피네'];
  const alreadyIn = (next) => ({
    title: '로그인',
    html: `<div class="auth"><div class="auth__form"><h1 class="h1">이미 로그인했어요</h1><p class="lead">${esc(S().nickname)}님으로 로그인한 상태예요.</p><div class="page-head__actions"><a class="btn btn--primary" href="#${next}">이어서 보기</a></div></div></div>`,
  });

  A.screens.login = ({ q }) => {
    const next = safeNext(q.get('next'));
    if (S().loggedIn) return alreadyIn(next);
    const note = nextNote(next);
    return {
      title: '로그인',
      html: `<div class="auth"><form class="auth__form" data-login-form novalidate>
          <div><h1 class="h1">로그인</h1>${note ? `<p class="lead">${note}</p>` : ''}</div>
          <div class="stack" data-shake>
            <div class="field"><label class="field__label" for="lg-email">이메일</label><input class="input" type="email" id="lg-email" name="email" autocomplete="username" placeholder="name@example.com" aria-describedby="err-email">${err('email', 'err-email')}</div>
            <div class="field"><label class="field__label" for="lg-pw">비밀번호</label><input class="input" type="password" id="lg-pw" name="password" autocomplete="current-password" aria-describedby="err-pw"><p class="field-error" id="err-pw" data-err="password" aria-live="polite"></p></div>
          </div>
          <button class="btn btn--primary btn--lg btn--block" type="submit" data-submit>로그인</button>
          <p class="auth__switch">아직 회원이 아니에요? <a class="text-link" href="#${withNext('/signup', next)}">회원가입</a></p>
        </form></div>`,
      mount(root) {
        const form = $('[data-login-form]', root);
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = $('[data-submit]', form);
          if (btn.getAttribute('aria-busy') === 'true') return;
          const email = $('#lg-email', form).value.trim();
          const pw = $('#lg-pw', form).value;
          const errs = {};
          if (!email) errs.email = '이메일을 적어 주세요.';
          else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = '이메일 형식을 확인해 주세요.';
          if (!pw) errs.password = '비밀번호를 적어 주세요.';
          setErrors(form, errs);
          if (errs.email) return $('#lg-email', form).focus();
          if (errs.password) return $('#lg-pw', form).focus();
          btn.setAttribute('aria-busy', 'true');
          const t = setTimeout(() => (btn.textContent = '확인하고 있어요'), 400);
          await A.sleep(700);
          clearTimeout(t);
          btn.removeAttribute('aria-busy');
          btn.textContent = '로그인';
          if (pw.length < 8) {
            setErrors(form, { password: '이메일 또는 비밀번호가 맞지 않아요.' });
            $('#lg-email', form).setAttribute('aria-invalid', 'true');
            const box = $('[data-shake]', form);
            box.classList.remove('shake');
            if (!A.reduced()) {
              void box.offsetWidth;
              box.classList.add('shake');
            }
            return;
          }
          S().loggedIn = true;
          S().sizes = null;
          A.persist();
          A.notify(`${S().nickname}님, 반가워요`);
          A.go(next);
        });
      },
    };
  };

  let rowSeq = 0;
  const dogRow = () => {
    const i = ++rowSeq;
    return `<div class="signup-dog" data-dog-row>
      <div class="field"><label class="field__label" for="sd-name-${i}">이름</label><input class="input" id="sd-name-${i}" name="dogName" maxlength="20" autocomplete="off"></div>
      <div class="field"><label class="field__label" for="sd-w-${i}">몸무게</label><div class="weight-field"><input class="input" id="sd-w-${i}" name="dogWeight" inputmode="decimal" placeholder="5.2"><span class="weight-field__unit">kg</span></div></div>
      <span class="signup-dog__size" data-row-size aria-live="polite"></span>
      <button type="button" class="btn btn--quiet btn--sm" data-remove-dog aria-label="이 강아지 줄 지우기">${I.close}</button>
    </div>`;
  };

  A.screens.signup = ({ q }) => {
    const next = safeNext(q.get('next'));
    if (S().loggedIn) return alreadyIn(next);
    return {
      title: '회원가입',
      html: `<div class="auth"><form class="auth__form" data-signup-form novalidate>
          <div><h1 class="h1">회원가입</h1><p class="lead">이메일로 가입해요. 강아지 정보는 나중에 적어도 돼요.</p></div>
          <div class="field"><label class="field__label" for="su-email">이메일</label><input class="input" type="email" id="su-email" name="email" autocomplete="username" placeholder="name@example.com" aria-describedby="err-su-email">${err('email', 'err-su-email')}</div>
          <div class="field"><label class="field__label" for="su-pw">비밀번호</label><input class="input" type="password" id="su-pw" name="password" autocomplete="new-password" aria-describedby="su-pw-hint err-su-pw"><span class="hint" id="su-pw-hint">8자 이상, 숫자로만 된 비밀번호는 쓸 수 없어요.</span>${err('password', 'err-su-pw')}</div>
          <div class="field"><label class="field__label" for="su-nick">닉네임</label><input class="input" id="su-nick" name="nickname" maxlength="20" autocomplete="nickname" aria-describedby="su-nick-hint err-su-nick"><span class="hint" id="su-nick-hint">후기와 댓글에 보이는 이름이에요.</span>${err('nickname', 'err-su-nick')}</div>
          <fieldset class="field"><legend class="legend">강아지<span class="legend__aside">선택, 여러 마리 적을 수 있어요</span></legend>
            <div class="stack" data-dog-rows>${dogRow()}</div>
            <div><button type="button" class="btn btn--quiet btn--sm" data-add-dog>${I.plus}강아지 더 적기</button></div>
            <p class="field-error" data-err="dogs" aria-live="polite"></p></fieldset>
          <button class="btn btn--primary btn--lg btn--block" type="submit" data-submit>가입하기</button>
          <p class="auth__switch">이미 회원이에요? <a class="text-link" href="#${withNext('/login', next)}">로그인</a></p>
        </form></div>`,
      mount(root) {
        const form = $('[data-signup-form]', root);
        const rows = $('[data-dog-rows]', form);
        form.addEventListener('input', (e) => {
          if (e.target.name !== 'dogWeight') return;
          const raw = e.target.value.trim();
          $('[data-row-size]', e.target.closest('[data-dog-row]')).textContent = raw && weightOk(raw) ? SIZE[A.sizeOf(Number(raw))] : '';
        });
        form.addEventListener('click', (e) => {
          if (e.target.closest('[data-add-dog]')) {
            if ($$('[data-dog-row]', rows).length >= MAX_DOGS) return A.announce(`강아지는 최대 ${MAX_DOGS}마리까지 적을 수 있어요.`);
            rows.insertAdjacentHTML('beforeend', dogRow());
            return rows.lastElementChild.querySelector('input').focus();
          }
          const rm = e.target.closest('[data-remove-dog]');
          if (rm) {
            const row = rm.closest('[data-dog-row]');
            if ($$('[data-dog-row]', rows).length === 1) {
              $$('input', row).forEach((i) => (i.value = ''));
              $('[data-row-size]', row).textContent = '';
              return $('input', row).focus();
            }
            row.remove();
            $('[data-add-dog]', form).focus();
          }
        });
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = $('[data-submit]', form);
          if (btn.getAttribute('aria-busy') === 'true') return;
          const email = $('#su-email', form).value.trim();
          const pw = $('#su-pw', form).value;
          const nickname = $('#su-nick', form).value.trim();
          const errs = {};
          if (!email) errs.email = '이메일을 적어 주세요.';
          else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = '이메일 형식을 확인해 주세요.';
          else if (email.toLowerCase() === 'kongine@example.com') errs.email = '이미 가입한 이메일이에요. 로그인해 주세요.';
          if (pw.length < 8) errs.password = '비밀번호는 8자 이상이어야 해요.';
          else if (/^\d+$/.test(pw)) errs.password = '숫자로만 된 비밀번호는 쓸 수 없어요.';
          if (!nickname) errs.nickname = '닉네임을 적어 주세요.';
          else if (TAKEN_NICK.includes(nickname)) errs.nickname = '이미 쓰는 닉네임이에요.';
          const dogs = [];
          $$('[data-dog-row]', rows).forEach((row, i) => {
            const [n, w] = $$('input', row);
            const name = n.value.trim();
            const raw = w.value.trim();
            n.removeAttribute('aria-invalid');
            w.removeAttribute('aria-invalid');
            if (!name && !raw) return;
            if (!errs.dogs && !name) {
              errs.dogs = `${i + 1}번째 강아지의 이름을 적어 주세요.`;
              n.setAttribute('aria-invalid', 'true');
            } else if (!errs.dogs && !weightOk(raw)) {
              errs.dogs = `${i + 1}번째 강아지의 몸무게를 0.5kg부터 99.9kg까지 적어 주세요.`;
              w.setAttribute('aria-invalid', 'true');
            }
            dogs.push({ id: dogs.length + 1, name, weight: Number(raw), breed: '', age: '', temper: '', intro: '' });
          });
          setErrors(form, errs);
          const first = Object.keys(errs)[0];
          if (first) {
            const target = { email: '#su-email', password: '#su-pw', nickname: '#su-nick', dogs: '[data-dog-row] [aria-invalid="true"]' }[first];
            return $(target, form)?.focus();
          }
          btn.setAttribute('aria-busy', 'true');
          const t = setTimeout(() => (btn.textContent = '가입하고 있어요'), 400);
          await A.sleep(800);
          clearTimeout(t);
          Object.assign(S(), { loggedIn: true, nickname, dogs, sizes: null });
          A.persist();
          A.notify(`${nickname}님, 가입을 마쳤어요`);
          A.go(next);
        });
      },
    };
  };

  /* ───────── 없는 화면 ───────── */
  A.screens.notFound = () => ({
    title: '화면 없음',
    html: `<div class="auth"><div class="auth__form"><h1 class="h1">찾는 화면이 없어요</h1>
      <p class="lead">주소가 바뀌었거나 잘못 입력됐을 수 있어요. 홈에서 다시 시작하거나 장소를 찾아보세요.</p>
      <div class="page-head__actions"><a class="btn btn--primary" href="#/">홈으로</a><a class="btn btn--secondary" href="#/places">장소 찾기</a></div></div></div>`,
  });
})();
