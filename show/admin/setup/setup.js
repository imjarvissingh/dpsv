(function(){"use strict";var q=new URLSearchParams(location.hash.slice(1)),token=q.get("invite");if(!/^[a-f0-9]{64}$/.test(token||""))return;
history.replaceState(null,"",location.pathname);
var $=function(id){return document.getElementById(id);},f=$("staff-setup"),b=$("set-password"),p=$("new-pass"),c=$("repeat-pass"),m=$("setup-status");
f.hidden=false;$("setup-unavailable").hidden=true;
f.onsubmit=async function(e){e.preventDefault();if(b.disabled)return;
 if(p.value!==c.value){m.textContent="The two passwords don’t match.";c.focus();return;}
 b.disabled=true;m.textContent="Setting up your account…";
 try{
  var r=await fetch("https://ejyqbuvibmqvtcuabcoy.supabase.co/functions/v1/annual-show-staff-setup",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",credentials:"omit",body:JSON.stringify({token:token,password:p.value})});var j=await r.json();
  if(!r.ok||!j.success){m.textContent=j.error||"Setup could not finish. Contact DPS IT.";return;}
  token=null;f.reset();f.hidden=true;var done=$("setup-unavailable");done.replaceChildren();var t=document.createElement("h1");t.textContent="Password set";var msg=document.createElement("p");msg.textContent="Your username is admin. DPS IT will share the dashboard link when booking is ready.";done.append(t,msg);done.hidden=false;done.setAttribute("role","status");
 }catch{m.textContent="Could not reach the setup service. Please try again."; }finally{b.disabled=false;}
};
}());