// Tab and status model. Every tab, merge, status label, filter chip and size limit comes from config.ui.
// View tabs (not backed by a data section) register a renderer here.
var Tabs={
  views:{},
  view:function(id,def){Tabs.views[id]=def;},
  isView:function(id){return !!Tabs.views[id];},
  hasSection:function(id){return SECTIONS.some(function(x){return x.id===id;});},
  // Sections folded into another tab's list (display only, data sections are untouched).
  absorbed:function(id){
    var out=[];
    C.ui.tabMerges.forEach(function(m){if(m.into===id&&Tabs.hasSection(id))m.from.forEach(function(f){if(Tabs.hasSection(f))out.push(f);});});
    return out;
  },
  mergeMode:function(id){var m=C.ui.tabMerges.filter(function(x){return x.into===id;})[0];return m?m.mode:'';},
  hidden:function(id){
    return C.ui.tabMerges.some(function(m){return m.from.indexOf(id)>-1&&Tabs.hasSection(m.into)&&Tabs.absorbed(m.into).indexOf(id)>-1;});
  },
  label:function(sec){
    var m=C.ui.tabMerges.filter(function(x){return x.into===sec.id&&Tabs.absorbed(sec.id).length;})[0];
    return m?m.label:sec.label;
  },
  // Status labels, e.g. confirmed -> Confirmed. Undefined for an unknown key.
  status:function(k){return C.ui.statuses[k];},
  statusBadge:function(s){
    var k=C.ui.sectionStatus[s.section]||s.statusType, l=Tabs.status(k);
    return l?'<span class="badge b-'+esc(k)+'">'+esc(l)+'</span>':'';
  },
  // statusBadgeTabs maps tab id to 'all' rows or 'absorbed' (only rows from merged-in sections).
  showsBadge:function(tabId,s){var r=C.ui.statusBadgeTabs[tabId];return r==='all'||(r==='absorbed'&&s.section!==tabId);},
  color:function(secId){return C.ui.sectionColors[secId]||'var(--muted)';},
  // Status filter chips on one tab. Options are matched in order; the fallback option catches the rest.
  filter:function(){return C.ui.statusFilter;},
  filterActive:function(tabId){var f=C.ui.statusFilter;return f.tab===tabId&&Tabs.absorbed(tabId).length>0;},
  filterKey:function(s){
    var opts=C.ui.statusFilter.options, fb=null;
    for(var i=0;i<opts.length;i++){
      var o=opts[i];
      if(o.fallback){fb=o;continue;}
      if((o.section&&s.section===o.section)||(o.statusTypes&&o.statusTypes.indexOf(s.statusType)>-1))return o.id;
    }
    return fb?fb.id:'';
  },
  filterLabel:function(id){var o=C.ui.statusFilter.options.filter(function(x){return x.id===id;})[0];return o?o.label:id;},
  longTab:function(){return C.ui.longList.tab;},
  collapseAt:function(){return C.ui.longList.collapseAt;},
  legendShown:function(tabId,items){
    var l=C.ui.statusLegend;
    return tabId===l.section||(tabId===C.ui.statusFilter.tab&&items.some(function(s){return s.section===l.section;}));
  }
};
