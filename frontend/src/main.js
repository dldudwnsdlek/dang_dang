import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'

const app = createApp(App)

app.use(createPinia()) // Pinia를 router보다 먼저 — 문지기(authGuard)가 스토어를 쓰니까요
app.use(router)

app.mount('#app')
