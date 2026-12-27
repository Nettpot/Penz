(()=>{
const enc=new TextEncoder(), dec=new TextDecoder();
const b64=u=>{let s='';new Uint8Array(u).forEach(c=>s+=String.fromCharCode(c));return btoa(s)};
const unb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const base=p=>crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveKey','deriveBits']);
const kdf=salt=>({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000});
const key=async(p,salt)=>crypto.subtle.deriveKey(kdf(salt),await base(p),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const pinHash=async(p,salt)=>b64(await crypto.subtle.deriveBits(kdf(salt),await base(p),256));

const ask=t=>new Promise(r=>{const d=document.createElement('dialog');d.innerHTML='<form method="dialog"><p style="white-space:pre-line"></p><input type="password" autocomplete="off"><p><button value="ok">OK</button> <button value="no" formnovalidate>Annulla</button></p></form>';
d.querySelector('p').textContent=t;document.body.appendChild(d);d.onclose=()=>{r(d.returnValue==='ok'?d.querySelector('input').value:null);d.remove()};d.showModal()});
/* Blocco app: PIN 4-12 cifre, impronta, disattivabile */
const bio=window.Capacitor&&Capacitor.isNativePlatform()&&Capacitor.Plugins.NativeBiometric;
const saved=()=>JSON.parse(localStorage.getItem('k_pin')||'null'),off=()=>localStorage.getItem('k_off')==='1';
const match=async p=>{const x=saved();return !!x&&await pinHash(p,unb(x.s))===x.h};
const setPin=async p=>{const s=crypto.getRandomValues(new Uint8Array(16));localStorage.setItem('k_pin',JSON.stringify({s:b64(s),h:await pinHash(p,s)}));localStorage.removeItem('k_off')};
const lock=document.createElement('div');lock.id='lock';lock.hidden=true;
lock.innerHTML='<form><img src="icons/icon-192.png" alt=""><h2>Penz</h2><p></p><input type="password" inputmode="numeric" autocomplete="off" maxlength="12"><button>Sblocca</button><button type="button" id="bioBtn" hidden>Usa l’impronta</button><button type="button" id="skip" hidden>Continua senza PIN</button></form>';
document.body.appendChild(lock);
const [form,msg,input]=['form','p','input'].map(q=>lock.querySelector(q)),bioBtn=lock.querySelector('#bioBtn'),skip=lock.querySelector('#skip');
let fails=0,asking=false,away=0;
const open=()=>{fails=0;lock.hidden=true;document.body.classList.remove('locked')};
const finger=async()=>{if(!bio||asking)return false;asking=true;
  try{await bio.verifyIdentity({title:'Sblocca Penz',negativeButtonText:'Annulla'});return true}catch(e){return false}finally{setTimeout(()=>{asking=false;away=0},500)}};
bioBtn.onclick=async()=>{if(await finger())open()};
skip.onclick=()=>{localStorage.setItem('k_off','1');open();panel()};
const show=()=>{if(off()||asking)return;document.querySelectorAll('dialog[open]').forEach(d=>d.close());lock.hidden=false;document.body.classList.add('locked');input.value='';
  msg.textContent=saved()?'Inserisci il PIN':'Crea un PIN di almeno 4 cifre';skip.hidden=!!saved();
  const f=!!saved()&&!!bio&&localStorage.getItem('k_bio')==='1';bioBtn.hidden=!f;if(f)bioBtn.click()};
form.onsubmit=async e=>{e.preventDefault();const p=input.value;input.value='';
  if(!saved()){if(!/^\d{4,12}$/.test(p))return msg.textContent='Servono almeno 4 cifre';await setPin(p);open();return panel()}
  if(await match(p))return open();
  form.inert=true;msg.textContent='PIN errato, attendi';await new Promise(r=>setTimeout(r,Math.min(30000,1000*2**fails++)));form.inert=false;msg.textContent='Riprova'};
document.addEventListener('visibilitychange',()=>{if(asking)return;if(document.hidden)away=Date.now();else if(away&&Date.now()-away>30000)show()});

const box=document.createElement('div');box.className='card';document.getElementById('settingsView').prepend(box);
const verify=async()=>{if(off()||!saved())return true;const p=await ask('PIN attuale');if(p===null)return false;const ok=await match(p);if(!ok)alert('PIN errato');return ok};
function panel(){const on=!off()&&!!saved(),f=localStorage.getItem('k_bio')==='1';
  box.innerHTML='<strong>Blocco app</strong><p class="muted">'+(on?'PIN attivo':'Nessun blocco')+'</p><button class="smallbtn" data-a="pin">'+(on?'Cambia PIN':'Attiva PIN')+'</button>'+
   (on?' <button class="smallbtn" data-a="off">Disattiva</button>'+(bio?' <button class="smallbtn" data-a="bio">'+(f?'Disattiva':'Attiva')+' impronta</button>':''):'')}
box.onclick=async e=>{const a=e.target.dataset.a;if(!a||!await verify())return;
  if(a==='pin'){const p=await ask('Nuovo PIN (almeno 4 cifre)');if(p===null)return;
    if(!/^\d{4,12}$/.test(p)||await ask('Ripeti il PIN')!==p)return alert('PIN non valido o diverso');await setPin(p)}
  if(a==='off'){localStorage.setItem('k_off','1');localStorage.removeItem('k_bio')}
  if(a==='bio'){if(localStorage.getItem('k_bio')==='1')localStorage.removeItem('k_bio');
    else{if(!await finger())return alert('Impronta non disponibile: registrala nelle impostazioni del telefono');localStorage.setItem('k_bio','1')}}
  panel()};
panel();show();

/* Sincronizzazione con file cifrato */
exportData=async function(){
  const p=await ask('Password per cifrare il file (almeno 10 caratteri).\nSenza password il file non si recupera.');
  if(!p)return; if(p.length<10)return alert('Password troppo corta');
  if(await ask('Ripeti la password')!==p)return alert('Le password non coincidono');
  state.settings.lastBackup=new Date().toISOString();await save();
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(p,salt),enc.encode(JSON.stringify(state)));
  const out=JSON.stringify({konti:1,date:state.settings.lastBackup,salt:b64(salt),iv:b64(iv),data:b64(data)});
  const name='konti-sync.konti',C=window.Capacitor;
  try{ if(C&&C.isNativePlatform()){const {Filesystem,Share}=C.Plugins;
      const f=await Filesystem.writeFile({path:name,data:out,directory:'CACHE',encoding:'utf8'});await Share.share({files:[f.uri]});}
    else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([out]));a.download=name;a.click();}
    render();}catch(e){alert('Esportazione non completata')}
};
const btn=document.getElementById('exportBtn');if(btn)btn.onclick=()=>exportData();
const file=document.querySelector('#settingsView input[type=file]');
if(file){file.removeAttribute('accept');file.onchange=async()=>{const f=file.files[0];if(!f)return;
  try{let o=JSON.parse(await f.text());
    if(o.konti){const p=await ask('Password del file');if(!p)return;
      o=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb(o.iv)},await key(p,unb(o.salt)),unb(o.data))))}
    if(!Array.isArray(o.wallets))throw 0;
    const d=o.settings&&o.settings.lastBackup;
    if(!confirm('Sostituire i dati di questo dispositivo con quelli del file'+(d?' del '+new Date(d).toLocaleString('it-IT'):'')+'?'))return;
    state=normalize(o);applyCats();await save();render();toast('Dati aggiornati');
  }catch(e){alert('File non valido o password errata')}finally{file.value=''}}}
})();
