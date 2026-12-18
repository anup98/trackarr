var disc={list:'all',wins:false,hide:true,dirty:false,added:{},sort:'top',showDismissed:false};
function isDismissed(it){return !!it.dismissed;}
function discDismiss(key){var it0=discFind(key);if(it0)it0.dismissed=true;disc.dirty=true;commitSoon();
  toast('Hidden. New picks won\'t bring it back; Blacklist restores it',2600);
  if(disc.inDetail){var y=disc.scroll||0;openDiscover(true);var s=dlg().querySelector('.sheet');if(s)s.scrollTop=y;return;}
  var st=dlg().querySelector('.sheet'), y=st?st.scrollTop:0; renderDiscList(); if(st)st.scrollTop=y;}
function discRestore(key){var it0=discFind(key);if(it0)it0.dismissed=false;disc.dirty=true;commitSoon();
  if(disc.inDetail){var sy=dlg().querySelector('.sheet').scrollTop;openDiscDetail(disc.inDetail);dlg().querySelector('.sheet').scrollTop=sy;return;}
  var st=dlg().querySelector('.sheet'), y=st?st.scrollTop:0; renderDiscList(); if(st)st.scrollTop=y;}
function discYear(it){if(it.year)return it.year;var y=0;discAwards(it).forEach(function(a){var m=String(a.t).match(/\b(19|20)\d\d\b/);if(m)y=Math.max(y,parseInt(m[0],10));});return y;}
function discTracked(it){return (it.onList&&find(it.onList))||find('d-'+it.key)||state.shows.filter(function(s){return s.domain===it.domain&&s.title.toLowerCase()===it.title.toLowerCase();})[0]||null;}
function discAwards(it){var t=it.onList&&find(it.onList);var a=(it.awards||[]).slice();if(t&&t.awards)t.awards.forEach(function(x){if(!a.some(function(y){return y.t===x.t;}))a.push(x);});return a;}
function discTags(it){var t=it.onList&&find(it.onList);return t&&(t.demo||genresOf(t).length)?t:it;}
function discStudios(it){var t=it.onList&&find(it.onList);return (it.studios&&it.studios.length?it.studios:(t&&t.studios))||[];}
function studioStats(){
  var m={};
  function add(name){if(!m[name])m[name]={name:name,seen:[],plan:[],disc:0};return m[name];}
  state.shows.forEach(function(s){if(s.domain!==mode)return;(s.studios||[]).forEach(function(n){var r=add(n);if(Sec.is(s,'queue'))r.plan.push(s);else r.seen.push(s);});});
  (state.discover||[]).forEach(function(it){if(it.onList||it.domain!==mode)return;discStudios(it).forEach(function(n){add(n).disc++;});});
  return Object.keys(m).map(function(k){return m[k];}).filter(function(r){return r.disc+r.plan.length+r.seen.length>1;})
    .sort(function(a,b){return b.seen.length-a.seen.length||(b.disc+b.plan.length)-(a.disc+a.plan.length)||a.name.localeCompare(b.name);});
}
function studioHeader(){
  var st=studioStats(); if(!disc.studio||!st.some(function(r){return r.name===disc.studio;}))disc.studio=st.length?st[0].name:'';
  var chips='<div class="moves dchips studios">'+st.map(function(r){return '<button class="btn small" data-dstudio="'+esc(r.name)+'" aria-pressed="'+(r.name===disc.studio)+'">'+esc(r.name)+(r.seen.length?' <b>· seen '+r.seen.length+'</b>':'')+'</button>';}).join('')+'</div>';
  var cur=st.filter(function(r){return r.name===disc.studio;})[0];
  var card=cur?'<div class="card studiocard"><strong>'+esc(cur.name)+'</strong>'+
    (cur.seen.length?'<p><span class="hint">You\'ve seen '+cur.seen.length+':</span> '+cur.seen.map(function(s){return esc(s.title);}).join(', ')+'</p>':'<p class="hint">Nothing seen from this studio yet.</p>')+
    (cur.plan.length?'<p><span class="hint">On your Plan:</span> '+cur.plan.map(function(s){return esc(s.title);}).join(', ')+'</p>':'')+'</div>':'';
  return chips+card;
}
function discYears(it){var t=it.onList&&find(it.onList);return (t&&t.years)||it.years||'';}
function discSeasons(it){var t=it.onList&&find(it.onList);return (t&&t.seasons&&t.seasons.length?t.seasons:it.seasons)||[];}
function hasWin(it){return discAwards(it).some(function(a){return a.w;});}
function wfMet(it){var w=it.watchFirst;return !w||!w.id?null:reqMet({id:w.id,ep:w.ep});}
function wfLine(it){var w=it.watchFirst;if(!w)return '';var m=wfMet(it);
  return '<span class="wf'+(m===false&&!w.soft?' must':'')+'">'+(m===true?'✓ ':(w.soft?'💡 ':'⚠️ '))+(w.soft?'Best after: ':'Watch first: ')+esc(w.text)+(m===true?' (done)':'')+'</span>';}
function wfConfirm(it){var w=it.watchFirst;if(!w||w.soft)return true;if(wfMet(it)===true||warnedOnce['wf'+it.key])return true;
  var btn=lastBtn;askUI('Heads-up: '+it.title+' should come after '+w.text+(w.id&&find(w.id)?' (you\'re at ep '+(find(w.id).epWatched||0)+' of '+(find(w.id).epTotal||'?')+')':'')+'.','Continue anyway',function(){warnedOnce['wf'+it.key]=true;if(btn&&document.contains(btn))btn.click();});return false;}
function wfRequires(it){var w=it.watchFirst;return w&&w.id?[{id:w.id,ep:w.ep,why:(w.soft?'Best after ':'Comes after ')+w.text+'.',soft:!!w.soft,label:w.text}]:(w?[{id:'__none',label:w.text,soft:!!w.soft,why:''}]:[]);}
function kindLabel(k){return k==='Movie'?'Film':'TV series';}
function discItems(){
  return (state.discover||[]).filter(function(it){
    if(!inMode(it))return false;
    if(disc.showDismissed)return isDismissed(it);
    if(isDismissed(it))return false;
    if(disc.list==='studio'){if((discStudios(it)).indexOf(disc.studio)<0)return false;}
    else{
      if(disc.list!=='all'&&(' '+it.lists+' ').indexOf(' '+disc.list+' ')<0)return false;
      if(!discAwards(it).length&&!it.accolade)return false;
    }
    if(disc.genre&&!matchG(discTags(it),disc.genre))return false;
    if(!Mood.keep(it))return false;
    if(disc.wins&&!hasWin(it))return false;
    if(disc.hide&&discTracked(it)&&!disc.added[it.key])return false;
    return true;
  }).sort(function(x,y){var w=(hasWin(y)?1:0)-(hasWin(x)?1:0),s=(y.score||0)-(x.score||0);return disc.sort==='new'?(discYear(y)-discYear(x)||w||s):(w||s);});
}
function discFind(key){return (state.discover||[]).filter(function(x){return x.key===key;})[0];}
function discWhere(it){var t=it.onList&&find(it.onList);if(t&&t.where&&t.where.length)return {where:t.where,dub:t.dub};return {where:it.where||[],dub:it.dub||''};}
function whereChips(list){var svc=D().serviceFeature,mine=MINEL();return list.map(function(w){var m=mine.indexOf(w)>-1;return svc?'<span class="chip '+(m?'mine':'off')+'" title="'+(m?'In your subscriptions':'Not in your subscriptions')+'">'+esc(w)+'</span>':'<span class="chip">'+esc(w)+'</span>';}).join('');}
function topAward(it){
  if(it.accolade)return '⭐ '+esc(it.accolade);
  var a=discAwards(it); if(!a.length)return '';
  var w=a.filter(function(x){return x.w;}), f=w[0]||a[0];
  return (f.w?'🏆 ':'🎗️ Nominated: ')+esc(f.t)+(a.length>1?' <span class="hint">+'+(a.length-1)+' more</span>':'');
}
function discDismissBtn(it){
  return isDismissed(it)?'<button class="btn small" data-drestore="'+esc(it.key)+'">↺ Restore</button>':'<button class="btn small" data-ddismiss="'+esc(it.key)+'">Hide</button>';
}
function discAddBtn(it){
  var t=discTracked(it), done='<button class="btn small" data-ddone="'+esc(it.key)+'">✓ Watched it</button>';
  if(!t)return '<button class="btn primary small" data-dadd="'+esc(it.key)+'">+ Add to Plan</button>'+done+discDismissBtn(it);
  var label=disc.added[it.key]==='done'?'Watched ✓ — in '+secLabel(t.section):(disc.added[it.key]?'Added to Plan ✓':'On your list: '+secLabel(t.section));
  return '<span class="chip mine">'+esc(label)+'</span>'+(canDone(t)?done:'');
}
function discDone(key){
  var it=discFind(key); if(!it)return; if(!discTracked(it)&&!wfConfirm(it))return;
  var t=discTracked(it);
  if(t){ if(canDone(t))markDone(t,true); }
  else{
    var s={id:'d-'+it.key,domain:it.domain||mode,title:it.title,section:Sec.id('queue',it.domain||mode),kind:it.kind,eps:it.eps,where:(it.where||[]).slice(),dub:it.dub||'Not set',status:'Not set',statusType:'tba',
      premise:it.premise||'',demo:it.demo||'',genres:(it.genres||[]).slice(),note:'',rating:0,epWatched:0,epTotal:it.epTotal||0,score:it.score||null,scoreNote:'',
      awards:(it.awards||[]).slice(),years:it.years||'',seasons:(it.seasons||[]).slice(),mal:it.mal||'',imdb:it.imdb||'',studios:discStudios(it).slice(),requires:wfRequires(it).filter(function(r){return r.id!=='__none';})};
    state.shows.push(s); markDone(s,true);
  }
  disc.added[key]='done';
  if(disc.inDetail){var sy=dlg().querySelector('.sheet').scrollTop;openDiscDetail(disc.inDetail);dlg().querySelector('.sheet').scrollTop=sy;return;}
  var st=dlg().querySelector('.sheet'), y=st?st.scrollTop:0; renderDiscList(); if(st)st.scrollTop=y;
}
function discItemHtml(it){
  var w=discWhere(it);
  return '<li class="ditem"><button class="dopen" data-ddetail="'+esc(it.key)+'"><span class="dtop"><strong>'+esc(it.title)+'</strong>'+(it.score?'<span class="score">★ '+Number(it.score).toFixed(1)+'</span>':'')+'</span>'+
    '<span class="hint dline">'+(discStudios(it).length?esc(discStudios(it).join(' / '))+' · ':'')+kindLabel(it.kind)+(it.kind==='Movie'||!it.eps?'':', '+esc(it.eps))+(discYears(it)?', '+esc(discYears(it)):'')+'</span>'+tagLine(discTags(it))+
    ((it.premise||(it.onList&&find(it.onList)&&find(it.onList).premise))?'<span class="dpremise">'+esc(it.premise||find(it.onList).premise)+'</span>':'')+wfLine(it)+
    '<span class="dwhere">'+(w.where.length?whereChips(w.where):'<span class="hint">Streaming not listed</span>')+(D().dubFeature&&w.dub?'<span class="hint">'+esc(dubLabel(w.dub))+'</span>':'')+'</span>'+
    '<span class="daward">'+topAward(it)+'</span><span class="dmore">Details ›</span></button>'+
    '<div class="row2">'+discAddBtn(it)+'</div></li>';
}
function openDiscDetail(key){
  var it=discFind(key); if(!it)return;
  var st=dlg().querySelector('.sheet'); if(!disc.inDetail)disc.scroll=st?st.scrollTop:0; disc.inDetail=key;
  var t=discTracked(it), src=(it.onList&&find(it.onList))||{}, tg=discTags(it), w=discWhere(it), a=discAwards(it);
  var premise=it.premise||src.premise||'';
  var aw=(it.accolade?'<li><span aria-hidden="true">⭐</span> '+esc(it.accolade)+'</li>':'')+a.map(function(x){return '<li class="'+(x.w?'':'nom')+'"><span aria-hidden="true">'+(x.w?'🏆':'🎗️')+'</span> '+(x.w?'':'Nominated: ')+esc(x.t)+'</li>';}).join('');
  var seasons=discSeasons(it);
  showDialog('<button class="btn small back" data-dback="1">‹ Back to Discover</button><h2>'+esc(it.title)+'</h2>'+
    headerBlock(discStudios(it),[it.kind==='Movie'?'Film':'TV series',discYears(it),it.kind==='Movie'?'':it.eps,D().dubFeature&&w.dub?dubLabel(w.dub):''],tg.demo,genresOf(tg))+

    (premise?'<p class="premise">'+esc(premise)+'</p>':'')+(it.watchFirst?'<p>'+wfLine(it)+'</p>':'')+
    '<div class="row2 actions">'+discAddBtn(it)+(t?'<button class="btn small" data-open="'+esc(t.id)+'">Open in my tracker</button>':'')+'</div>'+
    '<div class="sec"><h3>Ratings</h3>'+(it.score?'<p><strong class="big">★ '+Number(it.score).toFixed(1)+'</strong> <span class="hint">'+esc(D().scoreName)+'</span></p>'+((src.scoreNote||it.scoreNote)?'<p class="hint">'+esc(src.scoreNote||it.scoreNote)+'</p>':''):'<p class="hint">No '+esc(D().scoreWord)+' yet.</p>')+'</div>'+
    '<div class="sec"><h3>Where to watch (US)</h3><div class="chips">'+(w.where.length?whereChips(w.where):'<span class="chip">Not listed</span>')+'</div>'+
      (D().dubFeature?'<p style="margin-top:8px">'+esc(dubLabel(w.dub))+'</p>':'')+'<p class="hint">'+esc(D().whereNote||'')+'</p>'+
      '<div class="row2"><button class="btn" data-dcheck="'+esc(it.key)+'">Check streaming with Claude</button></div><div id="out"></div></div>'+
    (seasons.length?'<div class="sec"><h3>Release history</h3>'+seasonsHtml(seasons)+(D().discSeasonNote?'<p class="hint">'+esc(D().discSeasonNote)+'</p>':'')+'</div>':'')+
    (aw?'<div class="sec"><h3>Awards</h3><ul class="awards">'+aw+'</ul></div>':'')+linksBlock({title:it.title,mal:it.mal||src.mal,imdb:it.imdb||src.imdb}),true);
  var ns=dlg().querySelector('.sheet'); if(ns)ns.scrollTop=0;
}
function discCheck(key){
  var it=discFind(key); if(!it)return;
  setBusy(true); thinking();
  askJson(tpl(D().streamCheck,{title:it.title}),'default').then(function(r){
    var where=Array.isArray(r&&r.where)?r.where.map(String).filter(Boolean):[], dub=String((r&&r.dub)||'');
    if(where.length){it.where=where;} if(dub)it.dub=dub;
    var t=(it.onList&&find(it.onList))||find('d-'+it.key); if(t){if(where.length)t.where=where; if(dub&&(!t.dub||t.dub==='Not set'))t.dub=dub;}
    commitSoon();
    openDiscDetail(key);
    var o=document.getElementById('out'); if(o)o.innerHTML='<div class="card"><p class="hint">Updated from Claude\'s knowledge'+(r&&r.note?': '+esc(r.note):'')+'. For a live check, ask in chat.</p></div>';
  }).catch(function(e){outMsg(sampleMsg(e));}).then(function(){setBusy(false);});
}
function renderDiscList(){
  var box=document.getElementById('dlist'); if(!box)return;
  var items=discItems();
  var pre=disc.list==='studio'?studioHeader():'';
  if(disc.list==='studio')items=discItems();
  box.innerHTML=pre+(items.length?'<p class="hint">'+items.length+' title'+(items.length>1?'s':'')+'. '+(disc.sort==='new'?'Newest first.':'Winners first, then by '+D().scoreWord+'.')+'</p><ul class="dl">'+items.map(discItemHtml).join('')+'</ul>':'<div class="card"><p>'+(disc.list==='studio'?'Nothing else from this studio in Discover'+(disc.hide?' (titles on your list are hidden)':'')+'.':'Nothing here with these filters.')+'</p></div>');
}
function openDiscover(noanim){
  openId=null; disc.inDetail=null;
  showDialog('<h2>Discover</h2><p class="hint" style="margin-top:0">'+esc(D().discIntro||'')+'</p>'+(disc.showDismissed?'':Mood.html())+
    '<div class="moves dchips">'+(D().lists||[]).map(function(l){return '<button class="btn small" data-dlist="'+l[0]+'" aria-pressed="'+(disc.list===l[0])+'">'+esc(l[1])+'</button>';}).join('')+'</div>'+
    '<div class="moves dchips" style="margin-top:8px"><button class="btn small" data-dwins="1" aria-pressed="'+disc.wins+'">Winners only</button><button class="btn small" data-dhide="1" aria-pressed="'+disc.hide+'">Hide ones on my list</button><button class="btn small" data-dsort="1">'+(disc.sort==='new'?'Sort: Newest':'Sort: Top rated')+'</button><button class="btn small" data-drefresh="1">🔄 New picks</button></div>'+
    '<div class="moves dchips" style="margin-top:8px"><button class="btn small" data-dshowdismissed="1" aria-pressed="'+disc.showDismissed+'">'+(disc.showDismissed?'‹ Back to Discover':'Blacklist ('+state.discover.filter(function(x){return inMode(x)&&x.dismissed;}).length+')')+'</button></div>'+
    '<div class="gbar" style="margin-top:8px">'+genreOptions(state.discover.filter(inMode),disc.genre||'','data-dgenre="1"')+'</div><div id="dlist"></div><p class="legend">'+esc(D().discSource||'')+esc(D().discFoot||'')+'</p>',noanim);
  renderDiscList();
}
function discAdd(key){
  var it=(state.discover||[]).filter(function(x){return x.key===key;})[0]; if(!it||discTracked(it))return;
  state.shows.push({id:'d-'+it.key,domain:it.domain||mode,title:it.title,section:Sec.id('queue',it.domain||mode),kind:it.kind,eps:it.eps,where:(it.where||[]).slice(),dub:it.dub||'Not set',status:'Not set',statusType:'tba',
    premise:it.premise||'',demo:it.demo||'',genres:(it.genres||[]).slice(),note:'',rating:0,epWatched:0,epTotal:it.epTotal||0,score:it.score||null,scoreNote:'',awards:(it.awards||[]).slice(),years:it.years||'',seasons:(it.seasons||[]).slice(),mal:it.mal||'',imdb:it.imdb||'',studios:discStudios(it).slice(),requires:wfRequires(it).filter(function(r){return r.id!=='__none';})});
  disc.added[key]=true; disc.dirty=true; commitSoon();
  toast('Added to '+D().label+' Plan',2600);
  if(disc.inDetail){var sy=dlg().querySelector('.sheet').scrollTop;openDiscDetail(disc.inDetail);dlg().querySelector('.sheet').scrollTop=sy;return;}
  var st=dlg().querySelector('.sheet'), y=st?st.scrollTop:0; renderDiscList(); if(st)st.scrollTop=y;
}
