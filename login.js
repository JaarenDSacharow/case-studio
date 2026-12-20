import {initializeApp} from "firebase/app";
import {initializeAuth,browserSessionPersistence,browserPopupRedirectResolver,GoogleAuthProvider,onAuthStateChanged,signInWithPopup,signOut} from "firebase/auth";
import {getFirestore,doc,onSnapshot,collection,runTransaction,serverTimestamp} from "firebase/firestore";
import config from "./web-config.json";

const app=initializeApp(config);
const auth=initializeAuth(app,{persistence:browserSessionPersistence,popupRedirectResolver:browserPopupRedirectResolver});
const db=getFirestore(app);
const button=document.querySelector("#google");
const status=document.querySelector("#message");
const provider=new GoogleAuthProvider();
provider.setCustomParameters({prompt:"select_account"});
let stop, stopMembership, timer, mounted=false, reason="";
async function lock(message){
  clearTimeout(timer);
  stop?.();
  stopMembership?.();
  reason=message;
  if(mounted){
    document.body.replaceChildren();
    document.body.dataset.locked="true";
  }
  try{await signOut(auth)}finally{if(mounted)location.replace("/")}
}
button.onclick=async()=>{
  button.disabled=true;
  status.textContent="Waiting for Google…";
  try{await signInWithPopup(auth,provider)}
  catch(e){
    if(auth.currentUser)return;
    button.disabled=false;
    status.textContent=e.code==="auth/popup-blocked"?"Allow pop-ups for this site and try again.":
      e.code==="auth/popup-closed-by-user"?"Sign-in cancelled.":"Couldn’t sign in. Please try again.";
  }
};
onAuthStateChanged(auth,user=>{
  clearTimeout(timer);
  stop?.();
  stopMembership?.();
  if(mounted){location.replace("/");return}
  button.disabled=!!user;
  status.textContent=user?"Checking access…":reason;
  if(!user)return;
  timer=setTimeout(()=>lock("Access check timed out. Check your connection and try again."),20000);
  stop=onSnapshot(doc(db,"private","editor"),{includeMetadataChanges:true},snap=>{
    if(mounted||snap.metadata.fromCache||snap.metadata.hasPendingWrites||auth.currentUser!==user)return;
    if(!snap.exists())return lock("The editor is unavailable. Please try again later.");
    clearTimeout(timer);
    const {html,source}=snap.data();
    mounted=true;
    stopMembership=onSnapshot(doc(db,"users",user.email.toLowerCase()),membership=>{
      if(!membership.metadata.fromCache && membership.data()?.enabled!==true)lock("Access revoked.");
    },()=>lock("Couldn’t verify membership."));
    document.body.dataset.account=user.uid;
    window.caseCloud={
      email:user.email.toLowerCase(),
      watch:(receive,fail)=>onSnapshot(collection(db,"cases"),{includeMetadataChanges:true},s=>{
        if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites)receive(s.docs.map(d=>({key:d.id,...d.data()})));
      },fail),
      async write(key,revision,values){
        const ref=key?doc(db,"cases",key):doc(collection(db,"cases"));
        await runTransaction(db,async tx=>{
          const old=await tx.get(ref);
          if((old.data()?.revision??0)!==revision)throw Error("conflict");
          if(values)tx.set(ref,{...values,revision:revision+1,saved:serverTimestamp(),message:""});
          else tx.delete(ref);
        });
        return ref.id;
      }
    };
    document.body.innerHTML=html;
    const logout=document.createElement("button");
    logout.textContent="Sign out";
    logout.title=user.email;
    logout.onclick=()=>{if(confirm("Sign out? Unsaved changes will be lost."))lock("")};
    document.querySelector(".actions").append(logout);
    const script=document.createElement("script");
    script.src=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));
    script.onload=()=>URL.revokeObjectURL(script.src);
    document.body.append(script);
  },error=>lock(error.code==="permission-denied"?
    "Access denied. Try a different Google account.":"Couldn’t verify access. Please try again."));
});
window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
