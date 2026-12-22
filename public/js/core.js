var C=null, DOMS=[], SECTIONS=[];
var mode='', tab='';
function DOM(d){return (C&&C.domains&&C.domains[d])||{};}
function D(){return DOM(mode);}
function isMovieKind(k){return k==='Movie'||k==='Films';}
function inMode(s){return s.domain===mode;}
function secsFor(s){return DOM(s&&s.domain).sections||[];}
function setMode(m){mode=(C&&C.domains[m])?m:(DOMS[0]||'tv');SECTIONS=D().sections||[];
  if(!Tabs.isView(tab)&&!SECTIONS.some(function(x){return x.id===tab;}))tab=Sec.home();
  disc.list='all';disc.genre='';disc.studio='';disc.showDismissed=false;disc.added={};disc.mood='';}
function dubLabel(d){var x=String(d||'').trim(),l=x.toLowerCase();
  if(!x||l==='not set')return 'Sub/dub not listed';
  if(l==='yes'||l==='dub'||l.indexOf('yes')===0)return 'Sub & dub';
  if(l==='no'||l.indexOf('no ')===0||l==='sub')return 'Sub only';
  if(l.indexOf('english original')>-1||l.indexOf('n/a')===0)return 'English original';
  return x;}
function MINEL(){return D().services||[];}
function servicesText(){var mine=MINEL(),all=D().allServices||[],not=all.filter(function(s){return mine.indexOf(s)<0;}).slice(0,4).join(', ');
  return D().serviceFeature&&mine.length?'The user is in the US and subscribes to '+mine.join(', ')+(not?' (not '+not+')':'')+'. ':'The user is in the US and has access to every major streaming service, so availability never rules anything out. ';}
function tpl(s,m){s=String(s||'');Object.keys(m).forEach(function(k){s=s.split('{'+k+'}').join(m[k]);});return s;}
function today(){return new Date().toISOString().slice(0,10);}
var state={shows:[],discover:[]};
var db=null, ready=false, loadErr='', saveTimer=null, ctl=null;
var openId=null, pending=null, updates=null, mood=null, fmt='friend', reorder=false, showAll=false;
var dirty=false, needsRender=false;
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function bySection(id,dm){dm=dm||mode;return state.shows.filter(function(s){return s.section===id&&s.domain===dm;});}
// A tab can list several data sections (config.ui.tabMerges), so ratings and stats cover all of them. Data sections are unchanged.
function tabItems(id){
  var more=Tabs.absorbed(id);
  if(!more.length)return sorted(id);
  // 'stack': absorbed sections first (each sorted), then the tab's own ordered list. 'rating': one list sorted by rating.
  if(Tabs.mergeMode(id)==='stack')return more.reduce(function(a,x){return a.concat(sorted(x));},[]).concat(sorted(id));
  return more.reduce(function(a,x){return a.concat(bySection(x));},bySection(id)).sort(Rating.compare);
}
function sorted(id){
  var items=bySection(id); if(Sec.idIs(id,'queue'))return items;
  return items.slice().sort(Rating.compare);
}
function find(id){for(var i=0;i<state.shows.length;i++){if(state.shows[i].id===id)return state.shows[i];}return null;}
function secLabel(id,s){var L=s?secsFor(s):SECTIONS;for(var i=0;i<L.length;i++){if(L[i].id===id)return L[i].label;}return id;}
function fmtDate(d){try{return new Date(d+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});}catch(e){return d;}}
function pct(s){return s.epTotal?Math.min(100,Math.round(100*(s.epWatched||0)/s.epTotal)):0;}
function isSeries(s){return !isMovieKind(s.kind);}
// In progress: on the Watching list, or a Plan title you have already started.
function inProgress(s){return Sec.is(s,'active')||(Sec.is(s,'queue')&&(s.epWatched||0)>0);}
function showProg(s){return isSeries(s)&&s.epTotal&&inProgress(s);}
// +1 is offered on every series in Watching or Plan, started or not. A series with no known episode total counts up uncapped.
function canPlus(s){return isSeries(s)&&(Sec.is(s,'active')||Sec.is(s,'queue'))&&(!s.epTotal||(s.epWatched||0)<s.epTotal);}
function wins(s){return (s.awards||[]).filter(function(a){return a.w;}).length;}
function dlg(){return document.getElementById('sheet');}
function showDialog2(noanim,inner){showDialog(inner,noanim);}
function sheetOpen(){var d=dlg();return !!(d&&d.open);}
function showDialog(inner,noanim){var d=dlg();d.classList.toggle('noanim',!!noanim);d.innerHTML='<div class="sheet"><div class="grab"></div><button class="close" data-close="1" aria-label="Close">×</button>'+inner+'</div>';var h=d.querySelector('h2');d.setAttribute('aria-label',h?h.textContent:'Details');if(!d.open)d.showModal();document.documentElement.classList.add('lock');}
function scoreTxt(s){return s.score?Number(s.score).toFixed(1):'';}

// Action registry. A module registers the data-* attributes it handles; the click listener asks the registry first.
// Handlers receive (show, dataset, button). With {show:true} the open title is looked up for them, and a click with no open title is ignored.
var Actions={
  _map:{},
  on:function(keys,fn,opts){[].concat(keys).forEach(function(k){Actions._map[k]={fn:fn,needsShow:!!(opts&&opts.show)};});},
  dispatch:function(ds,btn){
    for(var k in ds){
      var a=Actions._map[k]; if(!a)continue;
      var s=null;
      if(a.needsShow){s=openId?find(openId):null;if(!s)return true;}
      a.fn(s,ds,btn);
      return true;
    }
    return false;
  }
};
