// DSI Attendance (trainer app): keeps the app opening when there is no signal.
// It always asks the network first, so a new version shows up right away. If there is no signal,
// or the signal is too weak to answer in a few seconds, it uses the copy saved on this phone.
var CACHE = 'dsi-trainer-v1';
var WAIT_MS = 3000;

self.addEventListener('install', function(){ self.skipWaiting(); });

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k.indexOf('dsi-trainer-') === 0 && k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

function saved(req){ return caches.match(req, {ignoreSearch: true}); }

function networkFirst(req){
  return new Promise(function(resolve){
    var answered = false;
    function answer(res){ if (!answered && res) { answered = true; resolve(res); } }
    var timer = setTimeout(function(){ saved(req).then(answer); }, WAIT_MS);
    fetch(req).then(function(res){
      clearTimeout(timer);
      if (res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ return c.put(req, copy); }).catch(function(){});
      }
      answer(res);
    }).catch(function(){
      clearTimeout(timer);
      saved(req).then(function(hit){
        if (hit) answer(hit);
        else if (req.mode === 'navigate') saved(new Request(self.registration.scope)).then(function(page){ answer(page || Response.error()); });
        else answer(Response.error());
      });
    });
  });
}

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(networkFirst(req));
});
