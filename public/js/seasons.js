// Season and episode position for a series.
// The episode counter (epWatched) stays the single source of truth. Seasons come from the title's watch order (s.seasons):
// only entries with t==='tv' and an episode count (e) take part, in the order listed. Wording lives in config.ui.seasonLabel.
var Seasons={
  cfg:function(){return C.ui.seasonLabel;},
  // TV seasons with an episode count. start = episodes before the season, end = episodes through it.
  // Both stop at the title's episode total, so a season past the total is left out.
  list:function(s){
    var out=[], cum=0, cap=(s&&s.epTotal)?s.epTotal:Infinity;
    ((s&&s.seasons)||[]).forEach(function(x,i){
      if(x.t!=='tv'||!x.e)return;
      if(cum<cap)out.push({i:i,name:x.n,eps:x.e,start:cum,end:Math.min(cum+x.e,cap)});
      cum+=x.e;
    });
    return out;
  },
  // The season at index i of the title's season list, or null if it is not a counted season.
  entry:function(s,i){return Seasons.list(s).filter(function(n){return n.i===i;})[0]||null;},
  // The season that holds episode number ep, counted across the whole show (1 is the first episode).
  holding:function(s,ep){return Seasons.list(s).filter(function(n){return ep>n.start&&ep<=n.end;})[0]||null;},
  // "S2" for names like "Season 2" or "Series 2". Any other name is shown as it is.
  short:function(n){
    var c=Seasons.cfg(), m=String(n.name).match(new RegExp(c.pattern,'i'));
    return m?tpl(c.short,{n:m[1]}):n.name;
  },
  // "S2 E17" for episode number ep, or '' when no season holds it.
  label:function(s,ep){
    var n=Seasons.holding(s,ep); if(!n)return '';
    return tpl(Seasons.cfg().episode,{season:Seasons.short(n),ep:ep-n.start});
  },
  // "S2 E17 · ep 41 of 192". Titles with no season list show "ep 41 of 192".
  progress:function(s){
    var w=s.epWatched||0, lab=w?Seasons.label(s,w):'';
    return (lab?lab+' · ':'')+'ep '+w+(s.epTotal?' of '+s.epTotal:'');
  },
  // The line above the episode stepper: where you are and what plays next. '' when the title has no season list.
  stepper:function(s){
    if(!Seasons.list(s).length)return '';
    var c=Seasons.cfg(), w=s.epWatched||0, cur=w?Seasons.label(s,w):c.notStarted;
    var nx=(!s.epTotal||w<s.epTotal)?Seasons.label(s,w+1):'';
    return cur+(nx?' · '+tpl(c.next,{episode:nx}):'');
  }
};
// Tapping a season's tick marks all of it watched: the counter jumps to the season's last episode.
// Tapping a watched season takes the counter back to where that season began.
// Seasons skipped on the way forward, or watched seasons dropped on the way back, are named in a confirmation first.
function seasonTick(s,i){
  var n=Seasons.entry(s,i); if(!n)return;
  var c=Seasons.cfg(), from=s.epWatched||0, back=from>=n.end, to=back?n.start:n.end;
  if(!back&&!confirmPrereq(s,'continue'))return;
  var names=function(list){return list.map(Seasons.short).join(', ');};
  var skipped=back?[]:Seasons.list(s).filter(function(x){return x.end<=n.start&&from<x.end;});
  var dropped=back?Seasons.list(s).filter(function(x){return x.start>=n.end&&from>x.start;}):[];
  var go=function(){
    var u=Undo.snap(s,'ep'); setEp(s,to);
    Undo.offer(u,tpl(back?c.back:c.through,{progress:Seasons.progress(s)}));
  };
  if(skipped.length)askUI(tpl(c.skipAsk,{season:Seasons.short(n),skipped:names(skipped),from:from,to:to}),c.yes,go);
  else if(dropped.length)askUI(tpl(c.dropAsk,{season:Seasons.short(n),dropped:names(dropped),from:from,to:to}),c.yes,go);
  else go();
}
