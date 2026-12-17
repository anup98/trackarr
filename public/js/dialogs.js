function openAdd(){
  openId=null; pending=null;
  var opts=SECTIONS.map(function(x){return '<option value="'+x.id+'"'+(x.id===tab?' selected':'')+'>'+esc(x.label)+'</option>';}).join('');
  showDialog('<h2>'+esc(D().addLabel||'Add a show')+'</h2>'+
    '<label class="f" for="a-title">Title</label><input type="text" id="a-title" placeholder="Title">'+
    '<div class="row2"><button class="btn" data-fill="1">Fill in details with Claude</button></div><div id="out"></div>'+
    '<label class="f" for="a-sec">List</label><select id="a-sec">'+opts+'</select>'+
    '<label class="f" for="a-eps">'+esc(D().epsLabel||'Episodes')+'</label><input type="text" id="a-eps" placeholder="'+esc(D().epsPlaceholder||'')+'">'+
    '<label class="f" for="a-where">Where to watch</label><input type="text" id="a-where" placeholder="'+esc(D().wherePlaceholder||'')+'">'+
    '<div class="row2"><button class="btn primary" data-addsave="1">Add show</button></div>');
}
function openPicker(){
  openId=null; mood=null;
  var candidates=Sec.items('queue').length;
  showDialog('<h2>What should I watch?</h2><p class="hint" style="margin-top:0">Picks from your Plan list ('+candidates+' shows).</p>'+
    '<div class="sec"><h3>What are you in the mood for?</h3><div class="moves moods">'+(D().moods||[]).map(function(m){return '<button class="btn" data-mood="'+esc(m)+'" aria-pressed="false">'+esc(m)+'</button>';}).join('')+'</div></div>'+
    '<label class="f" for="p-extra">Anything else? (optional)</label><input type="text" id="p-extra" placeholder="e.g. something I can finish this weekend">'+
    '<div class="row2"><button class="btn primary" data-ask="1">Pick for me</button></div><div id="out"></div>');
}
function openUpdates(){
  openId=null; updates=null;
  var w=Sec.items('upcoming'), c=Sec.items('done');
  showDialog('<h2>Check for updates</h2><p class="hint" style="margin-top:0">Checks the '+w.length+' in Waiting for news, and the '+c.length+' in Complete for any new season, sequel, film or revival that means they belong back in Waiting. This uses Claude\'s built-in knowledge, which can be months behind, so treat anything new as a lead and confirm it in chat for a live web check.</p>'+
    '<div class="row2"><button class="btn primary" data-runupdates="1">Check now</button></div><div id="out"></div>');
}
