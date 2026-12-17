// Stands in for the claude.ai artifact runtime, so the original page code runs unchanged against this server.
// Only the two capabilities the page declared exist: db (backed by /api) and sample (Claude), which is not
// available here, so the page shows its own "not available" message for AI features.
(function(){
  var POLL_MS=20000, listeners=[], cache=null, rev=-1, loading=null;
  function fail(){return {code:'unavailable'};}
  function snapFor(l){
    if(l.doc){var d=l.doc==='config/main'?cache.config:null;return {exists:!!d,data:function(){return d;}};}
    var docs=(cache[l.coll]||[]).slice(0,l.limit||1e9);
    return {docs:docs.map(function(d){return {data:function(){return d;}};})};
  }
  function emit(){listeners.forEach(function(l){l.cb(snapFor(l));});}
  function load(){
    if(loading)return loading;
    loading=fetch('/api/db',{cache:'no-store'}).then(function(r){if(!r.ok)throw fail();return r.json();})
      .then(function(j){cache=j;rev=j.rev;loading=null;emit();})
      .catch(function(e){loading=null;listeners.forEach(function(l){if(l.err)l.err(e&&e.code?e:fail());});});
    return loading;
  }
  // A cheap rev check first; the full list only when something changed (another device, or our own writes).
  function poll(){
    if(document.visibilityState!=='visible')return;
    fetch('/api/rev',{cache:'no-store'}).then(function(r){return r.json();}).then(function(j){if(j.rev!==rev)load();}).catch(function(){});
  }
  setInterval(poll,POLL_MS);
  document.addEventListener('visibilitychange',poll);
  function listen(l){listeners.push(l);if(cache)l.cb(snapFor(l));else load();return function(){listeners.splice(listeners.indexOf(l),1);};}
  function write(path,method,body){
    return fetch('/api/doc/'+path.split('/').map(encodeURIComponent).join('/'),{method:method,headers:{'content-type':'application/json'},body:body})
      .then(function(r){if(!r.ok)throw fail();},function(){throw fail();});
  }
  var db={
    collection:function(coll){
      var q={limit:function(n){return {onSnapshot:function(cb,err){return listen({coll:coll,limit:n,cb:cb,err:err});}};},
        onSnapshot:function(cb,err){return listen({coll:coll,cb:cb,err:err});}};
      return q;
    },
    doc:function(path){
      return {
        onSnapshot:function(cb,err){return listen({doc:path,cb:cb,err:err});},
        set:function(data){return write(path,'PUT',JSON.stringify(data));},
        delete:function(){return write(path,'DELETE');}
      };
    }
  };
  window.claude={use:function(name){return Promise.resolve(name==='db'?db:null);}};
})();
