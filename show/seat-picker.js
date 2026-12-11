/* Annual Show numbered seats. Inventory is authoritative; never the demo. */
(function () {
"use strict";
window.mountShowSeatPicker=function (root, load, tierNow, quantityNow, saved, changed) {
 var rows=[],selected=saved.slice(),index={},loaded=false,generation=0;
 function node(t,s,parent,cls){var el=document.createElement(t);if(s)el.textContent=s;if(cls)el.className=cls;parent.appendChild(el);return el;}
 function button(t,parent,fn){var el=node("button",t,parent,"btn btn-ghost btn-sm");el.type="button";el.onclick=fn;return el;}
 var title=node("h3","Choose numbered seats",root);title.id="seat-pick-title";
 var availability=node("p","Choose a ticket tier to see available seats.",root,"hint");availability.setAttribute("role","status");
 var controls=node("div","",root,"seat-controls");
 var label=node("label","Row ",controls);label.htmlFor="show-seat-row";
 var rowSelect=node("select","",controls);rowSelect.id="show-seat-row";rowSelect.onchange=jump;
 var together=button("Find seats together",controls,findTogether);
 var refresh=button("Refresh",controls,reload);
 node("p","Stage is above the rows. Swipe across a row to see both sides of the aisle. Grey seats are unavailable.",root,"hint");
 var screen=node("div","STAGE",root,"seat-stage");
 var viewport=node("div","",root,"seat-viewport");viewport.tabIndex=0;viewport.setAttribute("role","region");viewport.setAttribute("aria-label","Seat blocks");
 var summary=node("p","",root,"seat-summary");summary.setAttribute("aria-live","polite");
 function eligible(){return rows.filter(function(s){return s.tier===tierNow();});}
 function update(msg){summary.textContent=(msg?msg+" ":"")+(selected.length?"Selected: "+selected.join(", ")+".":"No seats selected.");changed(selected.slice());}
 function jump(){var row=viewport.querySelector("[data-seat-row=\""+rowSelect.value+"\"]");if(row){viewport.scrollTop=row.offsetTop-viewport.offsetTop;viewport.scrollLeft=Math.max(0,(viewport.scrollWidth-viewport.clientWidth)/2);}}
 function draw() {
  viewport.replaceChildren();
  var row=eligible();
  var num=null,section,blocks,last;
  row.forEach(function(s){
   if(last!==s.row_label){last=s.row_label;num=null;blocks=node("div","",viewport,"seat-blocks");blocks.dataset.seatRow=last;node("strong",last,blocks,"seat-row-label");}
   if(num!==s.block_no){num=s.block_no;section=node("div","",blocks,"seat-block");section.setAttribute("aria-label","Seat block "+num);}
   var b=node("button",String(s.seat_number),section,"show-numbered-seat");b.type="button";
   b.disabled=s.state!=="available";b.setAttribute("aria-label","Seat "+s.code+(b.disabled?", unavailable":""));
   b.setAttribute("aria-pressed",String(selected.includes(s.code)));b.onclick=function(){
    var i=selected.indexOf(s.code);
    if(i>=0)selected.splice(i,1); else if(selected.length<quantityNow())selected.push(s.code);else {update("Remove a seat first or increase your quantity.");return;}
    b.setAttribute("aria-pressed",String(selected.includes(s.code)));update();
   };
  });
 }
 function selectOptions(){
  var old=rowSelect.value,list=eligible(), opts=[];
  list.forEach(function(s){if(!opts.includes(s.row_label))opts.push(s.row_label);});
  rowSelect.replaceChildren();opts.forEach(function(s){rowSelect.add(new Option(s,s));});if(opts.includes(old))rowSelect.value=old;
  rowSelect.disabled=!opts.length;together.disabled=!opts.length;viewport.hidden=!opts.length;screen.hidden=!opts.length;draw();jump();
 }
 function sync(){
  selected=selected.filter(function(k){return !loaded||(index[k]&&index[k].state==="available"&&index[k].tier===tierNow());}).slice(0,quantityNow());
  selectOptions();update();
 }
 function reload(){
  var g=++generation; refresh.disabled=true;availability.textContent="Checking seat availability…";
  return load().then(function(data){
   if(g!==generation)return;
   if(!Array.isArray(data)||!data.length)throw Error("no inventory");
   rows=data;index=Object.fromEntries(data.map(function(s){return [s.code,s];}));loaded=true;
   availability.textContent="Pick your seats, or find a group in one step.";sync();
  }).catch(function(){if(g!==generation)return;rows=[];index={};loaded=false;selectOptions();availability.textContent="Seats didn’t load. Tap Refresh to try again.";}).finally(function(){if(g===generation)refresh.disabled=false;});
 }
 function findTogether(){
  var n=quantityNow(),list=eligible(),groups=[];
  for(var i=0;i+n<=list.length;i++){
   var group=list.slice(i,i+n),first=group[0];
   if(group.every(function(s,j){return s.state==="available"&&s.row_label===first.row_label&&s.block_no===first.block_no&&s.seat_number===first.seat_number-j;}))groups.push(group);
  }
  function centre(g){return Math.abs(g.reduce(function(v,s){return v+s.seat_number;},0)/g.length-20.5);}
  groups.sort(function(a,b){return a[0].row_order-b[0].row_order||centre(a)-centre(b);});
  if(groups.length){selected=groups[0].map(function(s){return s.code;});rowSelect.value=groups[0][0].row_label;draw();jump();update("Found "+n+" together.");return;}
  update("No block has "+n+" available seats together in this tier.");
 }
 function valid(){return loaded&&selected.length===quantityNow()&&selected.every(function(k){return index[k]&&index[k].state==="available"&&index[k].tier===tierNow();});}
 return {sync:sync,reload:reload,valid:valid,clear:function(){selected=[];sync();}};
};
}());