// ---------- Stats tab (whole mode population) ----------
// Runtimes are estimates from config/main.domains[mode].runtime, applied by the Domain behaviors.
function fmtDur(min){
  var d=Math.floor(min/1440), h=Math.floor((min%1440)/60), m=Math.round(min%60);
  return d?d+'d '+h+'h':(h?h+'h '+m+'m':m+'m');
}
function nfmt(n){return Math.round(n).toLocaleString();}
function countBy(list,fn){
  var m={};
  list.forEach(function(s){var ks=fn(s);if(!Array.isArray(ks))ks=[ks];ks.forEach(function(k){if(k==null||k==='')return;m[k]=(m[k]||0)+1;});});
  return Object.keys(m).map(function(k){return [k,m[k]];});
}
// rows: {l: escaped label html, v: number, t: value text, c: bar color, id: show id to open}
function bars(rows,max){
  max=max||Math.max.apply(null,rows.map(function(r){return r.v;}).concat([1]));
  return '<div class="bars">'+rows.map(function(r){
    var inner='<span class="bl">'+r.l+'</span><span class="btrack"><i style="width:'+Math.max(2,Math.round(100*r.v/max))+'%'+(r.c?';background:'+r.c:'')+'"></i></span><b class="bv">'+esc(r.t==null?r.v:r.t)+'</b>';
    return r.id?'<button class="brow" data-open="'+esc(r.id)+'">'+inner+'</button>':'<div class="brow">'+inner+'</div>';
  }).join('')+'</div>';
}
function acard(title,sub,body){
  return '<section class="acard"><h3>'+esc(title)+'</h3>'+(sub?'<p class="asub">'+esc(sub)+'</p>':'')+body+'</section>';
}
function coverage(all,has,what){
  var n=all.filter(has).length;
  return n===all.length?'':(n+' of '+all.length+' titles have '+what+'.');
}
function vsBars(rows){
  var w=function(v){return Math.max(2,Math.round(v*10))+'%';};
  return '<div class="vs">'+rows.map(function(r){
    var d=r.you-r.fan, dt=(d>=0?'+':'-')+Math.abs(d).toFixed(1);
    return '<div class="vsrow"><div class="vsl"><b>'+esc(r.l)+'</b><span>'+r.n+(r.n===1?' title':' titles')+'</span></div>'+
      '<div class="vsb"><div class="vsl2"><em>You</em><span class="btrack"><i style="width:'+w(r.you)+';background:'+r.c+'"></i></span><b>'+r.you.toFixed(1)+'</b></div>'+
      '<div class="vsl2"><em>Fans</em><span class="btrack"><i style="width:'+w(r.fan)+';background:var(--muted)"></i></span><b>'+r.fan.toFixed(1)+'</b></div></div>'+
      '<span class="vsd '+(d>0.05?'up':(d<-0.05?'dn':''))+'">'+dt+'</span></div>';
  }).join('')+'</div>';
}
function analyticsHtml(){
  var all=state.shows.filter(inMode), dom=Domain.of(mode);
  if(!all.length)return '<div class="empty">Nothing is tracked here yet. Add a title and the numbers show up.</div>';
  var per=all.map(function(s){var e=Domain.of(s).watchedEps(s)*Rewatch.passes(s);return {s:s,e:e,m:e*Domain.of(s).episodeMin(s)};});
  var mins=0, eps=0;
  per.forEach(function(p){mins+=p.m;eps+=p.e;});
  var rated=all.filter(function(s){return Rating.get(s);});
  var avgRate=rated.length?rated.reduce(function(a,s){return a+Rating.get(s);},0)/rated.length:0;
  var awardWins=all.reduce(function(a,s){return a+wins(s);},0);
  var rewatched=all.filter(function(s){return Rewatch.count(s)>0;}), rewatchTotal=rewatched.reduce(function(a,s){return a+Rewatch.count(s);},0);
  var finished=Sec.items('done').length, planned=Sec.items('queue').length;

  var kpis='<div class="kpis">'+
    '<div class="kpi hero"><span class="kl">Estimated time watched</span><span class="kv">'+esc(fmtDur(mins))+'</span><span class="ks">'+nfmt(mins/60)+' hours. At 2 hours a night, that is '+nfmt(mins/120)+' nights.</span></div>'+
    '<div class="kpi"><span class="kl">'+dom.unitLabel+'</span><span class="kv">'+nfmt(eps)+'</span></div>'+
    '<div class="kpi"><span class="kl">Titles tracked</span><span class="kv">'+all.length+'</span><span class="ks">'+finished+' finished, '+planned+' planned</span></div>'+
    '<div class="kpi"><span class="kl">Average rating</span><span class="kv">'+(rated.length?avgRate.toFixed(1):'–')+'</span><span class="ks">'+(rated.length?'out of 10 across '+rated.length+' rated':'Nothing rated yet')+'</span></div>'+
    (awardWins?'<div class="kpi"><span class="kl">Award wins</span><span class="kv">'+awardWins+'</span><span class="ks">across '+all.filter(function(s){return wins(s)>0;}).length+' titles</span></div>':'')+
  (rewatchTotal?'<div class="kpi"><span class="kl">'+esc(C.ui.rewatch.statsKpi)+'</span><span class="kv">'+rewatchTotal+'</span><span class="ks">'+esc(tpl(C.ui.rewatch.statsKpiSub,{n:rewatched.length}))+'</span></div>':'')+
  '</div>';

  var segs=SECTIONS.map(function(sec){return {sec:sec,n:bySection(sec.id).length};}).filter(function(x){return x.n;});
  var stack='<div class="stack" role="img" aria-label="Titles by list">'+segs.map(function(x){return '<i style="flex:'+x.n+' 1 0;background:'+Tabs.color(x.sec.id)+'"></i>';}).join('')+'</div>'+
    '<div class="slegend">'+segs.map(function(x){return '<span><em style="background:'+Tabs.color(x.sec.id)+'"></em>'+esc(x.sec.short||x.sec.label)+' <b>'+x.n+'</b></span>';}).join('')+'</div>';
  var status=acard('Where everything stands','Every title in this list, by tab.',stack);

  var BANDS=C.ratings.bands.map(function(x){return {b:x.key,l:x.label};});
  var bandRows=BANDS.map(function(x){return {l:x.l,v:rated.filter(function(s){return Rating.band(Rating.get(s))===x.b;}).length,c:Rating.color(x.b)};});
  var unrated=all.length-rated.length;
  if(unrated)bandRows.push({l:'Not rated',v:unrated,c:'var(--muted)'});
  var spread=acard('Rating spread','Your 0 to 10 ratings, grouped. Old tiers count as '+C.ratings.legacyTiers.map(function(t){return t.letter+' '+t.value;}).join(', ')+' until you re-rate a title.',bars(bandRows));

  var scored=all.filter(function(s){return s.score;});
  var scoreMax=scored.length&&Math.max.apply(null,scored.map(function(s){return s.score;}))>10?100:10;
  var fan=function(s){return s.score*10/scoreMax;};
  var both=rated.filter(function(s){return s.score;});
  var vsRows=BANDS.map(function(x){
    var g=both.filter(function(s){return Rating.band(Rating.get(s))===x.b;});
    if(!g.length)return null;
    return {l:x.l,n:g.length,c:Rating.color(x.b),
      you:g.reduce(function(a,s){return a+Rating.get(s);},0)/g.length,
      fan:g.reduce(function(a,s){return a+fan(s);},0)/g.length};
  }).filter(Boolean);
  var avgGap=both.length?both.reduce(function(a,s){return a+Rating.get(s)-fan(s);},0)/both.length:0;
  var gapSub=!both.length?'':(Math.abs(avgGap)<0.05?'Your ratings sit right in line with fans':'On average you rate '+Math.abs(avgGap).toFixed(1)+' points '+(avgGap>0?'higher':'lower')+' than fans')+', across '+both.length+' titles.';
  var vsCard=vsRows.length?acard('Your rating vs '+(D().scoreWord||'score'),gapSub+' Both are out of 10. The number on the right is you minus fans.',vsBars(vsRows)):'';

  var genreRows=countBy(all,genresOf).sort(function(a,b){return b[1]-a[1]||a[0].localeCompare(b[0]);}).slice(0,8).map(function(p){return {l:esc(p[0]),v:p[1]};});
  var genres=genreRows.length?acard('Top genres','Across every title in this list. '+coverage(all,function(s){return genresOf(s).length;},'genres'),bars(genreRows)):'';

  var decadeOf=function(s){var m=String(s.years||'').match(/\d{4}/);return m?Math.floor(parseInt(m[0],10)/10)*10+'s':null;};
  var decRows=countBy(all,decadeOf).sort(function(a,b){return a[0].localeCompare(b[0]);}).map(function(p){return {l:esc(p[0]),v:p[1]};});
  var decades=decRows.length?acard('By decade','When your titles first came out. '+coverage(all,decadeOf,'a release year'),bars(decRows)):'';

  var studioRows=countBy(all,function(s){return (s.studios||[]).map(function(x){return typeof x==='string'?x:(x&&x.name);});}).sort(function(a,b){return b[1]-a[1]||a[0].localeCompare(b[0]);}).slice(0,6).map(function(p){return {l:esc(p[0]),v:p[1]};});
  var studios=studioRows.length?acard('Top studios','Most titles in your list. '+coverage(all,function(s){return (s.studios||[]).length;},'studio data'),bars(studioRows)):'';

  var sinks=per.filter(function(p){return p.m>0;}).sort(function(a,b){return b.m-a.m;}).slice(0,6).map(function(p){return {l:esc(p.s.title),v:p.m,t:fmtDur(p.m),id:p.s.id};});
  var sinkCard=sinks.length&&dom.showTimeSinks?acard('Biggest time sinks','Estimated hours per title. Tap one to open it.',bars(sinks)):'';

  var rwRows=rewatched.slice().sort(function(a,b){return Rewatch.count(b)-Rewatch.count(a)||a.title.localeCompare(b.title);}).slice(0,6).map(function(s){return {l:esc(s.title),v:Rewatch.count(s),id:s.id};});
  var rwCard=rwRows.length?acard(C.ui.rewatch.statsCard,C.ui.rewatch.statsCardSub,bars(rwRows)):'';
  var basis=dom.runtimeBasis();
  var note='<p class="legend">Time watched is an estimate. '+basis+' It counts episodes you have watched in Done, Watching and Partial'+(dom.countsWaiting?', plus Waiting shows up to where you are':'')+'. Planned titles do not count. '+esc(C.ui.rewatch.statsNote)+'</p>';
  return '<div class="an">'+kpis+status+'<div class="agrid">'+spread+vsCard+genres+decades+studios+sinkCard+rwCard+'</div>'+note+'</div>';
}

Tabs.view('stats',{label:'Stats',render:analyticsHtml});
