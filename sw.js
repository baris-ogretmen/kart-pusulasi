/* Barış Öğretmen — bildirim servis çalışanı (sw.js). HTML ile AYNI klasöre yükleyin. Önbellek tutmaz. v81: eski tarihlileri ayıklar, önündeki 7 günün hatırlatmalarını telefondaki plandan kasaya kendisi yazar. */
self.addEventListener('install', function(e){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
var CFG = 'https://kp-cfg.local/cfg';
function bugunIst(){ return new Date(Date.now() + 3*3600*1000).toISOString().slice(0,10); }
function urlTarih(u){ var m = String(u||'').match(/[?&]t=(\d{4}-\d\d-\d\d)/); return m ? m[1] : null; }
function kasaPost(cfg, yol, govde){ return fetch(cfg.k + yol, { method:'POST', headers:{'Content-Type':'text/plain'}, body: JSON.stringify(govde) }).then(function(r){ if(!r.ok) throw new Error('k'+r.status); return r.json(); }); }
/* Kasadaki listeden tarihi geçmiş hatırlatmaları siler (kasa haftalık tekrar ettiği için). Günde bir kez. */
function temizle(){
  if(!self.caches) return Promise.resolve();
  var g = bugunIst(), son = new Date(Date.now() + (3+6*24)*3600*1000).toISOString().slice(0,10);
  return caches.open('kp-cfg').then(function(c){ return c.match(CFG).then(function(r){ return r ? r.json() : null; }).then(function(cfg){
    if(!cfg || !cfg.s || !cfg.k || cfg.son === g) return;
    return kasaPost(cfg, '/hatirlatma/liste', { sifre:cfg.s, uyg:cfg.u }).then(function(j){
      var L = (j && (j.liste || j)) || []; if(!L.filter) return;
      var P = cfg.p || [], K = L.filter(function(h){ var t = h.tarih || urlTarih(h.url); if(P.length && String(h.id).indexOf('oto_') === 0) return false; return !(t && t < g); });
      K = K.concat(P.filter(function(h){ return h.tarih >= g && h.tarih <= son; }));
      return kasaPost(cfg, '/hatirlatma/kaydet', { sifre:cfg.s, uyg:cfg.u, liste:K }).then(function(){ cfg.son = g; return c.put(CFG, new Response(JSON.stringify(cfg), {headers:{'Content-Type':'application/json'}})); });
    });
  }); }).catch(function(){});
}
function rozetGuncelle(){ try{ if(!(self.navigator && self.navigator.setAppBadge)) return Promise.resolve(); return self.registration.getNotifications().then(function(l){ return l.length ? self.navigator.setAppBadge(l.length) : self.navigator.clearAppBadge(); }).catch(function(){}); }catch(x){ return Promise.resolve(); } }
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(Promise.all([rozetGuncelle(), self.clients.matchAll({type:'window', includeUncontrolled:true}).then(function(list){
    for (var i=0;i<list.length;i++){ var c=list[i]; if (c.url.indexOf(self.registration.scope)===0 && 'focus' in c){ if (c.navigate && url.indexOf('#')>0) { try{ c.navigate(url); }catch(x){} } return c.focus(); } }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  })]));
});
self.addEventListener('notificationclose', function(e){ e.waitUntil(rozetGuncelle()); });
self.addEventListener('push', function(e){
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch(x){ d = { baslik:'Bildirim', govde: e.data ? e.data.text() : '' }; }
  var t = urlTarih(d.url), eski = !!(t && t !== bugunIst());
  var baslik = d.baslik || d.title || 'Bildirim', govde = d.govde || d.body || '';
  var opt = { icon: d.icon, badge: d.icon, data: { url: d.url || self.registration.scope } };
  if (eski) { baslik = '💳 Kart Pusulası'; govde = 'Eski bir hatırlatma ayıklandı. Güncel ödemelerin için uygulamayı aç.'; opt.tag = 'kp-eski'; opt.renotify = false; opt.data.url = self.registration.scope; }
  else if (d.etiket) { opt.tag = d.etiket; opt.renotify = false; }
  opt.body = govde;
  e.waitUntil(Promise.all([ self.registration.showNotification(baslik, opt).then(rozetGuncelle), temizle() ]));
});
