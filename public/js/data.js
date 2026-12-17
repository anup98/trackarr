// act: optional {label, fn} adds a button to the toast (used by Undo). While a sheet is open the toast goes inside it,
// because the rest of the page can't be clicked behind a modal dialog.
function toast(msg,ms,act){
  var d=dlg(), host=(d&&d.open)?d:document.body;
  var t=document.createElement('div'); t.className='toast'+(act?' hasact':'');
  var m=document.createElement('span'); m.textContent=msg; t.appendChild(m);
  if(act){
    [].forEach.call(document.querySelectorAll('.toast.hasact'),function(x){x.remove();});
    var b=document.createElement('button'); b.type='button'; b.className='tact'; b.textContent=act.label;
    b.addEventListener('click',function(e){e.stopPropagation();t.remove();act.fn();});
    t.appendChild(b);
  }
  host.appendChild(t); setTimeout(function(){t.remove();},ms||2200);
}
var writing=false, pendingRemote=false, readOnly=false, remote={shows:null,discover:null,cfg:undefined}, saved={};
function commit(noRender){
  C.updated=today(); dirty=true;
  if(!noRender)render(); else needsRender=true;
  saveSoon();
}
function commitSoon(){commit(true);}
function saveSoon(ms){clearTimeout(saveTimer);saveTimer=setTimeout(save,ms||1500);}
function flush(){if(dirty)saveSoon(300);}
function assignOrder(arr){
  var prev=-1;
  for(var i=0;i<arr.length;i++){var o=arr[i].order;
    if(typeof o==='number'&&o>prev){prev=o;continue;}
    var nx=null;for(var j=i+1;j<arr.length;j++){var q=arr[j].order;if(typeof q==='number'&&q>prev){nx=q;break;}}
    arr[i].order=nx===null?prev+1:(prev+nx)/2; prev=arr[i].order;}
}
function collect(){
  assignOrder(state.shows);assignOrder(state.discover);
  var m={};
  state.shows.forEach(function(s){m['shows/'+s.id]=JSON.stringify(s);});
  state.discover.forEach(function(d){m['discover/'+d.key]=JSON.stringify(d);});
  m['config/main']=JSON.stringify(C);
  return m;
}
function save(){
  saveTimer=null;
  if(!db||!ready||readOnly||reorder||writing)return;
  var cur=collect(), ops=[];
  Object.keys(cur).forEach(function(p){if(saved[p]!==cur[p])ops.push({p:p,j:cur[p]});});
  Object.keys(saved).forEach(function(p){if(!(p in cur))ops.push({p:p,del:true});});
  dirty=false;
  if(!ops.length){afterWrites();return;}
  writing=true; var i=0;
  (function next(){
    if(i>=ops.length){writing=false;afterWrites();return;}
    var op=ops[i++], ref=db.doc(op.p);
    var pr=op.del?ref.delete():ref.set(JSON.parse(op.j));
    pr.then(function(){if(op.del)delete saved[op.p];else saved[op.p]=op.j;next();}).catch(onWriteError);
  })();
}
function onWriteError(err){
  writing=false; dirty=true; var c=err&&err.code;
  if(c==='unavailable'||c==='resource_exhausted'){toast('Couldn\'t save. Will retry.');saveSoon(5000);return;}
  readOnly=true;
  toast(c==='quota_exceeded'?'The database is full. Remove some titles to keep saving.':'This view is read-only, so changes won\'t save.',5000);
}
function afterWrites(){
  if(dirty){saveSoon(300);return;}
  if(pendingRemote){pendingRemote=false;applyRemote();}
}
function docsOf(snap){return snap.docs.map(function(d){return JSON.parse(JSON.stringify(d.data()));});}
function sortByOrder(a){return a.sort(function(x,y){var ox=typeof x.order==='number'?x.order:1e12,oy=typeof y.order==='number'?y.order:1e12;return ox-oy;});}
function recon(list,docs,idf){
  var by={};list.forEach(function(o){by[o[idf]]=o;});
  return docs.map(function(d){var o=by[d[idf]];if(!o)return d;
    Object.keys(o).forEach(function(k){if(!(k in d))delete o[k];});
    Object.keys(d).forEach(function(k){o[k]=d[k];});return o;});
}
function sameMap(a,b){var ka=Object.keys(a),kb=Object.keys(b);if(ka.length!==kb.length)return false;return ka.every(function(k){return a[k]===b[k];});}
function applyRemote(){
  if(!remote.shows||!remote.discover||remote.cfg===undefined)return;
  if(remote.cfg===false){loadErr='The tracker settings are missing from the database.';render();return;}
  if((dirty||writing||reorder)&&!readOnly){pendingRemote=true;return;}
  var cfg=remote.cfg;
  var rtOk=Object.keys(cfg.domains).every(function(k){var r=cfg.domains[k].runtime;return r&&r.episodeMin&&r.filmMin;});
  var rolesOk=Object.keys(cfg.domains).every(function(k){var r=(cfg.domains[k].sections||[]).map(function(x){return x.role;});return r.indexOf('queue')>-1&&r.indexOf('done')>-1;});
  var u=cfg.ui, uiOk=u&&u.longList&&u.longList.tab&&u.longList.collapseAt&&Array.isArray(u.tabMerges)&&u.statusBadgeTabs&&u.sectionStatus&&u.statusFilter&&Array.isArray(u.statusFilter.options)&&u.statusLegend&&u.copyList&&u.copyList.progress&&u.copyList.progressNoTotal&&u.statuses&&u.sectionColors&&u.recent&&u.recent.count&&u.recent.staleDays&&u.undo&&u.undo.ms&&u.schedule&&u.schedule.days&&u.rewatch&&u.soundtrack&&u.soundtrack.pattern&&u.discMood&&u.seasonLabel&&u.seasonLabel.pattern&&u.seasonLabel.short&&u.seasonLabel.episode&&u.seasonLabel.notStarted&&u.seasonLabel.next&&u.seasonLabel.through&&u.seasonLabel.back&&u.seasonLabel.skipAsk&&u.seasonLabel.dropAsk&&u.seasonLabel.yes;
  if(!cfg.ratings||!cfg.ratings.bands||!cfg.ratings.legacyTiers||!cfg.ratings.max||!cfg.ratings.step||!Array.isArray(cfg.releases)||!cfg.releases.length||!rtOk||!uiOk||!rolesOk){loadErr='The tracker settings are missing ratings, runtimes, release notes, UI values or section roles.';render();return;}
  var first=!ready;
  C=remote.cfg; DOMS=C.order||Object.keys(C.domains);
  state.shows=recon(state.shows,remote.shows,'id'); state.discover=recon(state.discover,remote.discover,'key');
  if(first){
    try{var u=JSON.parse(localStorage.getItem('trk-ui')||'null');if(u&&C.domains[u.m]){mode=u.m;tab=u.t||'';}}catch(e){}
    if(!C.domains[mode])mode=DOMS[0];
  }
  var old=saved; saved=collect();
  SECTIONS=D().sections||[];
  if(first)setMode(mode);
  ready=true;
  if(!first&&sameMap(old,saved))return;
  if(sheetOpen())needsRender=true; else render();
}
function boot(){
  render();
  getCap('db').then(function(d){
    if(!d){loadErr='This page needs database access, and this view can\'t provide it.';render();return;}
    db=d;
    var fail=function(e){loadErr='Couldn\'t load your lists ('+((e&&e.code)||'error')+').';render();};
    db.collection('shows').limit(1000).onSnapshot(function(s){remote.shows=sortByOrder(docsOf(s));applyRemote();},fail);
    db.collection('discover').limit(1000).onSnapshot(function(s){remote.discover=sortByOrder(docsOf(s));applyRemote();},fail);
    db.doc('config/main').onSnapshot(function(s){remote.cfg=s.exists?JSON.parse(JSON.stringify(s.data())):false;applyRemote();},fail);
  });
}
