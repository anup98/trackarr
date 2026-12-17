function showDone(t){return !!t&&(Sec.is(t,'done')||(t.epTotal&&(t.epWatched||0)>=t.epTotal));}
function woDone(t){return !!t&&(Sec.is(t,'done')||(!Sec.is(t,'queue')&&t.epTotal&&(t.epWatched||0)>=t.epTotal));}
function woWatched(s,x){var t=x&&x.same?find(x.same):null;return woDone(t);}
function woIsSelf(s,x){
  if(!s||!x)return false; if(x.same===s.id)return true;
  if(s.kind==='Movie'&&x.t==='film'&&!x.same){var rel=(s.seasons||[]).filter(function(y){return y.t==='film'&&y.d&&!/announced/i.test(y.d);});return rel.length===1&&rel[0]===x;}
  return false;
}
function woEntry(s,x,i,role){
  var section=Sec.id(role,s.domain);
  var slug=String(x.n).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  var id='w-'+s.id+'-'+slug, ex=find(id);
  if(ex){x.same=id;return ex;}
  var cum=0;(s.seasons||[]).slice(0,i).forEach(function(y){if(y.t==='tv'&&y.e)cum+=y.e;});
  var base=String(s.title).split(/[:(]/)[0].trim();
  var title=x.full||(String(x.n).toLowerCase().indexOf(base.toLowerCase())===0?x.n:base+': '+x.n);
  var yr=(String(x.d||'').match(/(19|20)\d\d/)||[''])[0], film=x.t==='film';
  var e={id:id,domain:s.domain,title:title,section:section,kind:film?'Movie':'TV',eps:film?'Film':(x.e?x.e+' eps':'Special'),
    where:[],dub:s.dub||'Not set',status:'Ended',statusType:'ended',premise:x.note||'',note:'',rating:0,
    epTotal:film?1:(x.e||0),epWatched:0,score:null,scoreNote:'',awards:[],years:yr,seasons:[],
    demo:s.demo||'',genres:(s.genres||[]).slice(),studios:(s.studios||[]).slice(),finale:true,
    requires:[{id:s.id,ep:cum||undefined,soft:!!x.opt,why:x.note||''}]};
  if(role!=='queue')e.epWatched=e.epTotal||1;
  var arr=state.shows;
  if(role==='queue'&&Sec.is(s,'queue')){arr.splice(arr.indexOf(s)+1,0,e);}else arr.push(e);
  x.same=id; return e;
}
function woMigrate(){
  var changed=false;
  state.shows.slice().forEach(function(s){
    if(!s.extras)return;
    (s.seasons||[]).forEach(function(x,i){if(s.extras[x.n]&&!x.same&&!woIsSelf(s,x)){woEntry(s,x,i,'done');changed=true;}});
    if(Object.keys(s.extras).length){delete s.extras;changed=true;}
  });
  return changed;
}
function woPlanRank(t){var pl=state.shows.filter(function(z){return Sec.is(z,'queue')&&z.domain===t.domain;});return pl.indexOf(t)+1;}
function woLinkHtml(s,x,i){
  var t=x.same?find(x.same):null;
  if(!t)return '<span class="wlink"><button class="wplan" data-wadd="'+i+'">+ Add to Plan</button></span>';
  var lab=woDone(t)?'✓ '+(Sec.is(t,'done')?'Complete':'Watched'):(Sec.is(t,'queue')?'In Plan #'+woPlanRank(t):'In '+t.section);
  return '<span class="wlink"><button class="wopen" data-open="'+esc(t.id)+'">'+esc(lab)+' ›</button></span>';
}
function woTick(s,idx){
  var x=(s.seasons||[])[idx]; if(!x||woIsSelf(s,x))return;
  var t=x.same?find(x.same):null;
  if(!t){t=woEntry(s,x,idx,'done');toast(t.title+' marked watched');commit();return;}
  var arr=state.shows;
  if(woDone(t)){t.epWatched=0;arr.splice(arr.indexOf(t),1);t.section=Sec.id('queue',t.domain);arr.push(t);toast(t.title+' moved back to Plan');}
  else{
    if(typeof confirmPrereq==='function'&&!confirmPrereq(t,'mark watched'))return;
    t.epTotal=t.epTotal||1;t.epWatched=t.epTotal;var dst=typeof doneDest==='function'?doneDest(t):Sec.id('done',t.domain);
    arr.splice(arr.indexOf(t),1);t.section=dst;arr.push(t);toast(t.title+' marked watched');
  }
  commit();
}
function woAdd(s,idx){var x=(s.seasons||[])[idx];if(!x||x.same||woIsSelf(s,x))return;var t=woEntry(s,x,idx,'queue');toast(t.title+' added to Plan (#'+woPlanRank(t)+')');commit();}
function itemWatched(s,x){return woWatched(s,x);}
function reqMet(r){var t=find(r.id);if(!t)return false;if(Sec.is(t,'done'))return true;return (t.epWatched||0)>=(r.ep||t.epTotal||1);}
function prereqIssues(s){
  var out=[];
  (s.requires||[]).forEach(function(r){
    if(reqMet(r))return;
    var t=find(r.id), lvl=r.soft?'soft':'must';
    var msg=t?('Watch first: '+t.title+(r.ep&&t.epTotal&&r.ep<t.epTotal?' through ep '+r.ep:'')+'. You\'re at ep '+(t.epWatched||0)+' of '+(t.epTotal||'?')+'.'):('Watch first: '+(r.label||r.id)+' (not on your list).');
    out.push({lvl:lvl,text:msg,why:r.why||'',open:t?t.id:''});
    if(t&&Sec.is(s,'queue')&&Sec.is(t,'queue')){var pl=Sec.items('queue',s.domain);if(pl.indexOf(t)>pl.indexOf(s))out.push({lvl:'must',text:'It\'s ranked above '+t.title+' in your Plan.',why:'',fix:t.id});}
  });
  var list=s.seasons||[]; if(list.length&&isSeries(s)){
    var h=hereInfo(s), pos=-1;
    if(h)pos=(s.epWatched||0)>0?h.i:-1;
    else if(showDone(s)){for(var k=list.length-1;k>=0;k--){if(list[k].t==='tv'&&list[k].e){pos=k;break;}}}
    for(var i=0;i<pos;i++){var x=list[i];
      if(x.t&&x.t!=='tv'&&!x.opt&&!x.noGate&&x.d&&!/announced/i.test(x.d)&&!itemWatched(s,x))
        out.push({lvl:x.gate==='must'?'must':'soft',text:'You\'ve passed '+x.n+' in the watch order but haven\'t marked it watched.',why:x.note||'',tick:i});
    }
  }
  return out;
}
function mustIssues(s){return prereqIssues(s).filter(function(x){return x.lvl==='must';});}
function warnBlock(s){
  var iss=prereqIssues(s); if(!iss.length)return '';
  var must=iss.some(function(x){return x.lvl==='must';});
  return '<div class="warn'+(must?' must':'')+'"><strong>'+(must?'⚠️ Watch order heads-up':'💡 Viewing tip')+'</strong>'+iss.map(function(x){
    return '<p>'+esc(x.text)+(x.why?' <span class="hint">'+esc(x.why)+'</span>':'')+'</p>'+
      (x.open?'<button class="btn small" data-open="'+esc(x.open)+'">Open '+esc(find(x.open).title)+'</button>':'')+
      (x.fix?'<button class="btn small" data-fixorder="'+esc(x.fix)+'">Move it right after '+esc(find(x.fix).title)+'</button>':'')+
      (x.tick!==undefined?'<button class="btn small" data-extra="'+x.tick+'">I\'ve seen it</button>':'');
  }).join('')+'</div>';
}
var warnedOnce={};
function confirmPrereq(s,action){
  var iss=mustIssues(s); if(!iss.length||warnedOnce[s.id+action])return true;
  var btn=lastBtn,key=s.id+action;
  askUI('Heads-up before you '+action+' '+s.title+':\n\n'+iss.map(function(x){return '• '+x.text+(x.why?' '+x.why:'');}).join('\n'),'Continue anyway',function(){warnedOnce[key]=true;if(btn&&document.contains(btn))btn.click();});
  return false;
}
function connectedBlock(s){
  var rows=[];
  (s.requires||[]).forEach(function(r){var t=find(r.id);if(!t)return;var met=reqMet(r);
    rows.push('<li class="'+(met?'ok':'no')+'"><span><span class="hint">'+(r.soft?'Best after':'Watch first')+'</span><br><b>'+esc(t.title)+'</b>'+(r.ep&&t.epTotal&&r.ep<t.epTotal?' through ep '+r.ep:'')+'<br><span class="hint">'+(met?'✓ Done':'You\'re at ep '+(t.epWatched||0)+' of '+(t.epTotal||'?'))+'</span></span><button class="btn small" data-open="'+esc(t.id)+'">Open</button></li>');});
  (s.seasons||[]).forEach(function(x){if(!x.same||x.same===s.id)return;var t=find(x.same);if(!t)return;var w=itemWatched(s,x);
    rows.push('<li class="'+(w?'ok':'')+'"><span><span class="hint">Part of this watch order</span><br><b>'+esc(t.title)+'</b><br><span class="hint">'+(w?'✓ Watched':'Not watched yet · in '+secLabel(t.section))+'</span></span><button class="btn small" data-open="'+esc(t.id)+'">Open</button></li>');});
  state.shows.forEach(function(o){if(o===s)return;(o.requires||[]).forEach(function(r){if(r.id!==s.id)return;
    if((s.seasons||[]).some(function(x){return x.same===o.id;}))return;
    rows.push('<li class="'+(showDone(o)?'ok':'')+'"><span><span class="hint">Continues in</span><br><b>'+esc(o.title)+'</b><br><span class="hint">'+(showDone(o)?'✓ Watched':'In '+secLabel(o.section))+'</span></span><button class="btn small" data-open="'+esc(o.id)+'">Open</button></li>');});});
  return rows.length?'<div class="sec"><h3>Connected</h3><ul class="conn">'+rows.join('')+'</ul></div>':'';
}
function canDone(s){return Sec.is(s,'active')||Sec.is(s,'queue');}
function doneDest(s){return Domain.of(s).doneSection(s);}
function markDone(s,quiet){
  if(!confirmPrereq(s,'mark done'))return;
  var dest=doneDest(s), u=quiet?null:Undo.snap(s,'done');
  if(s.kind==='Movie'){s.epTotal=1;s.epWatched=1;} else if(s.epTotal)s.epWatched=s.epTotal;
  var arr=state.shows; arr.splice(arr.indexOf(s),1); s.section=dest; arr.push(s);
  Rewatch.finished(s);
  if(!quiet)tab=dest;
  var why=Sec.idIs(dest,'upcoming',s.domain)?((s.status&&s.status!=='Not set')?s.status:'More is expected'):((s.status&&s.status!=='Not set'&&s.statusType!=='tba')?s.status:'Nothing more announced');
  var msg='Moved to '+secLabel(dest,s)+' — '+why;
  // Render first, so the Undo toast lands in the page (or the reopened sheet) that stays on screen.
  if(u){commit();Undo.offer(u,msg);}else{toast(msg,4200);commit(true);}
  return dest;
}
