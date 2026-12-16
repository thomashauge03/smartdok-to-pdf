/*
 * Melder feil fra nettleseren til adminbordet (siden Feil der). Inline, så
 * den lytter før resten av appen er lastet, også på innloggingen. Hvorfor
 * og hvordan: docs/FEILSPORING.md i hauge-maskin-adminbord.
 */
const SNUTT = `(function(){var U="https://hauge-maskin-adminbord.vercel.app/api/feil",n=0;
function s(m,k,st){if(++n>5||!m)return;try{var b=JSON.stringify({melding:String(m).slice(0,500),kilde:String(k||"").slice(0,300),stakk:String(st||"").slice(0,4000),sti:location.pathname.slice(0,300)});
if(navigator.sendBeacon)navigator.sendBeacon(U,b);else fetch(U,{method:"POST",body:b,keepalive:true,mode:"no-cors"})}catch(e){}}
addEventListener("error",function(e){if(e.message)s(e.message,(e.filename||"")+":"+e.lineno+":"+e.colno,e.error&&e.error.stack)});
addEventListener("unhandledrejection",function(e){var r=e.reason;s(r&&r.message||r,"",r&&r.stack)})})();`

export function Feilmelder() {
  return <script dangerouslySetInnerHTML={{ __html: SNUTT }} />
}
