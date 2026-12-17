// Rating: the one place that knows how a title is rated. Everything else calls Rating.*.
// The scale (max, step, bands, colors, legacy tier values) lives in config/main.ratings, so changing it never touches other files.
// Old S/A/B/C/D tiers (s.rating 5..1) read as numbers from ratings.legacyTiers until a title is re-rated (s.rate).
var Rating={
  cfg:function(){return C.ratings;},
  legacy:function(n){return Rating.cfg().legacyTiers.filter(function(t){return t.rating===n;})[0];},
  get:function(s){
    if(s.rate!=null)return s.rate||0;
    var t=s.rating?Rating.legacy(s.rating):null;
    return t?t.value:0;
  },
  isRated:function(s){return Rating.get(s)>0;},
  set:function(s,v){s.rate=v;},
  // Tapping the current value clears the rating.
  pick:function(s,v){return Rating.get(s)===v?0:v;},
  nudge:function(s,delta){var c=Rating.cfg();return Math.min(c.max,Math.max(0,Math.round((Rating.get(s)+delta)/c.step)*c.step));},
  bands:function(){return Rating.cfg().bands;},
  bandOf:function(v){var b=Rating.bands();for(var i=0;i<b.length;i++){if(v>=b[i].min)return b[i];}return b[b.length-1];},
  band:function(v){return Rating.bandOf(v).key;},
  color:function(key){return Rating.bands().filter(function(b){return b.key===key;})[0].bg;},
  style:function(v){var b=Rating.bandOf(v);return 'background:'+b.bg+';color:'+b.ink;},
  text:function(v){return v%1?v.toFixed(1):String(v);},
  badge:function(v){return v?'<span class="tier num" style="'+Rating.style(v)+'">'+Rating.text(v)+'</span>':'<span class="tier none">–</span>';},
  compare:function(a,b){return Rating.get(b)-Rating.get(a)||(b.score||0)-(a.score||0)||a.title.localeCompare(b.title);},
  // Controls shown in a title's detail sheet.
  sheetHtml:function(s){
    var c=Rating.cfg(), cur=Rating.get(s), h='';
    h+='<p class="hint" style="margin-top:10px">Your rating, out of '+c.max+'</p><div class="ratebar"><strong class="big" id="ratev">'+(cur?Rating.text(cur):'Not rated')+'</strong><span class="rsteps"><button class="btn small" data-rstep="-'+c.step+'" aria-label="Down '+c.step+'">-'+c.step+'</button><button class="btn small" data-rstep="'+c.step+'" aria-label="Up '+c.step+'">+'+c.step+'</button></span></div><div class="rates">';
    for(var i=1;i<=c.max;i++)h+='<button data-rate="'+i+'" class="ratebtn'+(cur===i?' on':'')+'" style="'+Rating.style(i)+'" aria-pressed="'+(cur===i)+'">'+i+'</button>';
    return h+'</div>';
  },
  // Updates the open sheet in place after a change, without re-rendering it.
  sync:function(v){
    var d=dlg(); if(!d)return;
    var e=d.querySelector('#ratev'); if(e)e.textContent=v?Rating.text(v):'Not rated';
    [].forEach.call(d.querySelectorAll('[data-rate]'),function(b){var on=parseFloat(b.dataset.rate)===v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
  }
};
function rateTo(s,v){var u=Undo.snap(s,'rate');Rating.set(s,v);Rating.sync(v);commitSoon();Undo.offer(u,v?'Rated '+Rating.text(v):'Rating cleared');}
Actions.on('rate',function(s,ds){rateTo(s,Rating.pick(s,parseFloat(ds.rate)));},{show:true});
Actions.on('rstep',function(s,ds){rateTo(s,Rating.nudge(s,parseFloat(ds.rstep)));},{show:true});
