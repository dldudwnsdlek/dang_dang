import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { http } from '@/api'
import App from '@/App.vue'
import { readFileSync } from 'node:fs'
import { routes, authGuard } from '@/router'
import { safeNext } from '@/utils/errors'

// 사진을 줄이는 일은 브라우저의 그림판이 맡는다. 여기서는 고른 파일을 그대로 보낸다.
vi.mock('@/utils/photo', async (load) => ({
  ...(await load()),
  shrinkPhoto: async (file) => file,
}))

const place = {
  id: 7,
  name: '느티공원',
  lat: 37.52,
  lng: 127.02,
  sido: '서울',
  sigungu: '성동구',
  kind: 'attraction',
  source: 'kcisa',
  source_written_at: '2025-03-24',
  check: { status: 'ok', reasons: [], badges: [] },
}
const draft = {
  base_place: place,
  items: [
    { order: 1, time: '10:00', area: 'any', status: 'ok', place, check: place.check, score: 80 },
  ],
  source: 'rule',
  notices: [],
  supplies: { common: [], carrier_required_at: [] },
  weather: { available: false },
}
let wrapper, router
const original = http.defaults.adapter
beforeEach(() => {
  vi.stubEnv('VITE_KAKAO_JS_KEY', '')
  sessionStorage.clear()
  localStorage.clear()
  http.defaults.adapter = async (config) => {
    const response = {
      '/places/': { results: [place], count: 1 },
      '/places/recommendations/': { results: [place] },
      '/courses/recommendations/': draft,
      '/auth/login/': { access: 'A', refresh: 'R', user: { id: 1, nickname: '보호자' } },
      '/courses/': { ...draft, id: 42 },
      '/courses/42/': { ...draft, id: 42, title: '토요일' },
      '/dogs/': { results: [{ id: 1, name: '콩이', weight_kg: '5.0', size_class: 'small' }] },
    }
    if (!response[config.url]) throw new Error(config.url)
    return { config, status: config.url === '/courses/' ? 201 : 200, data: response[config.url] }
  }
})
async function visit(path, attachTo) {
  const pinia = createPinia()
  setActivePinia(pinia)
  router = createRouter({ history: createMemoryHistory(), routes })
  router.beforeEach(authGuard)
  await router.push(path)
  wrapper = mount(App, { attachTo, global: { plugins: [pinia, router] } })
  await flushPromises()
}
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  wrapper?.unmount()
  http.defaults.adapter = original
})
it('회원 전용 주소에서 로그인 후 복귀할 경로를 보관한다', async () => {
  await visit('/my/courses?status=past')
  expect(router.currentRoute.value.query.next).toBe('/my/courses?status=past')
})
it('로그인 리다이렉트에 역슬래시를 허용하지 않는다', () => {
  expect(safeNext('/\\example.org')).toBe('/')
})

it.each(['경기 수원시', '인천 중구'])('홈에서 %s 추천을 요청한다', async (region) => {
  await visit('/')
  expect(wrapper.find('.map').exists()).toBe(false)
  const adapter = vi.fn(http.defaults.adapter)
  http.defaults.adapter = adapter
  const form = wrapper.get('form.trip')
  await form.get('select').setValue(region)
  await form.trigger('submit')
  await flushPromises()
  const request = adapter.mock.calls.find(([config]) => config.url === '/courses/recommendations/')
  expect(JSON.parse(request[0].data).region).toBe(region)
  await vi.waitFor(() => expect(wrapper.find('.home-result .slot').exists()).toBe(true))
  expect(router.currentRoute.value.path).toBe('/')
  expect(wrapper.find('.home-result .map').exists()).toBe(true)
})

it('상단바 맨 앞에 홈 탭을, 로그인 옆에 회원가입을 둔다', async () => {
  await visit('/places')
  expect(wrapper.findAll('nav a').map((a) => a.text())).toEqual([
    '홈',
    '장소 찾기',
    '댕댕 코스',
    '커뮤니티',
    '내 코스',
  ])
  const actions = wrapper.findAll('.user-actions a')
  expect(actions.map((a) => a.text())).toEqual(['로그인', '회원가입'])
  expect(actions[1].attributes('href')).toContain('/signup?next=')
  expect(actions[1].attributes('href')).toContain('places')
})

it('홈 제목은 등록한 강아지 이름을 쉼표로 잇고 받침에 맞춰 조사를 고른다', async () => {
  await visit('/')
  expect(wrapper.get('h1').text()).toBe('오늘 댕댕이와 함께 어디로 떠나볼까요?')
  const adapter = http.defaults.adapter
  http.defaults.adapter = async (config) =>
    config.url === '/dogs/'
      ? {
          config,
          status: 200,
          data: {
            results: [
              { id: 1, name: '코코', weight_kg: '4.0', size_class: 'small' },
              { id: 2, name: '보름', weight_kg: '12.0', size_class: 'medium' },
            ],
          },
        }
      : adapter(config)
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  await flushPromises()
  expect(wrapper.get('h1').text()).toBe('오늘 코코, 보름과 함께 어디로 떠나볼까요?')
})

it('보내기는 요청을 적었을 때만 작동하고 적은 요청을 함께 보낸다', async () => {
  await visit('/', document.body)
  const adapter = vi.fn(http.defaults.adapter)
  http.defaults.adapter = adapter
  const send = wrapper.get('button.send')
  const field = wrapper.get('input[name=message]')
  expect(send.attributes('aria-disabled')).toBe('true')
  await send.trigger('click')
  await flushPromises()
  const recommended = () =>
    adapter.mock.calls.filter(([config]) => config.url === '/courses/recommendations/')
  expect(recommended()).toHaveLength(0)
  expect(document.activeElement === field.element).toBe(true)
  await field.setValue('비 오면 실내 카페로 가고 싶어요')
  expect(send.attributes('aria-disabled')).toBe('false')
  await send.trigger('click')
  await flushPromises()
  expect(recommended()).toHaveLength(1)
  expect(JSON.parse(recommended()[0][0].data).message).toBe('비 오면 실내 카페로 가고 싶어요')
  await vi.waitFor(() => expect(wrapper.find('.home-result .slot').exists()).toBe(true))
})

async function openReview({ liked = false, owner = false, member = true } = {}) {
  await visit('/', document.body)
  const { useAuthStore } = await import('@/stores/auth')
  if (member) useAuthStore().accessToken = 'A'
  const review = {
    id: 21,
    place,
    author: { nickname: '보호자' },
    dogs: [],
    is_owner: owner,
    like_count: 4,
    liked,
    comment_count: 0,
  }
  http.defaults.adapter = async (config) => ({
    config,
    status: 200,
    data: config.url.endsWith('/comments/') ? { results: [], count: 0 } : review,
  })
  await router.push('/reviews/21')
  await flushPromises()
}

it('좋아요와 취소는 응답 전에 표시하고 중복 요청을 막으며 등록 응답의 최신 개수를 반영한다', async () => {
  await openReview()
  const button = wrapper.get('button[aria-pressed]')
  button.element.focus()
  const first = Promise.withResolvers()
  const second = Promise.withResolvers()
  const adapter = vi.fn((config) => (config.method === 'post' ? first.promise : second.promise))
  http.defaults.adapter = adapter
  expect(button.get('svg[aria-hidden=true]').classes()).not.toContain('heart-pop')
  await button.trigger('click')
  expect(button.attributes('aria-pressed')).toBe('true')
  expect(button.text()).toBe('좋아요 5')
  expect(button.get('svg').classes()).toContain('heart-pop')
  await button.trigger('click')
  await flushPromises()
  expect(adapter).toHaveBeenCalledTimes(1)
  expect(adapter.mock.calls[0][0].method).toBe('post')
  await button.get('svg').trigger('animationend')
  first.resolve({ status: 201, data: { like_count: 7 } })
  await flushPromises()
  expect(button.text()).toBe('좋아요 7')
  expect(button.get('svg').classes()).not.toContain('heart-pop')
  await button.trigger('click')
  expect(button.attributes('aria-pressed')).toBe('false')
  expect(button.text()).toBe('좋아요 6')
  expect(button.get('svg').classes()).not.toContain('heart-pop')
  await flushPromises()
  expect(adapter.mock.calls[1][0].method).toBe('delete')
  second.resolve({ status: 204 })
  await flushPromises()
  expect(button.text()).toBe('좋아요 6')
  expect(document.activeElement === button.element).toBe(true)
})

it.each([false, true])(
  '좋아요 기존 선택 %s 상태에서 실패하면 숫자와 선택을 복원하고 옆에 이유를 표시한다',
  async (liked) => {
    await openReview({ liked })
    const button = wrapper.get('button[aria-pressed]')
    const reply = Promise.withResolvers()
    http.defaults.adapter = () => reply.promise
    expect(button.get('svg').classes()).not.toContain('heart-pop')
    await button.trigger('click')
    expect(button.attributes('aria-pressed')).toBe(String(!liked))
    expect(button.text()).toBe(liked ? '좋아요 3' : '좋아요 5')
    const message = '변경을 저장하지 못했어요.'
    reply.reject({ response: { status: 409, data: { message } } })
    await flushPromises()
    expect(button.attributes('aria-pressed')).toBe(String(liked))
    expect(button.text()).toBe('좋아요 4')
    expect(button.get('svg').classes()).not.toContain('heart-pop')
    expect(wrapper.get('button[aria-pressed] + [role=alert]').text()).toBe(message)
    expect(wrapper.text().split(message)).toHaveLength(2)
    http.defaults.adapter = async () => ({ status: liked ? 204 : 201 })
    await button.trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain(message)
    expect(button.attributes('aria-pressed')).toBe(String(!liked))
  },
)

it.each([{ owner: true }, { member: false }])(
  '본인 후기나 비회원에게 좋아요를 노출하지 않는다 (%o)',
  async (options) => {
    await openReview(options)
    expect(wrapper.find('.review-card').exists()).toBe(true)
    expect(wrapper.find('button[aria-pressed]').exists()).toBe(false)
  },
)

it('인증이 연속으로 실패해도 같은 비밀번호 입력란에서 값과 포커스를 유지하고 일반 오류만 알린다', async () => {
  await visit('/login', document.body)
  const input = wrapper.get('input[type=password]')
  const email = wrapper.get('input[type=email]')
  const value = crypto.randomUUID()
  await email.setValue('guest@example.test')
  await input.setValue(value)
  input.element.focus()
  http.defaults.adapter = async () => {
    throw { response: { status: 401, data: { code: 'TOKEN_INVALID' } } }
  }
  for (let i = 0; i < 2; i++) {
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(document.activeElement === input.element).toBe(true)
    expect(input.element.value === value).toBe(true)
    expect(email.element.value).toBe('guest@example.test')
    expect(wrapper.get('form p[role=alert]').text()).toBe(
      '이메일이나 비밀번호를 다시 확인해 주세요.',
    )
    expect(input.attributes('aria-describedby')).toBe(
      wrapper.get('form p[role=alert]').attributes('id'),
    )
    expect(wrapper.get('.login-shake').element === input.element).toBe(true)
    await input.trigger('animationend')
    expect(wrapper.find('.login-shake').exists()).toBe(false)
  }
})

it('가입 필드 오류와 로그인 횟수 제한에는 비밀번호를 흔들지 않는다', async () => {
  await visit('/signup')
  http.defaults.adapter = async () => {
    throw {
      response: { status: 400, data: { detail: { password: ['다른 비밀번호를 입력해 주세요.'] } } },
    }
  }
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(wrapper.get('#password-error').text()).toBe('다른 비밀번호를 입력해 주세요.')
  expect(wrapper.find('.login-shake').exists()).toBe(false)
  await router.push('/login')
  http.defaults.adapter = async () => {
    throw { response: { status: 429, data: { code: 'THROTTLED' } } }
  }
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(wrapper.get('form p[role=alert]').text()).toContain('요청이 너무 많아요')
  expect(wrapper.find('.login-shake').exists()).toBe(false)
})

async function startRecommendation(path) {
  await visit(path, document.body)
  await wrapper.get('.trip input[type=time]').setValue('09:35')
  await flushPromises()
  const adapter = http.defaults.adapter
  const reply = Promise.withResolvers()
  http.defaults.adapter = (config) =>
    config.url === '/courses/recommendations/' ? reply.promise : adapter(config)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const status = wrapper.get('.recommendation-status').element
  await wrapper.get('form.trip').trigger('submit')
  await flushPromises()
  return { reply, status }
}

it.each(['/courses/new'])(
  '%s의 느린 추천은 요청 시각을 유지하고 식당이 없으면 빈칸을 지운다',
  async (path) => {
    const { reply, status } = await startRecommendation(path)
    await vi.advanceTimersByTimeAsync(399)
    expect(wrapper.find('.recommendation-slots').exists()).toBe(false)
    expect(wrapper.get('.cta').text()).toContain('AI 일정 추천받기')
    expect(status.textContent).toBe('')
    await wrapper.get('.trip input[type=time]').setValue('11:10')
    await vi.advanceTimersByTimeAsync(2)
    expect(wrapper.get('.recommendation-status').element).toBe(status)
    expect(status.textContent).toContain('조건을 확인하고 있어요')
    expect(wrapper.get('.cta').text()).toContain('조건을 확인하고 있어요')
    expect(wrapper.findAll('.recommendation-slots li').map((el) => el.text())).toEqual([
      '09:35 여행지',
      '11:35 식당',
      '13:35 카페',
    ])
    const cafe = {
      ...draft.items[0],
      order: 3,
      time: '13:35',
      place: { ...place, id: 8, kind: 'cafe', name: '새 카페' },
    }
    reply.resolve({
      status: 200,
      data: {
        ...draft,
        items: [{ ...draft.items[0], time: '09:35' }, cafe],
        notices: [{ code: 'NO_RESTAURANT', text: '조건에 맞는 식당이 없어요.' }],
      },
    })
    await flushPromises()
    vi.useRealTimers()
    await vi.waitFor(() => expect(wrapper.findAll('.slot')).toHaveLength(2))
    expect(wrapper.find('.recommendation-slots').exists()).toBe(false)
    expect(wrapper.findAll('.recommendation-reveal .slot')).toHaveLength(2)
    expect(document.activeElement === wrapper.get('.plan-bar summary').element).toBe(true)
    expect(wrapper.findAll('.slot .pin').map((node) => node.text())).toEqual(['1', '3'])
    expect(wrapper.text()).toContain('조건에 맞는 식당이 없어요.')
    await router.push('/')
    await router.push('/courses/new')
    await flushPromises()
    expect(wrapper.find('.recommendation-reveal').exists()).toBe(false)
  },
)

it('요청 양식은 적을 내용을 묻고 구역을 고르지 않아도 되는 것으로 보여 준다', async () => {
  await visit('/courses/new')
  expect(wrapper.get('.ask-label').text()).toBe('AI와 함께해요')
  expect(wrapper.findAll('.trip fieldset label').map((el) => el.text())).toEqual([
    '산책',
    '자연',
    '문화',
    '상관없음',
    '실내',
    '야외',
  ])
  expect(wrapper.get('.cta').text()).toBe('AI 일정 추천받기')
})

it('홈의 느린 추천은 아래 결과 영역에 대기 칸을 그린 뒤 같은 화면에 일정과 지도를 펼친다', async () => {
  const { reply, status } = await startRecommendation('/')
  expect(wrapper.find('.map').exists()).toBe(false)
  await vi.advanceTimersByTimeAsync(399)
  expect(wrapper.find('.recommendation-slots').exists()).toBe(false)
  expect(status.textContent).toBe('')
  await wrapper.get('.trip input[type=time]').setValue('11:10')
  await vi.advanceTimersByTimeAsync(2)
  expect(status.textContent).toContain('조건을 확인하고 있어요')
  expect(wrapper.get('.cta').text()).toContain('조건을 확인하고 있어요')
  expect(wrapper.find('form.trip .recommendation-slots').exists()).toBe(false)
  expect(wrapper.findAll('.home-result .recommendation-slots li').map((el) => el.text())).toEqual([
    '09:35 여행지',
    '11:35 식당',
    '13:35 카페',
  ])
  const cafe = {
    ...draft.items[0],
    order: 3,
    time: '13:35',
    place: { ...place, id: 8, kind: 'cafe', name: '새 카페' },
  }
  reply.resolve({
    status: 200,
    data: {
      ...draft,
      items: [{ ...draft.items[0], time: '09:35' }, cafe],
      notices: [{ code: 'NO_RESTAURANT', text: '조건에 맞는 식당이 없어요.' }],
    },
  })
  await flushPromises()
  vi.useRealTimers()
  await vi.waitFor(() => expect(wrapper.findAll('.home-result .slot')).toHaveLength(2))
  expect(router.currentRoute.value.path).toBe('/')
  expect(wrapper.find('.recommendation-slots').exists()).toBe(false)
  expect(wrapper.findAll('.recommendation-reveal .slot')).toHaveLength(2)
  expect(wrapper.find('.home-result .map').exists()).toBe(true)
  expect(document.activeElement === wrapper.get('#home-result-title').element).toBe(true)
  expect(wrapper.findAll('.home-result .slot .pin').map((node) => node.text())).toEqual(['1', '3'])
  expect(wrapper.text()).toContain('조건에 맞는 식당이 없어요.')
  expect(status.textContent).toBe('')
  await wrapper.get('.home-result a.primary').trigger('click')
  await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/courses/new'))
  await flushPromises()
  expect(wrapper.findAll('.slot')).toHaveLength(2)
  expect(wrapper.find('.recommendation-reveal').exists()).toBe(false)
})

it('홈 추천을 기다리는 동안 보내기와 추천 버튼은 같은 요청을 다시 보내지 않는다', async () => {
  const { reply } = await startRecommendation('/')
  const adapter = vi.fn()
  http.defaults.adapter = adapter
  await wrapper.get('input[name=message]').setValue('실내 카페를 넣어 주세요')
  expect(wrapper.get('button.send').attributes('aria-disabled')).toBe('true')
  expect(wrapper.get('.cta').attributes('aria-disabled')).toBe('true')
  await wrapper.get('button.send').trigger('click')
  await wrapper.get('form.trip').trigger('submit')
  await flushPromises()
  expect(adapter).not.toHaveBeenCalled()
  reply.resolve({ status: 200, data: draft })
  await flushPromises()
  expect(wrapper.get('.home-result .slot h3').text()).toContain(place.name)
})

it('빠른 추천에는 대기 표시와 결과 전환이 남지 않는다', async () => {
  const { reply, status } = await startRecommendation('/')
  await vi.advanceTimersByTimeAsync(300)
  reply.resolve({ status: 200, data: draft })
  await flushPromises()
  await vi.advanceTimersByTimeAsync(500)
  expect(status.textContent).toBe('')
  expect(wrapper.find('.slot').exists()).toBe(true)
  expect(wrapper.find('.recommendation-slots, .recommendation-reveal').exists()).toBe(false)
})

it('422 NO_CANDIDATE는 대기 표시를 즉시 지우고 조건과 기존 초안을 보존한다', async () => {
  const { reply, status } = await startRecommendation('/')
  const { useCourseStore } = await import('@/stores/course')
  useCourseStore().draft = { result: draft, title: '이전 나들이' }
  await vi.advanceTimersByTimeAsync(401)
  expect(wrapper.find('.recommendation-slots').exists()).toBe(true)
  reply.reject({
    response: {
      status: 422,
      data: { code: 'NO_CANDIDATE', message: '조건에 맞는 여행지가 없어요.' },
    },
  })
  await flushPromises()
  expect(wrapper.get('form.trip [role=alert]').text()).toBe('조건에 맞는 여행지가 없어요.')
  expect(wrapper.find('.recommendation-slots').exists()).toBe(false)
  expect(status.textContent).toBe('')
  expect(wrapper.get('.trip input[type=time]').element.value).toBe('09:35')
  expect(useCourseStore().draft.title).toBe('이전 나들이')
  expect(router.currentRoute.value.path).toBe('/')
})

it('요청 중 홈을 떠나면 늦은 결과와 대기 타이머가 새 코스에 남지 않는다', async () => {
  const { reply } = await startRecommendation('/')
  await router.push('/courses/new')
  await vi.advanceTimersByTimeAsync(500)
  expect(wrapper.get('.recommendation-status').text()).toBe('')
  reply.resolve({ status: 200, data: draft })
  await flushPromises()
  expect(wrapper.find('.slot, .recommendation-slots').exists()).toBe(false)
})

it('댕댕 코스는 조건과 날짜를 한 줄로 줄이고 추천 이유와 일정을 이어서 보여 준다', async () => {
  const { reply } = await startRecommendation('/courses/new')
  await wrapper.get('input[type=radio]').setValue(true)
  const visit_date = wrapper.get('input[type=radio]').element.value
  reply.resolve({
    status: 200,
    data: {
      ...draft,
      region: '수도권',
      radius_km: 1,
      visit_date,
      source: 'llm',
      reason: '식당은 느티공원에서 직선 320m 안에 있어요.',
      weather: { available: true, source: '기상청', base: `${visit_date} 08:00`, hours: [] },
    },
  })
  await flushPromises()
  const { longDate } = await import('@/utils/date')
  const bar = wrapper.get('details.plan-bar')
  expect(bar.element.open).toBe(false)
  expect(bar.get('summary').text()).toMatch(/수도권 전체 · 반경 1km.*미리 보기.*조건 수정$/s)
  expect(bar.get('summary strong').text()).toBe(longDate(visit_date))
  expect(bar.find('form.trip').exists()).toBe(true)
  expect(wrapper.get('.forecast-head').text()).toContain(
    `기상청 ${longDate(visit_date)} 08:00 발표`,
  )
  expect(wrapper.get('.plan-reason').text()).toBe(
    'AI 추천 식당은 느티공원에서 직선 320m 안에 있어요.',
  )
  expect(wrapper.findAll('ol.route > li h3').map((el) => el.text())).toEqual(['느티공원'])
  expect(wrapper.get('main').text()).not.toContain(visit_date)
  // 날짜는 일정 줄에 있으므로 기본 이름에는 다른 형식으로 되풀이하지 않는다.
  expect(wrapper.get('input[name=title]').element.value).toBe('느티공원 나들이')
  expect(wrapper.find('.date-summary').exists()).toBe(false)
})

it.each([201, 200])(
  '저장 응답 %i 후 상세 제목으로 이동하고 신규 저장에만 체크와 토스트를 표시한다',
  async (status) => {
    await visit('/courses/new', document.body)
    const { useAuthStore } = await import('@/stores/auth')
    useAuthStore().accessToken = 'A'
    await wrapper.get('form.trip').trigger('submit')
    await vi.waitFor(() => expect(wrapper.find('form.save').exists()).toBe(true))
    const adapter = http.defaults.adapter
    http.defaults.adapter = async (config) =>
      config.url === '/courses/'
        ? { config, status, data: { ...draft, id: 42, title: '토요일' } }
        : adapter(config)
    const live = wrapper.get('[role=status][aria-live=polite]').element
    await wrapper.get('form.save').trigger('submit')
    await vi.waitFor(() => expect(wrapper.get('h1').text()).toBe('토요일'))
    expect(document.activeElement === wrapper.get('h1[tabindex="-1"]').element).toBe(true)
    expect(wrapper.findAll('.tag svg.save-check')).toHaveLength(status === 201 ? 1 : 0)
    expect(wrapper.findAll('.tag .burst')).toHaveLength(status === 201 ? 1 : 0)
    expect(wrapper.findAll('.toast')).toHaveLength(status === 201 ? 1 : 0)
    expect(live.textContent).toBe(status === 201 ? '내 코스에 저장했어요' : '')
    expect(wrapper.find('main .toast').exists()).toBe(status === 201)
    if (status === 201) await wrapper.get('.toast button[aria-label="알림 닫기"]').trigger('click')
    await router.push('/')
    await router.push('/courses/42')
    await flushPromises()
    expect(wrapper.text()).toContain('저장 완료')
    expect(wrapper.find('.save-check, .toast').exists()).toBe(false)
    expect(live.textContent).toBe('')
  },
)

it('로그인 복귀와 새로고침 후에도 초안과 이름을 유지한 채 한 번 저장한다', async () => {
  await visit('/')
  expect(wrapper.text()).toContain('느티공원')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  await vi.waitFor(() => expect(wrapper.find('.home-result a.primary').exists()).toBe(true))
  await wrapper.get('.home-result a.primary').trigger('click')
  await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/courses/new'))
  await wrapper.get('input[name="title"]').setValue('토요일')
  await wrapper.get('form.save').trigger('submit')
  await flushPromises()
  await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/login'))
  const returnUrl = router.currentRoute.value.fullPath
  wrapper.unmount()
  await visit(returnUrl)
  await wrapper.get('input[type=email]').setValue('new@example.org')
  await wrapper.get('input[type=password]').setValue('validpassword')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  await vi.waitFor(() => expect(wrapper.get('input[name="title"]').element.value).toBe('토요일'))
  await wrapper.get('form.save').trigger('submit')
  await flushPromises()
  await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/courses/42'))
  expect(wrapper.text()).toContain('느티공원')
  await vi.waitFor(() => expect(wrapper.get('.toast').text()).toContain('내 코스에 저장했어요'))
  expect(wrapper.findAll('.toast')).toHaveLength(1)
  await wrapper.get('button[aria-label="알림 닫기"]').trigger('click')
  expect(wrapper.find('.toast').exists()).toBe(false)
  expect(wrapper.get('[role="status"][aria-live="polite"]').text()).toBe('')
})

it('토스트는 처음부터 있는 알림 영역을 비운 뒤 같은 문구도 다시 알린다', async () => {
  await visit('/login')
  const { useAuthStore } = await import('@/stores/auth')
  const status = wrapper.get('[role="status"][aria-live="polite"]').element
  expect(status.textContent).toBe('')
  const adapter = http.defaults.adapter
  http.defaults.adapter = async (config) => {
    if (config.url === '/auth/logout/') throw new Error('offline')
    return adapter(config)
  }
  const messages = []
  const observer = new MutationObserver(() => messages.push(status.textContent))
  observer.observe(status, { childList: true, characterData: true, subtree: true })
  try {
    for (let i = 0; i < 2; i++) {
      useAuthStore().accessToken = 'A'
      localStorage.setItem('refresh', 'R')
      await flushPromises()
      await wrapper.get('.user-actions button').trigger('click')
      await flushPromises()
    }
    expect(status.textContent).toContain('로그아웃')
    expect(messages).toEqual([status.textContent, '', status.textContent])
  } finally {
    observer.disconnect()
  }
})
it('지도 키가 없어도 목록과 출처·작성일이 남는다', async () => {
  vi.stubEnv('VITE_KAKAO_JS_KEY', '')
  await visit('/places?q=느티')
  expect(wrapper.text()).toContain('느티공원')
  expect(wrapper.text()).toContain('한국문화정보원')
  expect(wrapper.text()).toContain('2025-03-24')
  vi.unstubAllEnvs()
})
it('가입 양식은 로그인 후 돌아갈 주소를 보존한다', async () => {
  await visit('/signup?next=/dogs')
  expect(wrapper.find('input[name=nickname]').exists()).toBe(true)
  expect(wrapper.get('main a[href^="/login"]').attributes('href')).toContain('next=')
})
it('가입할 때 이름과 몸무게를 모두 적은 강아지만 등록하고 홈 제목에 이름을 쓴다', async () => {
  await visit('/signup?next=/')
  expect(wrapper.find('.auth-visual, .place-photo').exists()).toBe(false)
  const created = []
  const adapter = http.defaults.adapter
  http.defaults.adapter = async (config) => {
    if (config.url === '/auth/signup/') return { config, status: 201, data: {} }
    if (config.url === '/dogs/' && config.method === 'post') {
      created.push(JSON.parse(config.data))
      return { config, status: 201, data: {} }
    }
    if (config.url === '/dogs/') {
      const results = created.map((dog, i) => ({ id: i + 1, ...dog, size_class: 'small' }))
      return { config, status: 200, data: { results } }
    }
    return adapter(config)
  }
  await wrapper.get('input[type=email]').setValue('new@example.org')
  await wrapper.get('input[name=nickname]').setValue('보호자')
  await wrapper.get('input[type=password]').setValue('validpassword')
  await wrapper.get('input[name=dog-name-0]').setValue('코코')
  await wrapper.get('input[name=dog-weight-0]').setValue('4.5')
  expect(wrapper.get('.signup-dog .size-hint').text()).toBe('소형견')
  await wrapper.get('button.add-dog').trigger('click')
  await wrapper.get('input[name=dog-name-1]').setValue('초코')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/'))
  expect(created).toEqual([{ name: '코코', weight_kg: 4.5, breed: '', profile: {} }])
  await vi.waitFor(() =>
    expect(wrapper.get('h1').text()).toBe('오늘 코코와 함께 어디로 떠나볼까요?'),
  )
})
it.each([true, false])(
  '가입할 때 고른 사진은 강아지를 등록한 뒤 올리고, 올리지 못해도 강아지는 남긴다 (성공 %s)',
  async (works) => {
    await visit('/signup?next=/')
    const sent = []
    const adapter = http.defaults.adapter
    http.defaults.adapter = async (config) => {
      if (config.url === '/auth/signup/') return { config, status: 201, data: {} }
      if (config.url.startsWith('/dogs/') && config.method !== 'get') {
        sent.push([config.method, config.url, config.data])
        if (config.method === 'patch' && !works) throw new Error('offline')
        return { config, status: 200, data: { id: 5 } }
      }
      return adapter(config)
    }
    URL.createObjectURL = () => 'blob:coco'
    URL.revokeObjectURL = () => {}
    try {
      await wrapper.get('input[type=email]').setValue('new@example.org')
      await wrapper.get('input[name=nickname]').setValue('보호자')
      await wrapper.get('input[type=password]').setValue('validpassword')
      const name = wrapper.get('input[name=dog-name-0]')
      expect(name.attributes('required')).toBeUndefined()
      const picker = wrapper.get('.signup-dog input[type=file]')
      const photo = new File(['사진'], 'coco.jpg', { type: 'image/jpeg' })
      Object.defineProperty(picker.element, 'files', { value: [photo] })
      await picker.trigger('change')
      // 사진만 고르고 이름을 비워 두면 등록할 수 없으므로 그때부터 이름과 몸무게를 묻는다.
      expect(name.attributes('required')).toBeDefined()
      await name.setValue('코코')
      await wrapper.get('input[name=dog-weight-0]').setValue('31')
      expect(wrapper.get('.signup-dog .size-hint').text()).toBe('대형견')
      await wrapper.get('form').trigger('submit')
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/'))
      await flushPromises()
      expect(sent.map(([method, url]) => method + url)).toEqual(['post/dogs/', 'patch/dogs/5/'])
      expect(JSON.parse(sent[0][2])).toEqual({
        name: '코코',
        weight_kg: 31,
        breed: '',
        profile: {},
      })
      expect(sent[1][2].get('photo').size).toBe(photo.size)
      expect(wrapper.find('.toast').exists()).toBe(!works)
      expect(wrapper.text().includes('사진 1장을 올리지 못했어요.')).toBe(!works)
    } finally {
      delete URL.createObjectURL
      delete URL.revokeObjectURL
    }
  },
)

it('강아지 편집 주소에 등록 정보를 채운다', async () => {
  localStorage.setItem('refresh', 'R')
  await visit('/')
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  await router.push('/dogs/1/edit')
  await flushPromises()
  expect(wrapper.get('input[placeholder="이름"]').element.value).toBe('콩이')
})

it('이전 프로필 조회가 끝나기 전에는 편집을 막아 입력값이 사라지지 않는다', async () => {
  await visit('/')
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  const pending = Promise.withResolvers()
  http.defaults.adapter = () => pending.promise
  await router.push('/dogs/1/edit')
  await flushPromises()
  expect(wrapper.get('input[placeholder="몸무게(kg)"]').element.disabled).toBe(true)
  pending.resolve({ status: 200, data: { results: [{ id: 1, name: '콩이', weight_kg: '5.0' }] } })
  await flushPromises()
  expect(wrapper.get('input[placeholder="몸무게(kg)"]').element.disabled).toBe(false)
})
it('더 늦게 응답한 첫 요청이나 실패한 재추천은 최신 초안을 지우지 않는다', async () => {
  const { useCourseStore } = await import('@/stores/course')
  setActivePinia(createPinia())
  const store = useCourseStore()
  const pending = Promise.withResolvers()
  let count = 0
  http.defaults.adapter = async () => {
    if (++count === 1) return pending.promise
    if (count === 2) return { status: 200, data: draft }
    throw new Error('network')
  }
  const params = { tags: [], visit_date: '2026-12-26' }
  const first = store.recommend(params)
  await flushPromises()
  await store.recommend(params)
  pending.resolve({ status: 200, data: { ...draft, base_place: { id: 8, name: '옛 공원' } } })
  await first
  expect(store.draft.result.base_place.id).toBe(7)
  await store.recommend(params)
  expect(store.draft.result.base_place.id).toBe(7)
  expect(store.error).toBeTruthy()
})

it('자료가 오래된 여행지에서도 따로 고르는 칸 없이 코스를 시작한다', async () => {
  const originalAdapter = http.defaults.adapter
  http.defaults.adapter = async (config) => {
    if (config.url === '/places/7/')
      return {
        status: 200,
        data: {
          ...place,
          supplies: [],
          check: { status: 'check', reasons: [{ code: 'STALE_DATA', text: '오래된 자료' }] },
        },
      }
    if (config.url === '/places/7/nearby/') return { status: 200, data: { results: [] } }
    return originalAdapter(config)
  }
  await visit('/places/7')
  expect(wrapper.find('input[type=checkbox]').exists()).toBe(false)
  await wrapper.get('aside .primary').trigger('click')
  await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/courses/new'))
  const { useCourseStore } = await import('@/stores/course')
  const { params } = useCourseStore().draft
  expect(params.base_place_id).toBe(7)
  expect(params).not.toHaveProperty('include_unverified')
})

it('후기 작성은 로그인 후 지난 코스 정보로 돌아간다', async () => {
  const path = '/reviews/new?course=10&place=7&date=2020-01-04'
  await visit(path)
  expect(router.currentRoute.value.query.next).toBe(path)
})

it('두 강아지의 프로필 번호와 방문 기록을 전송하고 실패해도 입력을 보존한다', async () => {
  await visit('/')
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  let sent
  http.defaults.adapter = async (config) => {
    if (config.url === '/reviews/' && config.method === 'post') {
      sent = JSON.parse(config.data)
      throw { response: { data: { message: '방문일을 확인해 주세요.' } } }
    }
    const data = {
      '/reviews/': { results: [], count: 0 },
      '/places/7/': place,
      '/dogs/': {
        results: [
          { id: 1, name: '콩이', weight_kg: '5.0' },
          { id: 2, name: '보리', weight_kg: '15.0' },
        ],
      },
    }[config.url]
    return { status: 200, data, config }
  }
  await router.push('/reviews/new?course=10&place=7&date=2020-01-04')
  await flushPromises()
  await vi.waitFor(() => expect(wrapper.findAll('input[name=dogs]')).toHaveLength(2))
  for (const input of wrapper.findAll('input[name=dogs]')) await input.setValue(true)
  expect(wrapper.get('form.review-form').text()).toContain('2마리 선택')
  expect(wrapper.findAll('.dog-choice')[1].text()).toContain('중형견')
  await wrapper.get('textarea[name=content]').setValue('두 마리와 함께 산책했어요.')
  await wrapper.get('input[name=area][value=outdoor]').setValue()
  await wrapper.get('input[name=rating][value="5"]').setValue()
  await wrapper.get('form.review-form').trigger('submit')
  await flushPromises()
  expect(sent).toMatchObject({
    dogs: [1, 2],
    place_id: 7,
    course_id: 10,
    visit_date: '2020-01-04',
    rating: 5,
    area_used: 'outdoor',
  })
  expect(wrapper.text()).toContain('방문일을 확인해 주세요.')
  expect(wrapper.get('textarea[name=content]').element.value).toContain('두 마리')
})

it.each([422, 429])(
  'AI 교체 실패 %i 뒤 입력과 오류 연결을 유지하고 입력란으로 돌아간다',
  async (status) => {
    await openCafeAlternatives()
    const reply = Promise.withResolvers()
    const send = vi.fn(() => reply.promise)
    http.defaults.adapter = send
    const form = wrapper.get('.ai-edit')
    const field = form.get('input')
    const alert = form.get('[role=alert]')
    const submit = form.get('button')
    expect(alert.text()).toBe('')
    expect(submit.attributes('aria-disabled')).toBe('true')
    await field.setValue('카페만 실내로 바꿔 줘.')
    submit.element.focus()
    await form.trigger('submit')
    await form.trigger('submit')
    await flushPromises()
    expect(send).toHaveBeenCalledTimes(1)
    expect(submit.element.disabled).toBe(false)
    expect(submit.attributes('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(submit.element)
    reply.reject({ response: { status, data: { message: '요청을 처리할 수 없어요.' } } })
    await flushPromises()
    expect(form.get('[role=alert]').element).toBe(alert.element)
    expect(alert.text()).toContain('요청을 처리할 수 없어요.')
    expect(field.attributes('aria-describedby')).toBe(alert.attributes('id'))
    expect(document.activeElement).toBe(field.element)
    expect(field.element.value).toBe('카페만 실내로 바꿔 줘.')
    expect(submit.attributes('aria-disabled')).toBe('false')
  },
)

it('시연 예보와 교체 실패를 구분하고 원래 장소를 유지한다', async () => {
  await visit('/')
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  http.defaults.adapter = async (config) => {
    if (config.method === 'post') throw { response: { data: { message: '대안이 없어요.' } } }
    return {
      config,
      status: 200,
      data: {
        ...draft,
        id: 42,
        title: '방문',
        weather: {
          available: true,
          source: '시연용 예보',
          hours: [{ time: '10:00', tmp: 3, pop: 80, pty: 1, sky: 4 }],
        },
      },
    }
  }
  await router.push('/courses/42')
  await flushPromises()
  await vi.waitFor(() => expect(wrapper.text()).toContain('시연용 예보'))
  expect(wrapper.text()).toContain('80%')
  await wrapper.get('input[name=editMessage]').setValue('카페만 실내로')
  await wrapper.get('form.ai-edit').trigger('submit')
  await flushPromises()
  expect(wrapper.text()).toContain('대안이 없어요.')
  expect(wrapper.text()).toContain('느티공원')
})

it('느린 첫 검색에서만 장소 행 모양으로 기다리고, 필터 재검색 중 이전 목록을 유지한다', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const next = Promise.withResolvers()
  http.defaults.adapter = () => next.promise
  await visit('/places')
  const count = wrapper.get('.search-layout p[aria-live]')
  await vi.advanceTimersByTimeAsync(399)
  expect(wrapper.find('.skeleton').exists()).toBe(false)
  expect(count.text()).toBe('')
  await vi.advanceTimersByTimeAsync(1)
  expect(count.text()).toBe('검색 중')
  expect(wrapper.findAll('.skeleton .skeleton-title')).toHaveLength(3)
  next.resolve({ status: 200, data: { results: [place], count: 1 } })
  await flushPromises()
  expect(count.text()).toBe('검색 결과 1곳')
  expect(wrapper.find('.skeleton').exists()).toBe(false)
  const refreshed = Promise.withResolvers()
  http.defaults.adapter = () => refreshed.promise
  await router.push('/places?q=서울')
  const results = wrapper.get('.results')
  expect(results.attributes('aria-busy')).toBe('true')
  await vi.advanceTimersByTimeAsync(400)
  expect(count.text()).toBe('검색 중')
  expect(results.classes()).toContain('refreshing')
  expect(wrapper.find('.skeleton').exists()).toBe(false)
  expect(results.text()).toContain('느티공원')
  refreshed.resolve({ status: 200, data: { results: [], count: 0 } })
  await flushPromises()
  expect(count.text()).toBe('검색 결과 0곳')
  expect(results.attributes('aria-busy')).toBe('false')
  expect(results.classes()).not.toContain('refreshing')
  expect(wrapper.text()).toContain('검색어 지우기')
})

it('재검색 실패 시 기존 목록을 다시 선명하게 표시하고 바로 재시도할 수 있다', async () => {
  await visit('/places')
  const pending = Promise.withResolvers()
  http.defaults.adapter = () => pending.promise
  await router.push('/places?q=서울')
  await vi.waitFor(() => expect(wrapper.get('.results').classes()).toContain('refreshing'))
  pending.reject(new Error('offline'))
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toContain('다시 검색')
  expect(wrapper.get('.results').text()).toContain('느티공원')
  expect(wrapper.get('.results').classes()).not.toContain('refreshing')
  expect(wrapper.get('.search-layout p[aria-live]').text()).toBe('검색 결과 1곳')
})

it.each([true, false])('예보 요청 중과 응답 뒤에도 버튼 포커스 유지 (시연 %s)', async (demo) => {
  await visit('/', document.body)
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  const weather = { available: true, hours: [], ...(demo && { demo_rain: false }) }
  http.defaults.adapter = async (config) => ({
    config,
    status: 200,
    data: { ...draft, id: 42, weather },
  })
  await router.push('/courses/42')
  await flushPromises()
  const button = wrapper.get('.forecast-actions button')
  const reply = Promise.withResolvers()
  const send = vi.fn(() => reply.promise)
  http.defaults.adapter = send
  button.element.focus()
  await button.trigger('click')
  await button.trigger('click')
  await flushPromises()
  expect(send).toHaveBeenCalledTimes(1)
  expect(button.element.disabled).toBe(false)
  expect(button.attributes('aria-disabled')).toBe('true')
  expect(document.activeElement).toBe(button.element)
  reply.resolve({ status: 200, data: { ...weather, ...(demo && { demo_rain: true }) } })
  await flushPromises()
  expect(button.attributes('aria-disabled')).toBe('false')
  expect(document.activeElement).toBe(button.element)
})

it('토스트는 768px 이하에서 고정 배치를 풀고 큰 화면에서만 하단에 고정한다', () => {
  const style = document.createElement('style')
  style.textContent = readFileSync('src/assets/main.css', 'utf8')
  document.head.appendChild(style)
  try {
    const rules = Array.from(style.sheet.cssRules)
    const narrow = rules.find((rule) => rule.media?.mediaText === '(max-width: 768px)')
    const toast = (list) => Array.from(list).find((rule) => rule.selectorText === '.toast')
    expect(toast(rules).style.position).toBe('fixed')
    expect(toast(narrow.cssRules).style.position).toBe('static')
  } finally {
    style.remove()
  }
})

it('예보와 장소 카드 본문에 불필요한 최소 높이를 두지 않는다', async () => {
  await openCafeAlternatives()
  const style = document.createElement('style')
  style.textContent = readFileSync('src/assets/main.css', 'utf8')
  document.head.appendChild(style)
  try {
    expect(getComputedStyle(wrapper.get('.forecast-actions').element).paddingTop).toBe('10px')
    for (const selector of ['.forecast-actions', '.slot-content']) {
      expect(['', 'auto', '0px']).toContain(
        getComputedStyle(wrapper.get(selector).element).minHeight,
      )
    }
  } finally {
    style.remove()
  }
})

it('시연 모드에서만 예보를 바꾸고 시각과 장소는 유지한다', async () => {
  await visit('/')
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  const demo = (rain) => ({
    available: true,
    source: '시연용 예보',
    demo_rain: rain,
    hours: [{ time: '10:00', tmp: rain ? 3 : 8, pop: rain ? 80 : 10, pty: rain ? 1 : 0, sky: 1 }],
  })
  http.defaults.adapter = async (config) => ({
    config,
    status: 200,
    data: config.url.endsWith('/demo-weather/')
      ? demo(JSON.parse(config.data).rain)
      : { ...draft, id: 42, title: '토요일', weather: demo(false) },
  })
  await router.push('/courses/42')
  await vi.waitFor(() => expect(wrapper.text()).toContain('10%'))
  const name = wrapper.get('.slot h3').text()
  await wrapper.get('button.demo-switch').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('80%')
  expect(wrapper.get('.slot h3').text()).toBe(name)
  expect(wrapper.text()).toContain('10:00')
})

it('저장해 둔 장소와 시간을 바꾸지 않고 실패한 예보 갱신을 알린다', async () => {
  await visit('/')
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  http.defaults.adapter = async (config) => {
    if (config.url.includes('/weather/')) throw new Error('offline')
    return {
      status: 200,
      config,
      data: {
        ...draft,
        id: 42,
        title: '토요일',
        weather: {
          available: true,
          source: '기상청',
          hours: [{ time: '10:00', tmp: 4, pop: 70, pty: 1, sky: 4 }],
        },
      },
    }
  }
  await router.push('/courses/42')
  await vi.waitFor(() => expect(wrapper.text()).toContain('70%'))
  await wrapper
    .findAll('button')
    .find((b) => b.text() === '예보 새로고침')
    .trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('이전 예보')
  expect(wrapper.text()).toContain('70%')
  expect(wrapper.text()).toContain('느티공원')
})

it('비회원은 공유 코스에서 시간과 장소만 확인하고 편집할 수 없다', async () => {
  const token = 'a'.repeat(32)
  http.defaults.adapter = async (config) => {
    if (config.url === '/shared/' + token + '/')
      return { config, status: 200, data: { visit_date: '2026-12-26', items: draft.items } }
    throw new Error(config.url)
  }
  await visit('/shared/' + token)
  expect(wrapper.text()).toContain('느티공원')
  expect(wrapper.text()).toContain('10:00')
  expect(wrapper.text()).toContain('읽기 전용')
  expect(wrapper.text()).not.toContain('이름 수정')
  expect(wrapper.text()).not.toContain('다른 곳 보기')
})

async function openCafeAlternatives(failOn, supplies = []) {
  await visit('/', document.body)
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  const cafe = {
    ...draft.items[0],
    order: 3,
    time: '14:00',
    place: { ...place, kind: 'cafe', id: 8, name: '테라스' },
  }
  const other = { ...cafe, area: 'indoor', place: { ...cafe.place, id: 9, name: '포동푸딩' } }
  const plan = {
    ...draft,
    id: 42,
    title: '주말',
    radius_km: 1,
    items: [draft.items[0], cafe],
    supplies: supplies[0] ?? draft.supplies,
  }
  http.defaults.adapter = async (config) => {
    let data = plan
    if (config.url.endsWith('/alternatives/')) {
      data = { results: config.params.area === 'indoor' ? [other] : [] }
    } else if (config.method === 'put') {
      const isSwap = JSON.parse(config.data).place_id === other.place.id
      if (failOn === (isSwap ? 'swap' : 'undo'))
        throw { response: { status: 422, data: { message: '다른 장소를 선택해 주세요.' } } }
      if (isSwap)
        data = {
          ...plan,
          items: [draft.items[0], other],
          explanation: '실내로 옮겼어요.',
          supplies: supplies[1] ?? plan.supplies,
        }
      else data = { ...plan, supplies: supplies[2] ?? plan.supplies }
    }
    return { config, status: 200, data }
  }
  await router.push('/courses/42')
  await vi.waitFor(() => expect(wrapper.find('#slot-8').exists()).toBe(true))
  await wrapper.get('#slot-8 button.outline').trigger('click')
  await wrapper.get('.alternatives select').setValue('indoor')
  await flushPromises()
  const button = wrapper.get('.alternative button')
  button.element.focus()
  return button
}

it('카페를 교체하면 되돌리기로, 복원하면 같은 칸의 다른 곳 보기로 포커스가 간다', async () => {
  const button = await openCafeAlternatives()
  await button.trigger('click')
  await flushPromises()
  const undo = wrapper.get('#slot-9 .change-summary button')
  expect(document.activeElement === undo.element).toBe(true)
  await undo.trigger('click')
  await flushPromises()
  expect(document.activeElement === wrapper.get('#slot-8 button.outline').element).toBe(true)
  expect(document.activeElement.textContent.trim()).toBe('다른 곳 보기')
})

it('교체 실패 시 오류에 포커스를 두고 일정과 대안 목록, 동반 구역을 유지한다', async () => {
  const button = await openCafeAlternatives('swap')
  await button.trigger('click')
  await flushPromises()
  const alert = wrapper.get('#slot-8 [role="alert"]')
  expect(alert.text()).toContain('다른 장소')
  expect(document.activeElement === alert.element).toBe(true)
  expect(wrapper.get('#slot-8 h3').text()).toContain('테라스')
  expect(wrapper.get('.alternatives select').element.value).toBe('indoor')
  expect(wrapper.get('.alternative button').attributes('aria-label')).toBe('포동푸딩으로 교체')
})

it('되돌리기 실패 시 이전 대안 목록을 다시 열지 않고 현재 칸의 오류에 포커스를 둔다', async () => {
  const button = await openCafeAlternatives('undo')
  await button.trigger('click')
  await flushPromises()
  await wrapper.get('#slot-9 .change-summary button').trigger('click')
  await flushPromises()
  expect(wrapper.get('#slot-9 h3').text()).toContain('포동푸딩')
  expect(wrapper.find('.alternatives').exists()).toBe(false)
  expect(document.activeElement === wrapper.get('#slot-9 [role="alert"]').element).toBe(true)
})

it.each([
  ['카페만 실내로', true],
  ['공원과 식당은 그대로 두고 카페만 실내로 바꿔 줘.', true],
  ['비가 오니 한 곳 바꿔 줘', false],
  ['카페와 식당을 바꿔 줘', false],
  ['식당이나 카페를 실내로 바꿔 줘', false],
  ['카페만 실내로 바꾸지 마', false],
])('AI 요청 "%s"의 대상이 확실할 때만 400ms 후 고정 표시를 붙인다', async (message, known) => {
  await openCafeAlternatives()
  const reply = Promise.withResolvers()
  const regions = wrapper.findAll('[role="status"]').map((node) => node.element)
  http.defaults.adapter = () => reply.promise
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await wrapper.get('input[name=editMessage]').setValue(message)
  await wrapper.get('.ai-edit').trigger('submit')
  await vi.advanceTimersByTimeAsync(399)
  expect(wrapper.text()).not.toContain('그대로 둬요')
  expect(wrapper.find('.edit-wait').exists()).toBe(false)
  await vi.advanceTimersByTimeAsync(2)
  expect(wrapper.get('#slot-7').text().includes('그대로 둬요')).toBe(known)
  expect(wrapper.get('#slot-8').text()).not.toContain('그대로 둬요')
  expect(wrapper.find('.slot.pending').exists()).toBe(known)
  const status = wrapper.get('.edit-wait')
  expect(regions.includes(status.element)).toBe(true)
  expect(status.text()).toBe(
    known ? '실내 동반이 확인된 카페를 찾고 있어요.' : '요청에 맞는 대안을 찾고 있어요.',
  )
  reply.reject(new Error('offline'))
  await flushPromises()
  expect(wrapper.find('.edit-wait').exists()).toBe(false)
  expect(wrapper.text()).not.toContain('그대로 둬요')
  expect(wrapper.get('#slot-8 h3').text()).toContain('테라스')
})

it('실내 대안 검색을 닫으면 늦게 온 응답이 고정 표시나 목록을 되살리지 않는다', async () => {
  await openCafeAlternatives()
  const reply = Promise.withResolvers()
  http.defaults.adapter = () => reply.promise
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await wrapper.get('.alternatives select').trigger('change')
  await vi.advanceTimersByTimeAsync(401)
  expect(wrapper.get('.edit-wait').text()).toContain('실내 동반이 확인된 카페')
  await wrapper.get('.alternatives button.link').trigger('click')
  expect(wrapper.find('.edit-wait').exists()).toBe(false)
  reply.resolve({ status: 200, data: { results: [] } })
  await flushPromises()
  expect(wrapper.find('.alternatives').exists()).toBe(false)
  expect(wrapper.text()).not.toContain('그대로 둬요')
})

it('준비물 순서가 바뀌면 알리지 않고 이동장 필요 장소가 달라지면 한 번만 센다', async () => {
  const common = [
    { code: 'carrier', name: '이동장' },
    { code: 'leash', name: '목줄' },
  ]
  const initial = { common, carrier_required_at: [{ order: 1, place: place.name }] }
  const reversed = { ...initial, common: [...common].reverse() }
  const moved = { ...reversed, carrier_required_at: [{ order: 3, place: '포동푸딩' }] }
  const button = await openCafeAlternatives(undefined, [initial, reversed, moved])
  const status = wrapper.get('.supplies-change').element
  await button.trigger('click')
  await flushPromises()
  expect(status.textContent).toBe('')
  await wrapper.get('#undo-3').trigger('click')
  await flushPromises()
  expect(status.textContent).toBe('준비물이 1개 바뀌었어요.')
})

it('AI 교체가 완료되면 대상 카드와 지도 목록만 갱신하고 되돌리기에는 원래 구역을 보낸다', async () => {
  await visit('/', document.body)
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  const item = {
    ...draft.items[0],
    order: 3,
    time: '14:00',
    area: 'outdoor',
    place: { ...place, id: 8, name: '테라스', kind: 'cafe' },
  }
  const alternate = {
    ...item,
    area: 'indoor',
    place: { ...item.place, id: 9, name: '실내 카페', area_note: '실내 정원 좌석만 동반 가능' },
  }
  const original = {
    ...draft,
    id: 42,
    title: '두 곳',
    items: [draft.items[0], item],
    version: '"1"',
  }
  const changed = {
    ...original,
    order: 3,
    new_place: alternate.place,
    supplies: {
      common: [{ code: 'carrier', name: '이동장' }],
      carrier_required_at: [{ order: 3, place: alternate.place.name }],
    },
    items: [draft.items[0], alternate],
    explanation: '실내로 옮겼어요.',
    remaining_today: 4,
    version: '"2"',
  }
  let undo
  http.defaults.adapter = async (config) => {
    if (config.method === 'put')
      undo = { body: JSON.parse(config.data), version: config.headers['If-Match'] }
    return { config, status: 200, data: config.method === 'post' ? changed : original }
  }
  await router.push('/courses/42')
  await vi.waitFor(() => expect(wrapper.find('.ai-edit').exists()).toBe(true))
  await wrapper.get('input[name=editMessage]').setValue('카페만 실내로')
  await wrapper.get('.ai-edit').trigger('submit')
  await flushPromises()
  expect(wrapper.findAll('.slot.changed')).toHaveLength(1)
  expect(wrapper.get('.slot.changed').text()).toContain('실내로 옮겼어요.')
  expect(wrapper.get('.slot.changed').text()).toContain('실내 정원 좌석만 동반 가능')
  expect(wrapper.get('.slot.changed').text()).toContain('이전: 테라스')
  expect(document.activeElement === wrapper.get('#undo-3').element).toBe(true)
  expect(wrapper.get('.supplies-change').text()).toBe('준비물이 1개 바뀌었어요.')
  expect(wrapper.get('.map-index').text()).toContain('실내 카페')
  expect(wrapper.get('.slot').text()).toContain('느티공원')
  await wrapper
    .findAll('button')
    .find((b) => b.text() === '되돌리기')
    .trigger('click')
  await flushPromises()
  expect(undo).toEqual({ body: { place_id: 8, area: 'outdoor' }, version: '"2"' })
  expect(wrapper.get('.map-index').text()).toContain('테라스')
  expect(wrapper.text()).not.toContain('이전: 테라스')
  expect(wrapper.get('.supplies-change').text()).toBe('준비물이 1개 바뀌었어요.')
})

it('지도와 공유, 프로필과 후기의 상태 영역은 알림이 없어도 남아 있다', async () => {
  await visit('/')
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  await router.push('/courses/42')
  await flushPromises()
  expect(wrapper.findAll('.map [role=status]')).toHaveLength(2)
  expect(wrapper.get('aside section:last-child [role=status]').text()).toBe('')
  await router.push('/dogs')
  await flushPromises()
  expect(wrapper.get('main [role=status]').text()).toBe('')
  const adapter = http.defaults.adapter
  http.defaults.adapter = async (config) =>
    config.url === '/reviews/'
      ? { status: 200, config, data: { count: 0, results: [] } }
      : adapter(config)
  await router.push('/reviews/new')
  await flushPromises()
  expect(wrapper.get('.review-form > [role=status]').text()).toBe('')
  expect(wrapper.get('.review-form .picker [role=status]').text()).toBe('')
  const count = wrapper.get('.review-form [aria-live=polite]')
  await wrapper.get('input[name=dogs]').setValue(true)
  expect(count.text()).toContain('1마리 선택')
})

it('신고 전부터 있던 상태 영역으로 접수 결과를 알린다', async () => {
  await openReview()
  const status = wrapper.get('main [role=status]')
  expect(status.text()).toBe('')
  await wrapper
    .findAll('button')
    .find((b) => b.text() === '신고')
    .trigger('click')
  await wrapper.get('section form input').setValue('중복')
  await wrapper.get('section form').trigger('submit')
  await flushPromises()
  expect(status.text()).toBe('신고가 접수됐어요.')
})

it('비 예보에서 카페만 실내로 검색하고 반경을 넓혀도 저장 전까지 기존 일정을 유지한다', async () => {
  await visit('/')
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  const cafe = {
    order: 3,
    time: '14:00',
    area: 'outdoor',
    status: 'ok',
    place: { ...place, kind: 'cafe', id: 8, area: 'outdoor', name: '야외테라스' },
  }
  const plan = {
    ...draft,
    id: 42,
    title: '주말 산책',
    radius_km: 1,
    items: [draft.items[0], cafe],
    weather: {
      available: true,
      source: '기상청',
      hours: [{ time: '14:00', tmp: 3, pop: 80, pty: 1, sky: 4 }],
    },
  }
  const queries = []
  http.defaults.adapter = async (config) => {
    if (config.url.endsWith('/ai-edits/'))
      throw {
        response: { data: { code: 'NO_CANDIDATE', message: '이전 반경에서는 후보가 없어요.' } },
      }
    if (config.url.endsWith('/alternatives/')) {
      queries.push([config.url, config.params])
      return { config, status: 200, data: { results: [] } }
    }
    return { config, status: 200, data: plan }
  }
  await router.push('/courses/42')
  await vi.waitFor(() => expect(wrapper.find('.weather-advice').exists()).toBe(true))
  await wrapper.get('button.suggest-edit').trigger('click')
  await wrapper.get('form.ai-edit').trigger('submit')
  await flushPromises()
  expect(wrapper.text()).toContain('이전 반경에서는 후보가 없어요.')
  const regions = wrapper.findAll('[role="status"]').map((node) => node.element)
  await wrapper.get('button.find-indoor').trigger('click')
  await flushPromises()
  expect(regions.some((el) => el.textContent.includes('실내 동반이 확인된 카페가 없어요'))).toBe(
    true,
  )
  await wrapper.get('button.expand-search').trigger('click')
  await flushPromises()
  expect(wrapper.text()).not.toContain('이전 반경에서는 후보가 없어요.')
  expect(queries[1]).toEqual([
    '/courses/42/items/3/alternatives/',
    { area: 'indoor', radius_km: 2 },
  ])
  expect(wrapper.get('.map-index').text()).toContain('야외테라스')
  expect(wrapper.text()).toContain('반경 1km')
  await wrapper.get('button.suggest-edit').trigger('click')
  expect(wrapper.get('input[name=editMessage]').element.value).toContain('카페만 실내로')
})

it('프로필이 없으면 등록 후 지난 코스의 장소와 날짜로 돌아온다', async () => {
  await visit('/')
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  let dog = null
  http.defaults.adapter = async (config) => {
    if (config.url === '/dogs/' && config.method === 'post')
      dog = { id: 1, name: '콩이', weight_kg: '5.0', size_class: 'small' }
    const data =
      config.url === '/reviews/'
        ? { count: 0, results: [] }
        : config.url === '/places/7/'
          ? place
          : config.method === 'post'
            ? dog
            : { count: dog ? 1 : 0, results: dog ? [dog] : [] }
    return { config, status: 200, data }
  }
  const path = '/reviews/new?course=10&place=7&date=2020-01-04'
  await router.push(path)
  await vi.waitFor(() => expect(wrapper.find('a[href^="/dogs/new?"]').exists()).toBe(true))
  await wrapper.get('a[href^="/dogs/new?"]').trigger('click')
  await vi.waitFor(() => expect(wrapper.text()).toContain('등록하고 후기 쓰기'))
  await wrapper.get('input[placeholder="이름"]').setValue('콩이')
  await wrapper.get('input[placeholder="몸무게(kg)"]').setValue(5)
  await wrapper.get('form').trigger('submit')
  await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe(path))
  expect(wrapper.get('input[name=visit_date]').element.value).toBe('2020-01-04')
  expect(wrapper.get('form.review-form').text()).toContain('느티공원')
  expect(wrapper.get('.dog-choice').text()).toContain('콩이')
})

it('예정·지난 코스 전환 중에는 대기를 알리고 새 탭에 맞는 빈 상태를 표시한다', async () => {
  await visit('/')
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  const wait = Promise.withResolvers()
  http.defaults.adapter = async (config) =>
    config.params.status === 'past'
      ? wait.promise
      : { config, status: 200, data: { count: 0, results: [] } }
  await router.push('/my/courses')
  await vi.waitFor(() => expect(wrapper.find('[role="tab"]').exists()).toBe(true))
  const [upcoming, past] = wrapper.findAll('[role="tab"]')
  const panel = wrapper.get('[role="tabpanel"]')
  const notice = wrapper.get('main [role="status"]')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await upcoming.trigger('keydown', { key: 'End' })
  await flushPromises()
  expect(past.attributes('aria-selected')).toBe('true')
  expect(panel.attributes('aria-busy')).toBe('true')
  await vi.advanceTimersByTimeAsync(399)
  expect(notice.text()).toBe('')
  await vi.advanceTimersByTimeAsync(1)
  expect(notice.text()).toContain('코스를 불러오고 있어요')
  wait.resolve({ status: 200, data: { count: 0, results: [] } })
  await flushPromises()
  expect(wrapper.get('main [role="status"]').element).toBe(notice.element)
  expect(notice.text()).toBe('')
  expect(panel.text()).toContain('아직 지난 코스가 없어요')
  await past.trigger('keydown', { key: 'Home' })
  await flushPromises()
  expect(upcoming.attributes('aria-selected')).toBe('true')
})

async function openCourseTabs() {
  await visit('/', document.body)
  const { useAuthStore } = await import('@/stores/auth')
  useAuthStore().accessToken = 'A'
  http.defaults.adapter = async (config) => ({
    config,
    status: 200,
    data: { count: 0, results: [] },
  })
  await router.push('/my/courses?status=past&page=2')
  await flushPromises()
  return wrapper.get('[role="tablist"]')
}

it('내 코스 탭의 방향키는 선택·포커스·패널 연결과 URL을 함께 바꾼다', async () => {
  const tabs = await openCourseTabs()
  const panel = wrapper.get('[role="tabpanel"]')
  const [upcoming, past] = tabs.findAll('[role="tab"]')
  expect(panel.attributes('id')).toBe('my-courses-panel')
  expect(past.attributes('aria-selected')).toBe('true')
  expect(past.attributes('tabindex')).toBe('0')
  for (const [key, from, to, status] of [
    ['ArrowLeft', past, upcoming, 'upcoming'],
    ['ArrowRight', upcoming, past, 'past'],
  ]) {
    await from.trigger('keydown', { key })
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ status })
    expect(document.activeElement === to.element).toBe(true)
    expect(to.attributes('id')).toBe('my-courses-tab-' + status)
    expect(to.attributes('aria-selected')).toBe('true')
    expect(to.attributes('tabindex')).toBe('0')
    expect(from.attributes('aria-selected')).toBe('false')
    expect(from.attributes('tabindex')).toBe('-1')
    expect(to.attributes('aria-controls')).toBe(panel.attributes('id'))
    expect(panel.attributes('aria-labelledby')).toBe(to.attributes('id'))
  }
})

it('다른 탭을 클릭하면 이전 탭의 페이지를 지우고 첫 페이지를 요청한다', async () => {
  const tabs = await openCourseTabs()
  let params
  const adapter = http.defaults.adapter
  http.defaults.adapter = async (config) => {
    params = config.params
    return adapter(config)
  }
  await tabs.get('[aria-selected="false"]').trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query).toEqual({ status: 'upcoming' })
  expect(params).toEqual({ status: 'upcoming', page: 1 })
})

it('글꼴 로드, 크기 변경, URL 전환 후 선택 표시가 각 버튼의 실제 위치와 폭을 따른다', async () => {
  const fonts = Promise.withResolvers()
  const originalFonts = Object.getOwnPropertyDescriptor(document, 'fonts')
  Object.defineProperty(document, 'fonts', { value: { ready: fonts.promise }, configurable: true })
  let resize
  const observed = new Set()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback) {
        resize = callback
      }
      observe(element) {
        observed.add(element)
      }
      disconnect() {
        observed.clear()
      }
    },
  )
  try {
    const tabs = await openCourseTabs()
    const [upcoming, past] = tabs.findAll('[role="tab"]')
    const { style } = tabs.element
    const pill = () => ['--pill-x', '--pill-w'].map((key) => style.getPropertyValue(key))
    let width = 103
    Object.defineProperties(past.element, {
      offsetLeft: { value: 91 },
      offsetWidth: { get: () => width },
    })
    Object.defineProperties(upcoming.element, {
      offsetLeft: { value: 4 },
      offsetWidth: { value: 87 },
    })
    fonts.resolve()
    await flushPromises()
    expect(pill()).toEqual(['91px', '103px'])
    width = 125
    expect(observed.has(tabs.element)).toBe(true)
    resize()
    await flushPromises()
    expect(pill()).toEqual(['91px', '125px'])
    await router.push('/my/courses?status=upcoming')
    await flushPromises()
    expect(pill()).toEqual(['4px', '87px'])
    await router.push('/login')
    await flushPromises()
    expect(observed.size).toBe(0)
  } finally {
    vi.unstubAllGlobals()
    if (originalFonts) Object.defineProperty(document, 'fonts', originalFonts)
    else delete document.fonts
  }
})

it('지도에서 선택한 장소의 이름과 상세 링크를 표시한다', async () => {
  await visit('/places')
  await wrapper.get('.map-index button').trigger('click')
  await vi.waitFor(() => expect(wrapper.find('.map-selection').exists()).toBe(true))
  expect(wrapper.get('.map-selection').text()).toContain('느티공원')
  expect(wrapper.get('.map-selection a').attributes('href')).toContain('/places/7')
})
