'use client';
import { useState } from 'react';
const bn=(n)=>Number(n||0).toLocaleString('bn-BD');
export default function PackageCheckout({packages,initialId,user}){
 const [id,setId]=useState(initialId||packages[0]?.id||'');
 const [busy,setBusy]=useState(false); const [err,setErr]=useState('');
 const pkg=packages.find(p=>p.id===id)||packages[0];
 async function order(){
  setBusy(true); setErr('');
  try{
   const r=await fetch('/api/payments/piprapay/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'package',packageId:pkg.id})});
   const d=await r.json().catch(()=>({}));
   if(!r.ok||!d.url) throw new Error(d.error||'পেমেন্ট পেজ খোলা যায়নি।');
   window.location.href=d.url;
  }catch(e){setErr(e.message);setBusy(false);}
 }
 return <main className="pkg-checkout">
  <a className="pkg-checkout-back" href="/">← FunnelBD</a>
  <h1>চেকআউট</h1>
  <div className="pkg-checkout-grid">
   <section className="pkg-checkout-card">
    <h2>আপনার তথ্য</h2>
    <label>নাম<input defaultValue={user.name||''} autoComplete="name"/></label>
    <label>ইমেইল<input defaultValue={user.email||''} autoComplete="email"/></label>
    <label>WhatsApp নম্বর<input defaultValue={user.whatsapp||''} autoComplete="tel"/></label>
   </section>
   <section className="pkg-checkout-card">
    <h2>অর্ডার সারাংশ</h2>
    <label>প্যাকেজ বেছে নিন
     <span className="pkg-select-wrap"><select value={id} onChange={e=>setId(e.target.value)} aria-label="প্যাকেজ বেছে নিন">
      {packages.map(p=><option key={p.id} value={p.id}>{bn(p.pages)}টা পেজ · {p.orderLimit===null?'আনলিমিটেড':bn(p.orderLimit)} অর্ডার — ৳{bn(p.price)}/মাস</option>)}
     </select><span className="pkg-select-arrow">⌄</span></span>
    </label>
    <div className="pkg-summary-row"><span>{bn(pkg.pages)}টা পেজ · {pkg.orderLimit===null?'আনলিমিটেড':bn(pkg.orderLimit)} অর্ডার</span><b>৳{bn(pkg.price)}</b></div>
    <div className="pkg-summary-row total"><span>সর্বমোট</span><b>৳{bn(pkg.price)}</b></div>
    {err&&<p className="pkg-checkout-err">{err}</p>}
    <button className="pkg-order-btn" disabled={busy} onClick={order}>{busy?'পেমেন্ট পেজে যাচ্ছি…':'অর্ডার করুন'}</button>
   </section>
  </div>
 </main>;
}
