// Section roles. Config gives every section a role (queue, active, upcoming, done); code asks for roles and never names section ids.
//   queue: the ordered list of things to watch next. active: being watched now.
//   upcoming: finished so far, more is coming. done: finished.
// A domain may lack a role (movies have no active section), so id() can return ''.
var Sec={
  list:function(dm){return DOM(dm||mode).sections||[];},
  id:function(role,dm){var l=Sec.list(dm);for(var i=0;i<l.length;i++){if(l[i].role===role)return l[i].id;}return '';},
  roleOf:function(sectionId,dm){var l=Sec.list(dm);for(var i=0;i<l.length;i++){if(l[i].id===sectionId)return l[i].role;}return '';},
  is:function(s,role){return !!s&&Sec.roleOf(s.section,s.domain)===role;},
  idIs:function(sectionId,role,dm){return Sec.roleOf(sectionId,dm)===role;},
  has:function(role,dm){return !!Sec.id(role,dm);},
  items:function(role,dm){var id=Sec.id(role,dm);return id?bySection(id,dm):[];},
  home:function(){return Sec.id('queue')||(SECTIONS[0]&&SECTIONS[0].id)||'';}
};
