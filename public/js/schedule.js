// Release radar and airing schedule.
// A title can carry nextDate ("2027", "2027-01" or "2027-01-15"): when its next season, film or part comes out.
// A title airing weekly can carry airDay (0 Sunday .. 6 Saturday) and airEnd ("YYYY-MM-DD", last episode).
// Window, labels and day names live in config.ui.schedule.
var Sched={
  cfg:function(){return C.ui.schedule;},
  DATE_RE:/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/,
  midnight:function(d){var x=new Date(d);x.setHours(0,0,0,0);return x;},
  // {start: Date at local midnight, prec: 'day' | 'month' | 'year'}, or null for a missing or malformed date.
  parse:function(v){
    var m=Sched.DATE_RE.exec(String(v||'')); if(!m)return null;
    var y=+m[1], mo=m[2]?+m[2]-1:0, d=m[3]?+m[3]:1;
    if(mo>11||d>31)return null;
    return {start:new Date(y,mo,d),prec:m[3]?'day':(m[2]?'month':'year')};
  },
  daysTo:function(date){return Math.round((Sched.midnight(date)-Sched.midnight(new Date()))/864e5);},
  dateText:function(p){
    if(p.prec==='year')return String(p.start.getFullYear());
    if(p.prec==='month')return p.start.toLocaleDateString(undefined,{month:'short',year:'numeric'});
    return p.start.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
  },
  // "in 57 days", "Today", "Out now", or the plain date when only the month or year is known.
  when:function(p){
    var c=Sched.cfg();
    if(p.prec!=='day')return Sched.dateText(p);
    var n=Sched.daysTo(p.start);
    return n>1?tpl(c.inDays,{n:n}):(n===1?c.tomorrow:(n===0?c.today:c.out));
  },
  isOut:function(s){var p=Sched.parse(s.nextDate);return !!p&&p.prec==='day'&&Sched.daysTo(p.start)<0;},
  // Airs this week if it has a weekday and its last episode hasn't passed.
  isAiring:function(s){
    if(typeof s.airDay!=='number'||Sec.is(s,'done'))return false;
    var end=Sched.parse(s.airEnd); return !end||Sched.daysTo(end.start)>=0;
  },
  daysToAir:function(s){return (s.airDay-new Date().getDay()+7)%7;},
  rowBadge:function(s){
    var p=Sched.parse(s.nextDate), c=Sched.cfg();
    if(p&&!Sec.is(s,'done'))return '<span class="badge b-date'+(Sched.isOut(s)?' out':'')+'" title="'+esc(Sched.dateText(p))+'">'+esc(Sched.when(p))+'</span>';
    if(Sched.isAiring(s))return '<span class="badge b-air">'+esc(Sched.daysToAir(s)===0?c.newToday:c.days[s.airDay])+'</span>';
    return '';
  },
  // Dated releases starting within the window, plus anything out in the last week so you notice it.
  upcoming:function(){
    var w=Sched.cfg().windowDays;
    return state.shows.filter(inMode).map(function(s){return {s:s,p:Sched.parse(s.nextDate)};})
      .filter(function(x){
        if(!x.p||Sec.is(x.s,'done'))return false;
        // A year alone ("2027") could mean any month, so it only counts once that year has started.
        if(x.p.prec==='year')return x.p.start.getFullYear()<=new Date().getFullYear();
        var n=Sched.daysTo(x.p.start);return n<=w&&(x.p.prec!=='day'||n>=-7);})
      .sort(function(a,b){return a.p.start-b.p.start;});
  },
  airing:function(){
    return state.shows.filter(function(s){return inMode(s)&&Sched.isAiring(s);})
      .sort(function(a,b){return Sched.daysToAir(a)-Sched.daysToAir(b)||a.title.localeCompare(b.title);});
  },
  html:function(){
    var c=Sched.cfg(), air=Sched.airing(), up=Sched.upcoming(); if(!air.length&&!up.length)return '';
    var li=function(s,right,hot){return '<li><button class="srow" data-open="'+esc(s.id)+'"><span class="stitle">'+esc(s.title)+(s.nextLabel?'<small>'+esc(s.nextLabel)+'</small>':'')+'</span><span class="swhen'+(hot?' hot':'')+'">'+esc(right)+'</span></button></li>';};
    var h='<section class="sched" aria-label="'+esc(c.label)+'"><h2 class="rh">'+esc(c.label)+'</h2><ul class="slist">';
    air.forEach(function(s){var n=Sched.daysToAir(s);h+=li(s,n===0?c.newToday:tpl(c.weekly,{day:c.days[s.airDay]}),n===0);});
    up.forEach(function(x){h+=li(x.s,Sched.when(x.p)+(x.p.prec==='day'?' · '+Sched.dateText(x.p):''),x.p.prec==='day'&&Sched.daysTo(x.p.start)<=0);});
    return h+'</ul></section>';
  },
  sheetHtml:function(s){
    if(Sec.is(s,'done'))return '';
    var c=Sched.cfg();
    var days='<option value="">'+esc(c.notWeekly)+'</option>'+c.days.map(function(d,i){return '<option value="'+i+'"'+(s.airDay===i?' selected':'')+'>'+esc(c.dayNames[i])+'</option>';}).join('');
    return '<div class="sec"><h3>'+esc(c.sheetTitle)+'</h3>'+
      '<label class="f" for="nextdate">'+esc(c.nextLabelText)+'</label><div class="row2"><input type="text" id="nextdate" inputmode="numeric" placeholder="'+esc(c.nextPlaceholder)+'" value="'+esc(s.nextDate||'')+'" style="max-width:220px">'+
      (s.nextDate&&Sched.parse(s.nextDate)?'<span class="hint">'+esc(Sched.when(Sched.parse(s.nextDate)))+'</span>':'')+'</div>'+
      '<label class="f" for="airday">'+esc(c.airLabelText)+'</label><div class="row2"><select id="airday" class="gsel">'+days+'</select>'+
      '<input type="text" id="airend" placeholder="'+esc(c.endPlaceholder)+'" aria-label="'+esc(c.endPlaceholder)+'" value="'+esc(s.airEnd||'')+'" style="max-width:220px"></div></div>';
  },
  // Saves a field from the sheet. Blank clears it; a malformed date is rejected with a message, not saved.
  onChange:function(e){
    var id=e.target&&e.target.id; if(id!=='nextdate'&&id!=='airday'&&id!=='airend')return;
    var s=openId?find(openId):null; if(!s)return;
    var v=e.target.value.trim();
    if(id==='airday'){if(v==='')delete s.airDay;else s.airDay=parseInt(v,10);}
    else{
      var key=id==='nextdate'?'nextDate':'airEnd';
      if(v===''){delete s[key];}
      else if(!Sched.parse(v)||(key==='airEnd'&&Sched.parse(v).prec!=='day')){toast(Sched.cfg().badDate,3500);e.target.value=s[key]||'';return;}
      else s[key]=v;
    }
    commitSoon(); toast(Sched.cfg().saved);
  }
};
document.addEventListener('change',Sched.onChange);
