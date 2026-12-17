// Release notes live in config/main.releases, newest first. Add an entry for every new or changed feature.
// Standard shared with the Kitchen. Features only, no under-the-hood entries. Each entry:
//   { id, version "MAJOR.MINOR.PATCH", date "YYYY-MM-DD", title (short feature name), items [plain bullets] }
// Semantic versioning: MAJOR for a big change (a redesign, or anything that changes how existing
// things work), MINOR for a new feature, PATCH for a fix or small tweak. Bumping one resets the ones after it.
// Shown as "version · title" with the date under it. The "new" dot tracks the latest entry's id.
function notesUnseen(){try{return localStorage.getItem('trk-notes')!==C.releases[0].id;}catch(e){return false;}}
function notesHtml(){
  return '<h2>Release notes</h2>'+C.releases.map(function(r){
    return '<div class="rel"><h4>'+esc((r.version?r.version+' · ':'')+r.title)+'</h4><time datetime="'+esc(r.date)+'">'+esc(fmtDate(r.date))+'</time><ul>'+r.items.map(function(i){return '<li>'+esc(i)+'</li>';}).join('')+'</ul></div>';
  }).join('');
}
function openNotes(){
  try{localStorage.setItem('trk-notes',C.releases[0].id);}catch(e){}
  var dot=document.querySelector('[data-notes] .dot'); if(dot)dot.remove();
  showDialog(notesHtml());
}
Actions.on('notes',function(){openNotes();});
