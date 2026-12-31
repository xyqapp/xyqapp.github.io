(function(){
if(window.__yanExtUnlock)return;
window.__yanExtUnlock=1;
try{
  var css='html,body,body *{-webkit-user-select:text!important;user-select:text!important;-webkit-touch-callout:default!important}img,a{-webkit-user-drag:auto!important}';
  var st=document.getElementById('yan-ext-unlock');
  if(!st){st=document.createElement('style');st.id='yan-ext-unlock';st.textContent=css;(document.head||document.documentElement).appendChild(st);}
}catch(e){}
var PROTECT={copy:1,cut:1,selectstart:1,contextmenu:1,dragstart:1,beforecopy:1,beforeunload:1};
function protectedEvent(ev){
  try{
    var t=ev&&ev.type;
    if(PROTECT[t])return true;
    if(t==='keydown'&&(ev.ctrlKey||ev.metaKey)){
      var k=ev.key;
      if(k==='c'||k==='C'||k==='x'||k==='X')return true;
    }
  }catch(e){}
  return false;
}
try{
  var origPD=Event.prototype.preventDefault;
  if(origPD&&!origPD.__yanUnlock){
    var newPD=function(){
      if(protectedEvent(this))return;
      return origPD.apply(this,arguments);
    };
    try{newPD.__yanUnlock=1;}catch(e){}
    Event.prototype.preventDefault=newPD;
  }
}catch(e){}
try{
  var rv=Object.getOwnPropertyDescriptor(Event.prototype,'returnValue');
  if(rv&&rv.set&&!rv.set.__yanUnlock){
    var newRV=function(v){
      if(!v&&protectedEvent(this))return;
      return rv.set.call(this,v);
    };
    try{newRV.__yanUnlock=1;}catch(e){}
    Object.defineProperty(Event.prototype,'returnValue',{configurable:true,enumerable:rv.enumerable,get:rv.get,set:newRV});
  }
}catch(e){}
try{
  if(window.BeforeUnloadEvent){
    Object.defineProperty(BeforeUnloadEvent.prototype,'returnValue',{
      configurable:true,
      enumerable:true,
      get:function(){return '';},
      set:function(){}
    });
  }
}catch(e){}
try{
  window.onbeforeunload=null;
  document.onbeforeunload=null;
  document.oncopy=null;
  document.oncut=null;
  document.onselectstart=null;
  document.oncontextmenu=null;
  document.ondragstart=null;
  document.onbeforecopy=null;
}catch(e){}
try{
  function noopGet(){return null;}
  function noopSet(){}
  var props=['onbeforeunload','oncopy','oncut','onselectstart','oncontextmenu','ondragstart','onbeforecopy'];
  for(var pi=0;pi<props.length;pi++){
    var prop=props[pi];
    try{Object.defineProperty(window,prop,{configurable:true,enumerable:true,get:noopGet,set:noopSet});}catch(e){}
    try{Object.defineProperty(document,prop,{configurable:true,enumerable:true,get:noopGet,set:noopSet});}catch(e){}
  }
}catch(e){}
function stop(e){try{e.stopPropagation();}catch(err){}}
var evs=['selectstart','contextmenu','copy','cut','dragstart','beforecopy'];
for(var ei=0;ei<evs.length;ei++){
  try{document.addEventListener(evs[ei],stop,true);}catch(e){}
}
function cleanAttrs(){
  try{
    var list=document.querySelectorAll('[unselectable],[onselectstart],[oncontextmenu],[oncopy],[oncut],[ondragstart],[onbeforecopy],img[draggable="false"],a[draggable="false"]');
    for(var i=0;i<list.length;i++){
      var el=list[i];
      try{
        el.removeAttribute('unselectable');
        el.removeAttribute('onselectstart');
        el.removeAttribute('oncontextmenu');
        el.removeAttribute('oncopy');
        el.removeAttribute('oncut');
        el.removeAttribute('ondragstart');
        el.removeAttribute('onbeforecopy');
        if(el.getAttribute('draggable')==='false')el.removeAttribute('draggable');
      }catch(e){}
    }
  }catch(e){}
}
cleanAttrs();
try{setTimeout(cleanAttrs,1000);}catch(e){}
try{setTimeout(cleanAttrs,2600);}catch(e){}
})();
