function progressBlock(s){
  var h='';
  if(!isSeries(s)){
    var seen=(s.epWatched||0)>=1;
    h='<div class="sec"><h3>Watched?</h3><div class="row2"><button class="btn'+(seen?'':' primary')+'" data-seen="1">'+(seen?'Watched ✓ (tap to undo)':'Mark as watched')+'</button></div></div>';
  } else if(!s.epTotal){
    h='<div class="sec"><h3>Episode progress</h3><p class="hint">No episode count yet.</p><div class="row2"><button class="btn" data-refill="1">Look up episode count</button></div>'+
      '<div class="row2"><input type="number" inputmode="numeric" min="1" id="eptotal" placeholder="Or type total" style="max-width:150px"><button class="btn" data-settotal="1">Save</button></div></div>';
  } else {
    var w=s.epWatched||0, done=w>=s.epTotal;
    var where=Seasons.stepper(s);
    h='<div class="sec"><h3>Episode progress</h3><div class="stepper">'+(where?'<span class="epseason" id="epseason">'+esc(where)+'</span>':'')+'<button class="btn" data-ep="-1" aria-label="One episode back">−</button>'+
      '<label class="epwrap">ep <input type="number" inputmode="numeric" id="epin" min="0" max="'+s.epTotal+'" value="'+w+'" aria-label="Episodes watched"> of '+s.epTotal+'</label>'+
      '<button class="btn" data-ep="1" aria-label="One episode forward">+</button></div>'+
      '<div class="prog big"><i id="epbar" style="width:'+pct(s)+'%"></i></div>'+
      '<div class="row2"><button class="btn primary" data-ep="1" id="epnext"'+(done?' disabled':'')+'>Watched next episode</button></div>'+
      '<p class="hint">Tap the number to type where you are.</p></div>';
  }
  if(!Sec.is(s,'done')&&!Sec.is(s,'upcoming')){
    h+='<div class="banner" id="finish" hidden><p>'+(isSeries(s)?'All episodes watched.':'Watched!')+'</p><div class="row2"><button class="btn primary" data-markdone="1">✓ Mark as done</button></div></div>';
  }
  return h;
}
function ratingBlock(s){
  var h='<div class="sec"><h3>Ratings</h3>';
  if(s.score)h+='<p><strong class="big">★ '+scoreTxt(s)+'</strong> <span class="hint">'+esc(DOM(s.domain).scoreName)+(s.scoreApprox?' (approx.)':'')+'</span></p>'+(s.scoreNote?'<p class="hint">'+esc(s.scoreNote)+'</p>':'');
  else h+='<p class="hint">No '+esc(DOM(s.domain).scoreWord)+' yet.</p>';
  if(!Sec.is(s,'queue')){
    h+=Rating.sheetHtml(s);
  }
  return h+'</div>';
}
function awardsBlock(s){
  var a=s.awards||[]; if(!a.length)return '';
  var w=a.filter(function(x){return x.w;}), n=a.filter(function(x){return !x.w;});
  return '<div class="sec"><h3>Awards</h3><ul class="awards">'+
    w.map(function(x){return '<li><span aria-hidden="true">🏆</span> '+esc(x.t)+'</li>';}).join('')+
    n.map(function(x){return '<li class="nom"><span aria-hidden="true">🎗️</span> Nominated: '+esc(x.t)+'</li>';}).join('')+'</ul></div>';
}
var TYPE_LABEL={tv:'TV',film:'Film',special:'Special',spin:'Spin-off',recap:'Recap'};
function hereInfo(s){
  if(!s||!s.epTotal||!isSeries(s))return null;
  var w=s.epWatched||0; if(w>=s.epTotal)return null;
  var n=Seasons.holding(s,w+1);
  return n?{i:n.i,ep:w-n.start,of:n.eps}:null;
}
function headerBlock(studios,meta,demo,genres){
  var st=(studios||[]).map(function(n){return D().studioLists?'<button class="studiolink" data-gostudio="'+esc(n)+'">'+esc(n)+' ›</button>':'<span class="maker">'+esc(n)+'</span>';}).join(' / ');
  var m=meta.filter(function(x){return x;}).map(esc).join(' · ');
  var g=(demo?'<span class="gchip demo">'+esc(demo)+'</span>':'')+(genres||[]).map(function(x){return '<span class="gchip">'+esc(x)+'</span>';}).join('');
  return '<p class="meta">'+st+(st&&m?' · ':'')+m+'</p>'+(g?'<div class="gchips">'+g+'</div>':'');
}
function seasonsHtml(list,s){
  list=list||[];
  var here=s?hereInfo(s):null, ex=(s&&s.extras)||{}, typed=list.some(function(x){return x.t;});
  return '<ol class="seasons'+(typed?' worder':'')+'">'+list.map(function(x,i){
    var isHere=here&&here.i===i, canTick=s&&x.t&&x.t!=='tv'&&x.d&&!/announced/i.test(x.d)&&!woIsSelf(s,x);
    if(x.t==='recap')return '';
    var wd=canTick&&itemWatched(s,x);
    var tick=canTick?'<button class="tick'+(wd?' on':'')+'" data-extra="'+i+'" aria-pressed="'+wd+'" aria-label="Mark '+esc(x.n)+' watched">'+(wd?'✓':'')+'</button>':'';
    var sn=(s&&x.t==='tv')?Seasons.entry(s,i):null, sw=!!sn&&(s.epWatched||0)>=sn.end;
    if(sn)tick='<button class="tick'+(sw?' on':'')+'" data-wseason="'+i+'" aria-pressed="'+sw+'" aria-label="'+(sw?'Take '+esc(x.n)+' back to unwatched':'Mark all of '+esc(x.n)+' watched')+'">'+(sw?'✓':'')+'</button>';
    return '<li class="'+(x.opt?'opt ':'')+(isHere?'here ':'')+'">'+
      '<span class="wmain"><span class="wname">'+esc(x.n)+'</span>'+(x.t?' <span class="wtype t-'+esc(x.t)+'">'+esc(TYPE_LABEL[x.t]||x.t)+(x.opt?' · optional':'')+'</span>':'')+(x.e?' <span class="hint">'+x.e+' eps</span>':'')+(typeof x.score==='number'?' <span class="score">★ '+x.score.toFixed(1)+'</span>':'')+(typed&&x.d?' <span class="hint wdate">· '+esc(x.d)+'</span>':'')+
      (isHere?'<span class="herebadge">You\'re here — next up: ep '+(here.ep+1)+' of '+here.of+'</span>':'')+
      (x.note?'<span class="hint wnote">'+esc(x.note)+'</span>':'')+(s&&canTick?woLinkHtml(s,x,i):'')+'</span>'+
      (typed?'':'<span class="wd">'+esc(x.d||'')+'</span>')+tick+'</li>';
  }).join('')+'</ol>';
}
function seasonsBlock(s){
  if(!s.seasons||!s.seasons.length)return s.years?'':'<div class="sec"><h3>Watch order</h3><p class="hint">Not filled in yet.</p><div class="row2"><button class="btn" data-refill="1">Look up release history</button></div></div>';
  var typed=s.seasons.some(function(x){return x.t;});
  return '<div class="sec"><h3>'+(typed?'Watch order':'Release history')+'</h3>'+seasonsHtml(s.seasons,s)+
    '<p class="hint">'+esc((typed?D().woHint||'':'')+(D().seasonNote||''))+'</p></div>';
}
function linksBlock(x){
  var q=encodeURIComponent(x.title), L=D().links||['imdb'];
  var imdb=x.imdb?('https://www.imdb.com/title/'+x.imdb+'/'):('https://www.imdb.com/find/?s=tt&q='+q);
  var defs={mal:['MyAnimeList',x.mal||('https://myanimelist.net/anime.php?cat=anime&q='+q)],imdb:['IMDb',imdb],rt:['Rotten Tomatoes','https://www.rottentomatoes.com/search?search='+q],jw:['JustWatch','https://www.justwatch.com/us/search?q='+q]};
  var miss=[];if(L.indexOf('mal')>-1){if(!x.mal)miss.push('MyAnimeList');if(!x.imdb)miss.push('IMDb');}
  return '<div class="sec"><h3>More info</h3><div class="links">'+L.map(function(k){return '<a class="btn small" href="'+esc(defs[k][1])+'" target="_blank" rel="noopener">'+defs[k][0]+' ↗</a>';}).join('')+'</div>'+
    (miss.length?'<p class="hint">'+miss.join(' and ')+' opens a search, since there\'s no direct page on file.</p>':'')+(L.indexOf('jw')>-1?'<p class="hint">JustWatch shows where it\'s streaming right now.</p>':'')+'</div>';
}
function priorityBlock(s,list,idx){
  var n=list.length, above=list[idx-1], below=list[idx+1];
  var opts='';for(var k=1;k<=n;k++)opts+='<option value="'+k+'"'+(k===idx+1?' selected':'')+'>#'+k+(k===1?' (up next)':'')+(k===n?' (last)':'')+'</option>';
  return '<div class="sec"><h3>Priority</h3>'+
    '<div class="prio"><span class="prionum">#'+(idx+1)+'</span><span class="hint">of '+n+' in Plan to watch'+(idx===0?', up next':'')+'</span></div>'+
    '<div class="prioctx">'+(above?'<p class="hint">Above: #'+idx+' '+esc(above.title)+'</p>':'')+(below?'<p class="hint">Below: #'+(idx+2)+' '+esc(below.title)+'</p>':'')+'</div>'+
    '<div class="moves"><button class="btn" data-shift="-1" '+(idx===0?'disabled':'')+'>↑ Up one</button><button class="btn" data-shift="1" '+(idx===n-1?'disabled':'')+'>↓ Down one</button><button class="btn" data-shift="top" '+(idx===0?'disabled':'')+'>Make up next</button></div>'+
    '<div class="row2"><label class="hint" for="prioto">Move to</label><select id="prioto" class="gsel" data-prioto="1">'+opts+'</select></div></div>';
}
function openSheet(id,noanim){
  var s=find(id); if(!s)return; openId=id;
  var list=bySection(s.section,s.domain), idx=list.indexOf(s);
  var where=whereChips(s.where||[]);
  var moves=secsFor(s).filter(function(x){return x.id!==s.section;}).map(function(x){return '<button class="btn" data-move="'+x.id+'">'+esc(x.label)+'</button>';}).join('');
  showDialog2(noanim,'<h2>'+esc(s.title)+'</h2>'+
    warnBlock(s)+headerBlock(s.studios||[],[s.kind==='Movie'?'Film':(s.kind==='Films'?'Films':'TV series'),s.years,s.kind==='Movie'?'':s.eps,(D().dubFeature?dubLabel(s.dub):''),secLabel(s.section,s)],s.demo,genresOf(s))+
    (s.premise?'<p class="premise">'+esc(s.premise)+'</p>':'<div class="sec"><p class="hint">No description yet.</p><div class="row2"><button class="btn" data-refill="1">Fill in details with Claude</button></div></div>')+(canDone(s)?'<div class="row2 actions"><button class="btn primary" data-markdone="1">✓ Mark as done</button><span class="hint">Goes to '+secLabel(doneDest(s),s)+' automatically</span></div>':'')+'<div id="out"></div>'+connectedBlock(s)+
    progressBlock(s)+Stack.sheetHtml(s)+Rewatch.sheetHtml(s)+ratingBlock(s)+awardsBlock(s)+
    '<div class="sec"><h3>Where to watch</h3><div class="chips">'+(where||'<span class="chip">Not set</span>')+'</div>'+(where?'':'<div class="row2"><button class="btn" data-refill="1">Find where to watch with Claude</button></div>')+'</div>'+
    '<div class="sec"><h3>Release status</h3><p><span class="badge b-'+esc(s.statusType)+'">'+esc(Tabs.status(s.statusType)||'Unknown')+'</span> '+esc(s.status||'')+'</p></div>'+Sched.sheetHtml(s)+seasonsBlock(s)+linksBlock(s)+Soundtrack.sheetHtml(s)+
    '<div class="sec"><h3>My notes</h3><textarea id="note" placeholder="Where you are, thoughts, anything. Saves automatically.">'+esc(s.note)+'</textarea></div>'+
    (Sec.is(s,'queue')?priorityBlock(s,list,idx):'')+
    '<div class="sec"><h3>Move to</h3><div class="moves">'+moves+'</div></div>'+
    '<button class="btn danger" data-remove="1">Remove from tracker</button>');
}
