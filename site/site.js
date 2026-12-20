// TVs: make Connect TV the obvious first thing (remote OK presses it). Videos play only while on screen.
(function () {
  var ua = navigator.userAgent;
  var tv = /SMART-TV|SmartTV|Tizen|Web0S|webOS|NetCast|VIDAA|Hisense|HbbTV|AFT[A-Z]|BRAVIA|Android TV|GoogleTV|CrKey|Roku|AppleTV|Philips|Viera|Opera TV|TV Safari|; TV|Large Screen/i.test(ua);
  if (/[?&]tv\b/.test(location.search)) tv = true;
  if (tv) {
    document.documentElement.classList.add('is-tv');
    var h = document.getElementById('tvhint'); if (h) h.hidden = false;
    var c = document.getElementById('connect'); if (c) c.focus();
  }
  var vids = document.querySelectorAll('video');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var v = e.target; if (e.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); });
    }, { threshold: 0.4 });
    vids.forEach(function (v) { io.observe(v); });
  }
})();
