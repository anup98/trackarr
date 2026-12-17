// Rewatch tracking. s.rewatches counts full extra watches; s.finishedOn ("YYYY-MM-DD") is the last time you finished it,
// set by Mark as done and by logging a rewatch. Wording lives in config.ui.rewatch.
var Rewatch={
  cfg:function(){return C.ui.rewatch;},
  count:function(s){return s.rewatches||0;},
  // Times through the whole thing, counting the first watch. Stats uses this to scale time watched.
  passes:function(s){return 1+Rewatch.count(s);},
  finished:function(s){s.finishedOn=today();},
  canLog:function(s){return Sec.is(s,'done')||Sec.is(s,'upcoming');},
  sheetHtml:function(s){
    if(!Rewatch.canLog(s))return '';
    var c=Rewatch.cfg(), n=Rewatch.count(s);
    return '<div class="sec"><h3>'+esc(c.title)+'</h3>'+
      '<div class="rwrow"><strong class="rwcount">'+esc(n?tpl(n===1?c.once:c.many,{n:n}):c.none)+'</strong>'+
      (n?'<button class="btn small" data-rewatch="-1" aria-label="'+esc(c.lessLabel)+'">−1</button>':'')+'</div>'+
      '<div class="row2"><button class="btn primary" data-rewatch="1">'+esc(c.addLabel)+'</button></div>'+
      (s.finishedOn?'<p class="hint">'+esc(tpl(c.lastFinished,{date:fmtDate(s.finishedOn)}))+'</p>':'')+'</div>';
  }
};
Actions.on('rewatch',function(s,ds){
  var d=parseInt(ds.rewatch,10), u=Undo.snap(s,'rewatch');
  s.rewatches=Math.max(0,Rewatch.count(s)+d);
  if(!s.rewatches)delete s.rewatches;
  if(d>0)Rewatch.finished(s);
  commit();
  Undo.offer(u,d>0?tpl(Rewatch.cfg().logged,{title:s.title}):Rewatch.cfg().removed);
},{show:true});
