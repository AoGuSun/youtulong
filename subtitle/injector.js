;(function () {
  function inject(src) {
    return new Promise((resolve, reject) => {
      var s = document.createElement('script')
      s.src = chrome.runtime.getURL(src)
      s.onload = function () {
        resolve()
      }
      s.onerror = function (error) {
        reject(error)
      }
      ;(document.head || document.documentElement).appendChild(s)
    })
  }

  inject('subtitle/subtitle-core.js')
    .catch(function () {})
    .finally(function () {
      inject('subtitle/subtitle-runtime.js')
        .catch(function () {})
        .finally(function () {
          inject('subtitle/inject.js').catch(function () {})
        })
    })
})()
