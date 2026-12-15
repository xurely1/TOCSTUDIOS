(function(){
 async function bootInventoryModule(){

let STORES=['Narsingi','Gachibowli','Kokapet'];
const ORDER_PLAN={
 weekday:{
  Narsingi:{'Rose - Red':4,'Rose - White':2,'Rose - Dark Pink':2,'Rose - Aqua':3,'Rose - Avalanche':3,'Rose - Orange':1,'Rose - Purple':2,'Rose - Peach':2,'Rose - Yellow':1,'Rose - Jumelia':3,'Carnation - Pink':1,'Carnation - White':1,'Carnation - Yellow':1,'Carnation - Double Colour':1,'Sunflower - Yellow':3,'Asiatic Lily - White':1,'Asiatic Lily - Pink':1,'Asiatic Lily - Yellow':1,'Asiatic Lily - Orange':1,'Oriental Lily - White':1,'Oriental Lily - Pink':1,'Oriental Lily - Maroon':1,'Chrysanthemum - White':2,'Chrysanthemum - Yellow':2,'Chrysanthemum - Pink':1,'Chrysanthemum - Red':1,'Chrysanthemum - Purple':1,'Santro - White':1,'Santro - Pink':1,'Santro - Yellow':1,'Button - Green':3,'Alstroemeria - Mixed':1,'Gypsies - Mixed':3,'Orchid - Mixed':3,'Gerbera - Red':1,'Gerbera - White':1,'Gerbera - Pink':1,'Gerbera - Yellow':1,'Gerbera - Orange':1,'Gerbera - Purple':1,'Tube Rose - White':2,'Eucalyptus - Green':2,'Song of India - Green':2,'Dracaena - Green':2,'Monstera Leaf - Green':1,'Leather Fern - Green':1},
  Gachibowli:{'Rose - Red':3,'Rose - White':2,'Rose - Dark Pink':1,'Rose - Aqua':2,'Rose - Avalanche':2,'Rose - Orange':1,'Rose - Purple':1,'Rose - Peach':1,'Rose - Yellow':1,'Rose - Jumelia':2,'Carnation - Pink':1,'Carnation - White':1,'Carnation - Yellow':1,'Carnation - Double Colour':1,'Sunflower - Yellow':2,'Asiatic Lily - White':1,'Asiatic Lily - Pink':1,'Asiatic Lily - Yellow':1,'Asiatic Lily - Orange':1,'Oriental Lily - White':1,'Oriental Lily - Pink':1,'Oriental Lily - Maroon':1,'Chrysanthemum - White':2,'Chrysanthemum - Yellow':2,'Chrysanthemum - Pink':1,'Chrysanthemum - Red':1,'Chrysanthemum - Purple':1,'Santro - Mixed':1,'Button - Green':2,'Gypsies - Mixed':3,'Orchid - Mixed':2,'Gerbera - Red':1,'Gerbera - White':1,'Gerbera - Pink':1,'Gerbera - Yellow':1,'Gerbera - Orange':1,'Gerbera - Purple':1,'Tube Rose - White':1,'Eucalyptus - Green':2,'Song of India - Green':2,'Dracaena - Green':2,'Monstera Leaf - Green':1,'Leather Fern - Green':1},
  Kokapet:{'Rose - Red':2,'Rose - White':1,'Rose - Dark Pink':1,'Rose - Aqua':2,'Rose - Avalanche':1,'Rose - Orange':1,'Rose - Purple':1,'Rose - Peach':1,'Rose - Yellow':1,'Rose - Jumelia':1,'Carnation - Pink':1,'Carnation - White':1,'Carnation - Yellow':1,'Carnation - Double Colour':1,'Sunflower - Yellow':1,'Asiatic Lily - White':1,'Asiatic Lily - Pink':1,'Asiatic Lily - Yellow':1,'Asiatic Lily - Orange':1,'Oriental Lily - White':1,'Oriental Lily - Pink':1,'Oriental Lily - Maroon':1,'Chrysanthemum - White':1,'Chrysanthemum - Yellow':1,'Chrysanthemum - Pink':1,'Chrysanthemum - Red':1,'Chrysanthemum - Purple':1,'Santro - Mixed':1,'Button - Green':2,'Gypsies - Mixed':3,'Orchid - Mixed':2,'Gerbera - Red':1,'Gerbera - White':1,'Gerbera - Pink':1,'Gerbera - Yellow':1,'Gerbera - Orange':1,'Gerbera - Purple':1,'Tube Rose - White':1,'Eucalyptus - Green':2,'Song of India - Green':2,'Dracaena - Green':2,'Monstera Leaf - Green':1,'Leather Fern - Green':1}
 },
 weekend:{
  Narsingi:{'Rose - Red':6,'Rose - White':3,'Rose - Dark Pink':3,'Rose - Aqua':4,'Rose - Avalanche':4,'Rose - Orange':2,'Rose - Purple':2,'Rose - Peach':2,'Rose - Yellow':2,'Rose - Jumelia':4,'Carnation - Pink':2,'Carnation - White':2,'Carnation - Yellow':1,'Carnation - Double Colour':2,'Sunflower - Yellow':4,'Asiatic Lily - White':1,'Asiatic Lily - Pink':1,'Asiatic Lily - Yellow':1,'Asiatic Lily - Orange':1,'Oriental Lily - White':1,'Oriental Lily - Pink':1,'Oriental Lily - Maroon':1,'Chrysanthemum - White':2,'Chrysanthemum - Yellow':2,'Chrysanthemum - Pink':1,'Chrysanthemum - Red':1,'Chrysanthemum - Purple':1,'Santro - White':1,'Santro - Pink':1,'Santro - Yellow':1,'Button - Green':3,'Alstroemeria - Mixed':1,'Gypsies - Mixed':3,'Orchid - Mixed':3,'Gerbera - Red':1,'Gerbera - White':1,'Gerbera - Pink':1,'Gerbera - Yellow':1,'Gerbera - Orange':1,'Gerbera - Purple':1,'Tube Rose - White':2,'Eucalyptus - Green':2,'Song of India - Green':2,'Dracaena - Green':2,'Monstera Leaf - Green':1,'Leather Fern - Green':1},
  Gachibowli:{'Rose - Red':3,'Rose - White':2,'Rose - Dark Pink':1,'Rose - Aqua':2,'Rose - Avalanche':2,'Rose - Orange':1,'Rose - Purple':1,'Rose - Peach':1,'Rose - Yellow':1,'Rose - Jumelia':2,'Carnation - Pink':1,'Carnation - White':1,'Carnation - Yellow':1,'Carnation - Double Colour':1,'Sunflower - Yellow':2,'Asiatic Lily - White':1,'Asiatic Lily - Pink':1,'Asiatic Lily - Yellow':1,'Asiatic Lily - Orange':1,'Oriental Lily - White':1,'Oriental Lily - Pink':1,'Oriental Lily - Maroon':1,'Chrysanthemum - White':2,'Chrysanthemum - Yellow':2,'Chrysanthemum - Pink':1,'Chrysanthemum - Red':1,'Chrysanthemum - Purple':1,'Santro - Mixed':1,'Button - Green':2,'Gypsies - Mixed':3,'Orchid - Mixed':2,'Gerbera - Red':1,'Gerbera - White':1,'Gerbera - Pink':1,'Gerbera - Yellow':1,'Gerbera - Orange':1,'Gerbera - Purple':1,'Tube Rose - White':1,'Eucalyptus - Green':2,'Song of India - Green':2,'Dracaena - Green':2,'Monstera Leaf - Green':1,'Leather Fern - Green':1},
  Kokapet:{'Rose - Red':3,'Rose - White':1,'Rose - Dark Pink':1,'Rose - Aqua':2,'Rose - Avalanche':1,'Rose - Orange':1,'Rose - Purple':1,'Rose - Peach':1,'Rose - Yellow':1,'Rose - Jumelia':1,'Carnation - Pink':1,'Carnation - White':1,'Carnation - Yellow':1,'Carnation - Double Colour':1,'Sunflower - Yellow':1,'Asiatic Lily - White':1,'Asiatic Lily - Pink':1,'Asiatic Lily - Yellow':1,'Asiatic Lily - Orange':1,'Oriental Lily - White':1,'Oriental Lily - Pink':1,'Oriental Lily - Maroon':1,'Chrysanthemum - White':1,'Chrysanthemum - Yellow':1,'Chrysanthemum - Pink':1,'Chrysanthemum - Red':1,'Chrysanthemum - Purple':1,'Santro - Mixed':1,'Button - Green':2,'Gypsies - Mixed':3,'Orchid - Mixed':2,'Gerbera - Red':1,'Gerbera - White':1,'Gerbera - Pink':1,'Gerbera - Yellow':1,'Gerbera - Orange':1,'Gerbera - Purple':1,'Tube Rose - White':1,'Eucalyptus - Green':2,'Song of India - Green':2,'Dracaena - Green':2,'Monstera Leaf - Green':1,'Leather Fern - Green':1}
 }
};
function orderPlanType(date){const d=new Date((date||today())+'T12:00:00').getDay();return d===5||d===6||d===0?'weekend':'weekday'}
function plannedBunches(store,flower,date){const type=orderPlanType(date);return Number(ORDER_PLAN[type]?.[store]?.[flowerName(flower)]||ORDER_PLAN[type]?.[store]?.[flower]||0)}
function combinedStock(flowerId){return state.stock.filter(s=>s.flowerId===flowerId).reduce((n,s)=>n+closing(s),0)}
function getFlowerRequestStatus(store,flowerId,qty,date){const f=getFlowerById(flowerId);const plan=plannedBunches(store,f?.name,date);const bunches=state.bunchSizes?.[flowerId];const plannedUnits=bunches?plan*Number(bunches):null;return {plan,plannedUnits,combined:combinedStock(flowerId),overAllocation:plannedUnits!==null&&qty>plannedUnits,needsBunchSize:plan>0&&!bunches}}

const SEED_NAMES=[
['Rose','Red'],['Rose','White'],['Rose','Dark Pink'],['Rose','Aqua'],['Rose','Avalanche'],['Rose','Orange'],['Rose','Purple'],['Rose','Peach'],['Rose','Yellow'],['Rose','Jumelia'],
['Carnation','Pink'],['Carnation','White'],['Carnation','Yellow'],['Carnation','Double Colour'],['Sunflower','Yellow'],
['Asiatic Lily','White'],['Asiatic Lily','Pink'],['Asiatic Lily','Yellow'],['Asiatic Lily','Orange'],['Oriental Lily','White'],['Oriental Lily','Pink'],['Oriental Lily','Maroon'],
['Chrysanthemum','White'],['Chrysanthemum','Yellow'],['Chrysanthemum','Pink'],['Chrysanthemum','Red'],['Chrysanthemum','Purple'],
['Santro','White'],['Santro','Pink'],['Santro','Yellow'],['Button','Green'],['Button','White'],['Button','Yellow'],['Button','Pink'],
['Alstroemeria','Mixed'],['Gypsies','Mixed'],['Orchid','Mixed'],['Gerbera','Red'],['Gerbera','White'],['Gerbera','Pink'],['Gerbera','Yellow'],['Gerbera','Orange'],['Gerbera','Purple'],
['Tube Rose','White'],['Eucalyptus','Green'],['Song of India','Green'],['Dracaena','Green'],['Monstera Leaf','Green'],['Leather Fern','Green']
];
const inv$=id=>document.getElementById(id);
const today=()=>new Date().toISOString().slice(0,10);
const money=n=>'₹'+(Number(n)||0).toLocaleString('en-IN',{minimumFractionDigits:0,maximumFractionDigits:2});
const uid=()=>Math.random().toString(36).slice(2,10);
function freshState(){
 const flowers=SEED_NAMES.map(([category,color])=>({id:uid(),name:category+' - '+color,category,type:'flower',active:true,supplierId:''}));
 return {flowers,suppliers:[],stock:[],requests:[],movements:[],prices:[],payments:[],dailySales:[],allotments:[],bunchSizes:{},date:today()};
}

let state=freshState();
let serverRevision=0,inventoryReady=false,saveTimer=null,saveBusy=false,saveQueued=false,saveConflict=false;
const initialInventory=await window.tocApi('/api/inventory/state');
serverRevision=Number(initialInventory.revision||0);
if(initialInventory.state&&typeof initialInventory.state==='object')state=initialInventory.state;
if(!initialInventory.state&&window.tocPreviewDemo){
 const demoBalances=[
  ['Rose - Red','Narsingi',42,30],['Rose - Red','Gachibowli',26,30],['Rose - Red','Kokapet',18,30],
  ['Rose - White','Narsingi',34,28],['Rose - White','Gachibowli',22,28],['Rose - White','Kokapet',15,28],
  ['Sunflower - Yellow','Narsingi',18,34],['Sunflower - Yellow','Gachibowli',12,34],['Sunflower - Yellow','Kokapet',24,34],
  ['Orchid - Mixed','Narsingi',16,48],['Orchid - Mixed','Gachibowli',12,48],['Orchid - Mixed','Kokapet',8,48]
 ];
 state.stock=demoBalances.map(([name,store,qty,cost])=>{const f=state.flowers.find(x=>x.name===name);return f?{id:uid(),store,flowerId:f.id,opening:qty,received:0,rejected:0,waste:0,sold:0,transferIn:0,transferOut:0,purchaseSpend:0,avgCost:cost}:null}).filter(Boolean);
 state.movements=[];
}
if(Array.isArray(window.tocStoreNames)&&window.tocStoreNames.length)STORES=window.tocStoreNames;
['flowers','suppliers','stock','requests','movements','prices','payments','dailySales','allotments'].forEach(key=>{if(!Array.isArray(state[key]))state[key]=[];});
if(!state.bunchSizes||typeof state.bunchSizes!=='object')state.bunchSizes={};
state.flowers.forEach(f=>{if(f.supplierId==null)f.supplierId='';});
state.stock.forEach(s=>{
 if(s.received==null)s.received=Number(s.qty)||0;
 if(s.rejected==null)s.rejected=0;
 if(s.waste==null)s.waste=0;
 if(s.sold==null)s.sold=0;
 if(s.transferIn==null)s.transferIn=0;
 if(s.transferOut==null)s.transferOut=0;
 if(s.purchaseSpend==null)s.purchaseSpend=0;
 if(s.avgCost==null)s.avgCost=Number(s.unitCost)||0;
 if(s.opening==null)s.opening=0;
});
function setInventorySyncStatus(message,isError=false){
 const el=document.getElementById('inventorySyncStatus');
 if(el){el.textContent=message;el.classList.toggle('error',!!isError);}
}
function scheduleInventorySave(){
 if(!inventoryReady||saveConflict)return;
 saveQueued=true;
 if(saveTimer)clearTimeout(saveTimer);
 setInventorySyncStatus('Unsaved changes · syncing…');
 saveTimer=setTimeout(flushInventorySave,450);
}
async function flushInventorySave(){
 if(!inventoryReady||saveBusy||!saveQueued||saveConflict)return;
 saveBusy=true;saveQueued=false;
 const snapshot=JSON.parse(JSON.stringify(state));
 try{
  const saved=await window.tocApi('/api/inventory/state',{method:'PUT',body:JSON.stringify({revision:serverRevision,state:snapshot})});
  serverRevision=Number(saved.revision||serverRevision+1);
  setInventorySyncStatus('Saved to TOC workspace · '+new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}));
 }catch(error){
  if(error.status===409||error.status===403||error.status===413||error.code==='INVENTORY_REVISION_CONFLICT'){
   saveConflict=true;setInventorySyncStatus(error.status===403?'Permission denied · manager approval required':'Sync conflict · reload before editing further',true);
   toast(error.status===403?'This action requires Manager access or your assigned store.':'Inventory changed or exceeded the save limit. Reload before editing further. Unsaved changes were not pushed.','error');
  }else{
   saveQueued=true;setInventorySyncStatus('Sync unavailable · retrying…',true);
   toast('Inventory save failed: '+error.message,'error');
  }
 }finally{saveBusy=false;if(saveQueued&&!saveConflict)setTimeout(flushInventorySave,1200);}
}
function persist(){renderAll();scheduleInventorySave();}
function syncInventoryStoreOptions(){
 const role=window.tocInventoryRole||'manager',assigned=window.tocAssignedStoreName||'';
 const defaultStore=assigned&&STORES.includes(assigned)?assigned:(STORES[0]||'');
 ['storeSelect','reqStore','ruleStore','priceStore','intelStore'].forEach(id=>{
  const el=inv$(id);if(!el)return;const prior=el.value;
  el.innerHTML=STORES.map(store=>'<option value="'+escapeHtml(store)+'">'+escapeHtml(store)+'</option>').join('');
  el.value=STORES.includes(prior)?prior:(assigned&&STORES.includes(assigned)?assigned:defaultStore);
 });
 const ledger=inv$('inventoryStore');
 if(ledger){const prior=ledger.value;ledger.innerHTML='<option value="All stores">All stores</option>'+STORES.map(store=>'<option value="'+escapeHtml(store)+'">'+escapeHtml(store)+'</option>').join('');ledger.value=role==='executive'&&assigned?assigned:(STORES.includes(prior)?prior:'All stores');}
 const waStore=document.getElementById('waInventoryStore');
 if(waStore){waStore.innerHTML=STORES.map(store=>'<option value="'+escapeHtml(store)+'">'+escapeHtml(store)+'</option>').join('');waStore.value=assigned&&STORES.includes(assigned)?assigned:defaultStore;}
}
syncInventoryStoreOptions();
if(!initialInventory.state&&['owner','admin','manager'].includes(window.tocUserRole)){
 const created=await window.tocApi('/api/inventory/state',{method:'PUT',body:JSON.stringify({revision:0,state})});
 serverRevision=Number(created.revision||1);
}
inventoryReady=true;
setInventorySyncStatus(initialInventory.state?'Workspace inventory loaded':'Catalogue initialized · record actual opening stock');
let lastPriceCalc=null;
function toast(msg,type=''){const el=inv$('toast');el.textContent=msg;el.className='notice'+(type?' '+type:'');el.classList.remove('hidden');setTimeout(()=>el.classList.add('hidden'),2800)}
function scrollToRequests(){
 const host=inv$('requestTable');
 if(host){host.scrollIntoView({behavior:'smooth',block:'center'});const filter=inv$('requestFilter');if(filter)filter.value='pending';renderRequests();}
}
function setView(name){
 const role=window.tocInventoryRole||'manager';
 const managerViews=['manager','pricing','catalogue'];
 if(role==='executive'&&!['florist','inventory'].includes(name))name='florist';
 document.querySelectorAll('#tocInventoryModule .view').forEach(el=>el.classList.add('hidden'));
 const target=inv$('view-'+name);if(target)target.classList.remove('hidden');
 document.querySelectorAll('#tocInventoryModule .tab').forEach(b=>{
  const allowed=role!=='executive'||!managerViews.includes(b.dataset.view);
  b.classList.toggle('hidden',!allowed);
  b.classList.toggle('active',b.dataset.view===name);
 });
 renderAll();
}
document.querySelectorAll('#tocInventoryModule .tab').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
setView((window.tocInventoryRole||'manager')==='executive'?'florist':'manager');
function getFlower(name){return state.flowers.find(f=>f.name.toLowerCase()===String(name||'').trim().toLowerCase())}
function ensureFlower(name){let f=getFlower(name);if(!f&&name.trim()){f={id:uid(),name:name.trim(),category:name.split(' - ')[0],active:true};state.flowers.push(f)}return f}
function stockRow(store,flower){return state.stock.find(s=>s.store===store&&s.flowerId===flower.id)}
function ensureStock(store,flower){let s=stockRow(store,flower);if(!s){s={id:uid(),store,flowerId:flower.id,received:0,rejected:0,waste:0,sold:0,transferIn:0,transferOut:0,purchaseSpend:0,avgCost:0,opening:0};state.stock.push(s)}return s}
function closing(s){return (s.opening||0)+(s.received||0)-(s.rejected||0)-(s.waste||0)-(s.sold||0)+(s.transferIn||0)-(s.transferOut||0)}
function usable(s){return Math.max(0,(s.received||0)-(s.rejected||0))}
function wasteCost(s){return (s.waste||0)*(s.avgCost||0)}
function totalByStore(store){return state.stock.filter(s=>!store||s.store===store).reduce((a,s)=>{a.received+=s.received||0;a.rejected+=s.rejected||0;a.waste+=s.waste||0;a.sold+=s.sold||0;a.closing+=closing(s);a.spend+=s.purchaseSpend||0;a.wasteCost+=wasteCost(s);return a},{received:0,rejected:0,waste:0,sold:0,closing:0,spend:0,wasteCost:0})}
function flowerName(id){return state.flowers.find(f=>f.id===id)?.name||'Unknown flower'}
function getFlowerById(id){return state.flowers.find(f=>f.id===id)||null}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function tableOrEmpty(headers,rows){if(!rows.length)return '<div class="empty">No records yet. Add a receipt, request or movement to see it here.</div>';return '<div class="tablewrap"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'}
function renderAll(){renderDatalist();renderManager();renderStore();renderPayments();renderRequests();renderInventory();renderPricing();renderCatalogue();renderIntelProfit();renderDailyAllotment();renderBunchSizes();updateRequestStockCheck();renderPendingReceipts()}
function renderDatalist(){inv$('flowerOptions').innerHTML=state.flowers.filter(f=>f.active).sort((a,b)=>a.name.localeCompare(b.name)).map(f=>`<option value="${escapeHtml(f.name)}"></option>`).join('')}
function renderManager(){
 const t=totalByStore();const pending=state.requests.filter(r=>r.status==='pending').length;const wastePct=t.spend?100*t.wasteCost/t.spend:0;
 inv$('managerDate').value=state.date||today();
 inv$('managerMetrics').innerHTML=[
 ['Purchase spend',money(t.spend),'Total recorded flower cost'],
 ['Sales / stems used',t.sold.toLocaleString('en-IN'),'Stem count recorded as sold/used'],
 ['Waste cost',money(t.wasteCost),t.waste+' stems discarded'],
 ['Closing stock',t.closing.toLocaleString('en-IN'),'Usable stems across all stores']
 ].map(x=>`<div class="card"><div class="metriclabel">${x[0]}</div><div class="metric">${x[1]}</div><div class="metricnote">${x[2]}</div></div>`).join('');
 const reportDate=inv$('managerDate').value||today();
 inv$('storePerformance').innerHTML=STORES.map(store=>{const a=totalByStore(store);const pct=a.spend?100*a.wasteCost/a.spend:0;const pay=state.payments.find(p=>p.store===store&&p.date===reportDate);const revenue=pay?(pay.total||0):0;const dayMoves=state.movements.filter(m=>m.store===store&&m.date===reportDate);const soldCost=dayMoves.filter(m=>m.type==='sold').reduce((sum,m)=>{const st=stockRow(store,getFlowerById(m.flowerId));return sum+m.qty*(st?.avgCost||0)},0);const dayWasteCost=dayMoves.filter(m=>m.type==='waste').reduce((sum,m)=>{const st=stockRow(store,getFlowerById(m.flowerId));return sum+m.qty*(st?.avgCost||0)},0);const totalCost=soldCost+dayWasteCost;const profit=revenue-totalCost;const profitPct=revenue>0?100*profit/revenue:0;return `<div class="storecard"><strong>${store}</strong><div class="metric">${a.closing}</div><div class="metriclabel">Stems left in stock</div><div class="inline" style="justify-content:space-between;margin-top:10px"><span class="muted smalltext">Money received (${reportDate})</span><b>${money(revenue)}</b></div><div class="inline" style="justify-content:space-between;margin-top:5px"><span class="muted smalltext">Flower cost used + waste</span><b>${money(totalCost)}</b></div><div class="inline" style="justify-content:space-between;margin-top:5px"><span class="muted smalltext">Estimated profit</span><b style="color:${profit<0?'#c34f4f':'#2f8055'}">${money(profit)}</b></div><div class="bar"><span style="width:${Math.min(100,Math.max(0,profitPct))}%;background:${profit<0?'#c34f4f':'#6b9875'}"></span></div><div class="tiny">Profit percentage: ${profitPct.toFixed(1)}% of money received</div><div class="inline" style="justify-content:space-between;margin-top:9px"><span class="muted smalltext">Total flower purchase spend</span><b>${money(a.spend)}</b></div><div class="tiny" style="margin-top:6px">Waste-to-spend: ${pct.toFixed(1)}%</div></div>`}).join('');
 inv$('wasteRate').textContent=wastePct.toFixed(1)+'%';inv$('wasteBar').style.width=Math.min(100,wastePct)+'%';inv$('wasteHint').textContent=wastePct<=10?'Within the 10% target.':'Above the 10% target — review receiving rejects and daily discard.';inv$('wasteBadge').className='badge'+(wastePct>10?' pending':'');inv$('pendingCount').textContent=pending;
 const alerts=state.stock.filter(s=>closing(s)<=10).length;inv$('alertCount').textContent=alerts;
 const recent=state.movements.slice().reverse().slice(0,8);
 inv$('recentActivity').innerHTML=tableOrEmpty(['Date','Store','Flower','Activity','Stems','Note'],recent.map(m=>`<tr><td>${m.date}</td><td>${escapeHtml(m.store)}</td><td>${escapeHtml(flowerName(m.flowerId))}</td><td>${escapeHtml(m.typeLabel)}</td><td>${m.qty}</td><td>${escapeHtml(m.note||'—')}</td></tr>`));
}
inv$('managerDate').addEventListener('change',e=>{state.date=e.target.value||today();persist();renderManager()});

function paymentAmounts(){
 const fields=['cashAmount','upiAmount','cardAmount','otherAmount'];
 return fields.map(id=>Math.max(0,Number(inv$(id).value)||0));
}
function updatePaymentTotal(){
 const [cash,upi,card,other]=paymentAmounts();
 inv$('cashPreview').textContent=money(cash);
 inv$('upiPreview').textContent=money(upi);
 inv$('cardPreview').textContent=money(card);
 inv$('paymentTotalPreview').textContent=money(cash+upi+card+other);
}
function loadPaymentForDate(){
 const store=inv$('storeSelect').value||STORES[0],date=inv$('paymentDate').value||today();
 const p=state.payments.find(x=>x.store===store&&x.date===date);
 inv$('cashAmount').value=p?p.cash:0;
 inv$('upiAmount').value=p?p.upi:0;
 inv$('cardAmount').value=p?p.card:0;
 inv$('otherAmount').value=p?p.other:0;
 inv$('paymentNotes').value=p?(p.notes||''):'';
 updatePaymentTotal();
}
function saveDailyPayments(){
 const store=inv$('storeSelect').value||STORES[0],date=inv$('paymentDate').value||today();
 const [cash,upi,card,other]=paymentAmounts();
 if([cash,upi,card,other].some(v=>!Number.isFinite(v)||v<0))return toast('Enter valid amounts of zero or more.','error');
 const existing=state.payments.find(x=>x.store===store&&x.date===date);
 const record={id:existing?existing.id:uid(),store,date,cash,upi,card,other,total:cash+upi+card+other,notes:inv$('paymentNotes').value.trim(),updatedAt:new Date().toISOString()};
 if(existing)Object.assign(existing,record);else state.payments.push(record);
 persist();renderManager();toast('Daily payment total saved for '+store+'.');
}
function clearPaymentForm(){
 ['cashAmount','upiAmount','cardAmount','otherAmount'].forEach(id=>inv$(id).value=0);
 inv$('paymentNotes').value='';updatePaymentTotal();
}
function renderPayments(){
 if(!inv$('paymentHistory'))return;
 const store=inv$('storeSelect').value||STORES[0],date=inv$('paymentDate').value||today();
 const selected=state.payments.find(x=>x.store===store&&x.date===date);
 if(selected){
  inv$('cashAmount').value=selected.cash||0;inv$('upiAmount').value=selected.upi||0;inv$('cardAmount').value=selected.card||0;inv$('otherAmount').value=selected.other||0;inv$('paymentNotes').value=selected.notes||'';
 }
 updatePaymentTotal();
 const records=state.payments.filter(p=>p.store===store).slice().sort((a,b)=>b.date.localeCompare(a.date));
 inv$('paymentHistory').innerHTML=tableOrEmpty(['Date','Cash','UPI','Card','Other','Total received','Notes','Action'],records.map(p=>`<tr><td>${escapeHtml(p.date)}</td><td>${money(p.cash)}</td><td>${money(p.upi)}</td><td>${money(p.card)}</td><td>${money(p.other)}</td><td><b>${money(p.total)}</b></td><td>${escapeHtml(p.notes||'—')}</td><td><button class="secondary small" onclick="editDailyPayment('${p.id}')">Edit</button></td></tr>`));
}
function editDailyPayment(id){
 const p=state.payments.find(x=>x.id===id);if(!p)return;
 inv$('paymentDate').value=p.date;inv$('storeSelect').value=p.store;
 inv$('cashAmount').value=p.cash||0;inv$('upiAmount').value=p.upi||0;inv$('cardAmount').value=p.card||0;inv$('otherAmount').value=p.other||0;inv$('paymentNotes').value=p.notes||'';
 renderStore();renderPayments();toast('Daily payment record loaded for editing.');
}
inv$('paymentDate').addEventListener('change',loadPaymentForDate);

function renderStore(){
 const store=inv$('storeSelect').value||STORES[0];const t=totalByStore(store);renderStorePricing();
 inv$('storeMetrics').innerHTML=[['Received stems',t.received],['Receiving rejects',t.rejected],['Discarded stems',t.waste],['Closing stock',t.closing]].map(x=>`<div class="card"><div class="metriclabel">${x[0]}</div><div class="metric">${x[1]}</div></div>`).join('');
 const q=(inv$('storeStockSearch').value||'').toLowerCase();
 const rows=state.stock.filter(s=>s.store===store&&flowerName(s.flowerId).toLowerCase().includes(q)).map(s=>`<tr><td>${escapeHtml(flowerName(s.flowerId))}</td><td>${s.received}</td><td>${s.rejected}</td><td>${s.waste}</td><td>${s.sold}</td><td>${s.transferIn-s.transferOut}</td><td><b style="color:${closing(s)<0?'#b42318':'inherit'}">${closing(s)}</b>${closing(s)<0?'<div class="tiny" style="color:#b42318">Negative stock · reconcile</div>':''}</td><td>${money(s.avgCost)}</td></tr>`);
 inv$('storeStockTable').innerHTML=tableOrEmpty(['Flower','Received','Rejected','Discarded','Sold/used','Net transfer','Closing','Avg usable cost'],rows);
}
inv$('storeSelect').addEventListener('change',()=>{renderStore();loadPaymentForDate();renderPayments();if(inv$('intelStore'))inv$('intelStore').value=inv$('storeSelect').value;renderIntelProfit()});
function receiveStock(){
 const name=inv$('receiveFlower').value.trim(),qty=+inv$('receiveQty').value,reject=+inv$('receiveReject').value,cost=+inv$('receiveCost').value;
 if(!name||!Number.isFinite(qty)||qty<=0||reject<0||reject>qty||cost<0)return toast('Enter a flower, positive received quantity, valid rejects and cost.','error');
 const f=ensureFlower(name),store=inv$('storeSelect').value,s=ensureStock(store,f),good=qty-reject;
 const previousUsable=closing(s),previousValue=previousUsable*(s.avgCost||0);
 s.received+=qty;s.rejected+=reject;s.purchaseSpend+=cost;
 if(good>0)s.avgCost=(previousValue+cost)/Math.max(1,previousUsable+good);
 const batch=inv$('receiveBatch').value.trim(),supplier=inv$('receiveSupplier').value.trim();
 state.movements.push({id:uid(),date:today(),store,flowerId:f.id,type:'receipt',typeLabel:'Stock received',qty,cost,unitCost:good>0?cost/good:0,batch,supplier,note:`${supplier||'Supplier not specified'}${batch?' · '+batch:''}`});
 if(reject>0)state.movements.push({id:uid(),date:today(),store,flowerId:f.id,type:'rejected',typeLabel:'Rejected at receipt',qty:reject,note:`Receiving rejects from ${supplier||'supplier'}`});
 persist();inv$('receiveFlower').value='';inv$('receiveSupplier').value='';inv$('receiveBatch').value='';toast(`Receipt saved: ${good} usable stems added to ${store}.`);
}
function recordMovement(){
 const name=inv$('movementFlower').value.trim(),qty=+inv$('movementQty').value,type=inv$('movementType').value,note=inv$('movementNote').value.trim(),store=inv$('storeSelect').value;
 const f=getFlower(name);if(!f)return toast('Choose a flower from the catalogue.','error');if(!Number.isFinite(qty)||qty<=0)return toast('Enter a positive stem quantity.','error');
 const s=ensureStock(store,f);if(['waste','sold','transferOut'].includes(type)&&qty>closing(s))return toast(`Not enough closing stock. Available: ${closing(s)} stems.`,'error');
 const map={waste:['waste','Discarded / wilted'],sold:['sold','Sold / used'],transferOut:['transferOut','Transfer out'],transferIn:['transferIn','Transfer in']};
 s[map[type][0]]+=qty;
 state.movements.push({id:uid(),date:today(),store,flowerId:f.id,type,typeLabel:map[type][1],qty,note});
 persist();inv$('movementFlower').value='';inv$('movementNote').value='';toast(`${map[type][1]} movement recorded.`);
}
function submitRequest(){
 const name=inv$('reqFlower').value.trim(),qty=+inv$('reqQty').value,store=inv$('reqStore').value,date=inv$('reqDate').value||today();
 if(!name||!Number.isFinite(qty)||qty<=0)return toast('Choose a flower and enter a quantity greater than zero.','error');
 const f=ensureFlower(name),check=getFlowerRequestStatus(store,f.id,qty,date);
 const bunchSize=state.bunchSizes?.[f.id]||null;
 const planned=check.plan*(bunchSize||0);
 const existing=state.requests.filter(r=>r.store===store&&r.flowerId===f.id&&r.date===date&&['pending','approved'].includes(r.status)).reduce((n,r)=>n+Number(r.qty||0),0);
 const over=!!bunchSize&&qty+existing>planned;
 const combined=combinedStock(f.id);
 const request={id:uid(),store,flowerId:f.id,qty,date,note:inv$('reqNote').value.trim(),status:'pending',created:today(),planType:orderPlanType(date),plannedBunches:check.plan,plannedUnits:planned,bunchSize,combinedStockAtRequest:combined,overAllocation:over,allocationReason:null,managerJustification:null};
 state.requests.push(request);persist();
 inv$('reqFlower').value='';inv$('reqNote').value='';
 toast(over?'Request submitted with ABOVE-ALLOCATION ALERT for manager review.':'Flower request sent to manager for approval.');
}
function decideRequest(id,status){
 const r=state.requests.find(x=>x.id===id);if(!r)return;
 if(status==='approved'){
  if(r.overAllocation){
   const reason=prompt('Optional manager justification for this above-allocation request (Cancel or leave blank to continue without one):');
   r.managerJustification=reason?.trim()||'';
  }else{
   const reason=prompt('Optional manager note (Cancel or leave blank to continue without one):');
   r.managerJustification=reason?.trim()||'';
  }
  r.status='approved';r.decided=today();r.decisionNote='Approved by manager'+(r.managerJustification?' — '+r.managerJustification:'');
 }else{
  const reason=prompt('Reason for rejecting this request:');
  if(!reason||!reason.trim())return toast('Enter a rejection reason.','error');
  r.status='rejected';r.decided=today();r.managerJustification=reason.trim();r.decisionNote='Rejected by manager — '+reason.trim();
 }
 persist();toast('Flower request '+status+'.');
}
function saveBunchSize(){
 const name=inv$('bunchFlower').value.trim(),stems=Number(inv$('bunchStems').value),f=getFlower(name);
 if(!f)return toast('Choose an existing flower variety from the catalogue.','error');
 if(!Number.isInteger(stems)||stems<=0)return toast('Enter a whole number of stems per bunch.','error');
 if(!state.bunchSizes)state.bunchSizes={};state.bunchSizes[f.id]=stems;persist();renderBunchSizes();updateRequestStockCheck();toast('Bunch size saved.');
}
function renderBunchSizes(){
 if(!inv$('bunchSizeTable'))return;
 inv$('bunchSizeTable').innerHTML=tableOrEmpty(['Flower variety','Stems per bunch'],Object.entries(state.bunchSizes||{}).map(([id,q])=>`<tr><td>${escapeHtml(flowerName(id))}</td><td>${q}</td></tr>`));
}
function updateRequestStockCheck(){
 const box=inv$('requestStockCheck');if(!box)return;
 const f=getFlower(inv$('reqFlower').value),store=inv$('reqStore').value,date=inv$('reqDate').value||today(),qty=Number(inv$('reqQty').value||0);
 if(!f){box.innerHTML='Select a flower to check the plan.';return}
 const check=getFlowerRequestStatus(store,f.id,qty,date),bunch=state.bunchSizes?.[f.id];
 const other=state.stock.filter(x=>x.flowerId===f.id&&x.store!==store).reduce((n,x)=>n+closing(x),0);
 const planned=bunch?check.plan*bunch:null;
 const already=state.requests.filter(r=>r.store===store&&r.flowerId===f.id&&r.date===date&&['pending','approved'].includes(r.status)).reduce((n,r)=>n+Number(r.qty||0),0);
 if(!bunch&&check.plan>0){box.innerHTML=`<b>Bunch size required.</b> Planned baseline: ${check.plan} bunches for ${orderPlanType(date)}. Manager must configure stems per bunch before above-allocation checks can be calculated.`;return}
 const requestedTotal=qty+already,over=planned!==null&&requestedTotal>planned;
 box.innerHTML=`<b>${over?'⚠ Above planned allocation':'Planned baseline'}</b>: ${check.plan} bunches (${planned??'set bunch size'} stems) · Existing requests for date: ${already} stems · Combined stock: ${check.combined} stems · Other stores: ${other} stems. ${check.combined>0?'Check transfers before ordering.':'No recorded combined stock available.'}`;
 box.className='notice'+(over?' warn':'');
}
function renderRequests(){
 if(!inv$('requestFilter')||!inv$('requestTable'))return;
 const filter=inv$('requestFilter').value;
 const requests=state.requests.filter(r=>filter==='all'||r.status===filter).slice().reverse();
 const rows=requests.map(r=>`<tr><td>${escapeHtml(r.created||'')}</td><td>${escapeHtml(r.store)}</td><td><strong>${escapeHtml(flowerName(r.flowerId))}</strong>${r.overAllocation?'<div class="badge pending">Above allocation</div>':''}</td><td>${r.qty}</td><td>${escapeHtml(r.date)}</td><td><input class="supplier-assignment" aria-label="Supplier for ${escapeHtml(flowerName(r.flowerId))}" list="supplierOptions" placeholder="Assign supplier" value="${escapeHtml(r.supplier||'')}" onchange="saveRequestSupplier('${r.id}',this.value)" onblur="saveRequestSupplier('${r.id}',this.value)"></td><td><span class="badge ${r.status==='pending'?'pending':r.status==='rejected'?'rejected':''}">${escapeHtml(r.status)}</span></td><td>${r.status==='pending'?`<div class="actions"><button class="small" onclick="decideRequest('${r.id}','approved')">Approve</button><button class="small danger" onclick="decideRequest('${r.id}','rejected')">Reject</button></div>`:escapeHtml(r.decisionNote||'—')}${r.managerJustification?`<div class="tiny">Justification: ${escapeHtml(r.managerJustification)}</div>`:''}</td></tr>`);
 inv$('requestTable').innerHTML=rows.length?'<datalist id="supplierOptions">'+[...new Set(state.requests.map(r=>(r.supplier||'').trim()).filter(Boolean))].map(x=>`<option value="${escapeHtml(x)}">`).join('')+'</datalist><div class="tablewrap"><table><thead><tr><th>Submitted</th><th>Store</th><th>Flower / alert</th><th>Qty (stems)</th><th>Delivery</th><th>Assigned supplier</th><th>Status</th><th>Manager action</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>':'<div class="empty">No flower requests yet. New requests will appear here.</div>';
 const sel=inv$('supplierPdfSelect');if(sel){const current=sel.value;const suppliers=[...new Set(state.requests.map(r=>(r.supplier||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));sel.innerHTML=suppliers.length?'<option value="">Choose supplier…</option>'+suppliers.map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join(''):'<option value="">Assign suppliers first</option>';if(suppliers.includes(current))sel.value=current;}
}
function saveRequestSupplier(id,value){const r=state.requests.find(x=>x.id===id);if(!r)return;const clean=String(value||'').trim();if(r.supplier===clean)return;r.supplier=clean;persist();toast(clean?'Supplier assignment saved.':'Supplier assignment cleared.');}

function checkOrderRule(){const f=getFlower(inv$('ruleFlower').value);if(!f)return inv$('ruleResult').innerHTML='<div class="notice warn">Choose a flower from the catalogue.</div>';const store=inv$('ruleStore').value;const current=stockRow(store,f);const available=current?closing(current):0;const total=state.stock.filter(s=>s.flowerId===f.id&&s.store!==store).reduce((n,s)=>n+closing(s),0);const used=current?(current.sold||0)+(current.waste||0):0;const received=current?(current.received||0)-(current.rejected||0):0;const pct=received?100*used/received:0;let msg=pct>=60?'60%+ of received usable stems have been used/discarded: replacement order may be considered.':`Only ${pct.toFixed(0)}% used/discarded: check stock in other stores before ordering.`;if(pct<60&&total>0)msg+=` Other stores have ${total} stems available for transfer.`;else if(pct<60)msg+=' No matching stock found in the other stores.';inv$('ruleResult').innerHTML=`<div class="notice ${pct>=60?'':'warn'}"><b>${escapeHtml(f.name)}</b><br>${msg}<br><span class="smalltext">Current store closing stock: ${available} stems · Other stores: ${total} stems</span></div>`}
function renderInventory(){
 const store=inv$('inventoryStore').value,q=(inv$('inventorySearch').value||'').toLowerCase();
 const rows=state.stock.filter(s=>(store==='All stores'||s.store===store)&&flowerName(s.flowerId).toLowerCase().includes(q)).map(s=>`<tr><td>${escapeHtml(s.store)}</td><td>${escapeHtml(flowerName(s.flowerId))}</td><td>${s.received}</td><td>${s.rejected}</td><td>${s.waste}</td><td>${s.sold}</td><td>${s.transferIn-s.transferOut}</td><td><b style="color:${closing(s)<0?'#b42318':'inherit'}">${closing(s)}</b>${closing(s)<0?'<div class="tiny" style="color:#b42318">Negative stock · reconcile</div>':''}</td><td>${money(s.purchaseSpend)}</td><td>${money(wasteCost(s))}</td></tr>`);
 inv$('inventoryTable').innerHTML=tableOrEmpty(['Store','Flower','Received','Rejected','Discarded','Sold/used','Net transfer','Closing','Purchase spend','Waste cost'],rows);
 inv$('movementHistory').innerHTML=tableOrEmpty(['Date','Store','Flower','Activity','Stems','Note'],state.movements.slice().reverse().map(m=>`<tr><td>${m.date}</td><td>${escapeHtml(m.store)}</td><td>${escapeHtml(flowerName(m.flowerId))}</td><td>${escapeHtml(m.typeLabel)}</td><td>${m.qty}</td><td>${escapeHtml(m.note||'—')}</td></tr>`))
}
function calculatePrice(){
 const billed=+inv$('priceBilled').value,reject=+inv$('priceReject').value,cost=+inv$('priceCost').value,freight=+inv$('priceFreight').value,waste=+inv$('priceWaste').value,expected=+inv$('priceExpected').value;
 if(billed<=0||reject<0||reject>=billed||expected<=0||cost<0||freight<0||waste<0)return toast('Check billed stems, rejects, sellable stems and costs.','error');
 const usableStems=billed-reject,unitCost=(cost+freight+waste)/expected;
 lastPriceCalc={flower:inv$('priceFlower').value.trim(),supplier:inv$('priceSupplier').value.trim(),invoice:inv$('priceInvoice').value.trim(),store:inv$('priceStore').value,billed,reject,usableStems,expected,cost,freight,waste,unitCost,prices:[.4,.5,.6].map(m=>({margin:m,price:unitCost/(1-m)})),date:today()};
 inv$('priceResult').innerHTML=`<div class="notice">Usable stems at receipt: <b>${usableStems}</b> of ${billed}. Cost allocated across ${expected} expected sellable stems.</div><div class="grid three">${lastPriceCalc.prices.map(p=>`<div class="storecard"><div class="metriclabel">${p.margin*100}% gross margin</div><div class="metric">${money(p.price)}</div><div class="tiny">per stem · rounded display</div></div>`).join('')}</div><p class="smalltext muted">Calculated cost per expected sellable stem: <b>${money(unitCost)}</b>. Includes invoice cost, freight/other costs and the unrecovered wastage amount entered.</p>`;
}
function savePriceRecord(){if(!lastPriceCalc)return toast('Calculate prices before saving history.','error');state.prices.push({id:uid(),...lastPriceCalc});persist();renderPricing();renderStorePricing();toast('Pricing saved. It is now visible on the matching store screen.')}

function saveIntelSales(){
 const store=inv$('intelStore').value||STORES[0],date=inv$('intelDate').value||today(),revenue=Number(inv$('intelRevenueInput').value);
 if(!Number.isFinite(revenue)||revenue<0)return toast('Enter a valid sales amount.','error');
 const existing=state.dailySales.find(x=>x.store===store&&x.date===date);
 if(existing)existing.revenue=revenue;else state.dailySales.push({id:uid(),store,date,revenue});
 persist();renderIntelProfit();toast('Daily sales revenue saved.');
}
function renderIntelProfit(){
 if(!inv$('intelDate')||!inv$('intelStore'))return;
 const store=inv$('intelStore').value||STORES[0],date=inv$('intelDate').value||today();
 const salesRecord=state.dailySales.find(x=>x.store===store&&x.date===date);
 const revenue=salesRecord?Number(salesRecord.revenue||0):0;
 inv$('intelRevenueInput').value=revenue;
 const dailyMovements=state.movements.filter(m=>m.store===store&&m.date===date);
 const allReceipts=state.movements.filter(m=>m.store===store&&m.date<=date&&m.type==='receipt');
 const costByFlower={};
 allReceipts.forEach(m=>{
  const key=flowerName(m.flowerId).toLowerCase();
  if(!costByFlower[key])costByFlower[key]={qty:0,cost:0};
  costByFlower[key].qty+=Math.max(0,Number(m.qty||0)-Number(m.rejected||0));
  costByFlower[key].cost+=Number(m.cost||0);
 });
 const avgCost=(flowerId)=>{
  const key=flowerName(flowerId).toLowerCase(),v=costByFlower[key];
  if(v&&v.qty>0)return v.cost/v.qty;
  const s=state.stock.find(x=>x.store===store&&x.flowerId===flowerId);
  return s?Number(s.avgCost||0):0;
 };
 const soldCost=dailyMovements.filter(m=>m.type==='sold').reduce((n,m)=>n+Number(m.qty||0)*avgCost(m.flowerId),0);
 const wasteCostValue=dailyMovements.filter(m=>m.type==='waste').reduce((n,m)=>n+Number(m.qty||0)*avgCost(m.flowerId),0);
 const purchases=dailyMovements.filter(m=>m.type==='receipt').reduce((n,m)=>n+Number(m.cost||0),0);
 const grossProfit=revenue-soldCost-wasteCostValue,margin=revenue>0?100*grossProfit/revenue:0;
 const stockValue=state.stock.filter(s=>s.store===store).reduce((n,s)=>n+Math.max(0,closing(s))*Number(s.avgCost||0),0);
 inv$('intelRevenue').textContent=money(revenue);inv$('intelSoldCost').textContent=money(soldCost);
 inv$('intelWasteCost').textContent=money(wasteCostValue);inv$('intelGrossProfit').textContent=money(grossProfit);
 inv$('intelMargin').textContent=(Number.isFinite(margin)?margin.toFixed(1):'0.0')+'% gross margin';
 inv$('intelPurchases').textContent=money(purchases);inv$('intelStockValue').textContent=money(stockValue);
 const batches=state.movements.filter(m=>m.store===store&&m.type==='receipt'&&m.date<=date).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const consume=state.movements.filter(m=>m.store===store&&m.date<=date&&['sold','waste','rejected','transferOut'].includes(m.type)).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const byFlower={};
 batches.forEach(m=>{
  const key=String(m.flowerId),qty=Math.max(0,Number(m.qty||0)-Number(m.rejected||0));
  if(!byFlower[key])byFlower[key]=[];
  byFlower[key].push({flowerId:m.flowerId,date:m.date,qty,cost:Number(m.unitCost||0),batch:m.batch||m.note||''});
 });
 consume.forEach(m=>{
  let left=Number(m.qty||0),list=byFlower[String(m.flowerId)]||[];
  for(const b of list){if(left<=0)break;const used=Math.min(b.qty,left);b.qty-=used;left-=used;}
 });
 const buckets={'0–1 days':{qty:0,value:0},'2 days':{qty:0,value:0},'3+ days — check/clear':{qty:0,value:0}};
 const agingRows=[];
 Object.values(byFlower).flat().forEach(b=>{
  if(b.qty<=0)return;
  const age=Math.max(0,Math.floor((new Date(date+'T12:00:00')-new Date(b.date+'T12:00:00'))/86400000));
  const bucket=age<=1?'0–1 days':age===2?'2 days':'3+ days — check/clear';
  const value=b.qty*b.cost;buckets[bucket].qty+=b.qty;buckets[bucket].value+=value;
  agingRows.push({flower:flowerName(b.flowerId),date:b.date,age,qty:b.qty,value,batch:b.batch});
 });
 inv$('intelAging').innerHTML='<div class="grid three">'+Object.entries(buckets).map(([label,v])=>`<div class="storecard"><div class="metriclabel">${label}</div><div class="metric">${v.qty} stems</div><div class="tiny">Estimated value ${money(v.value)}</div></div>`).join('')+'</div>'+
 '<div class="section tablewrap"><table><thead><tr><th>Flower</th><th>Received date</th><th>Age</th><th>Stems remaining</th><th>Estimated value</th></tr></thead><tbody>'+
 (agingRows.length?agingRows.map(b=>`<tr><td>${escapeHtml(b.flower)}</td><td>${escapeHtml(b.date)}</td><td>${b.age} day(s)</td><td>${b.qty}</td><td>${money(b.value)}</td></tr>`).join(''):'<tr><td colspan="5">No receipt batches recorded for this date.</td></tr>')+
 '</tbody></table></div>';
}
function renderStorePricing(){
 const target=inv$('storeDailyPricing');if(!target)return;
 const store=inv$('storeSelect').value||STORES[0],todayDate=today();
 const todays=state.prices.filter(p=>p.store===store&&p.date===todayDate);
 // Show only today's saved prices, keeping the most recently saved entry per flower.
 const latestByFlower=new Map();
 todays.forEach(p=>latestByFlower.set((p.flower||'').trim().toLowerCase(),p));
 const rows=[...latestByFlower.values()].sort((a,b)=>(a.flower||'').localeCompare(b.flower||''));
 if(!rows.length){
  target.innerHTML='<div class="empty">No flower prices saved for this store today yet. Open Invoice & pricing, calculate the flower price, select this store, and save pricing.</div>';
  return;
 }
 target.innerHTML='<div class="tablewrap"><table><thead><tr><th>Flower</th><th>Cost per stem</th><th>Suggested price · 40% margin</th><th>Suggested price · 50% margin</th><th>Suggested price · 60% margin</th><th>Invoice reference</th></tr></thead><tbody>'+
 rows.map(p=>`<tr><td><b>${escapeHtml(p.flower||'Flower not named')}</b></td><td>${money(p.unitCost)}</td><td>${money(p.prices?.[0]?.price||0)}</td><td><b>${money(p.prices?.[1]?.price||0)}</b></td><td>${money(p.prices?.[2]?.price||0)}</td><td>${escapeHtml(p.invoice||'—')}</td></tr>`).join('')+
 '</tbody></table></div><p class="tiny">These are suggested selling prices, not fixed prices. Confirm the store and flower before quoting a customer.</p>';
}
function renderPricing(){inv$('marginExplainer').innerHTML=[['40%',.4],['50%',.5],['60%',.6]].map(([l,m])=>`<div class="storecard"><strong>${l} margin</strong><div class="metric">${(m/(1-m)*100).toFixed(0)}%</div><div class="tiny">markup on cost</div></div>`).join('');inv$('pricingHistory').innerHTML=state.prices.length?state.prices.slice().reverse().slice(0,12).map(p=>`<div style="padding:10px 0;border-bottom:1px solid var(--line)"><b>${escapeHtml(p.flower||'Flower not named')}</b><div class="tiny">${p.date} · ${escapeHtml(p.store)} · ${escapeHtml(p.invoice||'No invoice ref')}</div><div class="smalltext">Usable cost ${money(p.unitCost)} · 40% ${money(p.prices[0].price)} · 50% ${money(p.prices[1].price)} · 60% ${money(p.prices[2].price)}</div></div>`).join(''):'<div class="empty">No pricing records saved yet.</div>'}


function renderPendingReceipts(){
 const host=inv$('pendingReceipts'); if(!host)return;
 const store=inv$('storeSelect')?.value||'Narsingi';
 const pending=[];
 (state.allotments||[]).forEach(a=>(a.receiptLines||[]).forEach(line=>{if(line.store===store&&!line.confirmed)pending.push({a,line});}));
 const history=[];
 (state.allotments||[]).forEach(a=>(a.receiptLines||[]).forEach(line=>{if(line.store===store&&line.confirmed)history.push({a,line});}));
 if(!pending.length){
   host.innerHTML='<p class="muted">No stock awaiting confirmation for this store.</p>';
 } else {
   host.innerHTML=pending.map(({a,line})=>`<div class="receipt-card card" style="margin:10px 0;padding:12px">
    <div class="row between"><strong>${esc(line.flower)}</strong><span class="muted">${esc(a.date||'')}</span></div>
    <p class="muted">Planned quantity: ${Number(line.qty)||0} stems · Invoice: ${esc(a.invoice||'—')}</p>
    <p class="muted">Confirm that this stock is available at your store. If quantities differ, record the actual quantity and discrepancy below.</p>
    <div class="grid two">
     <div class="field"><label>Actual quantity received (only if different)</label><input type="number" min="0" step="1" id="recvActual_${line.id}" placeholder="Leave blank if as planned"></div>
     <div class="field"><label>Discrepancy / notes (optional)</label><input id="recvNote_${line.id}" placeholder="Shortage, damage, wrong variety..."></div>
    </div>
    <button class="btn primary" onclick="confirmStoreReceipt('${a.id}','${line.id}')">Confirm availability</button>
   </div>`).join('');
 }
 const historyHost=inv$('confirmedReceipts');
 if(historyHost)historyHost.innerHTML=history.length?'<h4>Recently confirmed</h4>'+history.slice(-8).reverse().map(({a,line})=>`<div class="muted" style="padding:6px 0">${esc(line.flower)} — confirmed ${esc(line.confirmedAt||'')} · received ${Number(line.receivedQty??line.qty)||0}${line.discrepancyNote?' · Note: '+esc(line.discrepancyNote):''}</div>`).join(''):'';
}
function confirmStoreReceipt(allotmentId,lineId){
 const a=(state.allotments||[]).find(x=>x.id===allotmentId);
 const line=a?.receiptLines?.find(x=>x.id===lineId);
 if(!a||!line||line.confirmed)return;
 const raw=inv$('recvActual_'+lineId)?.value.trim()||'';
 const actual=raw===''?(Number(line.qty)||0):Number(raw);
 const note=inv$('recvNote_'+lineId)?.value.trim()||'';
 if(!Number.isInteger(actual)||actual<0)return toast('Enter a valid actual quantity.','error');
 const expected=Number(line.qty)||0;
 const discrepancy=actual!==expected;
 if(discrepancy&&!note)return toast('Add a brief discrepancy note when actual quantity differs.','error');
 const f=getFlowerById(line.flowerId);
 if(!f)return toast('This flower is no longer in the catalogue. Ask a manager to restore it.','error');
 const s=ensureStock(line.store,f);
 const previousQty=Math.max(0,closing(s));
 const previousValue=previousQty*(Number(s.avgCost)||0);
 const expectedTotalCost=Number(line.baseCost)||0;
 const baseUnitCost=expected>0?expectedTotalCost/expected:0;
 // The manager enters transport once on the master allotment. Allocate it equally
 // across every allocated store-item line, and book each line's share only once.
 const transportShare=(Number(a.plannedTransport)||0)/Math.max(1,Number(a.lineCount)||a.receiptLines?.length||1);
 const receivedCost=(actual*baseUnitCost)+transportShare;
 const unitCost=actual>0?receivedCost/actual:0;
 if(actual>0){
   s.received=(Number(s.received)||0)+actual;
   s.purchaseSpend=(Number(s.purchaseSpend)||0)+receivedCost;
   s.avgCost=(previousQty+actual)>0?(previousValue+receivedCost)/(previousQty+actual):unitCost;
   state.movements.push({id:uid(),date:a.date||today(),store:line.store,flowerId:line.flowerId,type:'receipt',typeLabel:'Stock received · allotment',qty:actual,cost:receivedCost,unitCost,batch:a.invoice||a.id,note:`Allotment ${a.invoice||a.id} confirmed by store lead; transport share ${money(transportShare)}`});
 } else if(transportShare>0) {
   state.movements.push({id:uid(),date:a.date||today(),store:line.store,flowerId:line.flowerId,type:'transport',typeLabel:'Transport allocated to short receipt',qty:0,cost:transportShare,unitCost:0,batch:a.invoice||a.id,note:`Transport share allocated to line with zero received stems`});
 }
 line.transportExpense=transportShare;
 line.receivedCost=receivedCost;
 if(discrepancy){
   const delta=actual-expected;
   state.movements.push({id:uid(),date:a.date||today(),store:line.store,flowerId:line.flowerId,type:'discrepancy',typeLabel:delta<0?'Receipt shortage':'Receipt excess',qty:Math.abs(delta),expectedQty:expected,actualQty:actual,unitCost,note});
   line.discrepancyType=delta<0?'shortage':'excess';
 }
 line.confirmed=true;
 line.receivedQty=actual;
 line.rejectedQty=0;
 line.transportExpense=0;
 line.confirmedAt=new Date().toISOString();
 line.discrepancyNote=note;
 line.receivedCost=receivedCost;
 persist();
 toast('Stock availability confirmed and inventory updated.');
}
function renderDailyAllotment(){
 const wrap=inv$('allotmentRows');if(!wrap)return;
 if(!inv$('allotDate').value)inv$('allotDate').value=today();
 const date=inv$('allotDate').value||today();
 const records=state.prices.filter(p=>p.date===date);
 // Keep saved allocation quantities when the view re-renders; otherwise use the invoice's full quantity as unallocated.
 const saved=state.allotments.find(a=>a.date===date&&a.invoice===(inv$('allotInvoice').value||''));
 if(!records.length){wrap.innerHTML='<div class="empty">Save an invoice item in the calculator above. It will automatically appear here for allocation.</div>'; inv$('allotItemCount').textContent='0';inv$('allotQtySummary').textContent='0 / 0';inv$('allotTransportSummary').textContent=money(+inv$('allotTransport').value||0);inv$('allotmentHistory').innerHTML=state.allotments.length?'<h4>Recent allotments</h4>'+tableOrEmpty(['Date','Invoice','Items','Transport','Stores'],state.allotments.slice().reverse().slice(0,10).map(a=>`<tr><td>${escapeHtml(a.date)}</td><td>${escapeHtml(a.invoice||'—')}</td><td>${a.items.length}</td><td>${money(a.transport)}</td><td>${escapeHtml(a.storeSummary||'—')}</td></tr>`)) : '';return}
 const byKey=new Map();
 records.forEach(p=>{const key=(p.invoice||'')+'|'+p.flower.toLowerCase();if(!byKey.has(key))byKey.set(key,p)});
 const items=[...byKey.values()];
 if(!inv$('allotInvoice').value&&items.length===1)inv$('allotInvoice').value=items[0].invoice||'';
 const invoice=inv$('allotInvoice').value||'';
 const selected=items.filter(p=>!invoice||!p.invoice||p.invoice===invoice);
 wrap.innerHTML=selected.map((p,i)=>{
   const key=(p.invoice||'')+'|'+p.flower.toLowerCase();
   const prev=saved?.items?.find(x=>x.key===key);
   const qty=Number(p.billed||p.usableStems||0);
   const n=prev?prev.allocations:{'Narsingi':0,'Gachibowli':0,'Kokapet':0};
   return `<div class="tablewrap" style="margin-bottom:12px"><table><thead><tr><th colspan="7">${escapeHtml(p.flower)} <span class="tiny">· ${escapeHtml(p.invoice||'No invoice ref')} · master quantity ${qty}</span></th></tr><tr><th>Invoice qty</th><th>Purchase cost</th><th>Narsingi qty</th><th>Gachibowli qty</th><th>Kokapet qty</th><th>Allocated</th><th>Remaining</th></tr></thead><tbody><tr data-allot-key="${escapeHtml(key)}" data-allot-flower="${escapeHtml(p.flower)}" data-allot-qty="${qty}" data-allot-cost="${Number(p.cost||0)+Number(p.freight||0)+Number(p.waste||0)}"><td>${qty}</td><td>${money(Number(p.cost||0)+Number(p.freight||0)+Number(p.waste||0))}</td>
   ${STORES.map(st=>`<td><input class="allot-qty" data-store="${st}" aria-label="${st} allocation" type="number" min="0" max="${qty}" step="1" value="${Number(n[st]||0)}" style="width:90px" oninput="updateAllotmentTotals()"></td>`).join('')}
   <td class="allot-sum">0</td><td class="allot-remain">${qty}</td></tr></tbody></table></div>`;
 }).join('');
 inv$('allotItemCount').textContent=selected.length;
 updateAllotmentTotals();
 inv$('allotmentHistory').innerHTML=state.allotments.length?'<h4>Recent allotments</h4>'+tableOrEmpty(['Date','Invoice','Items','Transport','Stores'],state.allotments.slice().reverse().slice(0,10).map(a=>`<tr><td>${escapeHtml(a.date)}</td><td>${escapeHtml(a.invoice||'—')}</td><td>${a.items.length}</td><td>${money(a.transport)}</td><td>${escapeHtml(a.storeSummary||'—')}</td></tr>`)):'';
}
function updateAllotmentTotals(){
 const wrap=inv$('allotmentRows');if(!wrap)return;let allocated=0,total=0,valid=true;
 wrap.querySelectorAll('tr[data-allot-key]').forEach(row=>{
  const cap=Number(row.dataset.allotQty||0);total+=cap;
  const vals=[...row.querySelectorAll('.allot-qty')].map(el=>Math.max(0,Number(el.value||0)));
  const sum=vals.reduce((a,b)=>a+b,0);allocated+=sum;
  row.querySelector('.allot-sum').textContent=sum;row.querySelector('.allot-remain').textContent=cap-sum;
  row.querySelector('.allot-remain').style.color=sum>cap?'#b42318':'inherit';
  if(sum>cap||vals.some(v=>!Number.isInteger(v)))valid=false;
 });
 inv$('allotQtySummary').textContent=`${allocated} / ${total}`;
 inv$('allotTransportSummary').textContent=money(+inv$('allotTransport').value||0);
 return valid;
}
function saveDailyAllotment(){
 const date=inv$('allotDate').value||today(),invoice=inv$('allotInvoice').value.trim(),transport=Number(inv$('allotTransport').value||0);
 if(transport<0||!Number.isFinite(transport))return toast('Enter a valid transport expense.','error');
 const rows=[...inv$('allotmentRows').querySelectorAll('tr[data-allot-key]')];
 if(!rows.length)return toast('Save invoice items in Invoice & Pricing first.','error');
 const items=rows.map(row=>{
  const p=state.prices.find(x=>((x.invoice||'')+'|'+x.flower.toLowerCase())===row.dataset.allotKey);
  const allocations={};row.querySelectorAll('.allot-qty').forEach(el=>allocations[el.dataset.store]=Number(el.value||0));
  return {key:row.dataset.allotKey,flower:row.dataset.allotFlower,flowerId:(getFlower(row.dataset.allotFlower)||ensureFlower(row.dataset.allotFlower)).id,qty:Number(row.dataset.allotQty),cost:Number(row.dataset.allotCost),allocations,priceRecordId:p?.id||null};
 });
 for(const it of items){const sum=STORES.reduce((a,st)=>a+it.allocations[st],0);if(Object.values(it.allocations).some(v=>!Number.isInteger(v)||v<0)||sum>it.qty)return toast(`Allocation for ${it.flower} cannot exceed invoice quantity (${it.qty}).`,'error');}
 const prior=state.allotments.find(a=>a.date===date&&a.invoice===invoice);
 if(prior)return toast('This date and invoice already have an allotment. Edit the existing allocation rather than receiving it twice.','error');
 const totalCost=items.reduce((a,it)=>a+it.cost,0);
 const storeCost={};STORES.forEach(st=>storeCost[st]=0);

 const receiptLines=[];
 items.forEach(it=>{
  STORES.forEach(st=>{
   const q=it.allocations[st];if(!q)return;
   receiptLines.push({id:uid(),store:st,flowerId:it.flowerId,flower:it.flower,qty:q,baseCost:it.cost*(q/Math.max(1,it.qty)),confirmed:false,receivedQty:null,transportExpense:0,confirmedAt:null});
  });
 });
 const lineCount=receiptLines.length;
 state.allotments.push({id:uid(),date,invoice,transport:0,plannedTransport:transport,items,receiptLines,storeTransport:{},lineCount,storeSummary:STORES.map(st=>`${st}: ${items.reduce((a,it)=>a+it.allocations[st],0)}`).join(' · '),totalCost});

 persist();renderDailyAllotment();toast('Allotment saved. Store stock will update when each store lead confirms receipt.');
}
inv$('allotDate')?.addEventListener('change',renderDailyAllotment);
inv$('allotInvoice')?.addEventListener('input',renderDailyAllotment);
inv$('allotTransport')?.addEventListener('input',updateAllotmentTotals);
function saveFlower(){const name=inv$('catalogueName').value.trim(),category=inv$('catalogueCategory').value.trim()||name.split(' - ')[0],type=inv$('catalogueType').value||'flower',supplierId=inv$('catalogueSupplier').value||'',id=inv$('catalogueEditId').value;if(!name)return toast('Enter an item name.','error');const duplicate=state.flowers.find(f=>f.name.toLowerCase()===name.toLowerCase()&&f.id!==id);if(duplicate)return toast('That item already exists.','error');if(id){const f=state.flowers.find(f=>f.id===id);if(f){f.name=name;f.category=category;f.type=type;f.supplierId=supplierId}}else state.flowers.push({id:uid(),name,category,type,supplierId,active:true});persist();clearFlowerForm();toast('Catalogue item saved.')}
function clearFlowerForm(){inv$('catalogueEditId').value='';inv$('catalogueName').value='';inv$('catalogueCategory').value='';if(inv$('catalogueType'))inv$('catalogueType').value='flower';if(inv$('catalogueSupplier'))inv$('catalogueSupplier').value=''}
function editFlower(id){const f=state.flowers.find(f=>f.id===id);if(!f)return;inv$('catalogueEditId').value=f.id;inv$('catalogueName').value=f.name;inv$('catalogueCategory').value=f.category;inv$('catalogueType').value=f.type||'flower';inv$('catalogueSupplier').value=f.supplierId||'';window.scrollTo({top:0,behavior:'smooth'})}
function toggleFlower(id){const f=state.flowers.find(f=>f.id===id);if(f){f.active=!f.active;persist();toast(f.active?'Flower restored.':'Flower deactivated.')}}

function parseCatalogueRows(text){
 const firstLine=(text.split(/\r?\n/)[0]||'');
 const delimiter=firstLine.includes('\t')?'\t':',';
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i],next=text[i+1];
  if(ch==='"'&&quoted&&next==='"'){cell+='"';i++;}
  else if(ch==='"'){quoted=!quoted;}
  else if(ch===delimiter&&!quoted){row.push(cell.trim());cell='';}
  else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&next==='\n')i++;row.push(cell.trim());if(row.some(v=>v!==''))rows.push(row);row=[];cell='';}
  else cell+=ch;
 }
 row.push(cell.trim());if(row.some(v=>v!==''))rows.push(row);
 if(!rows.length)return [];
 const normalize=s=>String(s||'').trim().toLowerCase().replace(/[\s_-]+/g,'');
 const header=rows[0].map(normalize);
 const hasHeader=header.some(x=>['name','item','itemname','flower','flowername','category','type','itemtype'].includes(x));
 let nameIdx=0,catIdx=1,typeIdx=2,start=0;
 if(hasHeader){
  start=1;
  nameIdx=header.findIndex(x=>['name','item','itemname','flower','flowername'].includes(x));
  catIdx=header.findIndex(x=>x==='category');
  typeIdx=header.findIndex(x=>['type','itemtype'].includes(x));
  if(nameIdx<0)nameIdx=0;
 }
 return rows.slice(start).map(r=>{
  const name=(r[nameIdx]||'').trim(),category=(catIdx>=0?(r[catIdx]||'').trim():'')||name.split(' - ')[0];
  let rawType=typeIdx>=0?(r[typeIdx]||'').trim().toLowerCase():'';
  let type='flower';
  if(['nonflower','non-flower','supply','supplies','shop supply','shop supplies','item'].includes(rawType))type='non-flower';
  else if(['onetime','one-time','one time','onetimepurchase','one-time purchase','asset','tool'].includes(rawType))type='one-time';
  else if(rawType==='flower'||rawType==='flowers')type='flower';
  else if(!rawType && /(stapler|scissor|scissors|tape|ribbon|wrapping|paper|wire|foam|bucket|tool|suppl|bag|box|sleeve|pin|glue)/i.test(name))type='non-flower';
  return {name,category,type};
 }).filter(r=>r.name);
}
function bulkImportCatalogue(){
 const text=inv$('catalogueBulkText').value.trim();
 if(!text)return toast('Paste rows from Excel or upload a CSV first.','error');
 const rows=parseCatalogueRows(text);let added=0,skipped=0;
 rows.forEach(r=>{
  const duplicate=state.flowers.some(f=>f.name.trim().toLowerCase()===r.name.toLowerCase());
  if(duplicate){skipped++;return;}
  state.flowers.push({id:uid(),name:r.name,category:r.category||r.name.split(' - ')[0],type:r.type,active:true});added++;
 });
 persist();
 inv$('catalogueBulkStatus').textContent=`Import complete: ${added} item(s) added; ${skipped} duplicate(s) skipped.`;
 toast(`Imported ${added} catalogue item(s); skipped ${skipped} duplicate(s).`);
}
function clearCatalogueBulk(){inv$('catalogueBulkText').value='';inv$('catalogueBulkStatus').textContent='';inv$('catalogueCsvFile').value=''}
inv$('catalogueCsvFile').addEventListener('change',async function(){
 const file=this.files&&this.files[0];if(!file)return;
 try{inv$('catalogueBulkText').value=await file.text();inv$('catalogueBulkStatus').textContent='CSV loaded. Review the rows, then click Import items.';}
 catch(e){toast('Could not read that CSV file.','error');}
});
function saveSupplier(){const name=inv$('supplierNameInput').value.trim(),category=inv$('supplierCategoryInput').value;if(!name)return toast('Enter a supplier name.','error');if(state.suppliers.some(s=>s.name.toLowerCase()===name.toLowerCase()))return toast('Supplier already exists.','error');state.suppliers.push({id:uid(),name,category,active:true});persist();inv$('supplierNameInput').value='';renderCatalogue();toast('Supplier added to directory.')}
function toggleSupplier(id){const s=state.suppliers.find(x=>x.id===id);if(s){s.active=!s.active;persist();renderCatalogue();}}
function renderCatalogue(){const q=(inv$('catalogueSearch').value||'').toLowerCase(),status=inv$('catalogueStatus').value;const fs=state.flowers.filter(f=>(status==='all'||(status==='active'?f.active:!f.active))&&(f.name+' '+f.category+' '+(f.type||'flower')+' '+(state.suppliers.find(s=>s.id===f.supplierId)?.name||'')).toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name));inv$('activeFlowerCount').textContent=state.flowers.filter(f=>f.active).length;inv$('inactiveFlowerCount').textContent=state.flowers.filter(f=>!f.active).length;const ss=inv$('catalogueSupplier'),current=ss.value;ss.innerHTML='<option value="">No supplier assigned</option>'+state.suppliers.filter(s=>s.active).sort((a,b)=>a.name.localeCompare(b.name)).map(s=>`<option value="${s.id}">${escapeHtml(s.name)} · ${escapeHtml(s.category)}</option>`).join('');if([...ss.options].some(o=>o.value===current))ss.value=current;inv$('catalogueTable').innerHTML=tableOrEmpty(['Item name','Item category','Type','Supplier','Supplier category','Status','Actions'],fs.map(f=>{const sup=state.suppliers.find(s=>s.id===f.supplierId);return `<tr><td><b>${escapeHtml(f.name)}</b></td><td>${escapeHtml(f.category)}</td><td>${escapeHtml(({'flower':'Flower','non-flower':'Non-flower item','one-time':'One-time purchase'})[f.type||'flower']||f.type||'Flower')}</td><td>${escapeHtml(sup?.name||'—')}</td><td>${escapeHtml(sup?.category||'—')}</td><td><span class="badge ${f.active?'':'rejected'}">${f.active?'Active':'Inactive'}</span></td><td><div class="actions"><button class="secondary small" onclick="editFlower('${f.id}')">Edit</button><button class="secondary small" onclick="toggleFlower('${f.id}')">${f.active?'Deactivate':'Restore'}</button></div></td></tr>`}));inv$('supplierDirectoryTable').innerHTML=tableOrEmpty(['Supplier','Category','Status','Actions'],state.suppliers.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(s=>`<tr><td><b>${escapeHtml(s.name)}</b></td><td>${escapeHtml(s.category)}</td><td>${s.active?'Active':'Inactive'}</td><td><button class="secondary small" onclick="toggleSupplier('${s.id}')">${s.active?'Deactivate':'Restore'}</button></td></tr>`))}
inv$('exportBtn').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='bloom-inventory-demo-'+today()+'.json';a.click();URL.revokeObjectURL(a.href);toast('Export file created.')});
inv$('importFile').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data.flowers||!data.stock||!data.requests||!data.movements)throw new Error('Invalid file structure');state=data;// Supplier directory migration for older demo data.
if(!Array.isArray(state.suppliers))state.suppliers=[];
state.flowers.forEach(f=>{if(f.supplierId==null)f.supplierId='';});
// Data compatibility: migrate older prototype stock records into the canonical inventory fields.
if(!Array.isArray(state.stock))state.stock=[];
state.stock.forEach(s=>{
 if(s.received==null)s.received=Number(s.qty)||0;
 if(s.rejected==null)s.rejected=0;
 if(s.waste==null)s.waste=0;
 if(s.sold==null)s.sold=0;
 if(s.transferIn==null)s.transferIn=0;
 if(s.transferOut==null)s.transferOut=0;
 if(s.purchaseSpend==null)s.purchaseSpend=0;
 if(s.avgCost==null)s.avgCost=Number(s.unitCost)||0;
 if(s.opening==null)s.opening=0;
});
if(!Array.isArray(state.movements))state.movements=[];
if(!Array.isArray(state.payments))state.payments=[];if(!Array.isArray(state.dailySales))state.dailySales=[];persist();toast('Demo data imported.')}catch(err){toast('Could not import this JSON file.','error')}e.target.value=''});
inv$('reqDate').value=today();inv$('managerDate').value=today();inv$('paymentDate').value=today();inv$('intelDate').value=today();
['reqFlower','reqStore','reqQty','reqDate'].forEach(id=>{const el=inv$(id);if(el)el.addEventListener('input',updateRequestStockCheck);if(el&&id==='reqStore')el.addEventListener('change',updateRequestStockCheck)});
renderAll();inv$('intelDate').addEventListener('change',renderIntelProfit);inv$('intelStore').addEventListener('change',renderIntelProfit);

function printSupplierRequests(){
 const supplier=(inv$('supplierPdfSelect')?.value||'').trim();
 if(!supplier){toast('Choose a supplier. Assign a supplier to requests first.','error');return;}
 const requests=state.requests.filter(r=>(r.supplier||'').trim()===supplier).slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.store||'').localeCompare(String(b.store||'')));
 if(!requests.length){toast('No requests assigned to this supplier.','error');return;}
 const rows=requests.map((r,i)=>`<tr><td class="num">${String(i+1).padStart(2,'0')}</td><td><strong>${escapeHtml(flowerName(r.flowerId))}</strong>${r.note?`<div class="note">${escapeHtml(r.note)}</div>`:''}</td><td>${escapeHtml(r.store||'')}</td><td class="qty">${Number(r.qty)||0}<small> stems</small></td><td>${escapeHtml(r.date||'')}</td><td><span class="status ${r.status==='approved'?'approved':r.status==='rejected'?'rejected':'pending'}">${escapeHtml(r.status||'pending')}</span></td></tr>`).join('');
 const w=window.open('','_blank','width=1000,height=800');if(!w){toast('Allow pop-ups to generate the supplier PDF.','error');return;}
 w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>BrightDay Florals — ${escapeHtml(supplier)} Order</title><style>
 :root{--green:#234d3b;--sage:#e8efe8;--ink:#26332c;--muted:#69766e;--line:#dce4dd;--cream:#fbfaf6}*{box-sizing:border-box}body{margin:0;background:var(--cream);font:13px Arial,sans-serif;color:var(--ink)}.sheet{max-width:1050px;margin:0 auto;padding:34px}.brand{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid var(--green);padding-bottom:18px}.logo{font-size:12px;letter-spacing:3px;text-transform:uppercase;color:var(--green);font-weight:bold}.tag{color:var(--muted);font-size:11px}.hero{padding:28px 0 20px}.eyebrow{font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#728577;font-weight:bold}.hero h1{font:normal 34px Georgia,serif;margin:8px 0;color:var(--green)}.hero p{margin:0;color:var(--muted)}.summary{display:flex;gap:12px;margin:18px 0 24px}.pill{background:#edf2ec;border-radius:10px;padding:12px 16px;flex:1}.pill span{display:block;color:var(--muted);font-size:10px;text-transform:uppercase;letter-spacing:1px}.pill strong{display:block;font-size:17px;margin-top:5px;color:var(--green)}table{width:100%;border-collapse:collapse;background:white;border-radius:10px;overflow:hidden}th{background:var(--green);color:white;text-align:left;font-size:10px;letter-spacing:.8px;text-transform:uppercase;padding:13px 12px}td{padding:14px 12px;border-bottom:1px solid var(--line);vertical-align:top}tbody tr:nth-child(even){background:#f7f9f6}.num{color:#89968d;width:40px}.qty{font-weight:bold;font-size:15px;white-space:nowrap}.qty small{font-weight:normal;font-size:10px;color:var(--muted)}.note{font-size:11px;color:var(--muted);margin-top:5px}.status{display:inline-block;border-radius:20px;padding:5px 9px;font-size:10px;text-transform:capitalize;background:#f3f0e7;color:#85652d}.approved{background:#e4f3e8;color:#22663b}.rejected{background:#fae8e6;color:#a52d26}.footer{margin-top:30px;border-top:1px solid var(--line);padding-top:14px;display:flex;justify-content:space-between;color:var(--muted);font-size:10px}.actions{text-align:center;margin:20px}.actions button{border:0;border-radius:8px;background:var(--green);color:white;padding:12px 20px;font-weight:bold;cursor:pointer}@page{size:A4 portrait;margin:10mm}@media print{body{background:white}.sheet{padding:0}.actions{display:none}.pill{print-color-adjust:exact;-webkit-print-color-adjust:exact}th{print-color-adjust:exact;-webkit-print-color-adjust:exact}tbody tr:nth-child(even){print-color-adjust:exact;-webkit-print-color-adjust:exact}}
 </style></head><body><main class="sheet"><header class="brand"><div><div class="logo">BrightDay Florals</div><div class="tag">Thoughtfully sourced · Beautifully arranged</div></div><div class="tag">SUPPLIER ORDER SHEET</div></header><section class="hero"><div class="eyebrow">Purchase coordination</div><h1>${escapeHtml(supplier)}</h1><p>Flower request summary · Please confirm availability and quantities.</p></section><section class="summary"><div class="pill"><span>Order lines</span><strong>${requests.length}</strong></div><div class="pill"><span>Total stems</span><strong>${requests.reduce((n,r)=>n+(Number(r.qty)||0),0).toLocaleString('en-IN')}</strong></div><div class="pill"><span>Generated on</span><strong>${new Date().toLocaleDateString('en-IN')}</strong></div></section><table><thead><tr><th>#</th><th>Flower / item</th><th>Deliver to</th><th>Quantity</th><th>Needed by</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table><footer class="footer"><span>BrightDay Florals · Supplier coordination copy</span><span>Generated ${new Date().toLocaleString('en-IN')}</span></footer><div class="actions"><button onclick="window.print()">Print / Save as PDF</button></div></main><script>window.onload=()=>setTimeout(()=>window.print(),250);<\/script></body></html>`);w.document.close();
}



function getStockSummary(itemName){
 const flower=getFlower(itemName);
 if(!flower)return {flower:null,total:0,stores:STORES.map(store=>({store,qty:0}))};
 const byStore=STORES.map(store=>({store,qty:state.stock.filter(row=>row.store===store&&row.flowerId===flower.id).reduce((n,row)=>n+closing(row),0)}));
 return {flower,total:byStore.reduce((n,row)=>n+row.qty,0),stores:byStore};
}
function checkWhatsAppInventory(){
 const item=String(document.getElementById('waInventoryItem')?.value||'').trim();
 const qty=Number(document.getElementById('waInventoryQty')?.value||0);
 const store=String(document.getElementById('waInventoryStore')?.value||'');
 const result=document.getElementById('waInventoryResult'),requestBtn=document.getElementById('waInventoryRequest');
 if(!item||!Number.isInteger(qty)||qty<1||!store){if(result)result.textContent='Choose an item, quantity and store.';if(requestBtn)requestBtn.disabled=true;return;}
 const stock=getStockSummary(item),specific=stock.stores.find(row=>row.store===store),available=specific?.qty||0;
 if(!stock.flower){result.innerHTML='<b>Item not in catalogue.</b><div class="muted">Ask a Manager to add it to the catalogue before creating a request.</div>';if(requestBtn)requestBtn.disabled=true;return;}
 result.innerHTML='<b>'+escapeHtml(stock.flower.name)+'</b><div class="inventory-wa-stock-row"><span>'+escapeHtml(store)+' available</span><strong>'+available+' stems</strong></div><div class="inventory-wa-stock-row"><span>All stores combined</span><strong>'+stock.total+' stems</strong></div><span class="inventory-wa-status '+(available>=qty?'good':'warn')+'">'+(available>=qty?'Sufficient recorded stock':available>0?'Partial recorded stock · review transfer':'No recorded stock in this store')+'</span><div class="muted">Availability reflects recorded stock movements; it does not reserve stock.</div>';
 if(requestBtn)requestBtn.disabled=false;
}
function createWhatsAppInventoryRequest(){
 const item=String(document.getElementById('waInventoryItem')?.value||'').trim(),qty=Number(document.getElementById('waInventoryQty')?.value||0),store=String(document.getElementById('waInventoryStore')?.value||'');
 const customer=document.getElementById('contextName')?.textContent||'WhatsApp customer',flower=getFlower(item);
 if(!flower||!Number.isInteger(qty)||qty<1||!STORES.includes(store)){toast('Choose a catalogue item, valid quantity and store.','error');return;}
 const check=getFlowerRequestStatus(store,flower.id,qty,today()),bunchSize=state.bunchSizes?.[flower.id]||null;
 state.requests.push({id:uid(),store,flowerId:flower.id,qty,date:today(),note:'WhatsApp customer request · '+customer+' · '+item,status:'pending',created:today(),planType:orderPlanType(today()),plannedBunches:check.plan,plannedUnits:check.plan*(bunchSize||0),bunchSize,combinedStockAtRequest:check.combined,overAllocation:!!bunchSize&&qty>check.plan*bunchSize,allocationReason:null,managerJustification:null,source:'whatsapp',sourceName:customer});
 persist();
 const result=document.getElementById('waInventoryResult');if(result)result.insertAdjacentHTML('beforeend','<div class="inventory-wa-confirmation">Sent to the Manager approval queue. No stock was deducted.</div>');
 const requestBtn=document.getElementById('waInventoryRequest');if(requestBtn)requestBtn.disabled=true;
 toast('WhatsApp-linked stock request created. No stock was deducted.');
}
function refreshWhatsAppInventoryContext(){
 const store=document.getElementById('waInventoryStore');
 if(store&&STORES.length&&!store.options.length)syncInventoryStoreOptions();
}
window.orderPlanType=orderPlanType;
window.plannedBunches=plannedBunches;
window.combinedStock=combinedStock;
window.getFlowerRequestStatus=getFlowerRequestStatus;
window.freshState=freshState;
window.setInventorySyncStatus=setInventorySyncStatus;
window.scheduleInventorySave=scheduleInventorySave;
window.flushInventorySave=flushInventorySave;
window.persist=persist;
window.syncInventoryStoreOptions=syncInventoryStoreOptions;
window.toast=toast;
window.scrollToRequests=scrollToRequests;
window.setView=setView;
window.getFlower=getFlower;
window.ensureFlower=ensureFlower;
window.stockRow=stockRow;
window.ensureStock=ensureStock;
window.closing=closing;
window.usable=usable;
window.wasteCost=wasteCost;
window.totalByStore=totalByStore;
window.flowerName=flowerName;
window.getFlowerById=getFlowerById;
window.escapeHtml=escapeHtml;
window.tableOrEmpty=tableOrEmpty;
window.renderAll=renderAll;
window.renderDatalist=renderDatalist;
window.renderManager=renderManager;
window.paymentAmounts=paymentAmounts;
window.updatePaymentTotal=updatePaymentTotal;
window.loadPaymentForDate=loadPaymentForDate;
window.saveDailyPayments=saveDailyPayments;
window.clearPaymentForm=clearPaymentForm;
window.renderPayments=renderPayments;
window.editDailyPayment=editDailyPayment;
window.renderStore=renderStore;
window.receiveStock=receiveStock;
window.recordMovement=recordMovement;
window.submitRequest=submitRequest;
window.decideRequest=decideRequest;
window.saveBunchSize=saveBunchSize;
window.renderBunchSizes=renderBunchSizes;
window.updateRequestStockCheck=updateRequestStockCheck;
window.renderRequests=renderRequests;
window.saveRequestSupplier=saveRequestSupplier;
window.checkOrderRule=checkOrderRule;
window.renderInventory=renderInventory;
window.calculatePrice=calculatePrice;
window.savePriceRecord=savePriceRecord;
window.saveIntelSales=saveIntelSales;
window.renderIntelProfit=renderIntelProfit;
window.renderStorePricing=renderStorePricing;
window.renderPricing=renderPricing;
window.renderPendingReceipts=renderPendingReceipts;
window.confirmStoreReceipt=confirmStoreReceipt;
window.renderDailyAllotment=renderDailyAllotment;
window.updateAllotmentTotals=updateAllotmentTotals;
window.saveDailyAllotment=saveDailyAllotment;
window.saveFlower=saveFlower;
window.clearFlowerForm=clearFlowerForm;
window.editFlower=editFlower;
window.toggleFlower=toggleFlower;
window.parseCatalogueRows=parseCatalogueRows;
window.bulkImportCatalogue=bulkImportCatalogue;
window.clearCatalogueBulk=clearCatalogueBulk;
window.saveSupplier=saveSupplier;
window.toggleSupplier=toggleSupplier;
window.renderCatalogue=renderCatalogue;
window.printSupplierRequests=printSupplierRequests;
window.tocInventory={
 open:()=>setView((window.tocInventoryRole||'manager')==='executive'?'florist':'manager'),
 setView,getStockSummary,checkWhatsAppInventory,createWhatsAppInventoryRequest,refreshWhatsAppInventoryContext
};
 }
 window.initTocInventory=async function(){
  const mount=document.getElementById('inventoryPage');
  if(!mount)throw new Error('Inventory module mount is missing');
  if(!mount.dataset.loaded){
   const response=await fetch('/inventory-module.html',{credentials:'same-origin',cache:'no-store'});
   if(!response.ok)throw new Error('Inventory module could not be loaded ('+response.status+')');
   mount.innerHTML=await response.text();mount.dataset.loaded='1';
   try{
    await bootInventoryModule();
    document.getElementById('waInventoryCheck')?.addEventListener('click',()=>window.tocInventory?.checkWhatsAppInventory());
    document.getElementById('waInventoryRequest')?.addEventListener('click',()=>window.tocInventory?.createWhatsAppInventoryRequest());
    document.getElementById('inventoryOpenWhatsApp')?.addEventListener('click',()=>document.querySelector('.nav [data-page="inbox"]')?.click());
    window.tocInventory?.refreshWhatsAppInventoryContext();
   }catch(error){
    mount.innerHTML='<div class="panel"><h1>Inventory could not load</h1><p class="muted">'+String(error.message||error).replace(/[&<>]/g,' ')+'</p></div>';
    throw error;
   }
  }
 };
})();