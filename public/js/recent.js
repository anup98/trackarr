// Continue Watching: series you are partway through, most recently watched first.
// A title's lastWatched (ISO time) is set whenever its episode count changes.
// How many to show, when a title counts as stale, and the wording live in config.ui.recent.
var Recent={
  cfg:function(){return C.ui.recent;},
  touch:function(s){s.lastWatched=new Date().toISOString();},
  // Whole calendar days since the last episode, in local time, so "yesterday" means yesterday.
  daysAgo:function(s){
    if(!s.lastWatched)return null;
    var a=new Date(s.lastWatched), b=new Date();
    a.setHours(0,0,0,0); b.setHours(0,0,0,0);
    return Math.round((b-a)/864e5);
  },
  isStale:function(s){var d=Recent.daysAgo(s);return d!==null&&isSeries(s)&&inProgress(s)&&d>=Recent.cfg().staleDays;},
  ago:function(s){var d=Recent.daysAgo(s),c=Recent.cfg();return d===0?c.today:(d===1?c.yesterday:tpl(c.daysAgo,{n:d}));},
  items:function(){
    return state.shows.filter(function(s){return inMode(s)&&isSeries(s)&&inProgress(s)&&s.lastWatched;})
      .sort(function(a,b){return b.lastWatched.localeCompare(a.lastWatched);})
      .slice(0,Recent.cfg().count);
  },
  badge:function(s){return Recent.isStale(s)?'<span class="badge b-stale">'+esc(Recent.cfg().staleLabel)+'</span>':'';},
  rowHtml:function(s){
    var main='<span class="main"><span class="title">'+esc(s.title)+'</span><span class="sub"><span>'+esc(Seasons.progress(s))+'</span><span>'+esc(Recent.ago(s))+'</span>'+Recent.badge(s)+'</span>'+
      (s.epTotal?'<span class="prog"><i style="width:'+pct(s)+'%"></i></span>':'')+'</span>';
    var plus=canPlus(s)?'<button class="plus" data-plus="'+esc(s.id)+'" aria-label="Watched next episode of '+esc(s.title)+'">+1</button>':'';
    return '<li class="li'+(Recent.isStale(s)?' stale':'')+'"><button class="row" data-open="'+esc(s.id)+'">'+main+'</button>'+plus+'</li>';
  },
  html:function(){
    var L=Recent.items(); if(!L.length)return '';
    return '<section class="recent" aria-label="'+esc(Recent.cfg().label)+'"><h2 class="rh">'+esc(Recent.cfg().label)+'</h2><ul class="rlist">'+L.map(Recent.rowHtml).join('')+'</ul></section>';
  }
};
