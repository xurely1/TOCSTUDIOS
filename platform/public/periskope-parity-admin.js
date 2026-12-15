(() => {
  const $ = (s,root=document)=>root.querySelector(s);
  const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dt = value => {const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):'—';};
  const api = async (url,options={}) => {
    const r=await fetch(url,{...options,credentials:'same-origin',headers:{'Content-Type':'application/json',...(options.headers||{})}});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){const e=new Error(d.error||d.message||'Request failed');e.status=r.status;e.code=d.code;throw e;}
    return d;
  };
  const json = x => JSON.stringify(x);
  function styles(){
    if($('#parityAdminStyles'))return;
    const s=document.createElement('style');s.id='parityAdminStyles';
    s.textContent=`
      .parity-admin-page{display:grid;gap:14px}
      .parity-admin-hero{padding:20px 22px;border-radius:16px;color:#fff;background:linear-gradient(115deg,#202943,#30385b)}
      .parity-admin-hero h1{font-size:23px;letter-spacing:-.8px;margin:0 0 7px}
      .parity-admin-hero p{font-size:12px;line-height:1.6;color:#c8cee0;margin:0;max-width:800px}
      .parity-admin-toolbar{display:flex;gap:9px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:12px}
      .parity-admin-list{display:grid;gap:9px}
      .parity-admin-row{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;padding:12px;border:1px solid #eceef4;border-radius:11px;background:#fff}
      .parity-admin-row-main{min-width:0;flex:1}
      .parity-admin-row-main b{font-size:12px;color:#29314a}
      .parity-admin-row-main p{font-size:11px;color:#748097;line-height:1.5;margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}
      .parity-admin-meta{font-size:10px;color:#9299aa;margin-top:5px}
      .parity-admin-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
      .parity-admin-btn{border:1px solid #e2e5ef;border-radius:8px;padding:7px 10px;background:#fff;color:#59647c;font-size:10px;font-weight:750;cursor:pointer}
      .parity-admin-btn.primary{background:#7667e9;color:#fff;border-color:#7667e9}
      .parity-admin-btn:disabled{opacity:.55;cursor:wait}
      .parity-admin-badge{display:inline-flex;border-radius:20px;padding:4px 8px;background:#f1f2f7;color:#68738b;font-size:9px;font-weight:800;white-space:nowrap}
      .parity-admin-badge.active,.parity-admin-badge.handled{background:#e8f6f1;color:#147a67}
      .parity-admin-badge.pending{background:#fff4df;color:#875d13}
      .parity-admin-badge.dismissed{background:#fff0ee;color:#a23f3a}
      .parity-admin-empty{padding:22px;text-align:center;border:1px dashed #dfe3ed;border-radius:10px;background:#fafbfe;color:#858ea2;font-size:11px}
      .parity-admin-note{padding:12px;border:1px solid #e8eaf2;border-radius:10px;background:#f9faff;color:#68738b;font-size:11px;line-height:1.55}
      @media(max-width:620px){.parity-admin-row{flex-direction:column}.parity-admin-actions{justify-content:flex-start}}
    `;
    document.head.appendChild(s);
  }
  function addNav(){
    const nav=$('.nav');if(!nav)return;
    if(!$('#parityNavFlagged'))nav.insertAdjacentHTML('beforeend','<div class="nav-caption">Quality & integrations</div><button id="parityNavFlagged" data-page="flagged-messages">⚑ Flagged Messages</button><button id="parityNavWebhooks" data-page="webhooks">⌁ Webhook Setup</button>');
  }
  function addPages(){
    const content=$('.content');if(!content||$('#parityFlaggedPage'))return;
    content.insertAdjacentHTML('beforeend',`
      <section id="parityFlaggedPage" class="hidden parity-admin-page">
        <div class="parity-admin-hero"><div class="hero-label">AI quality control · Human follow-up</div><h1>Flagged Messages</h1><p>Review messages that Periskope AI has flagged. Mark each as handled or dismissed in TOC so the team has a follow-up trail. Original flag state remains with Periskope.</p></div>
        <div class="panel">
          <div class="parity-admin-toolbar"><b>Flag review queue</b><div class="actions"><select id="parityFlaggedFilter" class="select"><option value="pending">Pending review</option><option value="handled">Handled</option><option value="dismissed">Dismissed</option><option value="all">All messages</option></select><button id="parityRefreshFlagged" class="parity-admin-btn">Refresh</button></div></div>
          <div id="parityFlaggedList" class="parity-admin-list"><div class="parity-admin-empty">Loading flagged messages…</div></div>
        </div>
      </section>
      <section id="parityWebhookPage" class="hidden parity-admin-page">
        <div class="parity-admin-hero"><div class="hero-label">Live event ingestion · Delivery updates</div><h1>Periskope Webhook Setup</h1><p>Check the webhook subscriptions pointing to TOC Studios and register the events needed for incoming WhatsApp messages, delivery acknowledgements and AI-flagged messages.</p></div>
        <div class="panel">
          <div class="parity-admin-toolbar"><b>TOC webhook endpoint</b><span class="parity-admin-badge">Production endpoint</span></div>
          <div class="parity-admin-note"><b>https://app.tocstudios.com/api/webhooks/periskope</b><br/>The webhook is verified with the signing secret already stored in Vercel. This screen does not display or change that secret.</div>
          <div class="parity-admin-toolbar" style="margin-top:14px"><b>Required event subscriptions</b><button id="parityRegisterWebhooks" class="parity-admin-btn primary">Register missing events</button></div>
          <div id="parityWebhookStatus" class="parity-admin-meta">Check current subscriptions to see which events are active.</div>
          <div id="parityWebhookList" class="parity-admin-list" style="margin-top:12px"><div class="parity-admin-empty">Loading webhook subscriptions…</div></div>
        </div>
      </section>
    `);
  }
  async function loadFlagged(){
    const root=$('#parityFlaggedList');if(!root)return;
    root.innerHTML='<div class="parity-admin-empty">Loading flagged messages…</div>';
    try{
      const d=await api('/api/integrations/periskope/flagged-messages?limit=200');
      const filter=$('#parityFlaggedFilter')?.value||'pending';
      const rows=(d.messages||[]).filter(x=>filter==='all'?(true):(x.reviewStatus||'pending')===filter);
      root.innerHTML=rows.length?rows.map(x=>{
        const text=x.body||'[No message text]';
        const status=x.reviewStatus||'pending';
        return '<article class="parity-admin-row"><div class="parity-admin-row-main"><b>'+esc(x.author||x.senderPhone||'WhatsApp sender')+' · '+esc(x.chatId||'')+'</b><p>'+esc(text)+'</p><div class="parity-admin-meta">'+dt(x.createdAt)+' · '+esc(x.messageType||'message')+(x.flagMetadata?.response_email?' · Flagged by '+esc(x.flagMetadata.response_email):'')+'</div><div class="parity-admin-meta">Message ID: '+esc(x.messageId)+'</div></div><div class="parity-admin-actions"><span class="parity-admin-badge '+esc(status)+'">'+esc(status)+'</span>'+(status!=='handled'?'<button class="parity-admin-btn primary" data-flag-review="handled" data-flag-id="'+esc(x.id)+'">Mark handled</button>':'')+(status!=='dismissed'?'<button class="parity-admin-btn" data-flag-review="dismissed" data-flag-id="'+esc(x.id)+'">Dismiss</button>':'')+'</div></article>';
      }).join(''):'<div class="parity-admin-empty">No messages in this review filter.</div>';
      root.querySelectorAll('[data-flag-review]').forEach(b=>b.addEventListener('click',()=>reviewFlag(b.dataset.flagId,b.dataset.flagReview,b)));
    }catch(e){root.innerHTML='<div class="parity-admin-empty">'+esc(e.message)+'</div>';}
  }
  async function reviewFlag(id,action,button){
    button.disabled=true;
    try{await api('/api/integrations/periskope/flagged-messages/'+encodeURIComponent(id)+'/review',{method:'PATCH',body:json({action})});await loadFlagged();}
    catch(e){alert(e.message);button.disabled=false;}
  }
  async function loadWebhooks(){
    const root=$('#parityWebhookList');if(!root)return;
    root.innerHTML='<div class="parity-admin-empty">Loading webhook subscriptions…</div>';
    try{
      const d=await api('/api/integrations/periskope/webhooks');
      const rows=d.webhooks||[];
      const endpoint='https://app.tocstudios.com/api/webhooks/periskope';
      const events=['message.created','message.ack.updated','message.flagged'];
      const own=rows.filter(x=>String(x.hook_url||'').replace(/\/$/,'')===endpoint);
      root.innerHTML=events.map(event=>{
        const matches=own.filter(x=>x.integration_name===event&&x.is_subscribed!==false);
        return '<article class="parity-admin-row"><div class="parity-admin-row-main"><b>'+esc(event)+'</b><p>'+({ 'message.created':'Inbound/outbound chat and selected-group message ingestion.','message.ack.updated':'Sent/delivered/read acknowledgement status.','message.flagged':'AI-flagged message review queue.'}[event])+'</p><div class="parity-admin-meta">'+(matches.length?'Subscribed · '+matches.length+' active record(s)':'Not registered')+'</div></div><span class="parity-admin-badge '+(matches.length?'active':'pending')+'">'+(matches.length?'Active':'Missing')+'</span></article>';
      }).join('')||'<div class="parity-admin-empty">No webhook subscriptions returned.</div>';
      $('#parityWebhookStatus').textContent='Found '+own.length+' subscription row(s) for the TOC endpoint.';
    }catch(e){root.innerHTML='<div class="parity-admin-empty">'+esc(e.message)+'</div>';$('#parityWebhookStatus').textContent=e.message;}
  }
  async function registerWebhooks(){
    const button=$('#parityRegisterWebhooks');button.disabled=true;button.textContent='Registering…';
    try{
      const d=await api('/api/integrations/periskope/webhooks',{method:'POST',body:json({hookUrl:'https://app.tocstudios.com/api/webhooks/periskope',events:['message.created','message.ack.updated','message.flagged']})});
      $('#parityWebhookStatus').textContent=d.message||('Webhook setup complete. Created '+(d.created||0)+' subscription(s).');
      await loadWebhooks();
    }catch(e){$('#parityWebhookStatus').textContent=e.message;}
    finally{button.disabled=false;button.textContent='Register missing events';}
  }
  function showPage(name){
    const ids=['parityFlaggedPage','parityWebhookPage'];
    ids.forEach(id=>$('#'+id)?.classList.add('hidden'));
    if(typeof window.nav==='function')window.nav(name);
    const id=name==='flagged-messages'?'parityFlaggedPage':'parityWebhookPage';
    $('#'+id)?.classList.remove('hidden');
    if(name==='flagged-messages')loadFlagged();
    if(name==='webhooks')loadWebhooks();
  }
  function bind(){
    styles();addNav();addPages();
    document.addEventListener('click',event=>{
      const b=event.target.closest('[data-page="flagged-messages"],[data-page="webhooks"]');
      if(!b)return;
      event.preventDefault();showPage(b.dataset.page);
    });
    $('#parityRefreshFlagged')?.addEventListener('click',loadFlagged);
    $('#parityFlaggedFilter')?.addEventListener('change',loadFlagged);
    $('#parityRegisterWebhooks')?.addEventListener('click',registerWebhooks);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();