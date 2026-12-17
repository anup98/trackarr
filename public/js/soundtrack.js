// Soundtrack link: a Spotify playlist or album for a title, shown in its sheet.
// Only domains with soundtrackFeature in config show it. Wording and the accepted link pattern live in config.ui.soundtrack.
var Soundtrack={
  cfg:function(){return C.ui.soundtrack;},
  on:function(s){return !!DOM(s.domain).soundtrackFeature;},
  valid:function(url){return new RegExp(Soundtrack.cfg().pattern).test(url);},
  sheetHtml:function(s){
    if(!Soundtrack.on(s))return '';
    var c=Soundtrack.cfg();
    return '<div class="sec"><h3>'+esc(c.title)+'</h3>'+
      (s.spotify?'<div class="links"><a class="btn small" href="'+esc(s.spotify)+'" target="_blank" rel="noopener">'+esc(c.openLabel)+' ↗</a></div>':'<p class="hint">'+esc(c.empty)+'</p>')+
      '<label class="f" for="spotify">'+esc(c.inputLabel)+'</label><input type="url" id="spotify" placeholder="'+esc(c.placeholder)+'" value="'+esc(s.spotify||'')+'"></div>';
  },
  onChange:function(e){
    if(!e.target||e.target.id!=='spotify')return;
    var s=openId?find(openId):null; if(!s)return;
    // Spotify's share links carry a ?si= tracking suffix; keep the bare link.
    var v=e.target.value.trim().split('?')[0];
    if(v&&!Soundtrack.valid(v)){toast(Soundtrack.cfg().bad,3500);e.target.value=s.spotify||'';return;}
    if(v)s.spotify=v; else delete s.spotify;
    commit();
    toast(v?Soundtrack.cfg().saved:Soundtrack.cfg().cleared);
  }
};
document.addEventListener('change',Soundtrack.onChange);
