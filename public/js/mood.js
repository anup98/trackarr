// Mood picker in Discover. Each domain's config.moodRules maps a mood to the genres or demographics that fit it,
// and optionally a maximum episode count (for "Something short"). A mood with no rule only steers New picks.
// "On my services" (domains with serviceFeature) keeps titles streaming on a service you have.
var Mood={
  cfg:function(){return C.ui.discMood;},
  rule:function(m){return (D().moodRules||{})[m]||null;},
  match:function(it,m){
    var r=Mood.rule(m); if(!r)return true;
    var tg=discTags(it), g=genresOf(tg);
    var byTag=(r.genres||[]).some(function(x){return g.indexOf(x)>-1;})||(r.demos||[]).indexOf(tg.demo)>-1;
    var short=typeof r.maxEps==='number'&&(isMovieKind(it.kind)||((it.epTotal||0)>0&&it.epTotal<=r.maxEps));
    return byTag||short;
  },
  onMine:function(it){var mine=MINEL();return discWhere(it).where.some(function(w){return mine.indexOf(w)>-1;});},
  keep:function(it){
    if(disc.mood&&!Mood.match(it,disc.mood))return false;
    if(disc.mine&&D().serviceFeature&&!Mood.onMine(it))return false;
    return true;
  },
  // Appended to the New picks prompt so fresh suggestions fit the chosen mood.
  promptHint:function(){return disc.mood?tpl(Mood.cfg().hint,{mood:disc.mood}):'';},
  html:function(){
    var c=Mood.cfg();
    return '<div class="sec moodsec"><h3>'+esc(c.title)+'</h3><div class="moves dchips">'+
      '<button class="btn small" data-dmood="" aria-pressed="'+!disc.mood+'">'+esc(c.anyLabel)+'</button>'+
      (D().moods||[]).map(function(m){return '<button class="btn small" data-dmood="'+esc(m)+'" aria-pressed="'+(disc.mood===m)+'">'+esc(m)+'</button>';}).join('')+
      (D().serviceFeature?'<button class="btn small" data-dmine="1" aria-pressed="'+!!disc.mine+'">'+esc(c.mineLabel)+'</button>':'')+
      '</div>'+(disc.mood&&!Mood.rule(disc.mood)?'<p class="hint">'+esc(tpl(c.noRule,{mood:disc.mood}))+'</p>':'')+'</div>';
  },
  sync:function(){
    var box=dlg().querySelector('.moodsec'); if(box)box.outerHTML=Mood.html();
    var st=dlg().querySelector('.sheet'), y=st?st.scrollTop:0; renderDiscList(); if(st)st.scrollTop=y;
  }
};
Actions.on('dmood',function(s,ds){disc.mood=ds.dmood||'';Mood.sync();});
Actions.on('dmine',function(){disc.mine=!disc.mine;Mood.sync();});
