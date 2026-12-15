(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const formatDate = value => {const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):'—';};
  const api = async (url,options={}) => {
    const r=await fetch(url,{...options,credentials:'same-origin',headers:{'Content-Type':'application/json',...(options.headers||{})}});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){const e=new Error(d.error||d.message||'Request failed');e.status=r.status;e.code=d.code;throw e;}
    return d;
  };
  const json = x => JSON.stringify(x);
  const extras=['parityScheduledMessagesPage','parityCustomPropertiesPage'];
  let chats=[];
  function hideExtras(){extras.forEach(id=>$('#'+id)?.classList.add('hidden'));}
  function addNav(){
    const nav=$('.nav');if(!nav)return;
    if(!$('#parityNavScheduled'))nav.insertAdjacentHTML('beforeend','<button id="parityNavScheduled" data-page="scheduled-messages">◷ Scheduled Messages</button>');
    if(!$('#parityNavProperties'))nav.insertAdjacentHTML('beforeend','<button id="parityNavProperties" data-page="custom-properties">▤ Custom Properties</button>');
  }
  function showPage(name){
    hideExtras();
    const map={'scheduled-messages':'parityScheduledMessagesPage','custom-properties':'parityCustomPropertiesPage'};
    if(map[name]){
      if(typeof window.nav==='function')window.nav(name);
      $('#'+map[name])?.classList.remove('hidden');
      if(name==='scheduled-messages')loadScheduled();
      if(name==='custom-properties')loadProperties();
    }else if(name==='bulk-ops'){
      loadChats();
    }else if(name==='broadcast-history'){
      loadBroadcasts();
    }
  }
  function pickedChatIds(){return [...document.querySelectorAll('#parityChatList [data-chat-select]:checked')].map(x=>x.value);}
  function updateChatCount(){
    const selected=pickedChatIds().length,all=document.querySelectorAll('#parityChatList [data-chat-select]');
    if($('#paritySelectedChatCount'))$('#paritySelectedChatCount').textContent=selected+' selected';
    if($('#paritySelectAllChats'))$('#paritySelectAllChats').checked=all.length>0&&selected===all.length;
  }
  function renderChats(){
    const root=$('#parityChatList');if(!root)return;
    root.innerHTML=chats.length?chats.map(c=>{
      const id=String(c.chat_id||''),label=Array.isArray(c.labels)?c.labels.join(', '):'';
      return '<label class="parity-checkrow"><input type="checkbox" data-chat-select value="'+esc(id)+'"><div class="parity-row-main"><b>'+esc(c.chat_name||id)+' <span class="parity-badge">'+esc(c.chat_type||'chat')+'</span></b><p>'+esc(c.latest_message?.body||'[No text preview]')+'</p><div class="parity-meta">'+esc(id)+' · '+(c.assigned_to?'Assigned: '+esc(c.assigned_to):'Unassigned')+(label?' · '+esc(label):'')+'</div></div></label>';
    }).join(''):'<div class="parity-empty">No chats found for this filter.</div>';
    root.querySelectorAll('[data-chat-select]').forEach(x=>x.addEventListener('change',updateChatCount));
    if($('#paritySelectAllChats'))$('#paritySelectAllChats').checked=false;
    updateChatCount();
  }
  async function loadChats(){
    const root=$('#parityChatList');if(!root)return;
    root.innerHTML='<div class="parity-empty">Loading connected chats…</div>';
    try{
      const q=new URLSearchParams({limit:'200',offset:'0'});
      const type=$('#parityChatTypeFilter')?.value||'',search=$('#parityChatSearch')?.value.trim()||'';
      if(type)q.set('chat_type',type);
      if(search)q.set('q',search);
      const d=await api('/api/integrations/periskope/chats?'+q.toString());
      chats=d.chats||[];renderChats();
    }catch(e){chats=[];root.innerHTML='<div class="parity-empty">'+esc(e.message)+'</div>';}
  }
  function exportChats(){
    if(!chats.length)return alert('Load chats before exporting.');
    const rows=[['Chat name','Chat ID','Type','Assigned to','Labels','Latest message','Latest message time']];
    chats.forEach(c=>rows.push([c.chat_name||'',c.chat_id||'',c.chat_type||'',c.assigned_to||'',Array.isArray(c.labels)?c.labels.join(', '):'',c.latest_message?.body||'',c.latest_message?.timestamp||'']));
    const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='toc-whatsapp-chats.csv';a.click();URL.revokeObjectURL(a.href);
  }
  async function applyBulkAction(event){
    event.preventDefault();
    const ids=pickedChatIds();if(!ids.length)return alert('Select at least one chat first.');
    const form=new FormData(event.currentTarget),action=String(form.get('action')||'');
    const labels=String(form.get('labels')||'').trim();
    const participants=String(form.get('participants')||'').split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean);
    const assigned_to=String(form.get('assigned_to')||'').trim();
    let custom_properties=null;
    if(action==='set_custom_properties'){
      try{custom_properties=JSON.parse(String(form.get('custom_properties')||''));}
      catch{return alert('Custom property values must be valid JSON.');}
      if(!custom_properties||typeof custom_properties!=='object'||Array.isArray(custom_properties))return alert('Custom property values must be a JSON object.');
    }
    if(action==='apply_labels'&&!labels)return alert('Enter labels to apply.');
    if(action==='add_group_members'&&!participants.length)return alert('Enter member phone numbers.');
    if(action==='assign'&&!assigned_to)return alert('Enter the team member email.');
    const button=event.submitter,status=$('#parityBulkLabelStatus');button.disabled=true;
    status.textContent='Applying action to '+ids.length+' chats…';
    try{
      const d=await api('/api/integrations/periskope/chats/bulk-actions',{method:'POST',body:json({chat_ids:ids,action,labels,participants,assigned_to,custom_properties})});
      status.textContent=d.successCount+' succeeded · '+d.failedCount+' failed'+(d.failures?.length?' · '+d.failures.slice(0,4).map(x=>x.chatId+': '+x.error).join(' | '):'');
      await loadChats();
    }catch(e){status.textContent=e.message;}
    finally{button.disabled=false;}
  }

  async function loadScheduled(){
    const root=$('#parityScheduledList');if(!root)return;
    root.innerHTML='<div class="parity-empty">Loading schedules…</div>';
    try{
      const d=await api('/api/integrations/periskope/scheduled-messages?limit=200');
      const rows=d.scheduled_messages||[];
      root.innerHTML=rows.length?rows.map(x=>{
        const id=String(x.scheduled_id||''),msg=x.message_payload?.message||x.message_payload?.body||'[Media scheduled]';
        const paused=Boolean(x.paused_at);
        return '<article class="parity-row"><div class="parity-row-main"><b>'+esc(x.chat_id)+' · '+(x.is_repeat?esc(x.repeat_config?.repeat_interval||'Recurring'):'One-time')+'</b><p>'+esc(msg)+'</p><div class="parity-meta">'+formatDate(x.scheduled_at)+' · '+esc(x.performed_by||'')+'</div></div><div class="parity-actions"><span class="parity-badge '+(paused?'pending':'enabled')+'">'+(paused?'Paused':esc(x.status||'Scheduled'))+'</span><button class="parity-btn" data-sched-action="edit" data-id="'+esc(id)+'">Edit</button><button class="parity-btn" data-sched-action="pause" data-paused="'+(!paused)+'" data-id="'+esc(id)+'">'+(paused?'Resume':'Pause')+'</button><button class="parity-btn" data-sched-action="skip" data-id="'+esc(id)+'">Skip next</button><button class="parity-btn" data-sched-action="delete" data-id="'+esc(id)+'">Delete</button></div></article>';
      }).join(''):'<div class="parity-empty">No scheduled messages found.</div>';
      root.querySelectorAll('[data-sched-action]').forEach(b=>b.addEventListener('click',()=>scheduledAction(b.dataset.id,b.dataset.schedAction,b.dataset.paused)));
    }catch(e){root.innerHTML='<div class="parity-empty">'+esc(e.message)+'</div>';}
  }
  async function createScheduled(event){
    event.preventDefault();
    const f=new FormData(event.currentTarget),when=new Date(String(f.get('scheduled_at')||''));
    if(!Number.isFinite(when.getTime())||when.getTime()<Date.now()+60000){$('#parityScheduledStatus').textContent='Choose a future time at least one minute from now.';return;}
    const interval=String(f.get('repeat_interval')||''),body={chat_id:f.get('chat_id'),message:f.get('message'),scheduled_at:when.toISOString(),is_repeat:Boolean(interval)};
    if(interval){
      const cfg={repeat_interval:interval,repeat_value:Math.max(1,Number(f.get('repeat_value'))||1)};
      const days=String(f.get('repeat_days')||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
      if(days.length)cfg.repeat_days=days;
      if(f.get('repeat_ends'))cfg.repeat_ends=new Date(String(f.get('repeat_ends'))+'T23:59:00').toISOString();
      body.repeat_config=cfg;
    }
    const button=event.submitter;button.disabled=true;
    try{await api('/api/integrations/periskope/scheduled-messages',{method:'POST',body:json(body)});event.currentTarget.reset();$('#parityScheduledStatus').textContent='Schedule created in Periskope.';await loadScheduled();}
    catch(e){$('#parityScheduledStatus').textContent=e.message;}
    finally{button.disabled=false;}
  }
  async function scheduledAction(id,action,paused){
    try{
      const url='/api/integrations/periskope/scheduled-messages/'+encodeURIComponent(id);
      if(action==='delete'){if(!confirm('Delete this scheduled message permanently?'))return;await api(url,{method:'DELETE'});}
      if(action==='pause')await api(url,{method:'PATCH',body:json({paused:paused==='true'})});
      if(action==='skip')await api(url,{method:'PATCH',body:json({skip_next:true})});
      if(action==='edit'){
        const text=prompt('Enter new message text:');if(text===null)return;if(!text.trim())return alert('Message text cannot be empty.');
        await api(url,{method:'PATCH',body:json({message:text.trim()})});
      }
      await loadScheduled();
    }catch(e){alert(e.message);}
  }
  async function loadProperties(){
    const root=$('#parityProperties');if(!root)return;
    root.innerHTML='<div class="parity-empty">Loading properties…</div>';
    try{
      const type=$('#parityPropertyTypeFilter')?.value||'',q=new URLSearchParams();if(type)q.set('type',type);
      const d=await api('/api/integrations/periskope/properties'+(q.toString()?'?'+q.toString():''));
      const rows=d.properties||[];
      root.innerHTML=rows.length?rows.map(p=>'<article class="parity-row"><div class="parity-row-main"><b>'+esc(p.property_name)+' <span class="parity-badge">'+esc(p.type)+'</span></b><p>'+esc(p.kind)+(p.options?.length?' · '+esc(p.options.map(x=>x.label).join(', ')):'')+'</p><div class="parity-meta">'+esc(p.property_id)+' · '+(p.section_name?esc(p.section_name):'No section')+(p.mandatory?' · Required':'')+'</div></div><button class="parity-btn" data-edit-property="'+esc(p.property_id)+'" data-property-name="'+esc(p.property_name)+'" data-property-section="'+esc(p.section_name||'')+'" data-property-mandatory="'+(p.mandatory?'true':'false')+'" data-property-type="'+esc(p.type)+'">Edit</button></article>').join(''):'<div class="parity-empty">No custom properties created yet.</div>';
      root.querySelectorAll('[data-edit-property]').forEach(b=>b.addEventListener('click',async()=>{
        const id=b.dataset.editProperty;
        const name=prompt('Property name:',b.dataset.propertyName);if(name===null)return;
        const section=prompt('Section name (leave blank to remove section):',b.dataset.propertySection);if(section===null)return;
        let mandatory=b.dataset.propertyMandatory==='true';
        if(b.dataset.propertyType==='ticket'){
          const choice=prompt('Required field? Enter yes or no:',mandatory?'yes':'no');if(choice===null)return;
          mandatory=choice.trim().toLowerCase()==='yes';
        }
        b.disabled=true;
        try{await api('/api/integrations/periskope/properties/'+encodeURIComponent(id)+'/update',{method:'POST',body:json({name:name.trim(),section:section.trim(),...(b.dataset.propertyType==='ticket'?{mandatory}:{})})});await loadProperties();}
        catch(e){alert(e.message);b.disabled=false;}
      }));
    }catch(e){root.innerHTML='<div class="parity-empty">'+esc(e.message)+'</div>';}
  }
  async function createProperty(event){
    event.preventDefault();const f=new FormData(event.currentTarget),kind=String(f.get('kind')||'text');
    const options=String(f.get('options')||'').split(',').map(x=>x.trim()).filter(Boolean);
    if(['dropdown','picklist'].includes(kind)&&!options.length){$('#parityPropertyStatus').textContent='Dropdown and picklist properties need at least one option.';return;}
    const body={name:f.get('name'),type:f.get('type'),kind,section:f.get('section')||undefined,mandatory:f.get('mandatory')==='on'};
    if(options.length)body.options=options;
    const button=event.submitter;button.disabled=true;
    try{await api('/api/integrations/periskope/properties',{method:'POST',body:json(body)});event.currentTarget.reset();$('#parityPropertyStatus').textContent='Custom property created.';await loadProperties();}
    catch(e){$('#parityPropertyStatus').textContent=e.message;}
    finally{button.disabled=false;}
  }
  async function loadBroadcastHistory(){
    const root=$('#parityBroadcasts');if(!root)return;
    root.innerHTML='<div class="parity-empty">Loading broadcasts…</div>';
    try{
      const d=await api('/api/integrations/periskope/broadcasts?limit=100'),rows=d.broadcasts||[];
      root.innerHTML=rows.length?rows.map(x=>'<article class="parity-row"><div class="parity-row-main"><b>'+esc(x.broadcastId||'Queued broadcast')+' · '+esc(x.recipientCount||x.chatIds?.length||0)+' recipients</b><p>'+esc(x.message||'').slice(0,260)+'</p><div class="parity-meta">'+formatDate(x.createdAt)+(x.scheduledAt?' · Scheduled '+formatDate(x.scheduledAt):' · Submitted now')+' · Delay '+esc(x.delay??2)+'s</div><div class="parity-meta" data-broadcast-count="'+esc(x.broadcastId||'')+'">'+(x.statusCounts?'Sent '+esc(x.statusCounts.sent||0)+' · Delivered '+esc(x.statusCounts.delivered||0)+' · Read '+esc(x.statusCounts.read||0)+' · Failed '+esc(x.statusCounts.failed||0):'Delivery status not refreshed')+'</div></div><div class="parity-actions"><span class="parity-badge">'+esc(x.status||'queued')+'</span>'+(x.broadcastId?'<button class="parity-btn" data-broadcast-refresh="'+esc(x.broadcastId)+'">Refresh delivery</button>'+(['queued','scheduled','sending','in-progress','in_progress'].includes(String(x.status||'').toLowerCase())?'<button class="parity-btn" data-broadcast-stop="'+esc(x.broadcastId)+'">Stop broadcast</button>':''):'')+'</div></article>').join(''):'<div class="parity-empty">No broadcasts have been sent through TOC Studios.</div>';
      root.querySelectorAll('[data-broadcast-refresh]').forEach(b=>b.addEventListener('click',async()=>{b.disabled=true;b.textContent='Checking…';try{const q=await api('/api/integrations/periskope/broadcasts/'+encodeURIComponent(b.dataset.broadcastRefresh)+'/status');const c=q.counts||{},el=$('[data-broadcast-count="'+CSS.escape(b.dataset.broadcastRefresh)+'"]');if(el)el.textContent='Sent '+(c.sent||0)+' · Delivered '+(c.delivered||0)+' · Read '+(c.read||0)+' · Failed '+(c.failed||0)+' · Pending '+(c.pending||0);}catch(e){alert(e.message);}finally{b.disabled=false;b.textContent='Refresh delivery';}}));
      root.querySelectorAll('[data-broadcast-stop]').forEach(b=>b.addEventListener('click',async()=>{
        if(!confirm('Stop this broadcast? Any unsent messages will be cancelled.'))return;
        b.disabled=true;b.textContent='Stopping…';
        try{const q=await api('/api/integrations/periskope/broadcasts/'+encodeURIComponent(b.dataset.broadcastStop),{method:'DELETE'});alert('Broadcast '+(q.status||'stopped')+'.');await loadBroadcastHistory();}
        catch(e){alert(e.message);b.disabled=false;b.textContent='Stop broadcast';}
      }));
    }catch(e){root.innerHTML='<div class="parity-empty">'+esc(e.message)+'</div>';}
  }

  function bindExtra(){
    addNav();
    document.addEventListener('click',event=>{
      const b=event.target.closest('[data-page]');if(!b)return;
      const name=b.dataset.page;
      if(['scheduled-messages','custom-properties','bulk-ops','broadcast-history'].includes(name)){
        if(['scheduled-messages','custom-properties'].includes(name)){
          hideExtras();
          if(typeof window.nav==='function')window.nav(name);
          $('#'+(name==='scheduled-messages'?'parityScheduledMessagesPage':'parityCustomPropertiesPage'))?.classList.remove('hidden');
        }
        if(name==='scheduled-messages')loadScheduled();
        if(name==='custom-properties')loadProperties();
        if(name==='bulk-ops')loadChats();
        if(name==='broadcast-history')loadBroadcastHistory();
      }
    });
    $('#parityLoadChats')?.addEventListener('click',loadChats);
    $('#parityExportChats')?.addEventListener('click',exportChats);
    $('#parityChatTypeFilter')?.addEventListener('change',loadChats);
    $('#paritySelectAllChats')?.addEventListener('change',e=>{document.querySelectorAll('#parityChatList [data-chat-select]').forEach(x=>x.checked=e.target.checked);updateChatCount();});
    $('#parityBulkActionForm')?.addEventListener('submit',applyBulkAction);
    $('#parityBulkActionForm [name="action"]')?.addEventListener('change',e=>{
      if($('#parityBulkLabelField'))$('#parityBulkLabelField').hidden=e.target.value!=='apply_labels';
      if($('#parityBulkMemberField'))$('#parityBulkMemberField').hidden=e.target.value!=='add_group_members';
      if($('#parityBulkAssigneeField'))$('#parityBulkAssigneeField').hidden=e.target.value!=='assign';
      if($('#parityBulkPropertiesField'))$('#parityBulkPropertiesField').hidden=e.target.value!=='set_custom_properties';
    });
    $('#parityScheduledForm')?.addEventListener('submit',createScheduled);
    $('#parityRefreshScheduled')?.addEventListener('click',loadScheduled);
    $('#parityScheduledForm [name="repeat_interval"]')?.addEventListener('change',e=>{
      const repeating=Boolean(e.target.value);
      $('#parityRepeatEveryField').hidden=!repeating;
      $('#parityRepeatDaysField').hidden=e.target.value!=='week';
      $('#parityRepeatEndField').hidden=!repeating;
    });
    $('#parityPropertyForm')?.addEventListener('submit',createProperty);
    $('#parityPropertyForm [name="kind"]')?.addEventListener('change',e=>$('#parityPropertyOptionsField').hidden=!['dropdown','picklist'].includes(e.target.value));
    $('#parityRefreshProperties')?.addEventListener('click',loadProperties);
    $('#parityPropertyTypeFilter')?.addEventListener('change',loadProperties);
    $('#parityRefreshBroadcasts')?.addEventListener('click',loadBroadcastHistory);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bindExtra,{once:true});else bindExtra();
})();