function rowHtml(s,i){
  var sub=showProg(s)?'<span>'+esc(Seasons.progress(s))+'</span>':((!s.epTotal&&(s.epWatched||0)>0)?'<span>'+esc(Seasons.progress(s))+'</span>':'<span>'+esc(s.eps)+'</span>');
  if(s.score)sub+='<span class="score">★ '+scoreTxt(s)+'</span>';
  if(s.years)sub+='<span>'+esc(s.years)+'</span>';
  if(wins(s))sub+='<span class="trophy" title="Award winner">🏆</span>';
  var warnB=(mustIssues(s).length&&!Sec.is(s,'done'))?'<span class="rwarn" role="img" aria-label="Watch order heads-up" title="Watch order heads-up"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 20.5h20zM12 10v4.5M12 17.5v.01"/></svg></span>':'';
  var badge=warnB+Stack.rowBadge(s)+Sched.rowBadge(s)+(Tabs.showsBadge(tab,s)?Tabs.statusBadge(s):'');
  var lead=Sec.is(s,'queue')?'<span class="rank">'+(Sec.items('queue').indexOf(s)+1)+'</span>':Rating.badge(Rating.get(s));
  var main='<span class="main"><span class="title">'+esc(s.title)+'</span><span class="sub">'+sub+Recent.badge(s)+'</span>'+tagLine(s)+(showProg(s)?'<span class="prog"><i style="width:'+pct(s)+'%"></i></span>':'')+'</span>';
  if(reorder&&Sec.idIs(tab,'queue')){
    if(!Sec.is(s,'queue'))return '<li class="li" data-t="'+esc(s.title.toLowerCase())+'"><div class="row static">'+lead+main+badge+'</div></li>';
    var n=Sec.items('queue').length, pi=Sec.items('queue').indexOf(s);
    return '<li class="li" data-t="'+esc(s.title.toLowerCase())+'"><div class="row static">'+lead+main+'</div><span class="arrows"><button class="arr" data-mv="'+esc(s.id)+'" data-dir="-1" aria-label="Move up"'+(pi===0?' disabled':'')+'>↑</button><button class="arr" data-mv="'+esc(s.id)+'" data-dir="1" aria-label="Move down"'+(pi===n-1?' disabled':'')+'>↓</button></span></li>';
  }
  return '<li class="li'+(Recent.isStale(s)?' stale':'')+'" data-t="'+esc(s.title.toLowerCase())+'"><button class="row" data-open="'+esc(s.id)+'">'+lead+main+badge+'</button>'+(canPlus(s)?'<button class="plus" data-plus="'+esc(s.id)+'" aria-label="Watched next episode of '+esc(s.title)+'">+1</button>':(inProgress(s)&&isSeries(s)&&s.epTotal&&(s.epWatched||0)>=s.epTotal?'<button class="plus done" data-done="'+esc(s.id)+'" aria-label="Mark '+esc(s.title)+' as done">Done</button>':''))+'</li>';
}
function render(){
  var root=document.getElementById('root');
  if(!ready){root.innerHTML='<div class="wrap"><div class="empty">'+esc(loadErr||'Loading your lists…')+'</div></div>';return;}
  C.ui.tabMerges.forEach(function(m){if(m.from.indexOf(tab)>-1&&Tabs.absorbed(m.into).indexOf(tab)>-1)tab=m.into;});
  document.documentElement.setAttribute('data-domain',D().accent||mode);
  try{localStorage.setItem('trk-ui',JSON.stringify({m:mode,t:tab}));}catch(e){}
  var ps=document.querySelector('#sheet .sheet'), psy=ps?ps.scrollTop:0, wasOpen=sheetOpen();
  var plan=Sec.items('queue'); var next=plan[0];
  var h='<div class="wrap"><div class="dside"><div class="top"><h1 class="modes">'+DOMS.map(function(k){return '<button class="mode" data-mode="'+k+'" aria-pressed="'+(mode===k)+'">'+esc(DOM(k).label)+'</button>';}).join('')+'</h1><span class="topr"><small>Updated '+esc(fmtDate(C.updated))+'</small>'+(D().serviceFeature?'<button class="btn small" data-services="1">My services</button>':'')+'<button class="btn small" data-notes="1">What\'s new'+(notesUnseen()?'<i class="dot" aria-label="New"></i>':'')+'</button></span></div>';
  if(next&&!reorder){h+='<button class="next" data-open="'+esc(next.id)+'"><span>Up next</span><strong>'+esc(next.title)+'</strong><em>'+esc(next.eps)+(next.where.length?', on '+esc(next.where.join(' & ')):'')+(next.score?'  ·  '+esc(D().scoreTag)+' '+scoreTxt(next):'')+'</em></button>';}
  if(!reorder)h+=Recent.html()+Sched.html();
  h+='<div class="tools"><button class="btn primary" data-discover="1">Discover</button><button class="btn" data-pick="1">Pick for me</button><button class="btn" data-updates="1">Updates</button><button class="btn" data-copy="1">Copy list</button>'+(reorder?'':'<button class="btn add" data-add="1">'+esc(D().addLabel||'Add a show')+'</button>')+'</div>';
  h+='<div class="tabs" role="tablist">';
  SECTIONS.forEach(function(sec){
    if(Tabs.hidden(sec.id))return;
    h+='<button class="tab" role="tab" data-tab="'+sec.id+'" aria-selected="'+(sec.id===tab)+'" aria-label="'+esc(Tabs.label(sec))+'"><span>'+esc(sec.short)+'</span><b>'+tabItems(sec.id).length+'</b></button>';});
  Object.keys(Tabs.views).forEach(function(id){
    h+='<button class="tab" role="tab" data-tab="'+id+'" aria-selected="'+(tab===id)+'"><span>'+esc(Tabs.views[id].label)+'</span></button>';});
  h+='</div>';
  var view=Tabs.views[tab];
  var allItems=view?[]:tabItems(tab); var sf=Tabs.filterActive(tab)?sFilter:'';
  var items=reorder?allItems:allItems.filter(function(s){return matchG(s,gFilter)&&(!sf||Tabs.filterKey(s)===sf);});
  if(!reorder&&allItems.length>1)h+='<div class="gbar">'+genreOptions(state.shows.filter(inMode),gFilter,'data-gfilter="1"')+((gFilter||sf)?'<span class="hint">'+items.length+' of '+allItems.length+'</span>':'')+'</div>';
  if(!reorder&&Tabs.filterActive(tab)&&allItems.length>1){
    h+='<div class="sfilters" role="group" aria-label="Filter by status">'+Tabs.filter().options.map(function(f){
      var n=allItems.filter(function(s){return Tabs.filterKey(s)===f.id;}).length;
      return '<button class="sf b-'+f.id+'" data-sfilter="'+f.id+'" aria-pressed="'+(sf===f.id)+'"'+(!n&&sf!==f.id?' disabled':'')+'>'+f.label+'<b>'+n+'</b></button>';}).join('')+'</div>';
  }
  h+='</div><div class="dmain">';
  if(view){h+=view.render();}
  else{
  if(Sec.idIs(tab,'queue')&&allItems.length>1){h+='<div class="listbar"><span class="hint">'+(reorder?'Use the arrows, then tap Done.':'Your order, top to bottom.')+'</span><button class="btn small'+(reorder?' primary':'')+'" data-reorder="1">'+(reorder?'Done':'Reorder')+'</button></div>';}
  else if(!Sec.idIs(tab,'queue')&&allItems.length>1){h+='<div class="listbar"><span class="hint">Sorted by your rating, then '+D().scoreWord+'.</span></div>';}
  var longTab=tab===Tabs.longTab(), cut=Tabs.collapseAt();
  var collapse=longTab&&!reorder&&!gFilter&&!sf&&!showAll&&items.length>cut;
  if(longTab&&!reorder&&allItems.length>cut)h+='<input type="text" id="findq" class="findbox" placeholder="Find a title in '+esc(secLabel(Tabs.longTab()))+'" autocomplete="off">';
  if(!items.length){var sec=SECTIONS.filter(function(x){return x.id===tab;})[0];h+='<div class="empty">'+esc(allItems.length?'Nothing in this tab matches '+[gFilter,sf&&Tabs.filterLabel(sf)].filter(Boolean).join(' + ')+'.':sec.empty)+'</div>';}
  else{
    h+='<ul class="list'+(collapse?' collapsed':'')+'">'+items.map(rowHtml).join('')+'</ul>';
    if(collapse)h+='<button class="btn showall" data-showall="1">Show all '+items.length+'</button>';
    if(Tabs.legendShown(tab,allItems))h+='<p class="legend">'+esc(C.ui.statusLegend.text)+'</p>';
  }
  h+='<p class="legend">'+esc(D().scoreSource||'')+'</p>';
  }
  h+='</div></div>'+'<dialog id="sheet"></dialog>';
  root.innerHTML=h;
  if(collapse)[].forEach.call(root.querySelectorAll('ul.list > li'),function(li,i){if(i>=cut)li.classList.add('xtra');});
  if(wasOpen&&!(openId&&find(openId)&&!reorder))document.documentElement.classList.remove('lock');
  if(openId&&find(openId)&&!reorder){openSheet(openId,wasOpen);var ns=document.querySelector('#sheet .sheet');if(ns)ns.scrollTop=psy;}
}
