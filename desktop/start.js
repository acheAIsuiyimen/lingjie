// Keep a working path into the smaller edition even if WebGL 2 is unavailable.
(() => {
  const panel = document.getElementById('error')
  const boot = document.getElementById('begin')
  const show = (text) => {
    const detail = document.createElement('div')
    detail.textContent = text
    const link = document.createElement('a')
    link.href = '../lite/'
    link.textContent = '直接玩轻量版'
    const retry = document.createElement('button')
    retry.textContent = '重新载入'
    retry.onclick = () => location.reload()
    panel.replaceChildren(detail, link, retry)
    panel.hidden = false
  }
  window.showGameFailure = () => show('场景未能完整载入。请检查网络或切换轻量版。')
  if (location.protocol === 'file:') {
    show('桌面版需要从网站打开。在电脑本地，请先按仓库说明启动静态服务器。')
    return
  }
  if (!window.WebAssembly || !document.getElementById('world').getContext('webgl2', {
    alpha:false, antialias:true, powerPreference:'high-performance', preserveDrawingBuffer:false
  })) {
    show('当前浏览器未开启 WebGL 2 或 WebAssembly。建议使用轻量版。')
    return
  }
  const script = document.createElement('script')
  script.src = './dist/game.js'
  script.onerror = window.showGameFailure
  window.addEventListener('error', () => {
    if (boot.disabled) window.showGameFailure()
  })
  document.body.append(script)
})()
