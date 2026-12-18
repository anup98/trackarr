function getCap(name){if(!window.claude||!window.claude.use)return Promise.resolve(null);return window.claude.use(name).catch(function(){return null;});}
function sampleMsg(e){var c=e&&e.code;
  if(e&&e.msg)return e.msg;
  if(c==='unavailable')return 'Asking Claude isn\'t available in this view.';
  if(c==='not_granted')return 'Claude access was declined for this page. Reopen the page to allow it.';
  if(c==='rate_limited')return 'Too many requests. Try again in a minute.';
  if(c==='cancelled')return 'Stopped.';
  if(c==='invalid_json')return 'Claude\'s answer couldn\'t be read. Try again.';
  return 'Something went wrong asking Claude. Try again.';}
function thinking(){var o=document.getElementById('out');if(o)o.innerHTML='<div class="card"><p>Working on it… this can take up to a minute.</p><div class="row2"><button class="btn" data-stop="1">Stop</button></div></div>';}
function outMsg(msg){var o=document.getElementById('out');if(o)o.innerHTML='<div class="card"><p>'+esc(msg)+'</p></div>';else toast(msg,3500);}
function askJson(prompt,tier){
  return getCap('sample').then(function(sample){
    if(!sample)throw {code:'unavailable'};
    ctl=new AbortController();
    return sample.json(prompt,{signal:ctl.signal,modelTier:tier||'default'});
  });
}
function setBusy(on){var d=dlg();if(!d)return;[].forEach.call(d.querySelectorAll('[data-ask],[data-fill],[data-refill],[data-runupdates],[data-drefresh]'),function(b){b.disabled=on;});}
function discRefresh(){
  var dm=mode, Dm=D();
  var have={};state.discover.forEach(function(x){if(x.domain===dm)have[x.title.toLowerCase()]=true;});state.shows.forEach(function(s){if(s.domain===dm)have[s.title.toLowerCase()]=true;});
  var avoid=state.discover.filter(function(x){return x.domain===dm;}).map(function(x){return x.title;}).concat(state.shows.filter(function(s){return s.domain===dm;}).map(function(s){return s.title;}));
  setBusy(true); toast('Finding new picks…',6000);
  askJson(tpl(Dm.refreshPrompt,{kindWord:Dm.refreshKind,avoid:JSON.stringify(avoid),services:servicesText(),kind:Domain.of(dm).defaultKind})+Mood.promptHint(),'default')
    .then(function(arr){
      if(!Array.isArray(arr)||!arr.length){toast('No new picks came back. Try again.');return;}
      var added=0;
      arr.forEach(function(r){
        var title=String(r&&r.title||'').trim(); if(!title||have[title.toLowerCase()])return;
        var key='pop-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
        if(key==='pop-'||state.discover.some(function(x){return x.key===key;}))key='pop-'+Date.now().toString(36)+added;
        have[title.toLowerCase()]=true;
        var score=(typeof r.score==='number'&&r.score>0&&r.score<=10)?Math.round(r.score*10)/10:null;
        var kind=Domain.of(dm).normalizeKind(r.kind);
        state.discover.push({key:key,domain:dm,dismissed:false,title:title,kind:kind,eps:String(r.eps||'').trim(),
          epTotal:(typeof r.epTotal==='number'&&r.epTotal>0)?Math.round(r.epTotal):(kind==='Movie'?1:0),
          score:score,years:String(r.years||'').trim(),demo:String(r.demo||'').trim(),
          genres:Array.isArray(r.genres)?r.genres.map(String).filter(Boolean).slice(0,4):[],
          studios:Array.isArray(r.studios)?r.studios.map(String).filter(Boolean).slice(0,3):[],
          lists:'popular',awards:[],onList:null,where:Array.isArray(r.where)?r.where.map(String).filter(Boolean):[],dub:String(r.dub||'Not set'),
          premise:String(r.premise||''),
          accolade:String(r.accolade||'').trim()||('Popular pick'+(score?', '+Dm.scoreName+' ★ '+score.toFixed(1):''))});
        added++;
      });
      if(added){
        disc.list='popular'; disc.dirty=true;
        var sh=dlg().querySelector('.sheet'), y=sh?sh.scrollTop:0;
        openDiscover(true); var sh2=dlg().querySelector('.sheet'); if(sh2)sh2.scrollTop=y;
        toast(added+' new pick'+(added>1?'s':'')+' added',2600); commitSoon();
      } else toast('Those were all already on your list. Try again for more.');
    }).catch(function(e){toast(sampleMsg(e),3500);}).then(function(){setBusy(false);});
}
// Facts come from this server (TVmaze, AniList, and Sonarr/Radarr search), not from Claude.
function lookup(path,body){
  ctl=new AbortController();
  return fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:ctl.signal})
    .catch(function(e){throw e.name==='AbortError'?{code:'cancelled'}:{msg:'Couldn\'t reach the server.'};})
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw {msg:'Lookup failed: '+(j.error||r.status)+'. Try again in a minute.'};return j;});});
}
// s: an existing title, or {domain,title} for one being added. Its links, when set, make the match exact.
function fillDetails(s){
  return lookup('/api/lookup',{domain:s.domain,title:s.title,kind:s.kind,imdb:s.imdb,mal:s.mal,tvdb:s.tvdb,tmdb:s.tmdb}).then(function(r){
    if(!r)throw {msg:'Nothing found for "'+s.title+'". Check the spelling.'};
    var known=DOM(s.domain).allServices||[];
    r.where=(r.where||[]).filter(function(w){return known.indexOf(w)>-1;});
    return r;
  });
}
function cleanDetails(r){
  return {imdb:r.imdb,mal:r.mal,nextDate:r.nextDate,airsAt:r.airsAt,airEnd:r.airEnd,title:String(r.title||'').trim(),kind:['TV','Movie','Films'].indexOf(r.kind)>-1?r.kind:'TV',eps:String(r.eps||'').trim(),
    epTotal:(typeof r.epTotal==='number'&&r.epTotal>0)?Math.round(r.epTotal):0,
    where:Array.isArray(r.where)?r.where.map(String).filter(Boolean):[],dub:String(r.dub||'Not set'),
    status:String(r.status||''),statusType:Tabs.status(r.statusType)?r.statusType:'tba',premise:String(r.premise||''),
    score:(typeof r.score==='number'&&r.score>0&&r.score<=10)?Math.round(r.score*10)/10:null,
    finale:(typeof r.finale==='boolean')?r.finale:undefined,studios:Array.isArray(r.studios)?r.studios.map(String).filter(Boolean).slice(0,3):[],demo:String(r.demo||'').trim(),genres:Array.isArray(r.genres)?r.genres.map(String).filter(Boolean).slice(0,4):[],years:String(r.years||'').trim(),seasons:Array.isArray(r.seasons)?r.seasons.filter(function(x){return x&&x.n;}).map(function(x){return {n:String(x.n),d:String(x.d||''),t:['tv','film','special'].indexOf(x.t)>-1?x.t:undefined,e:(typeof x.e==='number'&&x.e>0)?Math.round(x.e):undefined,score:(typeof x.score==='number'&&x.score>0&&x.score<=10)?Math.round(x.score*10)/10:undefined};}).slice(0,20):[],
    awards:Array.isArray(r.awards)?r.awards.filter(function(a){return a&&a.t;}).map(function(a){return {w:!!a.w,t:String(a.t)};}).slice(0,8):[]};
}
function runPicker(){
  if(!mood){toast('Pick a mood first');return;}
  var extra=(document.getElementById('p-extra').value||'').trim();
  var pool=Sec.items('queue').map(function(s){return {id:s.id,title:s.title,list:secLabel(s.section),planRank:Sec.is(s,'queue')?Sec.items('queue').indexOf(s)+1:null,eps:s.eps,where:s.where,fanScore:s.score,premise:s.premise,note:s.note};});
  if(!pool.length){outMsg('Your Plan list is empty.');return;}
  var prompt='Recommend ONE title for tonight from this user\'s own list, based on their mood.\n'+
    'Mood: '+mood+(extra?'\nAlso: '+extra:'')+'\n'+
    tpl(D().pickTaste,{have:MINEL().join(', ')})+
    'If the show has slow pacing, say so. No spoilers.\n'+
    'Their list (JSON): '+JSON.stringify(pool)+'\n'+
    'Reply with only JSON: {"id": id of your pick, "why": 1-2 sentences, "altId": id of a backup pick, "altWhy": one sentence}.';
  setBusy(true); thinking();
  askJson(prompt,'default').then(function(r){
    var a=find(r&&r.id), b=find(r&&r.altId);
    if(!a){outMsg('Claude didn\'t return a show from your list. Try again.');return;}
    var h='<div class="card pick"><span class="hint">Top pick</span><strong>'+esc(a.title)+'</strong><p>'+esc(r.why||'')+'</p><div class="row2"><button class="btn primary" data-open="'+esc(a.id)+'">Open</button></div></div>';
    if(b&&b!==a)h+='<div class="card pick"><span class="hint">Backup</span><strong>'+esc(b.title)+'</strong><p>'+esc(r.altWhy||'')+'</p><div class="row2"><button class="btn" data-open="'+esc(b.id)+'">Open</button></div></div>';
    document.getElementById('out').innerHTML=h;
  }).catch(function(e){outMsg(sampleMsg(e));}).then(function(){setBusy(false);});
}
function runUpdates(){
  var w=Sec.items('upcoming').concat(Sec.items('done'));
  if(!w.length){outMsg('Nothing in Waiting or Complete.');return;}
  setBusy(true); thinking();
  lookup('/api/updates',{shows:w.map(function(s){return {id:s.id,domain:s.domain,title:s.title,imdb:s.imdb,mal:s.mal,tvdb:s.tvdb,tmdb:s.tmdb,statusType:s.statusType,nextDate:s.nextDate,complete:Sec.is(s,'done')};})}).then(function(r){
    updates=r.updates.filter(function(u){return find(u.id);});
    var skipped=r.unchecked.length?'<details class="hint" style="margin-top:12px"><summary>'+r.unchecked.length+' not checked</summary>Finished films, and titles without an IMDb or MyAnimeList match: '+esc(r.unchecked.join(', '))+'</details>':'';
    if(!updates.length){document.getElementById('out').innerHTML='<div class="card"><p>No news. Your list is up to date.</p>'+skipped+'</div>';return;}
    var h='<p class="hint">'+updates.length+' update'+(updates.length>1?'s':'')+'. Nothing changes until you tap.</p>';
    updates.forEach(function(u){var s=find(u.id);var type=Tabs.status(u.statusType)?u.statusType:'tba';
      var back=Sec.is(s,'done')&&(type==='confirmed'||type==='airing');
      h+='<div class="card"><strong>'+esc(s.title)+'</strong>'+(back?'<p class="wf must">⚠️ You have this in Complete, but more is coming.</p>':'')+'<p class="hint">Now: '+esc(s.status)+'</p><p><span class="badge b-'+type+'">'+Tabs.status(type)+'</span> '+esc(u.status)+'</p><div class="row2"><button class="btn" data-apply="'+esc(u.id)+'">'+(back?'Move to Waiting':'Update this')+'</button></div></div>';});
    if(updates.length>1)h+='<div class="row2"><button class="btn primary" data-applyall="1">Update all</button></div>';
    document.getElementById('out').innerHTML=h+skipped;
  }).catch(function(e){outMsg(sampleMsg(e));}).then(function(){setBusy(false);});
}
// Sets what the Release radar reads: a release date when something is coming, a weekday while it airs.
function applyDates(s,u){
  if(u.nextDate){s.nextDate=u.nextDate;delete s.airDay;delete s.airEnd;}
  else if(u.airsAt){s.airDay=new Date(u.airsAt).getDay();if(u.airEnd)s.airEnd=u.airEnd;else delete s.airEnd;delete s.nextDate;}
  else if(u.statusType==='ended'||u.statusType==='tba'){delete s.nextDate;delete s.airDay;delete s.airEnd;}
}
function applyUpdate(u){var s=find(u.id);if(!s)return;s.status=String(u.status);s.statusType=Tabs.status(u.statusType)?u.statusType:'tba';applyDates(s,u);
  if(Sec.is(s,'done')&&(s.statusType==='confirmed'||s.statusType==='airing')){var arr=state.shows;arr.splice(arr.indexOf(s),1);s.section=Sec.id('upcoming',s.domain);arr.push(s);}}
