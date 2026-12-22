import { reactive } from 'vue'
import { useRouter } from 'vue-router'
import { reasonOf } from '@/utils/errors'

/**
 * send가 저장하거나 지운 뒤 돌려주는 주소로 옮긴다. 실패하면 적은 내용을 그대로 두고
 * 이유를 알려 준다. 두 번 눌러도 한 번만 보낸다.
 */
export function useSubmit(send) {
  const router = useRouter()
  const state = reactive({ busy: false, error: '', submit })
  async function submit() {
    if (state.busy) return
    Object.assign(state, { busy: true, error: '' })
    try {
      await router.replace({ path: await send(), state: { saved: true } })
    } catch (e) {
      state.error = reasonOf(e)
    } finally {
      state.busy = false
    }
  }
  return state
}

/** 저장하고 넘어온 화면에서는 사라진 버튼 대신 제목에 포커스를 둔다. */
export const vArrived = {
  mounted(el) {
    if (!history.state?.saved) return
    el.tabIndex = -1
    el.focus()
  },
}
