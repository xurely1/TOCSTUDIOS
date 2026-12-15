(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date = value => { const d=new Date(value); return Number.isFinite(d.getTime())?d.toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):'—'; };
  const money = n => n==null?'—':'₹'+Number(n).toLocaleString('en-IN');
  const api = async (url, options={}) => {
    const response = await fetch(url,{...options,credentials:'same-origin',headers:{'Content-Type':'application/json',...(options.headers||{})}});
    const data = await response.json().catch(()=>({}));
    if(!response.ok){const error=new Error(data.error||data.message||'Request failed');error.status=response.status;error.code=data.code;throw error;}
    return data;
  };
  const json = value => JSON.stringify(value);
  const notify = message => window.alert(message);
  const sectionIds = ['parityGroupMessagesPage','parityAutomationsPage','parityAnalyticsPage','parityQuickRepliesPage','parityBroadcastHistoryPage','parityBulkActionsPage','parityScheduledMessagesPage','parityCustomPropertiesPage'];
  const hideParityPages = () => sectionIds.forEach(id=>$('#'+id)?.classList.add('hidden'));
  let lastAnalyticsData=null;
  let loadedChats=[];

  function addStyles(){
    if($('#tocParityStyles'))return;
    const style=document.createElement('style');style.id='tocParityStyles';
    style.textContent=`
      .parity-page{display:grid;gap:14px}
      .parity-page .parity-hero{background:linear-gradient(115deg,#202943,#30385b);border-radius:16px;padding:20px 22px;color:white}
      .parity-page .parity-hero h1{margin:0 0 7px;font-size:23px;letter-spacing:-.8px}
      .parity-page .parity-hero p{margin:0;color:#c8cee0;font-size:12px;line-height:1.6;max-width:820px}
      .parity-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
      .parity-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
      .parity-form .wide{grid-column:1/-1}
      .parity-form label{font-size:11px;color:#778097;font-weight:700;display:grid;gap:6px}
      .parity-form input,.parity-form select,.parity-form textarea{width:100%;border:1px solid #e4e7ef;border-radius:9px;padding:10px 11px;font:inherit;font-size:12px;background:#fff;color:#222941}
      .parity-form textarea{min-height:72px;resize:vertical}
      .parity-list{display:grid;gap:9px}
      .parity-row{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:12px 13px;border:1px solid #eceef4;border-radius:11px;background:#fff}
      .parity-row-main{min-width:0;flex:1}
      .parity-row-main b{display:block;color:#27304a;font-size:12px}
      .parity-row-main p{margin:5px 0 0;color:#747f96;font-size:11px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
      .parity-meta{font-size:10px;color:#9299aa;margin-top:6px}
      .parity-badge{display:inline-flex;padding:4px 8px;border-radius:20px;background:#f1f2f7;color:#657088;font-size:9px;font-weight:800;white-space:nowrap}
      .parity-badge.pending{background:#fff4df;color:#875d13}
      .parity-badge.approved,.parity-badge.completed,.parity-badge.enabled{background:#e8f6f1;color:#147a67}
      .parity-badge.failed,.parity-badge.dismissed{background:#fff0ee;color:#a23f3a}
      .parity-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
      .parity-btn{border:1px solid #e3e6ef;border-radius:8px;padding:7px 10px;background:#fff;color:#525d76;font-size:10px;font-weight:750;cursor:pointer}
      .parity-btn.primary{background:#7667e9;color:#fff;border-color:#7667e9}
      .parity-btn:disabled{opacity:.55;cursor:wait}
      .parity-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
      .parity-metric{padding:14px;border:1px solid #e9ebf2;border-radius:12px;background:#fff;box-shadow:0 7px 22px rgba(31,38,63,.035)}
      .parity-metric small{display:block;color:#848da2;font-size:10px;font-weight:650}
      .parity-metric strong{display:block;color:#202840;font-size:24px;letter-spacing:-.8px;margin-top:7px}
      .parity-empty{border:1px dashed #dfe3ed;background:#fafbfe;border-radius:10px;padding:22px;text-align:center;color:#858ea2;font-size:11px}
      .parity-bars{display:grid;gap:8px}
      .parity-bar-row{display:grid;grid-template-columns:94px 1fr 40px;align-items:center;gap:8px;font-size:10px;color:#737f96}
      .parity-bar{height:8px;border-radius:20px;background:#edf0f5;overflow:hidden}
      .parity-bar span{display:block;height:100%;background:#7667e9;border-radius:20px}
      .parity-chip{border:1px solid #e6e8f0;background:#fafbff;color:#596580;border-radius:20px;padding:6px 9px;font-size:10px;cursor:pointer}
      .parity-chip:hover{background:#f0eeff;color:#5b4fc2}
      .parity-table{width:100%;border-collapse:collapse;font-size:11px}
      .parity-table th,.parity-table td{padding:9px 8px;text-align:left;border-bottom:1px solid #eff0f5;vertical-align:top}
      .parity-table th{font-size:9px;color:#858da0;text-transform:uppercase;letter-spacing:.05em}
      .parity-quick-dock{display:flex;gap:6px;flex-wrap:wrap;padding:0 14px 11px}
      .parity-checkrow{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid #eceef4;border-radius:10px;background:#fff}
      .parity-checkrow input{width:15px;height:15px;margin:2px 0 0;accent-color:#7667e9}
      .parity-checkrow .parity-row-main{min-width:0;flex:1}
      @media(max-width:850px){.parity-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.parity-form{grid-template-columns:1fr}}
      @media(max-width:520px){.parity-row{flex-direction:column}.parity-actions{justify-content:flex-start}.parity-hero{padding:17px}.parity-metrics{gap:8px}.parity-metric{padding:11px}.parity-metric strong{font-size:21px}}
    `;
    document.head.appendChild(style);
  }

  function injectNavigation(){
    const nav=$('.nav'); if(!nav||$('#parityNavGroupMessages'))return;
    const html=`
      <div class="nav-caption">Operations intelligence</div>
      <button id="parityNavGroupMessages" data-page="group-messages">◉ Group Messages</button>
      <button data-page="automations">↻ Automations</button>
      <button data-page="analytics">▥ Analytics</button>
      <div class="nav-caption">Team productivity</div>
      <button data-page="quick-replies">✎ Quick Replies</button>
      <button data-page="broadcast-history">◷ Broadcast History</button>
      <button data-page="bulk-ops">☷ Bulk Actions</button>
      <button data-page="scheduled-messages">◷ Scheduled Messages</button>
      <button data-page="custom-properties">▤ Custom Properties</button>`;
    nav.insertAdjacentHTML('beforeend',html);
  }

  function injectPages(){
    const content=$('.content'); if(!content||$('#parityGroupMessagesPage'))return;
    content.insertAdjacentHTML('beforeend',`
      <section id="parityGroupMessagesPage" class="hidden parity-page">
        <div class="parity-hero"><div class="hero-label">Evidence-led supplier intelligence</div><h1>Group Messages & Product Signals</h1><p>Sync message history from active supplier and store groups. Candidate product, quantity, availability and price updates are extracted with source evidence and require Manager approval before becoming operational facts. Nothing here changes on-hand inventory automatically.</p></div>
        <div class="panel">
          <div class="parity-toolbar"><div><b>Sync a group</b><div class="muted">Pull recent message history from Periskope.</div></div><button id="paritySyncGroup" class="parity-btn primary">Sync selected group</button></div>
          <div class="parity-form">
            <label class="wide">Active WhatsApp group<select id="parityGroupSelect"><option value="">Loading groups…</option></select></label>
            <label>Messages to sync<select id="parityGroupLimit"><option value="100">Latest 100</option><option value="250">Latest 250</option><option value="500" selected>Latest 500</option><option value="1000">Latest 1,000</option></select></label>
            <label>Start date (optional)<input id="parityGroupStartDate" type="date"></label>
          </div>
          <div id="parityGroupSyncStatus" class="parity-meta">Select a group and sync messages.</div>
        </div>
        <div class="grid" style="grid-template-columns:minmax(0,1.1fr) minmax(300px,.9fr);gap:14px;margin-top:0">
          <div class="panel"><div class="parity-toolbar"><b>Synced group messages</b><button id="parityLoadGroupMessages" class="parity-btn">Refresh messages</button></div><div id="parityGroupMessages" class="parity-list"><div class="parity-empty">Choose a group to load its message history.</div></div></div>
          <div class="panel"><div class="parity-toolbar"><b>Signals awaiting review</b><button id="parityRefreshSignals" class="parity-btn">Refresh</button></div><div id="parityGroupSignals" class="parity-list"><div class="parity-empty">No product signals loaded.</div></div></div>
        </div>
      </section>
      <section id="parityAutomationsPage" class="hidden parity-page">
        <div class="parity-hero"><div class="hero-label">Rules · Triggers · Actions · Audit trail</div><h1>Workflow Automations</h1><p>Create explicit rules for incoming customer and group messages. Rules can create support tickets, tasks or apply labels. Automated customer replies remain governed by the separate AI setting and are not enabled by these rules.</p></div>
        <div class="grid" style="grid-template-columns:minmax(280px,.75fr) minmax(0,1.25fr);gap:14px;margin-top:0">
          <div class="panel"><h2>Create an automation rule</h2><form id="parityAutomationForm" class="parity-form">
            <label class="wide">Rule name<input name="name" maxlength="100" placeholder="e.g. Bulk order escalation" required></label>
            <label>When<select name="trigger"><option value="customer_message">New customer message</option><option value="group_message">New group message</option></select></label>
            <label>Action<select name="action"><option value="create_task">Create follow-up task</option><option value="create_ticket">Create support ticket</option><option value="apply_label">Apply chat label</option></select></label>
            <label class="wide">Keywords (comma separated)<input name="keywords" placeholder="bulk order, urgent, delivery"></label>
            <label class="wide">Action title / task subject<input name="actionTitle" maxlength="180" placeholder="Manager review required"></label>
            <label>Priority<select name="priority"><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option><option value="low">Low</option></select></label>
            <label>Label (for Apply label)<input name="labels" maxlength="300" placeholder="e.g. bulk-order"></label>
            <label class="wide" style="display:flex;align-items:center;gap:8px"><input style="width:auto" type="checkbox" name="enabled"> Enable rule immediately</label>
            <button class="parity-btn primary wide" type="submit">Save automation rule</button>
          </form><div id="parityAutomationStatus" class="parity-meta"></div></div>
          <div class="panel"><div class="parity-toolbar"><b>Configured rules</b><button id="parityRefreshRules" class="parity-btn">Refresh</button></div><div id="parityAutomationRules" class="parity-list"><div class="parity-empty">Loading rules…</div></div></div>
        </div>
        <div class="panel"><div class="parity-toolbar"><b>Recent automation runs</b><span class="muted">Actions and failures</span></div><div id="parityAutomationRuns" class="parity-list"><div class="parity-empty">No automation runs loaded.</div></div></div>
      </section>
      <section id="parityAnalyticsPage" class="hidden parity-page">
        <div class="parity-hero"><div class="hero-label">Messaging · Team · Support · Supplier signals</div><h1>Operations Analytics</h1><p>Metrics are calculated from messages, group history and webhook data stored in this TOC workspace. They are not estimated where source events are missing.</p></div>
        <div class="parity-toolbar"><div><b>Performance window</b><div class="muted">Select the reporting period.</div></div><div class="actions"><select id="parityAnalyticsDays" class="select"><option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select><button id="parityRefreshAnalytics" class="parity-btn">Refresh</button><button id="parityExportAnalytics" class="parity-btn">Export CSV</button></div></div>
        <div id="parityAnalyticsMetrics" class="parity-metrics"><div class="parity-empty">Loading analytics…</div></div>
        <div class="grid" style="grid-template-columns:minmax(0,1.2fr) minmax(280px,.8fr);gap:14px;margin-top:0">
          <div class="panel"><div class="parity-toolbar"><b>Daily messaging activity</b><span id="parityAnalyticsSource" class="muted"></span></div><div id="parityAnalyticsDaily" class="parity-bars"><div class="parity-empty">No daily data loaded.</div></div></div>
          <div class="panel"><div class="parity-toolbar"><b>Most active groups</b><span class="muted">Synced messages</span></div><div id="parityAnalyticsGroups" class="parity-list"><div class="parity-empty">No group activity loaded.</div></div></div>
        </div>
        <div class="panel"><div class="parity-toolbar"><b>Ticket performance</b><span class="muted">Current Periskope ticket snapshot</span></div><div id="parityTicketMetrics" class="parity-metrics"></div></div>
      </section>
      <section id="parityQuickRepliesPage" class="hidden parity-page">
        <div class="parity-hero"><div class="hero-label">Saved responses · Consistent service</div><h1>Quick Replies</h1><p>Create reusable response snippets for common BrightDay questions. Use them from the inbox composer without retyping.</p></div>
        <div class="grid" style="grid-template-columns:minmax(280px,.7fr) minmax(0,1.3fr);gap:14px;margin-top:0">
          <div class="panel"><h2>Create quick reply</h2><form id="parityQuickReplyForm" class="parity-form">
            <label>Shortcut<input name="shortcut" placeholder="delivery-time" maxlength="40" required></label>
            <label>Title<input name="title" placeholder="Delivery timeline" maxlength="100" required></label>
            <label class="wide">Message<textarea name="message" maxlength="4000" placeholder="Write a reusable WhatsApp response…" required></textarea></label>
            <button class="parity-btn primary wide" type="submit">Save quick reply</button>
          </form></div>
          <div class="panel"><div class="parity-toolbar"><b>Saved replies</b><button id="parityRefreshQuickReplies" class="parity-btn">Refresh</button></div><div id="parityQuickReplies" class="parity-list"><div class="parity-empty">Loading quick replies…</div></div></div>
        </div>
      </section>
      <section id="parityBroadcastHistoryPage" class="hidden parity-page">
        <div class="parity-hero"><div class="hero-label">Campaign tracking</div><h1>Broadcast History</h1><p>Review broadcasts queued from TOC Studios, including recipient counts, timing, provider IDs and the content submitted. Delivery-state updates remain authoritative in Periskope's message queue.</p></div>
        <div class="panel"><div class="parity-toolbar"><b>Recent broadcasts</b><button id="parityRefreshBroadcasts" class="parity-btn">Refresh</button></div><div id="parityBroadcasts" class="parity-list"><div class="parity-empty">Loading broadcast history…</div></div></div>
      </section>
      <section id="parityBulkActionsPage" class="hidden parity-page">
        <div class="parity-hero"><div class="hero-label">Workspace productivity</div><h1>Bulk Chat Actions</h1><p>Load the connected chat list, select conversations or groups, then apply labels, mark read, enable AI/flagging, close/reopen chats or add members to selected groups. Pin/archive aren't shown because a documented API control was not available in the current reference.</p></div>
        <div class="panel">
          <div class="parity-toolbar"><div><b>Connected chat list</b><div class="muted">Up to 200 chats per page · select exactly the conversations to change.</div></div><div class="actions"><select id="parityChatTypeFilter" class="select"><option value="">All chats</option><option value="individual">1:1 chats</option><option value="group">Groups</option></select><input id="parityChatSearch" class="field" style="max-width:220px" placeholder="Search chats…"><button id="parityLoadChats" class="parity-btn">Load chats</button><button id="parityExportChats" class="parity-btn">Export CSV</button></div></div>
          <div class="parity-toolbar"><label style="display:flex;align-items:center;gap:7px;font-size:11px;color:#778097"><input id="paritySelectAllChats" type="checkbox" style="width:auto"> Select all visible</label><span id="paritySelectedChatCount" class="parity-badge">0 selected</span></div>
          <div id="parityChatList" class="parity-list"><div class="parity-empty">Load the Periskope chat list to begin.</div></div>
        </div>
        <div class="panel"><form id="parityBulkActionForm" class="parity-form">
          <label>Action<select name="action"><option value="apply_labels">Add labels</option><option value="clear_labels">Remove all labels</option><option value="mark_read">Mark as read</option><option value="enable_ai">Enable AI Agent</option><option value="disable_ai">Disable AI Agent</option><option value="enable_flagging">Enable AI Flagging</option><option value="disable_flagging">Disable AI Flagging</option><option value="close">Close chats</option><option value="reopen">Reopen chats</option><option value="assign">Assign to team member</option><option value="unassign">Unassign from member</option><option value="set_custom_properties">Set custom-property values</option><option value="add_group_members">Add members to groups</option></select></label>
          <label id="parityBulkLabelField">Labels<input name="labels" placeholder="e.g. priority, bulk-order" maxlength="500"></label>
          <label id="parityBulkAssigneeField" hidden>Assignee email<input name="assigned_to" type="email" placeholder="manager@brightday.co.in"></label>
          <label id="parityBulkPropertiesField" class="wide" hidden>Custom property values (JSON)<textarea name="custom_properties" placeholder='{"Occasion":"Anniversary","Customer type":"VIP"}'></textarea></label>
          <label id="parityBulkMemberField" class="wide" hidden>Member phone numbers (country code + digits, comma or line separated)<textarea name="participants" placeholder="919876543210, 919812345678"></textarea></label>
          <button class="parity-btn primary wide" type="submit">Apply action to selected chats</button>
        </form><div id="parityBulkLabelStatus" class="parity-meta"></div></div>
      </section>
      <section id="parityScheduledMessagesPage" class="hidden parity-page">
        <div class="parity-hero"><div class="hero-label">One-off · Recurring · Team reminders</div><h1>Scheduled WhatsApp Messages</h1><p>Create single or recurring messages through Periskope, pause/resume a series, skip the next run, edit pending content and delete schedules. All send times are stored in UTC by Periskope.</p></div>
        <div class="grid" style="grid-template-columns:minmax(280px,.8fr) minmax(0,1.2fr);gap:14px;margin-top:0">
          <div class="panel"><h2>Schedule a message</h2><form id="parityScheduledForm" class="parity-form">
            <label class="wide">WhatsApp chat ID<input name="chat_id" placeholder="919876543210@c.us or 120363…@g.us" required></label>
            <label class="wide">Message<textarea name="message" maxlength="4000" placeholder="Write a reminder or follow-up…" required></textarea></label>
            <label>Send date & time<input name="scheduled_at" type="datetime-local" required></label>
            <label>Repeat<select name="repeat_interval"><option value="">Do not repeat</option><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option><option value="year">Yearly</option></select></label>
            <label id="parityRepeatEveryField" hidden>Repeat every<input name="repeat_value" type="number" min="1" max="365" value="1"></label>
            <label id="parityRepeatDaysField" hidden>Days (weekly, comma separated)<input name="repeat_days" placeholder="monday,friday"></label>
            <label id="parityRepeatEndField" hidden>Repeat until (optional)<input name="repeat_ends" type="date"></label>
            <button class="parity-btn primary wide" type="submit">Create scheduled message</button>
          </form><div id="parityScheduledStatus" class="parity-meta"></div></div>
          <div class="panel"><div class="parity-toolbar"><b>Scheduled messages</b><button id="parityRefreshScheduled" class="parity-btn">Refresh</button></div><div id="parityScheduledList" class="parity-list"><div class="parity-empty">Loading scheduled messages…</div></div></div>
        </div>
      </section>
      <section id="parityCustomPropertiesPage" class="hidden parity-page">
        <div class="parity-hero"><div class="hero-label">Structured customer and ticket data</div><h1>Custom Properties</h1><p>Create Periskope custom fields for chats and tickets, including text, date, file, dropdown and picklist values. Existing property values can be applied through the chat update workflow.</p></div>
        <div class="grid" style="grid-template-columns:minmax(280px,.8fr) minmax(0,1.2fr);gap:14px;margin-top:0">
          <div class="panel"><h2>Create a custom property</h2><form id="parityPropertyForm" class="parity-form">
            <label class="wide">Property name<input name="name" maxlength="100" placeholder="e.g. Occasion" required></label>
            <label>Applies to<select name="type"><option value="chat">Chats</option><option value="ticket">Tickets</option></select></label>
            <label>Value type<select name="kind"><option value="text">Text</option><option value="date">Date</option><option value="file">File</option><option value="dropdown">Dropdown</option><option value="picklist">Picklist</option></select></label>
            <label class="wide" id="parityPropertyOptionsField" hidden>Options (comma separated)<input name="options" placeholder="Birthday, Anniversary, Congratulations"></label>
            <label class="wide">Section name (optional)<input name="section" placeholder="Customer details"></label>
            <label class="wide"><span><input name="mandatory" type="checkbox" style="width:auto"> Required field (tickets only)</span></label>
            <button class="parity-btn primary wide" type="submit">Create property</button>
          </form><div id="parityPropertyStatus" class="parity-meta"></div></div>
          <div class="panel"><div class="parity-toolbar"><b>Workspace properties</b><div class="actions"><select id="parityPropertyTypeFilter" class="select"><option value="">Chats & tickets</option><option value="chat">Chats</option><option value="ticket">Tickets</option></select><button id="parityRefreshProperties" class="parity-btn">Refresh</button></div></div><div id="parityProperties" class="parity-list"><div class="parity-empty">Loading custom properties…</div></div></div>
        </div>
      </section>
    `);
  }

  async function loadGroupOptions(){
    const select=$('#parityGroupSelect'); if(!select)return;
    select.innerHTML='<option value="">Loading groups…</option>';
    try{
      const d=await api('/api/integrations/periskope/groups');
      const groups=(d.groups||[]).filter(g=>(d.selectedChatIds||[]).includes(g.chatId));
      select.innerHTML=groups.length?groups.map(g=>'<option value="'+esc(g.chatId)+'">'+esc(g.name||g.chatId)+'</option>').join(''):'<option value="">No active groups selected</option>';
      if(groups.length)await loadGroupMessages();
      else $('#parityGroupMessages').innerHTML='<div class="parity-empty">Select active groups in Group Settings before syncing message history.</div>';
      $('#parityGroupSyncStatus').textContent=d.demo?'Sample group data · demo workspace':'Connected groups: '+groups.length;
    }catch(e){select.innerHTML='<option value="">Unable to load groups</option>';$('#parityGroupSyncStatus').textContent=e.message;}
  }

  async function loadGroupMessages(){
    const chatId=$('#parityGroupSelect')?.value;if(!chatId)return;
    const target=$('#parityGroupMessages');target.innerHTML='<div class="parity-empty">Loading message history…</div>';
    try{
      const d=await api('/api/integrations/periskope/groups/'+encodeURIComponent(chatId)+'/messages?limit=120');
      const rows=d.messages||[];
      target.innerHTML=rows.length?rows.map(m=>'<article class="parity-row"><div class="parity-row-main"><b>'+esc(m.author||m.senderPhone||'Group member')+' · '+(m.fromMe?'Team':'Incoming')+'</b><p>'+esc(m.body||'[Media / non-text message]')+'</p><div class="parity-meta">'+date(m.createdAt)+' · '+esc(m.messageType||'message')+'</div></div></article>').join(''):'<div class="parity-empty">No stored group messages yet. Click Sync selected group to fetch history.</div>';
    }catch(e){target.innerHTML='<div class="parity-empty">'+esc(e.message)+'</div>';}
  }

  async function syncGroup(){
    const chatId=$('#parityGroupSelect')?.value;if(!chatId)return notify('Choose an active group first.');
    const button=$('#paritySyncGroup');button.disabled=true;button.textContent='Syncing…';
    try{
      const dateValue=$('#parityGroupStartDate').value;
      const body={limit:Number($('#parityGroupLimit').value||500)};
      if(dateValue)body.start_time=dateValue+'T00:00:00Z';
      const d=await api('/api/integrations/periskope/groups/'+encodeURIComponent(chatId)+'/sync',{method:'POST',body:json(body)});
      $('#parityGroupSyncStatus').textContent=(d.demo?'Demo sync':'Sync complete')+' · '+d.fetched+' messages fetched · '+d.signals+' candidate signals found';
      await Promise.all([loadGroupMessages(),loadGroupSignals()]);
    }catch(e){$('#parityGroupSyncStatus').textContent=e.message;}
    finally{button.disabled=false;button.textContent='Sync selected group';}
  }

  async function loadGroupSignals(){
    const target=$('#parityGroupSignals');target.innerHTML='<div class="parity-empty">Loading signals…</div>';
    try{
      const d=await api('/api/integrations/periskope/group-signals?status=pending&limit=100');
      const rows=d.signals||[];
      target.innerHTML=rows.length?rows.map(x=>'<article class="parity-row"><div class="parity-row-main"><b>'+esc(x.productName)+' · '+esc(x.signalType)+'</b><p>'+esc(x.evidence)+'</p><div class="parity-meta">'+esc(x.groupName||x.chatId)+' · '+date(x.createdAt)+' · confidence '+Math.round((x.confidence||0)*100)+'%</div><div class="parity-meta">'+(x.quantity!=null?'Quantity: '+esc(x.quantity)+' '+esc(x.unit||'')+' · ':'')+(x.price!=null?'Price: '+money(x.price):'')+(x.availability!=='unknown'?' · '+esc(x.availability):'')+'</div><div class="parity-actions" style="margin-top:8px"><button class="parity-btn primary" data-signal-action="approve" data-signal-id="'+esc(x.id)+'">Approve signal</button><button class="parity-btn" data-signal-action="dismiss" data-signal-id="'+esc(x.id)+'">Dismiss</button></div></div><span class="parity-badge pending">Pending review</span></article>').join(''):'<div class="parity-empty">No candidate signals awaiting review. Sync a selected group to extract new product mentions.</div>';
      target.querySelectorAll('[data-signal-action]').forEach(b=>b.addEventListener('click',()=>reviewSignal(b.dataset.signalId,b.dataset.signalAction,b)));
    }catch(e){target.innerHTML='<div class="parity-empty">'+esc(e.message)+'</div>';}
  }

  async function reviewSignal(id,action,button){
    button.disabled=true;
    try{
      const d=await api('/api/integrations/periskope/group-signals/'+encodeURIComponent(id)+'/review',{method:'PATCH',body:json({action})});
      notify(d.message||'Signal updated.');await Promise.all([loadGroupSignals(),loadAnalytics()]);
    }catch(e){notify(e.message);}
    finally{button.disabled=false;}
  }

  async function loadAutomationRules(){
    const list=$('#parityAutomationRules');if(!list)return;
    list.innerHTML='<div class="parity-empty">Loading rules…</div>';
    try{
      const d=await api('/api/automation/rules');
      const rows=d.rules||[];
      list.innerHTML=rows.length?rows.map(r=>'<article class="parity-row"><div class="parity-row-main"><b>'+esc(r.name)+'</b><p>'+esc(r.trigger.replace('_',' '))+' → '+esc(r.action.replace('_',' '))+(r.keywords?.length?' · when message contains '+esc(r.keywords.join(', ')):' · all messages')+'</p><div class="parity-meta">'+esc(r.runCount||0)+' runs · last: '+esc(r.lastRunStatus||'never')+' · '+date(r.lastRunAt)+'</div></div><div class="parity-actions"><span class="parity-badge '+(r.enabled?'enabled':'')+'">'+(r.enabled?'Enabled':'Disabled')+'</span><button class="parity-btn" data-rule-toggle="'+esc(r.id)+'" data-enabled="'+(!r.enabled)+'">'+(r.enabled?'Disable':'Enable')+'</button><button class="parity-btn" data-rule-delete="'+esc(r.id)+'">Delete</button></div></article>').join(''):'<div class="parity-empty">No rules yet. Add a workflow using the form.</div>';
      list.querySelectorAll('[data-rule-toggle]').forEach(b=>b.addEventListener('click',()=>updateRule(b.dataset.ruleToggle,{enabled:b.dataset.enabled==='true'})));
      list.querySelectorAll('[data-rule-delete]').forEach(b=>b.addEventListener('click',()=>deleteRule(b.dataset.ruleDelete)));
    }catch(e){list.innerHTML='<div class="parity-empty">'+esc(e.message)+'</div>';}
  }

  async function updateRule(id,values){
    try{await api('/api/automation/rules/'+encodeURIComponent(id),{method:'PATCH',body:json(values)});await loadAutomationRules();}
    catch(e){notify(e.message);}
  }
  async function deleteRule(id){
    if(!confirm('Delete this automation rule?'))return;
    try{await api('/api/automation/rules/'+encodeURIComponent(id),{method:'DELETE'});await loadAutomationRules();}
    catch(e){notify(e.message);}
  }
  async function loadAutomationRuns(){
    const list=$('#parityAutomationRuns');if(!list)return;
    try{
      const d=await api('/api/automation/runs?limit=60');
      const rows=d.runs||[];
      list.innerHTML=rows.length?rows.map(r=>'<article class="parity-row"><div class="parity-row-main"><b>'+esc(r.ruleName||'Automation rule')+'</b><p>'+esc(r.chatId||'')+(r.error?' · '+esc(r.error):'')+'</p><div class="parity-meta">'+date(r.createdAt)+' · '+esc(r.status)+'</div></div><span class="parity-badge '+esc(r.status)+'">'+esc(r.status)+'</span></article>').join(''):'<div class="parity-empty">No automation runs yet.</div>';
    }catch(e){list.innerHTML='<div class="parity-empty">'+esc(e.message)+'</div>';}
  }

  async function loadAnalytics(){
    const metrics=$('#parityAnalyticsMetrics');if(!metrics)return;
    metrics.innerHTML='<div class="parity-empty">Calculating metrics…</div>';
    try{
      const d=await api('/api/analytics/overview?days='+encodeURIComponent($('#parityAnalyticsDays').value||7));
      lastAnalyticsData=d;
      const m=d.metrics||{};
      const cards=[
        ['Incoming 1:1 messages',m.incoming??0],['Outgoing 1:1 messages',m.outgoing??0],['Active chats',m.activeChats??0],['Group messages',m.groupMessages??0],
        ['Pending product signals',m.pendingSignals??0],['Automation runs',m.automationRuns??0],['Automation failures',m.automationFailures??0],['Median first response',m.medianFirstResponseMinutes==null?'—':Math.round(m.medianFirstResponseMinutes)+' min']
      ];
      metrics.innerHTML=cards.map(([label,value])=>'<div class="parity-metric"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>').join('');
      $('#parityAnalyticsSource').textContent=d.source||'';
      const daily=d.daily||[],max=Math.max(1,...daily.map(x=>x.incoming+x.outgoing+x.groupMessages));
      $('#parityAnalyticsDaily').innerHTML=daily.length?daily.map(x=>'<div class="parity-bar-row"><span>'+esc(x.date.slice(5))+'</span><div class="parity-bar"><span style="width:'+Math.max(2,((x.incoming+x.outgoing+x.groupMessages)/max)*100)+'%"></span></div><b>'+esc(x.incoming+x.outgoing+x.groupMessages)+'</b></div>').join(''):'<div class="parity-empty">No stored messages in this period yet. Metrics populate as Periskope webhooks and group syncs arrive.</div>';
      const groups=d.topGroups||[];
      $('#parityAnalyticsGroups').innerHTML=groups.length?groups.map(x=>'<div class="parity-row"><div class="parity-row-main"><b>'+esc(x.name)+'</b><div class="parity-meta">'+esc(x.chatId)+'</div></div><span class="parity-badge">'+esc(x.messages)+' msgs</span></div>').join(''):'<div class="parity-empty">No group messages synced in this period.</div>';
      const t=d.ticketMetrics||{};
      $('#parityTicketMetrics').innerHTML=[['Open tickets',t.open||0],['In progress',t.inProgress||0],['Unassigned',t.unassigned||0]].map(([k,v])=>'<div class="parity-metric"><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('');
    }catch(e){metrics.innerHTML='<div class="parity-empty">'+esc(e.message)+'</div>';}
  }
  function exportAnalytics(){
    const rows=[['Date','Incoming','Outgoing','Group messages']];
    (lastAnalyticsData?.daily||[]).forEach(x=>rows.push([x.date,x.incoming||0,x.outgoing||0,x.groupMessages||0]));
    const csv=rows.map(row=>row.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='toc-operations-analytics.csv';a.click();URL.revokeObjectURL(a.href);
  }

  async function loadQuickReplies(){
    const list=$('#parityQuickReplies');if(!list)return;
    try{
      const d=await api('/api/quick-replies');const rows=d.quickReplies||[];
      list.innerHTML=rows.length?rows.map(x=>'<article class="parity-row"><div class="parity-row-main"><b>'+esc(x.title)+' <span class="parity-badge">/'+esc(x.shortcut)+'</span></b><p>'+esc(x.message)+'</p></div><button class="parity-btn" data-delete-quick="'+esc(x.id)+'">Delete</button></article>').join(''):'<div class="parity-empty">No saved replies yet.</div>';
      list.querySelectorAll('[data-delete-quick]').forEach(b=>b.addEventListener('click',async()=>{if(!confirm('Delete this quick reply?'))return;await api('/api/quick-replies/'+encodeURIComponent(b.dataset.deleteQuick),{method:'DELETE'});await loadQuickReplies();}));
      renderQuickReplyDock(rows);
    }catch(e){list.innerHTML='<div class="parity-empty">'+esc(e.message)+'</div>';}
  }

  function renderQuickReplyDock(rows){
    const form=$('#replyForm');if(!form)return;
    let dock=$('#parityQuickReplyDock');if(!dock){dock=document.createElement('div');dock.id='parityQuickReplyDock';dock.className='parity-quick-dock';form.parentNode.insertBefore(dock,form);}
    dock.innerHTML=(rows||[]).slice(0,12).map(x=>'<button class="parity-chip" type="button" data-insert-quick="'+esc(x.id)+'">'+esc(x.title)+'</button>').join('');
    dock.querySelectorAll('[data-insert-quick]').forEach(b=>b.addEventListener('click',()=>{
      const item=(rows||[]).find(x=>x.id===b.dataset.insertQuick);if(!item)return;
      const input=$('#replyForm [name="message"]');if(input){input.value=item.message;input.focus();}
    }));
  }

  async function loadBroadcastHistory(){
    const list=$('#parityBroadcasts');if(!list)return;
    list.innerHTML='<div class="parity-empty">Loading broadcast history…</div>';
    try{
      const d=await api('/api/integrations/periskope/broadcasts?limit=100');const rows=d.broadcasts||[];
      list.innerHTML=rows.length?rows.map(x=>'<article class="parity-row"><div class="parity-row-main"><b>'+esc(x.broadcastId||'Queued broadcast')+' · '+esc(x.recipientCount||x.chatIds?.length||0)+' recipients</b><p>'+esc(x.message||'').slice(0,260)+'</p><div class="parity-meta">'+date(x.createdAt)+(x.scheduledAt?' · scheduled '+date(x.scheduledAt):' · submitted immediately')+' · delay '+esc(x.delay??2)+'s</div></div><span class="parity-badge '+esc(x.status)+'">'+esc(x.status)+'</span></article>').join(''):'<div class="parity-empty">No broadcasts submitted through TOC yet.</div>';
    }catch(e){list.innerHTML='<div class="parity-empty">'+esc(e.message)+'</div>';}
  }

  async function submitAutomation(event){
    event.preventDefault();const form=new FormData(event.currentTarget);
    const keywords=String(form.get('keywords')||'').split(',').map(x=>x.trim()).filter(Boolean);
    const button=event.submitter;button.disabled=true;
    try{
      await api('/api/automation/rules',{method:'POST',body:json({
        name:form.get('name'),trigger:form.get('trigger'),action:form.get('action'),keywords,labels:form.get('labels'),
        actionTitle:form.get('actionTitle'),priority:form.get('priority'),enabled:form.get('enabled')==='on'
      })});
      event.currentTarget.reset();$('#parityAutomationStatus').textContent='Rule saved. It will run only when its trigger and keyword conditions match.';
      await loadAutomationRules();
    }catch(e){$('#parityAutomationStatus').textContent=e.message;}
    finally{button.disabled=false;}
  }

  async function submitQuickReply(event){
    event.preventDefault();const form=new FormData(event.currentTarget);const button=event.submitter;button.disabled=true;
    try{await api('/api/quick-replies',{method:'POST',body:json({shortcut:form.get('shortcut'),title:form.get('title'),message:form.get('message')})});event.currentTarget.reset();await loadQuickReplies();}
    catch(e){notify(e.message);}
    finally{button.disabled=false;}
  }

  async function submitBulkLabels(event){
    event.preventDefault();const form=new FormData(event.currentTarget);
    const ids=[...new Set(String(form.get('chatIds')||'').split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean))];
    if(!ids.length)return notify('Enter at least one chat ID.');
    const status=$('#parityBulkLabelStatus');
    try{const d=await api('/api/integrations/periskope/chats/labels',{method:'PATCH',body:json({chat_ids:ids,labels:form.get('labels')})});status.textContent='Labels applied to '+ids.length+' chats.';}
    catch(e){status.textContent=e.message;}
  }

  function loadPage(name){
    hideParityPages();
    const map={
      'group-messages':'parityGroupMessagesPage','automations':'parityAutomationsPage','analytics':'parityAnalyticsPage',
      'quick-replies':'parityQuickRepliesPage','broadcast-history':'parityBroadcastHistoryPage','bulk-ops':'parityBulkActionsPage'
    };
    const id=map[name];if(!id)return;
    $('#'+id)?.classList.remove('hidden');
    if(name==='group-messages'){loadGroupOptions();loadGroupSignals();}
    if(name==='automations'){loadAutomationRules();loadAutomationRuns();}
    if(name==='analytics')loadAnalytics();
    if(name==='quick-replies')loadQuickReplies();
    if(name==='broadcast-history')loadBroadcastHistory();
  }

  function bind(){
    injectNavigation();
    injectPages();
    document.addEventListener('click',event=>{
      const button=event.target.closest('[data-page]');if(!button)return;
      hideParityPages();
      const target=button.dataset.page;
      if(['group-messages','automations','analytics','quick-replies','broadcast-history','bulk-ops'].includes(target)){
        event.preventDefault();
        if(typeof window.nav==='function')window.nav(target);
        loadPage(target);
      }else if(target==='inbox'){
        // Quick replies are loaded after the owner has an authenticated session.
        loadQuickReplies();
      }
    });
    $('#paritySyncGroup')?.addEventListener('click',syncGroup);
    $('#parityGroupSelect')?.addEventListener('change',loadGroupMessages);
    $('#parityLoadGroupMessages')?.addEventListener('click',loadGroupMessages);
    $('#parityRefreshSignals')?.addEventListener('click',loadGroupSignals);
    $('#parityRefreshRules')?.addEventListener('click',()=>{loadAutomationRules();loadAutomationRuns();});
    $('#parityAutomationForm')?.addEventListener('submit',submitAutomation);
    $('#parityAnalyticsDays')?.addEventListener('change',loadAnalytics);
    $('#parityRefreshAnalytics')?.addEventListener('click',loadAnalytics);
    $('#parityExportAnalytics')?.addEventListener('click',exportAnalytics);
    $('#parityQuickReplyForm')?.addEventListener('submit',submitQuickReply);
    $('#parityRefreshQuickReplies')?.addEventListener('click',loadQuickReplies);
    $('#parityRefreshBroadcasts')?.addEventListener('click',loadBroadcastHistory);
    $('#parityBulkLabelForm')?.addEventListener('submit',submitBulkLabels);
    // Populate shortcuts in the inbox as soon as the saved replies API is available.
    if($('#replyForm'))loadQuickReplies();
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});
  else bind();
})();
