(()=>{
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=u=>{let s='';const a=new Uint8Array(u);for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)};
const unb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const zip=async(d,T)=>new Response(new Blob([d]).stream().pipeThrough(new T('gzip'))).arrayBuffer();
const idb=(mode,fn)=>new Promise((ok,no)=>{const o=indexedDB.open('konti-key',1);o.onupgradeneeded=()=>o.result.createObjectStore('k');o.onerror=no;
  o.onsuccess=()=>{const t=o.result.transaction('k',mode),q=fn(t.objectStore('k'));t.oncomplete=()=>ok(q.result);t.onerror=no}});

/* Riquadro nelle impostazioni */
const card=document.createElement('div');card.className='card';
card.innerHTML='<strong>Sincronizzazione istantanea</strong><p class="muted" id="sStat">Non attiva</p><div id="sForm"></div>';
document.getElementById('settingsView').prepend(card);
const stat=t=>document.getElementById('sStat').textContent=t,box=card.querySelector('#sForm');

let cfg=JSON.parse(localStorage.getItem('k_cfg')||'null'),key,ref,stop,busy=false,again=false,timer;
const origSave=save;
save=async(...a)=>{const r=await origSave(...a);clearTimeout(timer);timer=setTimeout(sync,150);return r};

async function seal(o){const iv=crypto.getRandomValues(new Uint8Array(12));
  return {iv:b64(iv),data:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,await zip(enc.encode(JSON.stringify(o)),CompressionStream)))}}
async function open_(d){return JSON.parse(dec.decode(await zip(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb(d.iv)},key,unb(d.data)),DecompressionStream)))}

async function sync(){
  if(!ref||!key)return; if(busy){again=true;return} busy=true;
  try{const start=JSON.parse(JSON.stringify(state)),base=JSON.parse(localStorage.getItem('k_base')||'null');let result;
    await firebase.firestore().runTransaction(async t=>{const s=await t.get(ref),remote=s.exists?await open_(s.data()):null;
      result=remote?normalize(merge(base,start,remote)):start;
      if(!remote||stable(result)!==stable(normalize(remote)))t.set(ref,await seal(result))});
    localStorage.setItem('k_base',JSON.stringify(result));
    const next=normalize(merge(start,state,result));
    if(stable(next)!==stable(state)){state=next;applyCats();await origSave();render();renderAccent()}
    stat('Sincronizzato alle '+new Date().toLocaleTimeString('it-IT'));
  }catch(e){stat(navigator.onLine?'Errore di sincronizzazione: '+(e.code||e.message):'Offline: sincronizzo appena torna la rete')}
  busy=false;if(again){again=false;sync()}
}
addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});

async function derive(pass,email){const base=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey','deriveBits']);
  const p=s=>({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:enc.encode('konti:'+s+':'+email)});
  return [b64(await crypto.subtle.deriveBits(p('auth'),base,256)),await crypto.subtle.deriveKey(p('enc'),base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])]}

function setup(){box.innerHTML='<p class="muted">Incolla qui il blocco firebaseConfig del tuo progetto.</p><textarea rows="6" style="width:100%"></textarea><button class="smallbtn">Salva configurazione</button>';
  box.querySelector('button').onclick=()=>{const t=box.querySelector('textarea').value,c={};
    for(const k of ['apiKey','authDomain','projectId','appId']){const m=t.match(new RegExp(k+'["\']?\\s*:\\s*["\']([^"\']+)'));if(!m)return stat('Manca '+k);c[k]=m[1]}
    localStorage.setItem('k_cfg',JSON.stringify(c));location.reload()}}

function login(){box.innerHTML='<input type="email" placeholder="Email"><input type="password" placeholder="Password (almeno 12 caratteri)"><button class="smallbtn">Accedi o crea account</button>';
  box.querySelector('button').onclick=async()=>{const [m,p]=box.querySelectorAll('input'),email=m.value.trim().toLowerCase();
    if(p.value.length<12)return stat('Password troppo corta');stat('Accesso in corso…');
    const [secret,k]=await derive(p.value,email),auth=firebase.auth();
    key=k;await idb('readwrite',s=>s.put(k,'key'));localStorage.removeItem('k_base');
    try{await auth.signInWithEmailAndPassword(email,secret)}
    catch(e){try{await auth.createUserWithEmailAndPassword(email,secret)}catch(x){stat(x.code==='auth/email-already-in-use'?'Password errata':'Errore: '+x.code)}}}}

if(!cfg)setup();else{firebase.initializeApp(cfg);
  firebase.auth().onAuthStateChanged(async u=>{if(stop)stop();ref=null;
    if(!u){stat('Non attiva');return login()}
    key=await idb('readonly',s=>s.get('key'));ref=firebase.firestore().doc('users/'+u.uid);
    box.innerHTML='<button class="smallbtn">Esci da '+escapeHtml(u.email)+'</button>';
    box.querySelector('button').onclick=async()=>{localStorage.removeItem('k_base');await idb('readwrite',s=>s.delete('key'));await firebase.auth().signOut()};
    stop=ref.onSnapshot(s=>{if(!s.metadata.hasPendingWrites)sync()},e=>stat('Errore: '+e.code));});}

/* Colori: altre tinte e scelta libera */
ACCENTS.push('#00c853','#00b8d4','#2f6bff','#651fff','#d500f9','#ff4081','#ff1744','#a1887f','#90a4ae','#ffd180');
const oldAccent=renderAccent;
renderAccent=()=>{const a=state.settings.accent;if(/^#[0-9a-f]{6}$/i.test(a||'')&&!ACCENTS.includes(a))ACCENTS.push(a);oldAccent()};
const pick=document.createElement('label');pick.innerHTML='Colore personalizzato <input type="color">';
document.getElementById('accentPick').after(pick);
pick.querySelector('input').onchange=async e=>{state.settings.accent=e.target.value;renderAccent();await save()};
renderAccent();
})();
