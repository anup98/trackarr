// Jellyfin and Sonarr/Radarr, read-only, from /api/stack.
// Progress: when Jellyfin shows you got further than the tracker, the tracker moves forward to match. It never
// moves back, and it only reacts to new Jellyfin progress (s.jfPos remembers what was last applied), so a number
// you set by hand stays. "Update progress from Jellyfin" off (s.jfSync=false) stops it for that title.
var Stack={
  REFRESH_MS:5*60*1000,
  items:null, jellyfinUrl:'',
  byImdb:{}, byTitle:{},
  norm:function(t){return String(t||'').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'');},
  match:function(s){
    if(!Stack.items)return null;
    var kind=isSeries(s)?'series':'movie';
    var it=(s.imdb&&Stack.byImdb[s.imdb])||Stack.byTitle[Stack.norm(s.title)];
    return it&&it.kind===kind?it:null;
  },
  load:function(){
    return fetch('/api/stack',{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('stack '+r.status);return r.json();})
      .then(function(j){
        Stack.jellyfinUrl=j.jellyfinUrl; Stack.items=j.items; Stack.byImdb={}; Stack.byTitle={};
        j.items.forEach(function(it){if(it.imdb)Stack.byImdb[it.imdb]=it;Stack.byTitle[Stack.norm(it.title)]=it;});
        Stack.syncAll();
      })
      .catch(function(e){console.warn('Media stack unavailable:',e);});
  },
  // Returns a short label when the title changed, else ''.
  sync:function(s,it){
    if(s.jfSync===false||!it||!it.jf)return '';
    if(it.kind==='movie'){
      if(!it.jf.played||s.jfPos===1)return '';
      s.jfPos=1;
      if((s.epWatched||0)>=1)return '';
      s.epWatched=1; if(it.jf.last)s.lastWatched=it.jf.last;
      return s.title;
    }
    var pos=it.jf.pos;
    if(!pos||pos===s.jfPos)return '';
    s.jfPos=pos;
    var to=s.epTotal?Math.min(pos,s.epTotal):pos;
    if(to<=(s.epWatched||0))return '';
    s.epWatched=to;
    if(it.jf.last&&(!s.lastWatched||it.jf.last>s.lastWatched))s.lastWatched=it.jf.last;
    return s.title+' (ep '+to+')';
  },
  syncAll:function(){
    if(!ready||readOnly||!Stack.items)return;
    var changed=[], touched=false;
    state.shows.forEach(function(s){
      var before=s.jfPos, label=Stack.sync(s,Stack.match(s));
      if(label)changed.push(label);
      if(label||before!==s.jfPos)touched=true;
    });
    // Don't redraw under an open sheet; the page redraws when it closes.
    if(touched)commit(!changed.length||sheetOpen());
    if(changed.length)toast('From Jellyfin: '+changed.slice(0,3).join(', ')+(changed.length>3?' and '+(changed.length-3)+' more':''),4000);
  },
  // "localhost" is the server's own name for itself; from another device that machine is the one this page came from.
  jellyfinLink:function(id){
    var u=new URL(Stack.jellyfinUrl);
    if(u.hostname==='localhost'||u.hostname==='127.0.0.1')u.hostname=location.hostname;
    return u.href.replace(/\/$/,'')+'/web/#/details?id='+encodeURIComponent(id);
  },
  arrText:function(a){
    if(a.app==='sonarr'){
      var t='Sonarr: '+a.have+' of '+a.aired+' aired episodes on disk'+(a.monitored?'':' · not monitored');
      if(a.next)t+=' · next episode '+fmtDate(a.next.slice(0,10));
      return t;
    }
    if(a.hasFile)return 'Radarr: on disk';
    return 'Radarr: '+(a.available?'missing':'not released yet')+(a.monitored?', monitored':', not monitored')+(a.release&&!a.available?' · '+fmtDate(a.release.slice(0,10)):'');
  },
  rowBadge:function(s){
    var it=Stack.match(s);
    return it&&it.jf?'<span class="badge b-jf" title="In Jellyfin">▶</span>':'';
  },
  sheetHtml:function(s){
    var it=Stack.match(s); if(!it)return '';
    var lines=[];
    if(it.jf){
      if(it.kind==='movie')lines.push(it.jf.played?'Watched in Jellyfin':'In Jellyfin, not watched there yet');
      else if(it.jf.pos)lines.push('Jellyfin: watched through ep '+it.jf.pos+' (S'+it.jf.at.s+' E'+it.jf.at.e+')');
      else lines.push('In Jellyfin, nothing watched there yet');
      if(it.jf.last)lines.push('Last played there '+fmtDate(it.jf.last.slice(0,10)));
    } else lines.push('Not in Jellyfin yet');
    if(it.arr)lines.push(Stack.arrText(it.arr));
    var on=s.jfSync!==false;
    return '<div class="sec"><h3>On your server</h3>'+lines.map(function(l){return '<p class="hint">'+esc(l)+'</p>';}).join('')+
      (it.jf?'<div class="links"><a class="btn small" href="'+esc(Stack.jellyfinLink(it.jf.id))+'" target="_blank" rel="noopener">Open in Jellyfin ↗</a></div>'+
        '<label class="f"><input type="checkbox" id="jfsync"'+(on?' checked':'')+'> Update progress from Jellyfin</label>'+
        '<p class="hint">Moves your progress forward when you watch further in Jellyfin. It never moves it back, and numbers you set by hand stay.</p>':'')+
      '</div>';
  },
  onChange:function(e){
    if(!e.target||e.target.id!=='jfsync')return;
    var s=openId?find(openId):null; if(!s)return;
    if(e.target.checked){delete s.jfSync;delete s.jfPos;}else s.jfSync=false;
    commit(true);
    if(e.target.checked)Stack.syncAll();
  }
};
document.addEventListener('change',Stack.onChange);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')Stack.load();});
setInterval(Stack.load,Stack.REFRESH_MS);
// The first load waits for the tracker's own data, since sync writes into it.
(function first(){if(ready)Stack.load();else setTimeout(first,500);})();
