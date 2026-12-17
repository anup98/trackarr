// Domain behaviors. Shared rules live on Domain.base; each domain overrides only what differs.
// A new domain needs no code unless it behaves differently: add it to config/main.domains and it inherits the base.
// Numbers and wording that are configurable (runtimes, sections, services) stay in config, read through this.cfg().
var Domain={
  base:{
    id:'',
    defaultKind:'TV',
    unitLabel:'Episodes watched',
    showTimeSinks:true,
    countsWaiting:true,
    cfg:function(){return DOM(this.id);},
    // Estimated minutes for one episode (or film) of this title.
    episodeMin:function(s){
      var rt=this.cfg().runtime;
      if(isMovieKind(s.kind))return rt.filmMin;
      var g=genresOf(s);
      var short=(rt.shortGenres||[]).length&&g.some(function(x){return rt.shortGenres.indexOf(x)>-1;})&&!g.some(function(x){return (rt.notShortIfGenres||[]).indexOf(x)>-1;});
      return short?rt.shortEpisodeMin:rt.episodeMin;
    },
    // Episodes (or films) actually watched. Plan counts for nothing.
    watchedEps:function(s){
      if(Sec.is(s,'queue'))return 0;
      if(Sec.is(s,'done')||Sec.is(s,'upcoming'))return s.epWatched||s.epTotal||(isMovieKind(s.kind)?1:0);
      return s.epWatched||0;
    },
    runtimeBasis:function(){
      var rt=this.cfg().runtime;
      return rt.shortEpisodeMin?'Episodes count as '+rt.episodeMin+' minutes, or '+rt.shortEpisodeMin+' for '+rt.shortGenres.join(' and ').toLowerCase()+' titles.':'Episodes count as '+rt.episodeMin+' minutes each.';
    },
    // Which role a title moves to when you finish it: upcoming if more is coming, otherwise done.
    doneRole:function(s){
      var st=s.statusType;
      if(st==='confirmed'||st==='airing')return 'upcoming';
      if(st==='ended')return 'done';
      if(s.finale===true)return 'done';
      if(s.finale===false)return 'upcoming';
      return /present/i.test(s.years||'')?'upcoming':'done';
    },
    doneSection:function(s){return Sec.id(this.doneRole(s),s.domain);},
    // Which domain a newly added title of this kind belongs to.
    domainFor:function(kind){return isMovieKind(kind)?'movie':'tv';},
    normalizeKind:function(kind){return this.defaultKind;}
  },
  cache:{},
  define:function(id,overrides){
    var o=Object.create(Domain.base); o.id=id;
    Object.keys(overrides||{}).forEach(function(k){o[k]=overrides[k];});
    Domain.cache[id]=o; return o;
  },
  // Accepts a domain id or a show.
  of:function(x){var id=typeof x==='string'?x:x.domain;return Domain.cache[id]||Domain.define(id,{});}
};
Domain.define('tv',{});
Domain.define('anime',{
  domainFor:function(){return 'anime';},
  normalizeKind:function(kind){return ['TV','Movie','Films'].indexOf(kind)>-1?kind:'TV';}
});
Domain.define('movie',{
  defaultKind:'Movie',
  unitLabel:'Films watched',
  showTimeSinks:false,
  countsWaiting:false,
  episodeMin:function(){return this.cfg().runtime.filmMin;},
  // Waiting means not released yet, so nothing there is watched.
  watchedEps:function(s){return Sec.is(s,'upcoming')?0:Domain.base.watchedEps.call(this,s);},
  runtimeBasis:function(){return 'Films count as '+this.cfg().runtime.filmMin+' minutes each.';},
  doneRole:function(){return 'done';}
});
