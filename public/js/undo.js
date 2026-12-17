// Undo: one step back after a quick action (+1, done, move, rating, remove).
// Before the change, snap() copies the title and the list order. offer() shows a toast with an Undo button
// for config.ui.undo.ms; tapping it puts the title, its place in the list, and the tab you were on back.
var Undo={
  cur:null,
  cfg:function(){return C.ui.undo;},
  // A run of taps on the same title (several +1s, several rating nudges) keeps the first copy,
  // so Undo goes back to before the whole run, not just the last tap.
  snap:function(s,kind){
    var c=Undo.cur;
    if(c&&c.id===s.id&&c.kind===kind&&Date.now()<c.until)return c;
    return {id:s.id,kind:kind,show:JSON.parse(JSON.stringify(s)),order:state.shows.map(function(x){return x.id;}),tab:tab,mode:mode,until:0};
  },
  offer:function(snap,msg){
    var c=Undo.cfg(); snap.until=Date.now()+c.ms; Undo.cur=snap;
    toast(msg,c.ms,{label:c.label,fn:function(){Undo.apply(snap);}});
  },
  apply:function(snap){
    if(Undo.cur!==snap)return;
    Undo.cur=null;
    var s=find(snap.id), copy=JSON.parse(JSON.stringify(snap.show));
    if(s){Object.keys(s).forEach(function(k){delete s[k];});Object.keys(copy).forEach(function(k){s[k]=copy[k];});}
    else state.shows.push(copy);
    // Titles added since the snapshot keep their relative order after the ones it knew about.
    var pos={}; snap.order.forEach(function(id,i){pos[id]=i;});
    var n=snap.order.length;
    state.shows=state.shows.map(function(x,i){return {x:x,k:pos[x.id]!==undefined?pos[x.id]:n+i};})
      .sort(function(a,b){return a.k-b.k;}).map(function(p){return p.x;});
    if(mode!==snap.mode)setMode(snap.mode);
    tab=snap.tab;
    commit();
    toast(Undo.cfg().doneMsg);
  }
};
