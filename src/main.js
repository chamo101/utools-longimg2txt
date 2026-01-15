import { createApp } from 'vue'
import App from './App.vue'
import './styles/main.css'

if (window.utools && typeof window.utools.showToast !== 'function') {
  try {
    window.utools.showToast = message => {
      if (typeof window.utools.showNotification === 'function') {
        window.utools.showNotification('提示', String(message))
      }
    }
  } catch {}
}

// uTools 插件进入回调
if (window.utools) {
  window.utools.onPluginEnter(({ code, type, payload }) => {
    console.log('uTools 插件进入', { code, type, payload })
  })
}

createApp(App).mount('#app')
