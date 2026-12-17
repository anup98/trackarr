function openServices(){
  openId=null;
  showDialog('<h2>My services</h2><p class="hint" style="margin-top:0">Services you have are highlighted everywhere, and picks favor them.</p><div class="svc">'+
    (D().allServices||[]).map(function(s){var on=MINEL().indexOf(s)>-1;return '<button class="btn svcbtn'+(on?' on':'')+'" data-svc="'+esc(s)+'" aria-pressed="'+on+'">'+(on?'✓ ':'')+esc(s)+'</button>';}).join('')+'</div>');
}
// Partly watched series get "(watched 12 of 24)" after the title, in both list formats. Finished series get no note.
function progressNote(s){
  var w=s.epWatched||0, cl=C.ui.copyList;
  if(!isSeries(s)||w<=0||(s.epTotal&&w>=s.epTotal))return '';
  return ' ('+tpl(s.epTotal?cl.progress:cl.progressNoTotal,{done:w,total:s.epTotal})+')';
}
function listText(withNotes){
  var out=[];
  SECTIONS.forEach(function(sec){
    var items=sorted(sec.id); if(!items.length)return;
    if(out.length)out.push('');
    out.push(sec.head);
    items.forEach(function(s,i){
      var line=(Sec.idIs(sec.id,'queue')?(i+1)+'. ':'')+s.title+progressNote(s);
      if(withNotes){var n=Sec.idIs(sec.id,'upcoming')?s.status:(s.note||'');if(n)line+=' — '+n;}
      out.push(line);
    });
  });
  return out.join('\n').replace(/\n+$/,'');
}
function openCopy(){
  openId=null;
  showDialog('<h2>Copy list</h2><div class="moves seg"><button class="btn" data-fmt="friend" aria-pressed="'+(fmt==='friend')+'">Friend list</button><button class="btn" data-fmt="mine" aria-pressed="'+(fmt==='mine')+'">My list</button></div>'+
    '<p class="hint">'+(fmt==='friend'?'Titles only.':'Titles with short notes.')+'</p>'+
    '<textarea id="copytext" readonly style="min-height:260px;font-size:14px">'+esc(listText(fmt==='mine'))+'</textarea>'+
    '<div class="row2"><button class="btn primary" data-copytext="1">Copy</button></div>');
}
function copyText(){
  var ta=document.getElementById('copytext'); var txt=ta.value;
  var fallback=function(){ta.removeAttribute('readonly');ta.focus();ta.select();var ok=false;try{ok=document.execCommand('copy');}catch(e){}ta.setAttribute('readonly','');toast(ok?'Copied':'Text selected — press and hold to copy');};
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(function(){toast('Copied');},fallback);}else fallback();
}
