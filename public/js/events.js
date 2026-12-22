document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'&&dirty&&!reorder){clearTimeout(saveTimer);save();}});
function setEp(s,v){
  v=Math.max(0,Math.min(s.epTotal,isNaN(v)?0:v)); if(v!==(s.epWatched||0))Recent.touch(s); s.epWatched=v;
  var inp=document.getElementById('epin'); if(inp&&document.activeElement!==inp)inp.value=v;
  var bar=document.getElementById('epbar'); if(bar)bar.style.width=pct(s)+'%';
  var nx=document.getElementById('epnext'); if(nx)nx.disabled=v>=s.epTotal;
  var fin=document.getElementById('finish'); if(fin)fin.hidden=v<s.epTotal;
  var es=document.getElementById('epseason'); if(es)es.textContent=Seasons.stepper(s);
  var wo=document.querySelector('#sheet ol.seasons'); if(wo&&s.seasons)wo.outerHTML=seasonsHtml(s.seasons,s);
  commitSoon();
}
document.addEventListener('input',function(e){
  if(e.target&&e.target.id==='findq'){var q=e.target.value.trim().toLowerCase(),ul=document.querySelector('ul.list');if(!ul)return;var sb=document.querySelector('.showall');
    [].forEach.call(ul.children,function(li){li.style.display=q?((li.dataset.t||'').indexOf(q)>-1?'flex':'none'):'';});if(sb)sb.hidden=!!q;return;}
  if(e.target&&e.target.id==='note'){var sn=openId?find(openId):null;if(sn){sn.note=e.target.value.trim();C.updated=today();dirty=true;saveSoon();}}
});
document.addEventListener('change',function(e){
  if(e.target&&e.target.dataset&&e.target.dataset.prioto){var sp=openId?find(openId):null;if(sp&&Sec.is(sp,'queue')){var pl=Sec.items('queue'),to=parseInt(e.target.value,10)-1,from=pl.indexOf(sp);if(to!==from&&to>=0&&to<pl.length){var tg=pl[to],arr=state.shows;arr.splice(arr.indexOf(sp),1);var ti=arr.indexOf(tg);arr.splice(to>from?ti+1:ti,0,sp);toast('Now #'+(to+1)+' in Plan');commit();}}return;}
  if(e.target&&e.target.dataset&&e.target.dataset.gfilter){gFilter=e.target.value;render();return;}
  if(e.target&&e.target.dataset&&e.target.dataset.dgenre){disc.genre=e.target.value;renderDiscList();return;}
  if(e.target&&e.target.id==='epin'){var s=openId?find(openId):null;if(s){setEp(s,parseInt(e.target.value,10));e.target.value=s.epWatched;}}
});
var lastBtn=null,pendingYes=null;
function askUI(msg,yesLabel,onYes){
  var d=document.getElementById('sheet'),host=(d&&d.open)?d:document.body;
  var old=document.getElementById('uiconfirm'); if(old)old.remove();
  var box=document.createElement('div'); box.id='uiconfirm'; box.className='uiconfirm';
  box.innerHTML='<div class="uic" role="alertdialog"><p>'+esc(msg).replace(/\n/g,'<br>')+'</p><div class="row2"><button class="btn primary" data-uiyes="1">'+esc(yesLabel||'Continue anyway')+'</button><button class="btn" data-uino="1">Cancel</button></div></div>';
  host.appendChild(box); pendingYes=onYes;
}
document.addEventListener('click',function(e){
  var t=e.target.closest('button'); if(!t)return;
  var ds=t.dataset;
  if(ds.uiyes){var bx=document.getElementById('uiconfirm');if(bx)bx.remove();var f=pendingYes;pendingYes=null;if(f)f();return;}
  if(ds.uino){var bx2=document.getElementById('uiconfirm');if(bx2)bx2.remove();pendingYes=null;return;}
  lastBtn=t;
  if(Actions.dispatch(ds,t))return;
  if(ds.mode){flush();setMode(ds.mode);gFilter='';sFilter='';showAll=false;reorder=false;render();window.scrollTo(0,0);return;}
  if(ds.showall){showAll=true;render();return;}
  if(ds.tab){flush();showAll=false;var wasR=reorder;tab=ds.tab;reorder=false;if(wasR)commit();else render();return;}
  if(ds.reorder){if(reorder){reorder=false;commit();}else{reorder=true;render();}return;}
  if(ds.mv){
    var s0=find(ds.mv),plan=Sec.items('queue'),i0=plan.indexOf(s0),tgt=plan[i0+parseInt(ds.dir,10)];if(!s0||!tgt)return;
    var arr0=state.shows,a=arr0.indexOf(s0),b=arr0.indexOf(tgt);arr0[a]=tgt;arr0[b]=s0;dirty=true;render();
    var btn=document.querySelector('[data-mv="'+ds.mv+'"][data-dir="'+ds.dir+'"]');if(btn&&!btn.disabled)btn.focus();return;
  }
  if(ds.plus){var sp=find(ds.plus);if(!sp)return;if(!confirmPrereq(sp,'continue'))return;var up=Undo.snap(sp,'ep');sp.epWatched=(sp.epWatched||0)+1;if(sp.epTotal)sp.epWatched=Math.min(sp.epTotal,sp.epWatched);Recent.touch(sp);render();
    Undo.offer(up,sp.epTotal?(sp.epWatched>=sp.epTotal?'Last episode! Tap Done when you\'re finished.':Seasons.progress(sp)):Seasons.progress(sp));commitSoon();return;}
  if(ds.done){var sd=find(ds.done);if(sd)markDone(sd);return;}
  if(ds.open){flush();var o=find(ds.open);if(o&&o.domain!==mode){setMode(o.domain);gFilter='';tab=o.section;openId=o.id;render();return;}openSheet(ds.open);return;}
  if(ds.add){openAdd();return;}
  if(ds.pick){openPicker();return;}
  if(ds.updates){openUpdates();return;}
  if(ds.copy){openCopy();return;}
  if(ds.close){closeSheet();return;}
  if(ds.services){openServices();return;}
  if(ds.svc){var SL=D().services||(D().services=[]);var k=SL.indexOf(ds.svc);if(k>-1)SL.splice(k,1);else SL.push(ds.svc);var on=k<0;t.classList.toggle('on',on);t.setAttribute('aria-pressed',String(on));t.textContent=(on?'✓ ':'')+ds.svc;commitSoon();return;}
  if(ds.discover){openDiscover();return;}
  if(ds.dlist){disc.list=ds.dlist;[].forEach.call(dlg().querySelectorAll('[data-dlist]'),function(b){b.setAttribute('aria-pressed',String(b===t));});renderDiscList();return;}
  if(ds.dwins){disc.wins=!disc.wins;t.setAttribute('aria-pressed',String(disc.wins));renderDiscList();return;}
  if(ds.dhide){disc.hide=!disc.hide;t.setAttribute('aria-pressed',String(disc.hide));renderDiscList();return;}
  if(ds.dadd){discAdd(ds.dadd);return;}
  if(ds.dstudio){disc.studio=ds.dstudio;var s3=dlg().querySelector('.sheet'),y3=s3?s3.scrollTop:0;renderDiscList();if(s3)s3.scrollTop=y3;return;}
  if(ds.gostudio){disc.list='studio';disc.studio=ds.gostudio;openDiscover();return;}
  if(ds.ddone){discDone(ds.ddone);return;}
  if(ds.ddetail){openDiscDetail(ds.ddetail);return;}
  if(ds.dback){var y=disc.scroll||0;openDiscover(true);var s2=dlg().querySelector('.sheet');if(s2)s2.scrollTop=y;return;}
  if(ds.dcheck){discCheck(ds.dcheck);return;}
  if(ds.dsort){disc.sort=disc.sort==='new'?'top':'new';t.textContent=disc.sort==='new'?'Sort: Newest':'Sort: Top rated';renderDiscList();return;}
  if(ds.drefresh){discRefresh();return;}
  if(ds.ddismiss){discDismiss(ds.ddismiss);return;}
  if(ds.drestore){discRestore(ds.drestore);return;}
  if(ds.dshowdismissed){disc.showDismissed=!disc.showDismissed;openDiscover();return;}
  if(ds.stop){if(ctl)ctl.abort();return;}
  if(ds.mood){mood=ds.mood;[].forEach.call(dlg().querySelectorAll('[data-mood]'),function(b){b.setAttribute('aria-pressed',String(b===t));});return;}
  if(ds.ask){runPicker();return;}
  if(ds.runupdates){runUpdates();return;}
  if(ds.apply){var u=(updates||[]).filter(function(x){return x.id===ds.apply;})[0];if(u){applyUpdate(u);tab=Sec.id('upcoming');commit(true);t.disabled=true;t.textContent='Updated ✓';}return;}
  if(ds.applyall){(updates||[]).forEach(applyUpdate);tab=Sec.id('upcoming');closeSheet();commit();return;}
  if(ds.fmt){fmt=ds.fmt;openCopy();return;}
  if(ds.copytext){copyText();return;}
  if(ds.fill){
    var title=document.getElementById('a-title').value.trim();
    if(!title){document.getElementById('a-title').focus();toast('Type a title first');return;}
    setBusy(true);thinking();
    fillDetails({domain:mode,title:title}).then(function(r){
      pending=cleanDetails(r||{});
      if(pending.title)document.getElementById('a-title').value=pending.title;
      if(pending.eps)document.getElementById('a-eps').value=pending.eps;
      if(pending.where.length)document.getElementById('a-where').value=pending.where.join(', ');
      document.getElementById('out').innerHTML='<div class="card"><strong>'+esc([pending.title].concat(pending.years||[],pending.studios).join(' · '))+'</strong><p>'+esc(pending.premise)+'</p><p class="hint"><span class="badge b-'+pending.statusType+'">'+Tabs.status(pending.statusType)+'</span> '+esc(pending.status)+'</p><p class="hint">'+(D().dubFeature?dubLabel(pending.dub)+'. ':'')+(pending.score?'About '+D().scoreName+' '+pending.score:'No '+D().scoreWord+' found')+(pending.epTotal?'. '+pending.epTotal+' episodes':'')+'. Wrong one? Try '+(mode==='anime'?'the full title':'adding the year')+'.</p></div>';
    }).catch(function(e){outMsg(sampleMsg(e));}).then(function(){setBusy(false);});
    return;
  }
  if(ds.addsave){
    var ttl=document.getElementById('a-title').value.trim();
    if(!ttl){document.getElementById('a-title').focus();toast('Add a title first');return;}
    var sec=document.getElementById('a-sec').value, p=pending||{};
    var kind=p.kind||Domain.of(mode).defaultKind; var dmn=Domain.of(mode).domainFor(kind); if(!(DOM(dmn).sections||[]).some(function(x){return x.id===sec;}))sec=Sec.id('queue',dmn);
    var show={id:'s'+Date.now().toString(36),domain:dmn,title:ttl,section:sec,kind:kind,eps:document.getElementById('a-eps').value.trim()||'Episodes not set',
      where:document.getElementById('a-where').value.split(',').map(function(x){return x.trim();}).filter(Boolean),dub:p.dub||'Not set',
      status:p.status||'Not set',statusType:p.statusType||'tba',premise:p.premise||'',note:'',rating:0,epWatched:0,
      epTotal:isMovieKind(kind)?1:(p.epTotal||0),score:p.score||null,scoreApprox:!!p.score,scoreNote:'',awards:p.awards||[],years:p.years||'',seasons:p.seasons||[],demo:p.demo||'',genres:p.genres||[],finale:p.finale,studios:p.studios||[]};
    if(p.imdb)show.imdb=p.imdb; if(p.mal)show.mal=p.mal; applyDates(show,p);
    state.shows.push(show); pending=null; setMode(dmn); tab=sec; openId=show.id; commit(); return;
  }
  var s=openId?find(openId):null; if(!s)return;
  if(ds.refill){
    setBusy(true);thinking();
    fillDetails(s).then(function(r){var c=cleanDetails(r||{}), hadStatus=s.status&&s.status!=='Not set';
      if(c.imdb&&!s.imdb)s.imdb=c.imdb; if(c.mal&&!s.mal)s.mal=c.mal;
      if(!hadStatus)applyDates(s,c);
      ['eps','dub','status','statusType'].forEach(function(k){if(c[k]&&(!s[k]||s[k]==='Not set'||s[k]==='Episodes not set'))s[k]=c[k];});
      if(c.premise&&!s.premise)s.premise=c.premise;
      if(c.where.length&&!s.where.length)s.where=c.where;
      if(c.epTotal&&!s.epTotal)s.epTotal=s.kind==='Movie'?1:c.epTotal;
      if(c.score&&!s.score){s.score=c.score;s.scoreApprox=true;}
      if(c.awards.length&&!(s.awards||[]).length)s.awards=c.awards;
      if(c.years&&!s.years)s.years=c.years;
      if(typeof c.finale==='boolean'&&typeof s.finale!=='boolean')s.finale=c.finale;
      if(c.studios.length&&!(s.studios||[]).length)s.studios=c.studios;
      if(c.demo&&!s.demo)s.demo=c.demo; if(c.genres.length&&!(s.genres||[]).length)s.genres=c.genres;
      if(c.seasons.length&&!(s.seasons||[]).length)s.seasons=c.seasons;
      commit();
    }).catch(function(e){outMsg(sampleMsg(e));}).then(function(){setBusy(false);});
    return;
  }
  if(ds.fixorder){var pre=find(ds.fixorder);if(pre){var arr3=state.shows;arr3.splice(arr3.indexOf(s),1);arr3.splice(arr3.indexOf(pre)+1,0,s);toast('Now #'+(Sec.items('queue').indexOf(s)+1)+', right after '+pre.title);commit();}return;}
  if(ds.markdone){markDone(s);return;}
  if(ds.extra!==undefined&&ds.extra!==''){woTick(s,parseInt(ds.extra,10));return;}
  if(ds.wadd!==undefined&&ds.wadd!==''){woAdd(s,parseInt(ds.wadd,10));return;}
  if(ds.wseason!==undefined&&ds.wseason!==''){seasonTick(s,parseInt(ds.wseason,10));return;}
  if(ds.savenote){s.note=document.getElementById('note').value.trim();toast('Note saved');commitSoon();return;}
  if(ds.ep){if(parseInt(ds.ep,10)>0&&!confirmPrereq(s,'start'))return;setEp(s,(s.epWatched||0)+parseInt(ds.ep,10));return;}
  if(ds.seen){if(!((s.epWatched||0)>=1)&&!confirmPrereq(s,'mark watched'))return;
    var nowSeen=!((s.epWatched||0)>=1); s.epTotal=1; s.epWatched=nowSeen?1:0;
    t.textContent=nowSeen?'Watched ✓ (tap to undo)':'Mark as watched'; t.classList.toggle('primary',!nowSeen);
    var fin=document.getElementById('finish'); if(fin)fin.hidden=!nowSeen;
    commitSoon(); return;
  }
  if(ds.settotal){var n=parseInt(document.getElementById('eptotal').value,10);if(!(n>0)){toast('Enter the number of episodes');return;}s.epTotal=n;s.epWatched=s.epWatched||0;commit();return;}
  if(ds.move){
    var um=Undo.snap(s,'move'); var arr=state.shows; arr.splice(arr.indexOf(s),1); s.section=ds.move; arr.push(s);
    tab=s.section; commit(); Undo.offer(um,'Moved to '+secLabel(s.section,s)); return;
  }
  if(ds.shift){
    var list=Sec.items('queue'), i=list.indexOf(s), arr2=state.shows;
    var target=ds.shift==='top'?list[0]:list[i+parseInt(ds.shift,10)];
    if(!target||target===s)return;
    arr2.splice(arr2.indexOf(s),1);
    var ti=arr2.indexOf(target);
    arr2.splice(ds.shift==='1'?ti+1:ti,0,s);
    toast('Now #'+(Sec.items('queue').indexOf(s)+1)+' in Plan'); commit(); return;
  }
  if(ds.remove){
    askUI('Remove '+s.title+' from your tracker?','Remove',function(){
    var ur=Undo.snap(s,'remove'); state.shows.splice(state.shows.indexOf(s),1); openId=null; closeSheet(); commit(); Undo.offer(ur,'Removed '+s.title); return;
    });return;
  }
});
function afterClose(){var id=openId;document.documentElement.classList.remove('lock');openId=null;disc.inDetail=null;
  if(disc.dirty){disc.dirty=false;tab=Sec.home();needsRender=true;}
  if(needsRender){needsRender=false;render();}
  // The browser returns focus to the row by itself, unless a render replaced that row while the sheet was open.
  var row=id&&document.activeElement===document.body?document.querySelector('[data-open="'+CSS.escape(id)+'"]'):null;
  if(row)row.focus({preventScroll:true});
  flush();}
// Run afterClose synchronously: callers often render() right after, which replaces the <dialog> before its async 'close' event fires, so the event-driven cleanup (scroll unlock) would never run. afterClose is idempotent, so the later event is harmless.
function closeSheet(){if(ctl)ctl.abort();var d=dlg();if(d&&d.open)d.close();afterClose();}
document.addEventListener('close',function(e){if(e.target&&e.target.id==='sheet')afterClose();},true);
document.addEventListener('click',function(e){if(e.target.id==='sheet')closeSheet();});
