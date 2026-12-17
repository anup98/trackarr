var gFilter='', sFilter='';
function genresOf(x){return (x.genres||[]);}
function matchG(x,g){return !g||x.demo===g||genresOf(x).indexOf(g)>-1;}
function tagLine(x){var g=genresOf(x);if(!x.demo&&!g.length)return '';return '<span class="tags">'+(x.demo?'<b>'+esc(x.demo)+'</b>':'')+(x.demo&&g.length?' · ':'')+esc(g.join(', '))+'</span>';}
function genreOptions(items,cur,attr){
  var demos={},gens={};items.forEach(function(x){if(x.demo)demos[x.demo]=1;genresOf(x).forEach(function(g){gens[g]=1;});});
  var o=function(v){return '<option value="'+esc(v)+'"'+(v===cur?' selected':'')+'>'+esc(v)+'</option>';};
  return '<select class="gsel" '+attr+' aria-label="Filter by genre"><option value="">All genres</option><optgroup label="Genre">'+Object.keys(gens).sort().map(o).join('')+'</optgroup>'+(Object.keys(demos).length?'<optgroup label="'+esc(D().demoLabel||'Type')+'">'+Object.keys(demos).sort().map(o).join('')+'</optgroup>':'')+'</select>';
}
Actions.on('sfilter',function(s,ds){sFilter=sFilter===ds.sfilter?'':ds.sfilter;showAll=false;render();});
