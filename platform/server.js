import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { MongoClient, ObjectId } from 'mongodb';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tenantFilter, scopedStoreFilter } from './tenant-scope.js';

const app = express();
const root = path.dirname(fileURLToPath(import.meta.url));
const DB_NAME = process.env.MONGODB_DB || 'toc_platform';
const COOKIE = 'toc_platform_session';
const SESSION_SECONDS = 8 * 60 * 60;
const mongoConfigured = Boolean(process.env.MONGODB_URI);
const jwtConfigured = Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 40);
let db, client, connecting;

class HttpError extends Error {
  constructor(status, message, code='REQUEST_FAILED') { super(message); this.status=status; this.code=code; }
}
const clean = v => String(v ?? '').trim();
const emailKey = v => clean(v).toLowerCase();
const validEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 200;
const col = name => { if (!db) throw new HttpError(503,'Database unavailable','DATABASE_UNAVAILABLE'); return db.collection(name); };

async function connect() {
  if (db) return db;
  if (!mongoConfigured) throw new HttpError(503,'Platform database is not configured','DATABASE_NOT_CONFIGURED');
  if (connecting) return connecting;
  connecting = (async () => {
    const c = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS:8000, maxPoolSize:10, appName:'TOCStudiosPlatform' });
    await c.connect();
    const d = c.db(DB_NAME);
    await d.command({ping:1});
    client=c; db=d;
    await Promise.all([
      col('users').createIndex({email:1},{unique:true,name:'global_email_unique'}),
      col('tenants').createIndex({slug:1},{unique:true,name:'tenant_slug_unique'}),
      col('memberships').createIndex({tenantId:1,userId:1},{unique:true,name:'tenant_user_unique'}),
      col('stores').createIndex({tenantId:1,code:1},{unique:true,name:'tenant_store_code_unique'}),
      col('records').createIndex({tenantId:1,storeId:1,type:1,updatedAt:-1},{name:'tenant_store_type_recent'}),
      col('auditLogs').createIndex({tenantId:1,createdAt:-1},{name:'tenant_audit_recent'}),
      col('conversations').createIndex({tenantId:1,storeId:1,phone:1},{unique:true,name:'tenant_store_phone_unique'}),
      col('messages').createIndex({tenantId:1,conversationId:1,createdAt:1},{name:'tenant_conversation_messages'}),
      col('webhookDeliveries').createIndex({provider:1,deliveryId:1},{unique:true,name:'provider_delivery_unique'}),
      col('loyaltyOffers').createIndex({tenantId:1,customerPhone:1,status:1,expiresAt:1},{name:'tenant_customer_loyalty_active'}),
      col('automationSettings').createIndex({tenantId:1},{unique:true,name:'tenant_automation_settings_unique'}),
      col('inventoryStates').createIndex({tenantId:1},{unique:true,name:'tenant_inventory_state_unique'}),
      col('periskopeGroupMessages').createIndex({tenantId:1,chatId:1,externalMessageId:1},{unique:true,name:'tenant_group_message_unique'}),
      col('periskopeGroupMessages').createIndex({tenantId:1,chatId:1,createdAt:-1},{name:'tenant_group_messages_recent'}),
      col('periskopeGroupSignals').createIndex({tenantId:1,chatId:1,sourceMessageId:1,signalType:1,product:1},{unique:true,name:'tenant_group_signal_unique'}),
      col('periskopeGroupSignals').createIndex({tenantId:1,status:1,createdAt:-1},{name:'tenant_group_signals_review'}),
      col('automationRules').createIndex({tenantId:1,enabled:1},{name:'tenant_automation_rules'}),
      col('automationRuns').createIndex({tenantId:1,ruleId:1,externalMessageId:1},{unique:true,name:'tenant_automation_runs_unique'}),
      col('broadcastLists').createIndex({tenantId:1,name:1},{unique:true,name:'tenant_broadcast_list_name_unique'}),
      col('broadcastHistory').createIndex({tenantId:1,broadcastId:1},{unique:true,name:'tenant_broadcast_history_unique'}),
      col('broadcastHistory').createIndex({tenantId:1,createdAt:-1},{name:'tenant_broadcast_history_recent'}),
      col('quickReplies').createIndex({tenantId:1,command:1},{unique:true,name:'tenant_quick_reply_command_unique'}),
    ]);
    return d;
  })().finally(()=>{connecting=null;});
  return connecting;
}
async function audit(ctx,action,details={}) {
  await col('auditLogs').insertOne({tenantId:ctx.tenantId,actorId:ctx.userId,action,details,createdAt:new Date()});
}
function publicUser(u, membership) {
  return {id:String(u._id),email:u.email,name:u.name,tenantId:membership.tenantId,tenantName:membership.tenantName,role:membership.role,storeId:membership.storeId||null};
}
async function auth(req,res,next) {
  try {
    await connect();
    if (!jwtConfigured) throw new HttpError(503,'Authentication secret is not configured','AUTH_NOT_CONFIGURED');
    const token=req.cookies?.[COOKIE];
    if (!token) throw new HttpError(401,'Sign in to continue','AUTH_REQUIRED');
    let claims;
    try { claims=jwt.verify(token,process.env.JWT_SECRET,{algorithms:['HS256'],issuer:'toc-studios',audience:'toc-platform'}); }
    catch { throw new HttpError(401,'Session expired. Sign in again','SESSION_INVALID'); }
    if(claims.previewDemo===true){
      if(!previewPublicDemoEnabled()||claims.tenantId!==PREVIEW_DEMO_TENANT_ID)throw new HttpError(401,'Preview demo session is not valid here','SESSION_INVALID');
      req.user={_id:PREVIEW_DEMO_USER_ID,email:'preview@tocstudios.invalid',name:'Preview Visitor',sessionVersion:0};
      req.ctx=Object.freeze({tenantId:PREVIEW_DEMO_TENANT_ID,userId:PREVIEW_DEMO_USER_ID,role:'owner',storeId:null,tenantName:'BrightDay Florals · Demo Workspace',isPreviewDemo:true});
      return next();
    }
    if (!ObjectId.isValid(claims.sub)) throw new HttpError(401,'Invalid session','SESSION_INVALID');
    const user=await col('users').findOne({_id:new ObjectId(claims.sub),active:true});
    if (!user) throw new HttpError(401,'Account inactive','ACCOUNT_INACTIVE');
    if (Number(claims.sv || 0) !== Number(user.sessionVersion || 0)) throw new HttpError(401,'Your session has been revoked. Sign in again','SESSION_REVOKED');
    const memberships=await col('memberships').find({userId:String(user._id),status:'active'}).toArray();
    const requested=clean(req.headers['x-tenant-id']);
    const membership=memberships.find(m=>m.tenantId===(requested||claims.tenantId));
    if (!membership) throw new HttpError(403,'No active membership for this workspace','TENANT_MEMBERSHIP_REQUIRED');
    const tenant=await col('tenants').findOne({_id:membership.tenantId,status:'active'});
    if (!tenant) throw new HttpError(403,'Workspace is unavailable','TENANT_INACTIVE');
    req.user=user;
    req.ctx=Object.freeze({tenantId:tenant._id,userId:String(user._id),role:membership.role,storeId:membership.storeId||null,tenantName:tenant.name});
    next();
  } catch(e) { next(e); }
}
function requireRole(...roles) { return (req,_res,next)=>roles.includes(req.ctx?.role)?next():next(new HttpError(403,'Insufficient workspace permission','ROLE_FORBIDDEN')); }
const STAY_SIGNED_IN_SECONDS = 30 * 24 * 60 * 60;
function sessionCookie(res,token,staySignedIn=false) { const duration=staySignedIn?STAY_SIGNED_IN_SECONDS:SESSION_SECONDS; res.cookie(COOKIE,token,{httpOnly:true,secure:true,sameSite:'lax',maxAge:duration*1000,path:'/'}); }

const PREVIEW_DEMO_TENANT_ID='toc-public-preview-demo';
const PREVIEW_DEMO_USER_ID='65d900000000000000000001';
const PREVIEW_DEMO_STORES=[
 {id:'65d900000000000000000101',name:'Narsingi',code:'NAR'},
 {id:'65d900000000000000000102',name:'Gachibowli',code:'GAC'},
 {id:'65d900000000000000000103',name:'Kokapet',code:'KOK'}
];
function previewPublicDemoEnabled(){
 return process.env.VERCEL==='1'
  && process.env.VERCEL_ENV==='preview'
  && process.env.VERCEL_GIT_COMMIT_REF==='whatsapp-inventory-dashboard-preview';
}
const previewDemoConversations=[
 {id:'65d900000000000000000201',storeId:PREVIEW_DEMO_STORES[0].id,providerChatId:'demo-ananya',phone:'DEMO-WA-001',customerName:'Ananya Reddy',channel:'WhatsApp',status:'open',unreadCount:2,lastMessageAt:'2026-12-15T15:42:00.000Z',lastMessagePreview:'Can you make a bouquet with 20 red roses for 7 PM today?'},
 {id:'65d900000000000000000202',storeId:PREVIEW_DEMO_STORES[2].id,providerChatId:'demo-sai',phone:'DEMO-WA-002',customerName:'Sai Teja',channel:'WhatsApp',status:'open',unreadCount:1,lastMessageAt:'2026-12-15T15:25:00.000Z',lastMessagePreview:'Do you have 12 sunflowers available at Kokapet?'},
 {id:'65d900000000000000000203',storeId:PREVIEW_DEMO_STORES[1].id,providerChatId:'demo-meera',phone:'DEMO-WA-003',customerName:'Meera Events',channel:'WhatsApp',status:'open',unreadCount:0,lastMessageAt:'2026-12-15T14:58:00.000Z',lastMessagePreview:'We need 40 white roses for a corporate event tomorrow morning.'}
];
const previewDemoMessageSeeds={
 '65d900000000000000000201':[
  {id:'demo-msg-201-1',direction:'inbound',text:'Hi! Can you make a bouquet with 20 red roses for 7 PM today?',createdAt:'2026-12-15T15:31:00.000Z'},
  {id:'demo-msg-201-2',direction:'outbound',text:'Absolutely. I will check availability with our Narsingi store.',createdAt:'2026-12-15T15:34:00.000Z'},
  {id:'demo-msg-201-3',direction:'inbound',text:'Please confirm quickly. I can pick it up from the store.',createdAt:'2026-12-15T15:42:00.000Z'}
 ],
 '65d900000000000000000202':[
  {id:'demo-msg-202-1',direction:'inbound',text:'Do you have 12 sunflowers available at Kokapet?',createdAt:'2026-12-15T15:25:00.000Z'}
 ],
 '65d900000000000000000203':[
  {id:'demo-msg-203-1',direction:'inbound',text:'We need 40 white roses for a corporate event tomorrow morning.',createdAt:'2026-12-15T14:48:00.000Z'},
  {id:'demo-msg-203-2',direction:'outbound',text:'Thank you. We are checking the quantity and delivery slot.',createdAt:'2026-12-15T14:58:00.000Z'}
 ]
};
const previewDemoGroups=[
 {chatId:'demo-store-team@g.us',name:'Store Team · BrightDay',latestMessage:'Narsingi has 12 red roses left. Weekend demand expected to be higher.',latestMessageAt:'2026-12-15T15:15:00.000Z',memberCount:8},
 {chatId:'demo-flower-market@g.us',name:'Flower Market Suppliers',latestMessage:'Fresh sunflower bunches available tomorrow morning. Revised wholesale rate shared with managers.',latestMessageAt:'2026-12-15T14:45:00.000Z',memberCount:11},
 {chatId:'demo-events@g.us',name:'Events & Bulk Orders',latestMessage:'Need 40 white roses and 20 orchids for a corporate event on Saturday.',latestMessageAt:'2026-12-15T13:58:00.000Z',memberCount:6}
];

function previewDirectOwnerAccessEnabled() {
  return process.env.VERCEL === '1'
    && process.env.VERCEL_ENV === 'preview'
    && process.env.VERCEL_GIT_COMMIT_REF === 'group-intelligence-dashboard'
    && process.env.PREVIEW_DIRECT_OWNER_ACCESS === 'true';
}


app.disable('x-powered-by');
app.set('trust proxy',1);
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'","'unsafe-inline'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'",'data:'],connectSrc:["'self'"],objectSrc:["'none'"],baseUri:["'self'"],frameAncestors:["'none'"],formAction:["'self'"]}}}));


const BRIGHTDAY_FLOWER_TERMS=[
  {pattern:/red\s+roses?|rose\s*[- ]\s*red/i,product:'Rose - Red'},
  {pattern:/white\s+roses?|rose\s*[- ]\s*white/i,product:'Rose - White'},
  {pattern:/pink\s+roses?|rose\s*[- ]\s*pink/i,product:'Rose - Pink'},
  {pattern:/yellow\s+roses?|rose\s*[- ]\s*yellow/i,product:'Rose - Yellow'},
  {pattern:/sunflowers?/i,product:'Sunflower - Yellow'},
  {pattern:/orchids?/i,product:'Orchid - Mixed'},
  {pattern:/carnations?/i,product:'Carnation - Mixed'},
  {pattern:/gerberas?/i,product:'Gerbera - Mixed'},
  {pattern:/lilies|lily/i,product:'Lily - Mixed'},
  {pattern:/chrysanthemums?/i,product:'Chrysanthemum - Mixed'},
  {pattern:/gypsies/i,product:'Gypsies - Mixed'},
  {pattern:/eucalyptus/i,product:'Eucalyptus - Green'}
];
function extractBrightdayGroupSignals(message){
  const body=String(message?.body||message?.text||'').trim();
  if(!body||body.length<4)return [];
  const productMatch=BRIGHTDAY_FLOWER_TERMS.find(x=>x.pattern.test(body));
  if(!productMatch)return [];
  const quantityMatch=body.match(/(?:^|\b)(\d{1,5}(?:,\d{3})*)\s*(stems?|bunch(?:es)?|boxes|packs|pcs|pieces|flowers|kg|kilos)\b/i);
  const priceMatch=body.match(/(?:₹|rs\.?\s*)(\d{1,7}(?:,\d{3})*(?:\.\d{1,2})?)/i);
  const currencyPerUnit=body.match(/(?:₹|rs\.?\s*)\d[\d,]*(?:\.\d{1,2})?\s*(?:\/|per)\s*(stem|bunch|box|kg|piece|pc)/i);
  const lower=body.toLowerCase();
  const unavailable=/\b(sold\s*out|out\s*of\s*stock|not\s+available|unavailable|finished|no\s+stock)\b/i.test(body);
  const availability=/\b(available|in\s*stock|stock|left|remaining|ready|arrived|received|fresh)\b/i.test(body);
  const signals=[];
  const qty=quantityMatch?Number(quantityMatch[1].replace(/,/g,'')):null;
  const price=priceMatch?Number(priceMatch[1].replace(/,/g,'')):null;
  if(price!==null&&Number.isFinite(price)){
    signals.push({signalType:'price',product:productMatch.product,price,unit:currencyPerUnit?.[1]?.toLowerCase()||null,confidence:'high',evidence:body.slice(0,1200)});
  }
  if((qty!==null&&availability)||unavailable){
    signals.push({signalType:'availability',product:productMatch.product,quantity:qty,unit:quantityMatch?.[2]?.toLowerCase()||null,availability:unavailable?'unavailable':'available',confidence:qty!==null?'high':'medium',evidence:body.slice(0,1200)});
  }
  return signals;
}
async function persistPeriskopeGroupMessage(tenant,message,source='webhook',knownGroupName=''){
  const chatId=String(message?.chat_id||message?.id?.remote||message?.to||'');
  if(!chatId.endsWith('@g.us'))return {stored:false,signals:0};
  const externalMessageId=String(message.message_id||message.id?._serialized||message.unique_id||'');
  if(!externalMessageId)return {stored:false,signals:0};
  const createdAt=message.timestamp?new Date(message.timestamp):new Date();
  const groupName=String(message.chat_name||message.group_name||knownGroupName||chatId);
  const row={
    tenantId:tenant._id,chatId,groupName,externalMessageId,
    author:String(message.author||message.sender_phone||message.from||''),
    body:String(message.body||message.caption||''),
    messageType:String(message.message_type||'text'),
    fromMe:Boolean(message.from_me||message.id?.fromMe),
    createdAt:Number.isFinite(createdAt.getTime())?createdAt:new Date(),
    media:message.media||null,source,updatedAt:new Date()
  };
  await col('periskopeGroupMessages').updateOne(
    {tenantId:tenant._id,chatId,externalMessageId},
    {$set:row,$setOnInsert:{firstSeenAt:new Date()}},
    {upsert:true}
  );
  const signals=extractBrightdayGroupSignals(row);
  for(const signal of signals){
    await col('periskopeGroupSignals').updateOne(
      {tenantId:tenant._id,chatId,sourceMessageId:externalMessageId,signalType:signal.signalType,product:signal.product},
      {$setOnInsert:{
        tenantId:tenant._id,chatId,groupName,sourceMessageId:externalMessageId,
        author:row.author,sourceText:row.body,sourceTimestamp:row.createdAt,
        ...signal,status:'pending_review',createdAt:new Date(),updatedAt:new Date()
      }},
      {upsert:true}
    );
  }
  return {stored:true,signals:signals.length};
}
async function runBrightdayMessageRules(tenant,chatId,messageId,textBody,fromMe){
  if(fromMe||!chatId||chatId.endsWith('@g.us'))return [];
  const body=String(textBody||'').trim();
  if(!body)return [];
  const rules=await col('automationRules').find({tenantId:tenant._id,enabled:true,trigger:'inbound_message'}).toArray();
  const results=[];
  for(const rule of rules){
    const keywords=Array.isArray(rule.keywords)?rule.keywords.map(x=>String(x).trim().toLowerCase()).filter(Boolean):[];
    if(keywords.length&&!keywords.some(k=>body.toLowerCase().includes(k)))continue;
    const prior=await col('automationRuns').findOne({tenantId:tenant._id,ruleId:String(rule._id),externalMessageId:messageId});
    if(prior)continue;
    const action=rule.action||'create_ticket';
    const run={tenantId:tenant._id,ruleId:String(rule._id),ruleName:rule.name,action,externalMessageId:messageId,chatId,status:'running',createdAt:new Date()};
    try{
      let output=null;
      const taskPriority=rule.priority==='low'?1:(rule.priority==='urgent'||rule.priority==='high'?3:2);
      const ticketPriority=rule.priority==='low'?'1':rule.priority==='urgent'?'4':rule.priority==='high'?'3':'2';
      if(action==='create_ticket'){
        output=await periskopeRequest('/tickets/create',{method:'POST',body:{
          chat_id:chatId,
          subject:String(rule.ticketSubject||('Auto triage: '+body.slice(0,90))).slice(0,180),
          priority:ticketPriority,
          labels:Array.isArray(rule.labels)?rule.labels.join(', '):undefined
        }});
      }else if(action==='create_task'){
        output=await periskopeRequest('/tasks/create',{method:'POST',body:{
          title:String(rule.taskTitle||('Follow up: '+body.slice(0,100))).slice(0,180),
          type:'chat',
          association:{chat_id:chatId},
          priority:taskPriority,
          notes:'Created by TOC automation rule: '+String(rule.name||'')
        }});
      }else{
        throw new Error('Unsupported automation action');
      }
      run.status='completed';run.resultId=String(output?.ticket?.ticket_id||output?.task?.task_id||output?.id||'');
      results.push({ruleId:String(rule._id),status:'completed'});
    }catch(error){
      run.status='failed';run.error=String(error.message||error).slice(0,220);
      results.push({ruleId:String(rule._id),status:'failed'});
    }
    run.completedAt=new Date();
    await col('automationRuns').updateOne(
      {tenantId:tenant._id,ruleId:String(rule._id),externalMessageId:messageId},
      {$setOnInsert:run},{upsert:true}
    );
  }
  return results;
}

// Periskope webhook: raw body required for HMAC-SHA256 verification.
app.post('/api/webhooks/periskope',express.raw({type:'application/json',limit:'512kb'}),async(req,res)=>{
  let deliveryId='';
  try {
    const crypto=await import('node:crypto');
    const secret=String(process.env.PERISKOPE_WEBHOOK_SECRET||'');
    if(!secret) return res.status(503).json({error:'Periskope webhook is not configured'});
    const raw=Buffer.isBuffer(req.body)?req.body:Buffer.alloc(0);
    const supplied=String(req.get('x-periskope-signature')||req.get('x-webhook-signature')||req.get('x-signature')||'').replace(/^sha256=/i,'').trim();
    const expected=crypto.createHmac('sha256',secret).update(raw).digest('hex');
    const a=Buffer.from(expected.toLowerCase()),b=Buffer.from(supplied.toLowerCase());
    if(a.length!==b.length||!crypto.timingSafeEqual(a,b)) return res.status(401).json({error:'Invalid Periskope signature'});
    const envelope=JSON.parse(raw.toString('utf8'));
    // Periskope's documented envelope uses "event"; retain event_type compatibility.
    const event=String(envelope.event||envelope.event_type||envelope.eventType||'');
    const d=envelope.data||{};
    deliveryId=crypto.createHash('sha256').update(event+'\n').update(raw).digest('hex');
    await connect();
    const slug=String(process.env.PERISKOPE_TENANT_SLUG||'brightday-florals');
    const tenant=await col('tenants').findOne({slug,status:'active'});
    if(!tenant) return res.status(503).json({error:'Periskope workspace mapping is not configured'});
    const prior=await col('webhookDeliveries').findOne({provider:'periskope',deliveryId});
    if(prior?.processingStatus==='processed') return res.status(200).json({ok:true,duplicate:true});
    if(!prior) await col('webhookDeliveries').insertOne({provider:'periskope',deliveryId,tenantId:tenant._id,event,receivedAt:new Date(),processingStatus:'processing'});
    const chatId=String(d.chat_id||d.id?.remote||'');
    const fromMe=Boolean(d.from_me||d.id?.fromMe);
    const contact=fromMe?String(d.to||chatId).replace(/@c\.us$/,''):String(d.from||d.author||d.sender_phone||chatId).replace(/@c\.us$/,'');
    const phone=contact.replace(/\D/g,'');
    const body=String(d.body||d.caption||'');
    let conversation=null;
    if((event==='message.created'||event==='message.updated') && chatId.endsWith('@g.us')) {
      await persistPeriskopeGroupMessage(tenant,{...d,chat_id:chatId},event==='message.updated'?'webhook-update':'webhook');
    }
    if(event==='message.deleted' && chatId.endsWith('@g.us')) {
      await col('periskopeGroupMessages').updateOne({tenantId:tenant._id,chatId,externalMessageId:String(d.message_id||d.id?._serialized||d.unique_id||'' )},{$set:{isDeleted:true,deletedAt:new Date(),updatedAt:new Date()}});
    }
    if(event==='message.ack.updated' && d.message_id) {
      await col('messages').updateOne(
        {tenantId:tenant._id,provider:'periskope',externalMessageId:String(d.message_id)},
        {$set:{deliveryStatus:String(d.ack||''),deliveryInfo:d.delivery_info||null,deliveredCount:Number(d.delivery_info?.delivered_count||0),readCount:Number(d.delivery_info?.read_count||0),ackUpdatedAt:new Date()}}
      );
    }
    if(event==='message.flagged' || event==='message.unflagged') {
      const messageId=String(d.message_id||d.id?._serialized||d.unique_id||'');
      if(messageId)await col('messages').updateOne(
        {tenantId:tenant._id,provider:'periskope',externalMessageId:messageId},
        {$set:{isFlagged:event==='message.flagged',flagUpdatedAt:new Date(),flagMetadata:d.flag_metadata||null}}
      );
    }
    if(event==='message.deleted' && !chatId.endsWith('@g.us')) {
      const messageId=String(d.message_id||d.id?._serialized||d.unique_id||deliveryId);
      await col('messages').updateOne({tenantId:tenant._id,provider:'periskope',externalMessageId:messageId},{$set:{isDeleted:true,deletedAt:new Date()}});
    }
    if(event==='message.updated' && phone && !chatId.endsWith('@g.us')) {
      const messageId=String(d.message_id||d.id?._serialized||d.unique_id||deliveryId);
      await col('messages').updateOne(
        {tenantId:tenant._id,provider:'periskope',externalMessageId:messageId},
        {$set:{text:body,media:d.media||null,messageType:String(d.message_type||'text'),updatedAt:new Date()}}
      );
    }
    if(event==='chat.custom_properties.updated' && chatId){
      const values=d.custom_properties||d.properties||{};
      await col('conversations').updateOne({tenantId:tenant._id,providerChatId:chatId},{$set:{customProperties:values,customPropertiesUpdatedAt:new Date(),updatedAt:new Date()}});
    }
    if(event==='message.created' && phone && !chatId.endsWith('@g.us')) {
      const store=await col('stores').findOne({tenantId:tenant._id,status:'active',code:'MAIN'});
      if(!store) throw new Error('Default store is not configured');
      const now=new Date(),externalId=String(d.message_id||d.id?._serialized||d.unique_id||deliveryId);
      const update=await col('conversations').findOneAndUpdate(
        {tenantId:tenant._id,storeId:store._id,providerChatId:chatId||phone},
        {$set:{lastMessageAt:d.timestamp?new Date(d.timestamp):now,lastMessagePreview:body.slice(0,180)||('['+String(d.message_type||'message')+']'),updatedAt:now,status:'open'},$setOnInsert:{tenantId:tenant._id,storeId:store._id,providerChatId:chatId||phone,phone,customerName:phone,channel:'whatsapp',createdAt:now},$inc:{unreadCount:fromMe?0:1}},
        {upsert:true,returnDocument:'after'}
      );
      conversation=update.value||update;
      const inboundMessageId=String(d.message_id||d.unique_id||deliveryId);
      if(!fromMe) await runBrightdayMessageRules(tenant,chatId||phone+'@c.us',inboundMessageId,body,fromMe);
      
      await col('messages').updateOne(
        {tenantId:tenant._id,provider:'periskope',externalMessageId:externalId},
        {$setOnInsert:{
          tenantId:tenant._id,storeId:store._id,conversationId:String(conversation._id),provider:'periskope',
          externalMessageId:externalId,periskopeUniqueId:String(d.unique_id||d.id?.id||''),
          direction:fromMe?'outbound':'inbound',type:String(d.message_type||'text'),text:body,
          deliveryStatus:String(d.ack||''),media:d.media||null,isFlagged:Boolean(d.flag_status||d.is_flagged),flagMetadata:d.flag_metadata||null,performedBy:String(d.performed_by||d.sender_phone||''),createdAt:d.timestamp?new Date(d.timestamp):now
        }},
        {upsert:true}
      );

      // Trigger Periskope's native AI only for external 1:1 messages. The AI
      // Agent itself applies its activation rules, configured knowledge and handoff behavior.
      if(!fromMe && !chatId.endsWith('@g.us') && d.unique_id) {
        const automation=await col('automationSettings').findOne({tenantId:String(tenant._id)});
        const defaultEnabled=String(process.env.PERISKOPE_AI_AUTOREPLY||'').toLowerCase()==='true';
        const aiEnabled=typeof automation?.aiReplyEnabled==='boolean'?automation.aiReplyEnabled:defaultEnabled;
        const apiKey=String(process.env.PERISKOPE_API_KEY||'');
        const orgPhone=String(process.env.PERISKOPE_PHONE||'').replace(/\D/g,'');
        if(aiEnabled && apiKey && orgPhone) {
          try {
            const aiResponse=await fetch('https://api.periskope.app/v1/ai/reply',{
              method:'POST',
              headers:{Authorization:'Bearer '+apiKey,'x-phone':orgPhone,'Content-Type':'application/json',Accept:'application/json'},
              body:JSON.stringify({chat_id:chatId||phone+'@c.us',unique_id:String(d.unique_id),org_phone:orgPhone}),
              signal:AbortSignal.timeout(8000)
            });
            const aiResult=await aiResponse.json().catch(()=>({}));
            await col('webhookDeliveries').updateOne(
              {provider:'periskope',deliveryId},
              {$set:{
                aiReplyStatus:aiResponse.ok&&aiResult.success?'triggered':'failed',
                aiReplyTraceId:aiResult.trace_id||null,
                aiReplyError:aiResponse.ok?'':String(aiResult.error||aiResult.message||'Periskope AI did not accept the trigger').slice(0,180),
                aiReplyAttemptedAt:new Date()
              }}
            );
          } catch(aiError) {
            await col('webhookDeliveries').updateOne(
              {provider:'periskope',deliveryId},
              {$set:{aiReplyStatus:'failed',aiReplyError:String(aiError.message||aiError).slice(0,180),aiReplyAttemptedAt:new Date()}}
            );
          }
        }
      }
    }
    await col('webhookDeliveries').updateOne({provider:'periskope',deliveryId},{$set:{processingStatus:'processed',processedAt:new Date()}},{upsert:true});
    return res.status(200).json({ok:true});
  } catch(e) {
    console.error('Periskope webhook error:',String(e.message||e).slice(0,180));
    if(deliveryId) await col('webhookDeliveries').updateOne({provider:'periskope',deliveryId},{$set:{processingStatus:'failed',lastError:String(e.message||e).slice(0,180)}}).catch(()=>{});
    return res.status(500).json({error:'Webhook processing failed'});
  }
});

app.use(express.json({limit:'1mb'}));
app.use(cookieParser());
app.use((req,res,next)=>{if(req.path.startsWith('/api/'))res.set('Cache-Control','no-store');next();});
const loginLimiter=rateLimit({windowMs:15*60*1000,limit:10,standardHeaders:'draft-7',legacyHeaders:false});
const setupLimiter=rateLimit({windowMs:60*60*1000,limit:5,standardHeaders:'draft-7',legacyHeaders:false});
const passwordChangeLimiter=rateLimit({windowMs:15*60*1000,limit:5,standardHeaders:'draft-7',legacyHeaders:false});

app.get('/demo',async(req,res,next)=>{try{
 if(!previewPublicDemoEnabled())throw new HttpError(404,'Not found','NOT_FOUND');
 if(!jwtConfigured)throw new HttpError(503,'Preview authentication is unavailable','AUTH_NOT_CONFIGURED');
 const token=jwt.sign({tenantId:PREVIEW_DEMO_TENANT_ID,previewDemo:true},process.env.JWT_SECRET,{subject:PREVIEW_DEMO_USER_ID,expiresIn:2*60*60,issuer:'toc-studios',audience:'toc-platform',algorithm:'HS256'});
 res.cookie(COOKIE,token,{httpOnly:true,secure:true,sameSite:'lax',maxAge:2*60*60*1000,path:'/'});
 res.set('Cache-Control','no-store');
 return res.redirect(302,'/');
}catch(e){next(e);}});

app.get('/api/health',async(_req,res)=>{try{await connect();res.json({ok:true,database:'connected',authConfigured:jwtConfigured,app:'toc-platform'});}catch(e){res.status(503).json({ok:false,code:e.code||'DATABASE_UNAVAILABLE'});}});
app.post('/api/auth/public-preview-demo',loginLimiter,async(req,res,next)=>{try{
 if(!previewPublicDemoEnabled())throw new HttpError(404,'Not found','NOT_FOUND');
 if(!jwtConfigured)throw new HttpError(503,'Preview authentication is unavailable','AUTH_NOT_CONFIGURED');
 const token=jwt.sign({tenantId:PREVIEW_DEMO_TENANT_ID,previewDemo:true},process.env.JWT_SECRET,{subject:PREVIEW_DEMO_USER_ID,expiresIn:2*60*60,issuer:'toc-studios',audience:'toc-platform',algorithm:'HS256'});
 res.cookie(COOKIE,token,{httpOnly:true,secure:true,sameSite:'lax',maxAge:2*60*60*1000,path:'/'});
 res.json({user:{id:PREVIEW_DEMO_USER_ID,email:'preview@tocstudios.invalid',name:'Preview Visitor',tenantId:PREVIEW_DEMO_TENANT_ID,tenantName:'BrightDay Florals · Demo Workspace',role:'owner',storeId:null,isPreviewDemo:true},previewAccess:true,expiresIn:2*60*60});
}catch(e){next(e);}});

app.get('/api/onboarding/status',async(_req,res,next)=>{try{await connect();const count=await col('tenants').countDocuments({});res.json({setupRequired:count===0,tenantCount:count});}catch(e){next(e);}});
app.post('/api/onboarding',setupLimiter,async(req,res,next)=>{
  try {
    await connect();
    if(!jwtConfigured) throw new HttpError(503,'Authentication is not configured','AUTH_NOT_CONFIGURED');
    if(!process.env.PLATFORM_SETUP_TOKEN || !req.body?.setupToken) throw new HttpError(403,'Setup token required','SETUP_TOKEN_REQUIRED');
    const crypto=await import('node:crypto');
    const supplied=crypto.createHash('sha256').update(String(req.body.setupToken)).digest('hex');
    const expected=crypto.createHash('sha256').update(process.env.PLATFORM_SETUP_TOKEN).digest('hex');
    if(!crypto.timingSafeEqual(Buffer.from(supplied),Buffer.from(expected))) throw new HttpError(403,'Invalid setup token','SETUP_TOKEN_INVALID');
    if(await col('tenants').countDocuments({})!==0) throw new HttpError(409,'Initial setup has already been completed','SETUP_ALREADY_COMPLETE');
    const name=clean(req.body.tenantName).slice(0,100),slug=clean(req.body.slug).toLowerCase(),ownerName=clean(req.body.ownerName).slice(0,100),email=emailKey(req.body.email),password=String(req.body.password||'');
    if(!name||!ownerName||!validEmail(email)||!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(slug)||password.length<6||password.length>200) throw new HttpError(400,'Provide a business name, valid workspace slug, owner name, email and a password of at least 6 characters','INVALID_SETUP');
    try { await col('systemLocks').insertOne({_id:'initial-owner-setup',createdAt:new Date()}); }
    catch(e) { if(e.code===11000) throw new HttpError(409,'Initial setup has already been claimed','SETUP_ALREADY_COMPLETE'); throw e; }
    const now=new Date(),tenantId=new ObjectId().toString(),userId=new ObjectId();
    const tenant={_id:tenantId,name,slug,status:'active',plan:'pilot',createdAt:now,updatedAt:now};
    const user={_id:userId,email,name:ownerName,passwordHash:await bcrypt.hash(password,12),active:true,createdAt:now};
    try {
      await col('tenants').insertOne(tenant);
      await col('users').insertOne(user);
      await col('memberships').insertOne({tenantId,userId:String(userId),role:'owner',status:'active',storeId:null,createdAt:now});
      await col('stores').insertMany([{tenantId,name:'Main Store',code:'MAIN',status:'active',createdAt:now}]);
    } catch(e) {
      await col('systemLocks').deleteOne({_id:'initial-owner-setup'}).catch(()=>{});
      await col('memberships').deleteMany({tenantId}).catch(()=>{});
      await col('stores').deleteMany({tenantId}).catch(()=>{});
      await col('users').deleteOne({_id:userId}).catch(()=>{});
      await col('tenants').deleteOne({_id:tenantId}).catch(()=>{});
      if(e.code===11000) throw new HttpError(409,'Workspace slug or email is already in use','DUPLICATE_SETUP');
      throw e;
    }
    const token=jwt.sign({tenantId,sv:0},process.env.JWT_SECRET,{subject:String(userId),expiresIn:SESSION_SECONDS,issuer:'toc-studios',audience:'toc-platform',algorithm:'HS256'});
    sessionCookie(res,token);
    const membership={tenantId,tenantName:name,role:'owner',storeId:null};
    await audit({tenantId,userId:String(userId)},'tenant.created',{slug});
    res.status(201).json({user:publicUser(user,membership),tenant:{id:tenantId,name,slug}});
  } catch(e){next(e);}
});
app.post('/api/auth/reset-password',passwordChangeLimiter,async(req,res,next)=>{
  try {
    await connect();
    const crypto=await import('node:crypto');
    const suppliedToken=String(req.body?.token||'');
    const newPassword=String(req.body?.newPassword||'');
    if(!/^[a-f0-9]{64}$/i.test(suppliedToken)||newPassword.length<12||newPassword.length>200) {
      throw new HttpError(400,'Use a valid reset link and a password of at least 12 characters','INVALID_PASSWORD_RESET');
    }
    const tokenHash=crypto.createHash('sha256').update(suppliedToken).digest('hex');
    const now=new Date();
    const user=await col('users').findOne({active:true,passwordResetTokenHash:tokenHash,passwordResetExpiresAt:{$gt:now}});
    if(!user) throw new HttpError(410,'This reset link is invalid, expired or already used. Request a new link.','PASSWORD_RESET_EXPIRED');
    const nextVersion=Number(user.sessionVersion||0)+1;
    const result=await col('users').updateOne(
      {_id:user._id,active:true,passwordResetTokenHash:tokenHash,passwordResetExpiresAt:{$gt:new Date()}},
      {$set:{passwordHash:await bcrypt.hash(newPassword,12),sessionVersion:nextVersion,passwordChangedAt:new Date()},
       $unset:{passwordResetTokenHash:'',passwordResetExpiresAt:''}}
    );
    if(!result.modifiedCount) throw new HttpError(409,'This reset link has already been used. Request a new one.','PASSWORD_RESET_CONFLICT');
    const membership=await col('memberships').findOne({userId:String(user._id),status:'active'});
    if(membership) await audit({tenantId:membership.tenantId,userId:String(user._id)},'auth.password_reset_completed');
    res.clearCookie(COOKIE,{httpOnly:true,secure:true,sameSite:'lax',path:'/'});
    res.json({ok:true,message:'Password reset successfully. Sign in with your new password.'});
  } catch(e){next(e);}
});

app.post('/api/auth/password-before-login',passwordChangeLimiter,async(req,res,next)=>{
  try {
    await connect();
    const email=emailKey(req.body?.email),currentPassword=String(req.body?.currentPassword||''),newPassword=String(req.body?.newPassword||'');
    if(!validEmail(email)||!currentPassword||newPassword.length<6||newPassword.length>200) throw new HttpError(400,'Enter your account email, current password and a new password of at least 6 characters','INVALID_PASSWORD');
    if(currentPassword===newPassword) throw new HttpError(400,'Choose a password different from your current password','PASSWORD_UNCHANGED');
    const user=await col('users').findOne({email,active:true});
    if(!user||!await bcrypt.compare(currentPassword,user.passwordHash)) throw new HttpError(401,'Email or current password is incorrect','INVALID_CREDENTIALS');
    const nextVersion=Number(user.sessionVersion||0)+1;
    const result=await col('users').updateOne({_id:user._id,active:true,sessionVersion:user.sessionVersion??{$exists:false}},{$set:{passwordHash:await bcrypt.hash(newPassword,12),sessionVersion:nextVersion,passwordChangedAt:new Date()}});
    if(!result.modifiedCount) throw new HttpError(409,'Account changed during this request. Please retry','PASSWORD_UPDATE_CONFLICT');
    const membership=await col('memberships').findOne({userId:String(user._id),status:'active'});
    if(membership) await audit({tenantId:membership.tenantId,userId:String(user._id)},'auth.password_changed');
    res.json({ok:true,message:'Password updated. Sign in with your new password.'});
  } catch(e){next(e);}
});

app.post('/api/auth/preview-owner-access',loginLimiter,async(req,res,next)=>{
  try {
    // This temporary passwordless path is restricted to one protected Vercel Preview branch.
    // Production and all other branches must continue using normal authentication.
    if(!previewDirectOwnerAccessEnabled()) throw new HttpError(404,'Not found','NOT_FOUND');
    await connect();
    if(!jwtConfigured) throw new HttpError(503,'Authentication is not configured','AUTH_NOT_CONFIGURED');
    const email=emailKey(process.env.OWNER_ACCESS_EMAIL);
    if(!validEmail(email)) throw new HttpError(503,'Preview owner identity is not configured','PREVIEW_OWNER_NOT_CONFIGURED');
    const user=await col('users').findOne({email,active:true});
    if(!user) throw new HttpError(403,'Preview owner account is unavailable','PREVIEW_OWNER_UNAVAILABLE');
    const membership=await col('memberships').findOne({userId:String(user._id),status:'active',role:'owner'});
    if(!membership) throw new HttpError(403,'Owner membership required','OWNER_REQUIRED');
    const tenant=await col('tenants').findOne({_id:membership.tenantId,status:'active'});
    if(!tenant) throw new HttpError(403,'Workspace is unavailable','TENANT_INACTIVE');
    const sessionSeconds=2*60*60;
    const token=jwt.sign({tenantId:tenant._id,sv:Number(user.sessionVersion||0)},process.env.JWT_SECRET,{subject:String(user._id),expiresIn:sessionSeconds,issuer:'toc-studios',audience:'toc-platform',algorithm:'HS256'});
    res.cookie(COOKIE,token,{httpOnly:true,secure:true,sameSite:'lax',maxAge:sessionSeconds*1000,path:'/'});
    await audit({tenantId:tenant._id,userId:String(user._id)},'auth.preview_direct_owner_access',{branch:process.env.VERCEL_GIT_COMMIT_REF});
    res.json({user:publicUser(user,{...membership,tenantName:tenant.name}),previewAccess:true,expiresIn:sessionSeconds});
  } catch(e){next(e);}
});

app.post('/api/auth/temporary-owner-access',loginLimiter,async(req,res,next)=>{
  try {
    await connect();
    if(!jwtConfigured) throw new HttpError(503,'Authentication is not configured','AUTH_NOT_CONFIGURED');
    const crypto=await import('node:crypto');
    const email=emailKey(req.body?.email), suppliedToken=String(req.body?.accessCode||''), configuredEmail=emailKey(process.env.OWNER_ACCESS_EMAIL), configuredToken=String(process.env.OWNER_ACCESS_TOKEN||'');
    if(!configuredEmail || !configuredToken || email!==configuredEmail || !suppliedToken) throw new HttpError(401,'Temporary owner access is unavailable or invalid','TEMP_ACCESS_INVALID');
    const supplied=crypto.createHash('sha256').update(suppliedToken).digest();
    const expected=crypto.createHash('sha256').update(configuredToken).digest();
    if(!crypto.timingSafeEqual(supplied,expected)) throw new HttpError(401,'Temporary owner access is unavailable or invalid','TEMP_ACCESS_INVALID');
    const user=await col('users').findOne({email,active:true});
    if(!user) throw new HttpError(401,'Temporary owner access is unavailable or invalid','TEMP_ACCESS_INVALID');
    const membership=await col('memberships').findOne({userId:String(user._id),status:'active',role:'owner'});
    if(!membership) throw new HttpError(403,'Owner membership required','OWNER_REQUIRED');
    try { await col('systemLocks').insertOne({_id:'temporary-owner-access-used',email,usedAt:new Date()}); }
    catch(e) { if(e.code===11000) throw new HttpError(410,'Temporary owner access has already been used. Re-enable it to request another session.','TEMP_ACCESS_USED'); throw e; }
    const tenant=await col('tenants').findOne({_id:membership.tenantId,status:'active'});
    if(!tenant) throw new HttpError(403,'Workspace is unavailable','TENANT_INACTIVE');
    const staySignedIn=req.body?.staySignedIn===true || String(req.body?.staySignedIn||'').toLowerCase()==='true';
    const sessionSeconds=staySignedIn?STAY_SIGNED_IN_SECONDS:2*60*60;
    const token=jwt.sign({tenantId:tenant._id,sv:Number(user.sessionVersion||0)},process.env.JWT_SECRET,{subject:String(user._id),expiresIn:sessionSeconds,issuer:'toc-studios',audience:'toc-platform',algorithm:'HS256'});
    res.cookie(COOKIE,token,{httpOnly:true,secure:true,sameSite:'lax',maxAge:sessionSeconds*1000,path:'/'});
    await audit({tenantId:tenant._id,userId:String(user._id)},'auth.temporary_owner_access',{staySignedIn});
    res.json({user:publicUser(user,{...membership,tenantName:tenant.name}),temporaryAccess:true,expiresIn:sessionSeconds,staySignedIn});
  } catch(e){next(e);}
});

app.post('/api/auth/login',loginLimiter,async(req,res,next)=>{
  try {
    await connect();
    if(!jwtConfigured) throw new HttpError(503,'Authentication is not configured','AUTH_NOT_CONFIGURED');
    const email=emailKey(req.body?.email),password=String(req.body?.password||'');
    if(!validEmail(email)||!password) throw new HttpError(400,'Enter a valid email and password','INVALID_LOGIN');
    const user=await col('users').findOne({email,active:true});
    if(!user||!await bcrypt.compare(password,user.passwordHash)) throw new HttpError(401,'Email or password is incorrect','INVALID_CREDENTIALS');
    const membership=await col('memberships').findOne({userId:String(user._id),status:'active'});
    if(!membership) throw new HttpError(403,'No active workspace membership','TENANT_MEMBERSHIP_REQUIRED');
    const tenant=await col('tenants').findOne({_id:membership.tenantId,status:'active'});
    if(!tenant) throw new HttpError(403,'Workspace is unavailable','TENANT_INACTIVE');
    const staySignedIn=req.body?.staySignedIn===true || String(req.body?.staySignedIn||'').toLowerCase()==='true';
    const sessionSeconds=staySignedIn?STAY_SIGNED_IN_SECONDS:SESSION_SECONDS;
    const token=jwt.sign({tenantId:tenant._id,sv:Number(user.sessionVersion || 0)},process.env.JWT_SECRET,{subject:String(user._id),expiresIn:sessionSeconds,issuer:'toc-studios',audience:'toc-platform',algorithm:'HS256'});
    sessionCookie(res,token,staySignedIn);
    await audit({tenantId:tenant._id,userId:String(user._id)},'auth.login',{staySignedIn});
    res.json({user:publicUser(user,{...membership,tenantName:tenant.name}),expiresIn:sessionSeconds,staySignedIn});
  }catch(e){next(e);}
});
app.post('/api/auth/password',auth,loginLimiter,async(req,res,next)=>{
  try {
    const currentPassword=String(req.body?.currentPassword||''),newPassword=String(req.body?.newPassword||'');
    if(!currentPassword||newPassword.length<6||newPassword.length>200) throw new HttpError(400,'Enter your current password and a new password of at least 6 characters','INVALID_PASSWORD');
    if(currentPassword===newPassword) throw new HttpError(400,'Choose a password different from your current password','PASSWORD_UNCHANGED');
    if(!await bcrypt.compare(currentPassword,req.user.passwordHash)) throw new HttpError(401,'Current password is incorrect','CURRENT_PASSWORD_INVALID');
    const nextVersion=Number(req.user.sessionVersion||0)+1;
    const result=await col('users').updateOne({_id:req.user._id,active:true,sessionVersion:req.user.sessionVersion??{$exists:false}},{$set:{passwordHash:await bcrypt.hash(newPassword,12),sessionVersion:nextVersion,passwordChangedAt:new Date()}});
    if(!result.modifiedCount) throw new HttpError(409,'Account changed during this request. Sign in again and retry','PASSWORD_UPDATE_CONFLICT');
    await audit(req.ctx,'auth.password_changed');
    res.clearCookie(COOKIE,{httpOnly:true,secure:true,sameSite:'lax',path:'/'});
    res.json({ok:true,reauthenticate:true});
  } catch(e){next(e);}
});
app.post('/api/auth/logout',(req,res)=>{res.clearCookie(COOKIE,{httpOnly:true,secure:true,sameSite:'lax',path:'/'});res.json({ok:true});});
app.get('/api/auth/me',auth,(req,res)=>res.json({user:{id:String(req.user._id),email:req.user.email,name:req.user.name,tenantId:req.ctx.tenantId,tenantName:req.ctx.tenantName,role:req.ctx.role,storeId:req.ctx.storeId}}));
app.get('/api/stores',auth,async(req,res,next)=>{try{if(req.ctx.isPreviewDemo)return res.json({stores:PREVIEW_DEMO_STORES.map(x=>({...x,status:'active'}))});const filter=tenantFilter(req.ctx,{status:'active'});if(req.ctx.role==='operator')filter._id=req.ctx.storeId;const stores=await col('stores').find(filter).sort({name:1}).toArray();res.json({stores:stores.map(s=>({id:s._id,name:s.name,code:s.code,status:s.status}))});}catch(e){next(e);}});
app.post('/api/stores',auth,requireRole('owner','admin'),async(req,res,next)=>{try{const name=clean(req.body?.name).slice(0,100),code=clean(req.body?.code).toUpperCase();if(!name||!/^[A-Z0-9_-]{2,24}$/.test(code))throw new HttpError(400,'Valid store name and 2–24 character code required','INVALID_STORE');const store={_id:new ObjectId().toString(),tenantId:req.ctx.tenantId,name,code,status:'active',createdAt:new Date()};await col('stores').insertOne(store);await audit(req.ctx,'store.created',{storeId:store._id,code});res.status(201).json({store:{id:store._id,name,code,status:'active'}});}catch(e){if(e.code===11000)return next(new HttpError(409,'Store code already exists in this workspace','STORE_CODE_EXISTS'));next(e);}});
app.get('/api/records',auth,async(req,res,next)=>{try{const type=clean(req.query.type);if(req.ctx.isPreviewDemo){const rows=type==='order'?[{id:'demo-order-001',data:{name:'BD-2401 · Ananya Reddy',details:'Red rose bouquet · Narsingi',amount:'₹2,400'},updatedAt:'2026-12-15T15:30:00.000Z'},{id:'demo-order-002',data:{name:'BD-2398 · Meera Events',details:'Corporate event flowers · Gachibowli',amount:'₹6,800'},updatedAt:'2026-12-15T14:55:00.000Z'}]:[];return res.json({records:rows});}if(!['product','order','customer','stock-movement'].includes(type))throw new HttpError(400,'Unsupported record type','INVALID_RECORD_TYPE');const filter=scopedStoreFilter(req.ctx,{type,...(req.query.storeId?{storeId:String(req.query.storeId)}:{})});const rows=await col('records').find(filter).sort({updatedAt:-1}).limit(500).toArray();res.json({records:rows.map(({_id,tenantId,...r})=>({...r,id:String(_id)}))});}catch(e){next(e);}});
app.post('/api/records',auth,async(req,res,next)=>{try{const type=clean(req.body?.type),data=req.body?.data||{},storeId=clean(req.body?.storeId);if(!['product','order','customer','stock-movement'].includes(type)||!data||typeof data!=='object'||Array.isArray(data))throw new HttpError(400,'Invalid record','INVALID_RECORD');const store=await col('stores').findOne(tenantFilter(req.ctx,{_id:storeId,status:'active'}));if(!store)throw new HttpError(404,'Store not found in this workspace','STORE_NOT_FOUND');if(req.ctx.role==='operator'&&req.ctx.storeId!==storeId)throw new HttpError(403,'Access to this store is not allowed','STORE_FORBIDDEN');if(JSON.stringify(data).length>12000)throw new HttpError(413,'Record too large','RECORD_TOO_LARGE');const record={_id:new ObjectId(),tenantId:req.ctx.tenantId,storeId,type,data,createdBy:req.ctx.userId,createdAt:new Date(),updatedAt:new Date()};await col('records').insertOne(record);await audit(req.ctx,type+'.created',{recordId:String(record._id),storeId});res.status(201).json({record:{id:String(record._id),type,storeId,data,createdAt:record.createdAt}});}catch(e){next(e);}});

async function getVerifiedPaidPurchases(ctx) {
  const filter = scopedStoreFilter(ctx, {
    direction: 'outbound',
    text: { $regex: 'thanks for the payment', $options: 'i' }
  });
  const candidates = await col('messages').find(filter).sort({ createdAt: 1 }).limit(5000).toArray();
  const conversations = await col('conversations').find(scopedStoreFilter(ctx, {})).toArray();
  const conversationsById = new Map(conversations.map(c => [String(c._id), c]));
  const purchases = [];
  const seen = new Set();

  for (const message of candidates) {
    const body = String(message.text || '');
    if (!/here is your order summary/i.test(body)) continue;
    const paidMatch = body.match(/amount\s+paid\s*:\s*(?:₹\s*|rs\.?\s*)?([\d,]+(?:\.\d{1,2})?)/i);
    const balanceIsZero = /amount\s+pending\s*:\s*(?:₹\s*)?0(?:\.00)?(?:\s*\/-)?/i.test(body);
    if (!paidMatch || !balanceIsZero) continue;

    const amount = Number(paidMatch[1].replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const id = String(message.externalMessageId || message._id);
    if (seen.has(id)) continue;
    seen.add(id);

    const conversationId = String(message.conversationId || '');
    const conversation = conversationsById.get(conversationId);
    const phoneMatch = body.match(/number\s*:\s*\+?([^\n]+)/i);
    const rawPhone = phoneMatch ? phoneMatch[1] : (conversation?.phone || '');
    const phone = String(rawPhone).replace(/\D/g, '');
    if (!phone) continue;

    const nameMatch = body.match(/thanks for the payment\s+\*?([^\n*]+)\*?/i);
    const name = nameMatch ? nameMatch[1].trim() : (conversation?.customerName || 'Customer');
    purchases.push({
      id,
      conversationId,
      storeId: String(message.storeId || conversation?.storeId || ''),
      phone,
      name,
      amount,
      createdAt: message.createdAt || new Date(0)
    });
  }

  const customers = new Map();
  for (const purchase of purchases) {
    const current = customers.get(purchase.phone) || {
      phone: purchase.phone,
      name: purchase.name,
      conversationId: purchase.conversationId,
      storeId: purchase.storeId,
      orderCount: 0,
      totalPaid: 0,
      lastPurchaseAt: purchase.createdAt,
      purchases: []
    };
    current.orderCount += 1;
    current.totalPaid += purchase.amount;
    current.name = purchase.name || current.name;
    current.conversationId = purchase.conversationId || current.conversationId;
    current.storeId = purchase.storeId || current.storeId;
    if (new Date(purchase.createdAt) > new Date(current.lastPurchaseAt)) current.lastPurchaseAt = purchase.createdAt;
    current.purchases.push({ amount: purchase.amount, createdAt: purchase.createdAt });
    customers.set(purchase.phone, current);
  }

  return {
    scannedOrders: purchases.length,
    historyStart: purchases.length ? purchases[0].createdAt : null,
    customers: [...customers.values()]
      .filter(customer => customer.orderCount >= 2)
      .map(customer => ({
        ...customer,
        averageOrderValue: Math.round(customer.totalPaid / customer.orderCount)
      }))
      .sort((a, b) => b.orderCount - a.orderCount || b.totalPaid - a.totalPaid)
  };
}

function loyaltyTier(orderCount) {
  if (orderCount >= 5) return { discountPct: 10, capAmount: 400, tier: 'VIP' };
  if (orderCount >= 3) return { discountPct: 7, capAmount: 250, tier: 'Gold' };
  return { discountPct: 5, capAmount: 150, tier: 'Repeat' };
}

app.get('/api/loyalty/repeat-customers', auth, async (req, res, next) => {
  try {
    const data = await getVerifiedPaidPurchases(req.ctx);
    const sentOffers = await col('loyaltyOffers').countDocuments(tenantFilter(req.ctx, { status: 'sent' }));
    res.json({
      customers: data.customers.map(customer => ({
        ...customer,
        ...loyaltyTier(customer.orderCount),
        purchases: customer.purchases.map(p => ({ amount: p.amount, createdAt: p.createdAt }))
      })),
      repeatCustomerCount: data.customers.length,
      scannedOrders: data.scannedOrders,
      historyStart: data.historyStart,
      sentOffers
    });
  } catch (e) { next(e); }
});

app.post('/api/loyalty/offers', auth, async (req, res, next) => {
  let offerId = null;
  try {
    const conversationId = clean(req.body?.conversationId);
    if (!ObjectId.isValid(conversationId)) throw new HttpError(400, 'Select a valid customer conversation', 'INVALID_CONVERSATION');
    if (!process.env.PERISKOPE_API_KEY || !process.env.PERISKOPE_PHONE) {
      throw new HttpError(503, 'WhatsApp sending is not configured for this preview', 'WHATSAPP_NOT_CONFIGURED');
    }

    const conversation = await col('conversations').findOne(
      scopedStoreFilter(req.ctx, { _id: new ObjectId(conversationId) })
    );
    if (!conversation) throw new HttpError(404, 'Customer conversation not found', 'CONVERSATION_NOT_FOUND');

    const data = await getVerifiedPaidPurchases(req.ctx);
    const customer = data.customers.find(c => c.phone === String(conversation.phone || '').replace(/\D/g, ''));
    if (!customer || customer.orderCount < 2) {
      throw new HttpError(409, 'This customer does not yet have two verified paid orders', 'LOYALTY_NOT_ELIGIBLE');
    }

    const now = new Date();
    const activeOffer = await col('loyaltyOffers').findOne(tenantFilter(req.ctx, {
      customerPhone: customer.phone,
      status: { $in: ['pending', 'sent'] },
      expiresAt: { $gt: now }
    }));
    if (activeOffer) throw new HttpError(409, 'This customer already has an active loyalty offer', 'ACTIVE_OFFER_EXISTS');

    const tier = loyaltyTier(customer.orderCount);
    const expiresAt = new Date(now);
    expiresAt.setDate(expiresAt.getDate() + 14);
    const expiryLabel = expiresAt.toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata'
    });
    const crypto = await import('node:crypto');
    const offerCode = 'BD' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const customerName = String(customer.name || conversation.customerName || 'there').replace(/[*_]/g, '').trim();
    const message = 'Hi ' + customerName + '! Thank you for choosing BrightDay Florals again. As a thank-you for your repeat orders, we would love to offer you ' +
      tier.discountPct + '% off your next bouquet order, up to ₹' + tier.capAmount +
      '. Valid until ' + expiryLabel + ' on the bouquet subtotal only (delivery excluded). This one-time offer cannot be combined with other offers. ' +
      'Please mention code ' + offerCode + ' when you order so our team can apply it. Reply here and we will be happy to help you choose something lovely.';

    const offer = {
      tenantId: req.ctx.tenantId,
      storeId: String(conversation.storeId || ''),
      conversationId: String(conversation._id),
      customerName,
      customerPhone: customer.phone,
      orderCountAtIssue: customer.orderCount,
      totalPaidAtIssue: customer.totalPaid,
      tier: tier.tier,
      discountPct: tier.discountPct,
      capAmount: tier.capAmount,
      offerCode,
      message,
      status: 'pending',
      createdBy: req.ctx.userId,
      createdAt: now,
      expiresAt
    };
    const inserted = await col('loyaltyOffers').insertOne(offer);
    offerId = inserted.insertedId;

    try {
      const response = await fetch('https://api.periskope.app/v1/message/send', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + String(process.env.PERISKOPE_API_KEY),
          'x-phone': String(process.env.PERISKOPE_PHONE).replace(/\D/g, ''),
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          chat_id: conversation.providerChatId || conversation.phone + '@c.us',
          message
        }),
        signal: AbortSignal.timeout(12000)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.error) throw new Error('WhatsApp could not send the offer. Please retry.');
      await col('loyaltyOffers').updateOne(
        { _id: offerId, tenantId: req.ctx.tenantId },
        { $set: { status: 'sent', sentAt: new Date(), providerStatus: result.status || 'queued' } }
      );
      await audit(req.ctx, 'loyalty.offer_sent', {
        offerId: String(offerId),
        customerPhone: customer.phone,
        discountPct: tier.discountPct,
        capAmount: tier.capAmount,
        offerCode
      });
      res.status(201).json({
        ok: true,
        status: result.status || 'queued',
        offer: { offerCode, discountPct: tier.discountPct, capAmount: tier.capAmount, expiresAt }
      });
    } catch (sendError) {
      await col('loyaltyOffers').updateOne(
        { _id: offerId, tenantId: req.ctx.tenantId },
        { $set: { status: 'failed', failedAt: new Date(), failureReason: String(sendError.message || sendError).slice(0, 180) } }
      );
      throw new HttpError(502, 'The WhatsApp offer could not be sent. No sent offer was recorded.', 'LOYALTY_SEND_FAILED');
    }
  } catch (e) { next(e); }
});


app.get('/api/inbox/conversations/:id/loyalty',auth,async(req,res,next)=>{
  try {
    if(req.ctx.isPreviewDemo)return res.json({eligible:false,orderCount:0,reason:'This is a sample customer profile. No real purchase history is connected.'});
    if(!ObjectId.isValid(req.params.id)) throw new HttpError(400,'Conversation id is invalid','INVALID_CONVERSATION');
    const conversation=await col('conversations').findOne(scopedStoreFilter(req.ctx,{_id:new ObjectId(req.params.id)}));
    if(!conversation) throw new HttpError(404,'Conversation not found','CONVERSATION_NOT_FOUND');
    const data=await getVerifiedPaidPurchases(req.ctx);
    const phone=String(conversation.phone||'').replace(/\D/g,'');
    const customer=data.customers.find(item=>item.phone===phone);
    if(!customer) return res.json({eligible:false,orderCount:0,reason:'No two verified paid purchases found in the retained order history.'});
    const tier=loyaltyTier(customer.orderCount);
    const activeOffer=await col('loyaltyOffers').findOne(tenantFilter(req.ctx,{
      customerPhone:customer.phone,status:{$in:['pending','sent']},expiresAt:{$gt:new Date()}
    }),{sort:{createdAt:-1}});
    res.json({
      eligible:customer.orderCount>=2,
      customer:{name:customer.name,phone:customer.phone,orderCount:customer.orderCount,totalPaid:customer.totalPaid,averageOrderValue:customer.averageOrderValue,lastPurchaseAt:customer.lastPurchaseAt},
      recommendation:{...tier},
      activeOffer:activeOffer?{offerCode:activeOffer.offerCode,status:activeOffer.status,discountPct:activeOffer.discountPct,capAmount:activeOffer.capAmount,expiresAt:activeOffer.expiresAt}:null,
      reason:customer.orderCount>=2?'Verified repeat customer. CS can decide whether to send the suggested offer.':'One verified paid order is not enough for the repeat-customer offer.'
    });
  } catch(e) { next(e); }
});

app.get('/api/automation/ai-reply',auth,async(req,res,next)=>{
  try {
    const saved=await col('automationSettings').findOne({tenantId:req.ctx.tenantId});
    const defaultEnabled=String(process.env.PERISKOPE_AI_AUTOREPLY||'').toLowerCase()==='true';
    res.json({
      enabled:typeof saved?.aiReplyEnabled==='boolean'?saved.aiReplyEnabled:defaultEnabled,
      provider:'TOC AI Replies',
      credentialsConfigured:Boolean(process.env.PERISKOPE_API_KEY&&process.env.PERISKOPE_PHONE),
      canManage:['owner','admin'].includes(req.ctx.role),
      setupRequired:'The Periskope AI Agent must also be enabled for the organisation and the individual chat, with its Knowledge Base and escalation settings configured.'
    });
  } catch(e) { next(e); }
});

app.put('/api/automation/ai-reply',auth,requireRole('owner','admin'),async(req,res,next)=>{
  try {
    if(typeof req.body?.enabled!=='boolean') throw new HttpError(400,'enabled must be true or false','INVALID_AUTOMATION_SETTING');
    const now=new Date();
    await col('automationSettings').updateOne(
      {tenantId:req.ctx.tenantId},
      {$set:{tenantId:req.ctx.tenantId,aiReplyEnabled:req.body.enabled,updatedBy:req.ctx.userId,updatedAt:now},$setOnInsert:{createdAt:now}},
      {upsert:true}
    );
    await audit(req.ctx,'automation.ai_reply_updated',{enabled:req.body.enabled});
    res.json({ok:true,enabled:req.body.enabled});
  } catch(e) { next(e); }
});


function inventoryStateEqual(a,b){return JSON.stringify(a??null)===JSON.stringify(b??null);}
function mergeExecutiveInventoryRows(previous=[],incoming=[],storeName,mode='mutable'){
 if(!Array.isArray(incoming))throw new HttpError(400,'Invalid inventory collection','INVENTORY_STATE_INVALID');
 if(incoming.some(row=>String(row.store||'')!==storeName))throw new HttpError(403,'Executives can only update their assigned store','INVENTORY_STORE_FORBIDDEN');
 const priorOwn=previous.filter(row=>String(row.store||'')===storeName),incomingById=new Map(incoming.map(row=>[String(row.id||row._id||''),row]));
 for(const old of priorOwn){
  const id=String(old.id||old._id||''),changed=incomingById.get(id);
  if(!changed)throw new HttpError(403,'Inventory history cannot be deleted','INVENTORY_HISTORY_IMMUTABLE');
  if(mode==='append'&&!inventoryStateEqual(old,changed))throw new HttpError(403,'Inventory movement history is append-only','INVENTORY_HISTORY_IMMUTABLE');
  if(mode==='requests'&&!inventoryStateEqual(old,changed))throw new HttpError(403,'Executives cannot approve or edit existing requests','INVENTORY_REQUEST_FORBIDDEN');
 }
 const known=new Set(priorOwn.map(row=>String(row.id||row._id||'')));
 for(const row of incoming){
  const id=String(row.id||row._id||'');
  if(!known.has(id)&&mode==='requests'&&String(row.status||'pending')!=='pending')throw new HttpError(403,'New executive requests must remain pending','INVENTORY_REQUEST_FORBIDDEN');
 }
 return [...previous.filter(row=>String(row.store||'')!==storeName),...incoming];
}
app.get('/api/inventory/state',auth,async(req,res,next)=>{try{
 const doc=await col('inventoryStates').findOne({tenantId:req.ctx.tenantId});
 let state=doc?.state||null,storeName=null;
 if(['operator','executive'].includes(req.ctx.role)){
  const store=await col('stores').findOne({_id:req.ctx.storeId,tenantId:req.ctx.tenantId,status:'active'});
  if(!store)throw new HttpError(403,'A store assignment is required for inventory access','INVENTORY_STORE_REQUIRED');
  storeName=store.name;
  if(state)state={...state,
   stock:(state.stock||[]).filter(row=>row.store===storeName),
   movements:(state.movements||[]).filter(row=>row.store===storeName),
   payments:(state.payments||[]).filter(row=>row.store===storeName),
   requests:(state.requests||[]).filter(row=>row.store===storeName),
   dailySales:(state.dailySales||[]).filter(row=>row.store===storeName)
  };
 }
 res.json({state,revision:Number(doc?.revision||0),storeName});
}catch(e){next(e)}});
app.put('/api/inventory/state',auth,async(req,res,next)=>{try{
 const incoming=req.body?.state,revision=Number(req.body?.revision);
 if(!incoming||typeof incoming!=='object'||Array.isArray(incoming)||!Number.isSafeInteger(revision)||revision<0)throw new HttpError(400,'Inventory state and revision are required','INVENTORY_STATE_INVALID');
 if(Buffer.byteLength(JSON.stringify(incoming),'utf8')>4*1024*1024)throw new HttpError(413,'Inventory workspace exceeds the 4 MB save limit','INVENTORY_STATE_TOO_LARGE');
 const doc=await col('inventoryStates').findOne({tenantId:req.ctx.tenantId}),currentRevision=Number(doc?.revision||0);
 if(currentRevision!==revision)throw new HttpError(409,'Another user saved inventory first. Reload before editing.','INVENTORY_REVISION_CONFLICT');
 let nextState=JSON.parse(JSON.stringify(incoming));
 const executive=['operator','executive'].includes(req.ctx.role);
 if(executive){
  const store=await col('stores').findOne({_id:req.ctx.storeId,tenantId:req.ctx.tenantId,status:'active'});
  if(!store)throw new HttpError(403,'A store assignment is required for inventory changes','INVENTORY_STORE_REQUIRED');
  const prior=doc?.state||{};
  for(const key of ['flowers','suppliers','prices','allotments','bunchSizes']){
   if(!inventoryStateEqual(prior[key]??(key==='bunchSizes'?{}:[]),nextState[key]??(key==='bunchSizes'?{}:[])))throw new HttpError(403,'Only Managers can change catalogue, suppliers, pricing and allotments','INVENTORY_MANAGER_ONLY');
  }
  nextState={
   ...nextState,
   stock:mergeExecutiveInventoryRows(prior.stock||[],nextState.stock||[],store.name,'mutable'),
   movements:mergeExecutiveInventoryRows(prior.movements||[],nextState.movements||[],store.name,'append'),
   payments:mergeExecutiveInventoryRows(prior.payments||[],nextState.payments||[],store.name,'mutable'),
   requests:mergeExecutiveInventoryRows(prior.requests||[],nextState.requests||[],store.name,'requests'),
   dailySales:prior.dailySales||[]
  };
 }else if(!['owner','admin','manager'].includes(req.ctx.role)){
  throw new HttpError(403,'Insufficient workspace permission','ROLE_FORBIDDEN');
 }
 const now=new Date(),nextRevision=currentRevision+1;
 if(!doc){
  if(revision!==0)throw new HttpError(409,'Inventory state changed. Reload before editing.','INVENTORY_REVISION_CONFLICT');
  await col('inventoryStates').insertOne({tenantId:req.ctx.tenantId,state:nextState,revision:nextRevision,createdAt:now,updatedAt:now,updatedBy:req.ctx.userId});
 }else{
  const update=await col('inventoryStates').updateOne({tenantId:req.ctx.tenantId,revision},{$set:{state:nextState,revision:nextRevision,updatedAt:now,updatedBy:req.ctx.userId}});
  if(!update.modifiedCount)throw new HttpError(409,'Inventory state changed. Reload before editing.','INVENTORY_REVISION_CONFLICT');
 }
 await audit(req.ctx,'inventory.workspace_updated',{revision:nextRevision,stockRows:(nextState.stock||[]).length,requests:(nextState.requests||[]).length});
 res.json({ok:true,revision:nextRevision,updatedAt:now});
}catch(e){next(e)}});

app.get('/api/summary',auth,async(req,res,next)=>{try{if(req.ctx.isPreviewDemo)return res.json({products:46,orders:12,customers:126,stockMovements:38,stores:3});const base=scopedStoreFilter(req.ctx,{});const [products,orders,customers,movements,stores]=await Promise.all([col('records').countDocuments({...base,type:'product'}),col('records').countDocuments({...base,type:'order'}),col('records').countDocuments({...base,type:'customer'}),col('records').countDocuments({...base,type:'stock-movement'}),col('stores').countDocuments(tenantFilter(req.ctx,{status:'active'}))]);res.json({products,orders,customers,stockMovements:movements,stores});}catch(e){next(e);}});

async function periskopeRequest(path,{method='GET',query=null,body=null,phone=null}={}) {
  const apiKey=String(process.env.PERISKOPE_API_KEY||'').trim();
  if(!apiKey)throw new HttpError(503,'Periskope API key is not configured for this environment','PERISKOPE_NOT_CONFIGURED');
  const url=new URL('https://api.periskope.app/v1'+path);
  if(query&&typeof query==='object')for(const [key,value] of Object.entries(query)){
    if(value!==undefined&&value!==null&&String(value).trim()!=='')url.searchParams.set(key,String(value));
  }
  const headers={Authorization:'Bearer '+apiKey,Accept:'application/json'};
  const configuredPhone=String(phone||process.env.PERISKOPE_PHONE||'').trim();
  if(configuredPhone)headers['x-phone']=configuredPhone.startsWith('phone-')?configuredPhone:configuredPhone.replace(/\D/g,'');
  if(body!==null){headers['Content-Type']='application/json';}
  const response=await fetch(url,{method,headers,body:body===null?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok){
    if(response.status===401||response.status===403)throw new HttpError(503,'Periskope rejected API access. Verify the API key, connected workspace permissions and Pro/Enterprise API entitlement.','PERISKOPE_API_ACCESS_DENIED');
    if(response.status===404)throw new HttpError(404,'The requested Periskope record was not found','PERISKOPE_RECORD_NOT_FOUND');
    throw new HttpError(502,'Periskope API request failed ('+response.status+'). Please retry.','PERISKOPE_API_FAILED');
  }
  return payload;
}
async function scopedPeriskopeRequest(req,path,options={}) {
  const selected=String(req.get('x-periskope-phone')||'').trim();
  if(selected&&!/^phone-[A-Za-z0-9_-]{6,100}$/.test(selected)&&!/^\d{8,20}$/.test(selected))throw new HttpError(400,'Selected WhatsApp phone is invalid','INVALID_PERISKOPE_PHONE');
  return periskopeRequest(path,{...options,phone:selected||undefined});
}
const PERISKOPE_CALL_FILTERS=['start_time','end_time','q','chat_id','direction','result','handled_via','has_recording','transcript_status','member_email','min_duration_seconds','max_duration_seconds'];
app.get('/api/integrations/periskope/calls',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({connected:false,demo:true,calls:[],count:0,from:0,to:0});
  const limit=Math.min(500,Math.max(1,Number.parseInt(req.query.limit,10)||50));
  const offset=Math.max(0,Number.parseInt(req.query.offset,10)||0);
  const query={limit,offset};
  for(const key of PERISKOPE_CALL_FILTERS){
    const value=req.query[key];
    if(typeof value==='string'&&value.trim())query[key]=value.trim().slice(0,500);
  }
  if(['operator','executive'].includes(req.ctx.role))query.member_email=req.user.email;
  if(query.direction&&!['incoming','outgoing'].includes(query.direction))throw new HttpError(400,'Direction must be incoming or outgoing','INVALID_CALL_FILTER');
  const data=await scopedPeriskopeRequest(req,'/calls',{query});
  const calls=Array.isArray(data.calls)?data.calls:(Array.isArray(data.data?.calls)?data.data.calls:[]);
  res.json({connected:true,calls,count:Number(data.count??calls.length),from:data.from??offset,to:data.to??(offset+calls.length),start_time:data.start_time??null,end_time:data.end_time??null});
}catch(e){next(e);}});
app.get('/api/integrations/periskope/calls/:callId',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(404,'Call records are unavailable in the demo workspace','PERISKOPE_RECORD_NOT_FOUND');
  const callId=String(req.params.callId||'');
  if(!callId||callId.length>220||!/[A-Za-z0-9]/.test(callId))throw new HttpError(400,'Call ID is invalid','INVALID_CALL_ID');
  if(['operator','executive'].includes(req.ctx.role)){
    const scoped=await scopedPeriskopeRequest(req,'/calls',{query:{limit:500,member_email:req.user.email,q:callId}});
    const rows=Array.isArray(scoped.calls)?scoped.calls:[];
    if(!rows.some(row=>String(row.call_id||'')===callId||String(row.notification_id||'')===callId))throw new HttpError(404,'Call not found in your assigned Periskope access','PERISKOPE_RECORD_NOT_FOUND');
  }
  const data=await scopedPeriskopeRequest(req,'/calls/'+encodeURIComponent(callId));
  res.json(data.call||data.data?.call||data);
}catch(e){next(e);}});
app.get('/api/integrations/periskope/tickets',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({tickets:[],count:0,demo:true});
  const data=await scopedPeriskopeRequest(req,'/tickets',{query:{offset:Math.max(0,Number.parseInt(req.query.offset,10)||0),limit:Math.min(500,Math.max(1,Number.parseInt(req.query.limit,10)||100))}});
  let tickets=Array.isArray(data.tickets)?data.tickets:(Array.isArray(data.data?.tickets)?data.data.tickets:[]);
  if(['operator','executive'].includes(req.ctx.role))tickets=tickets.filter(t=>String(t.assignee||'').toLowerCase()===String(req.user.email||'').toLowerCase());
  res.json({tickets,count:Number(data.count??tickets.length),from:data.from??0,to:data.to??tickets.length});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/tickets',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Ticket creation is disabled in the demo workspace','DEMO_ACTION_DISABLED');
  if(!['owner','admin','manager'].includes(req.ctx.role))throw new HttpError(403,'Manager approval is required to create tickets','ROLE_FORBIDDEN');
  const chatId=String(req.body?.chat_id||'').trim(),subject=clean(req.body?.subject);
  if(!chatId||!subject)throw new HttpError(400,'A chat ID and ticket subject are required','INVALID_TICKET');
  const body={chat_id:chatId,subject};
  for(const key of ['assignee','quoted_message_id','due_date','status'])if(req.body?.[key]!==undefined)body[key]=req.body[key];
  if(req.body?.labels!==undefined){
    body.labels=Array.isArray(req.body.labels)?req.body.labels.map(x=>clean(x)).filter(Boolean).join(', '):String(req.body.labels||'').trim();
  }
  if(req.body?.priority!==undefined){
    const value=String(req.body.priority).toLowerCase();
    body.priority=['1','2','3','4'].includes(value)?value:(value==='low'?'1':value==='high'?'3':value==='urgent'?'4':'2');
  }
  const data=await scopedPeriskopeRequest(req,'/tickets/create',{method:'POST',body});
  await audit(req.ctx,'periskope.ticket_created',{chatId,subject:subject.slice(0,120)});
  res.status(201).json(data);
}catch(e){next(e);}});
app.patch('/api/integrations/periskope/tickets/:ticketId',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Ticket updates are disabled in the demo workspace','DEMO_ACTION_DISABLED');
  if(!['owner','admin','manager'].includes(req.ctx.role))throw new HttpError(403,'Manager approval is required to update tickets','ROLE_FORBIDDEN');
  const ticketId=String(req.params.ticketId||'');
  if(!/^[A-Za-z0-9_-]{1,180}$/.test(ticketId))throw new HttpError(400,'Ticket ID is invalid','INVALID_TICKET_ID');
  const body={};for(const key of ['assignee','closed_by','closed_message','custom_properties','due_date','status','subject'])if(req.body?.[key]!==undefined)body[key]=req.body[key];
  if(req.body?.labels!==undefined)body.labels=Array.isArray(req.body.labels)?req.body.labels.map(x=>clean(x)).filter(Boolean).join(', '):String(req.body.labels||'');
  if(req.body?.priority!==undefined){
    const value=String(req.body.priority).toLowerCase();
    body.priority=['1','2','3','4'].includes(value)?value:(value==='low'?'1':value==='high'?'3':value==='urgent'?'4':'2');
  }
  if(!Object.keys(body).length)throw new HttpError(400,'Provide at least one ticket field to update','EMPTY_TICKET_UPDATE');
  const data=await scopedPeriskopeRequest(req,'/tickets/'+encodeURIComponent(ticketId),{method:'PATCH',body});
  await audit(req.ctx,'periskope.ticket_updated',{ticketId,fields:Object.keys(body)});
  res.json(data);
}catch(e){next(e);}});
app.get('/api/integrations/periskope/tasks',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({tasks:[],count:0,demo:true});
  const data=await scopedPeriskopeRequest(req,'/tasks',{query:{offset:Math.max(0,Number.parseInt(req.query.offset,10)||0),limit:Math.min(500,Math.max(1,Number.parseInt(req.query.limit,10)||100))}});
  let tasks=Array.isArray(data.tasks)?data.tasks:(Array.isArray(data.data?.tasks)?data.data.tasks:[]);
  if(['operator','executive'].includes(req.ctx.role))tasks=tasks.filter(t=>String(t.assignee||'').toLowerCase()===String(req.user.email||'').toLowerCase());
  res.json({tasks,count:Number(data.count??tasks.length),from:data.from??0,to:data.to??tasks.length});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/tasks',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Task creation is disabled in the demo workspace','DEMO_ACTION_DISABLED');
  const title=clean(req.body?.title);
  if(!title||title.length>500)throw new HttpError(400,'Task title must contain 1–500 characters','INVALID_TASK');
  const type=String(req.body?.type||'todo');
  if(!['todo','chat','message','ticket'].includes(type))throw new HttpError(400,'Invalid task type','INVALID_TASK');
  const body={title,type};
  for(const key of ['association','status','assignee','due_date','notes','remind_at','created_by'])if(req.body?.[key]!==undefined)body[key]=req.body[key];
  if(req.body?.priority!==undefined){
    const value=req.body.priority;
    body.priority=Number.isFinite(Number(value))?Math.max(1,Math.min(3,Number(value))):(['low'].includes(String(value).toLowerCase())?1:(['high','urgent'].includes(String(value).toLowerCase())?3:2));
  }
  if(['operator','executive'].includes(req.ctx.role)&&body.assignee&&body.assignee!==req.user.email)throw new HttpError(403,'You may not assign tasks to another member','ROLE_FORBIDDEN');
  const data=await scopedPeriskopeRequest(req,'/tasks/create',{method:'POST',body});
  await audit(req.ctx,'periskope.task_created',{title:title.slice(0,120),type});
  res.status(201).json(data);
}catch(e){next(e);}});
app.patch('/api/integrations/periskope/tasks/:taskId',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Task updates are disabled in the demo workspace','DEMO_ACTION_DISABLED');
  const taskId=String(req.params.taskId||'');
  if(!/^[A-Za-z0-9_-]{1,180}$/.test(taskId))throw new HttpError(400,'Task ID is invalid','INVALID_TASK_ID');
  const body={};for(const key of ['title','status','assignee','due_date','notes','remind_at','last_updated_by'])if(req.body?.[key]!==undefined)body[key]=req.body[key];
  if(req.body?.priority!==undefined){
    const value=req.body.priority;
    body.priority=Number.isFinite(Number(value))?Math.max(1,Math.min(3,Number(value))):(['low'].includes(String(value).toLowerCase())?1:(['high','urgent'].includes(String(value).toLowerCase())?3:2));
  }
  if(['operator','executive'].includes(req.ctx.role)&&body.assignee&&body.assignee!==req.user.email)throw new HttpError(403,'You may not reassign tasks to another member','ROLE_FORBIDDEN');
  if(!Object.keys(body).length)throw new HttpError(400,'Provide at least one task field to update','EMPTY_TASK_UPDATE');
  const data=await scopedPeriskopeRequest(req,'/tasks/'+encodeURIComponent(taskId),{method:'PATCH',body});
  await audit(req.ctx,'periskope.task_updated',{taskId,fields:Object.keys(body)});
  res.json(data);
}catch(e){next(e);}});
app.get('/api/integrations/periskope/contacts',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({contacts:[],count:0,demo:true});
  if(['operator','executive'].includes(req.ctx.role))throw new HttpError(403,'Contact directory access is restricted to Managers','ROLE_FORBIDDEN');
  const data=await scopedPeriskopeRequest(req,'/contacts',{query:{offset:Math.max(0,Number.parseInt(req.query.offset,10)||0),limit:Math.min(500,Math.max(1,Number.parseInt(req.query.limit,10)||100))}});
  const contacts=Array.isArray(data.contacts)?data.contacts:(Array.isArray(data.data?.contacts)?data.data.contacts:[]);
  res.json({contacts,count:Number(data.count??contacts.length),from:data.from??0,to:data.to??contacts.length});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/contacts',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Contact creation is disabled in the demo workspace','DEMO_ACTION_DISABLED');
  if(!['owner','admin','manager'].includes(req.ctx.role))throw new HttpError(403,'Manager approval is required to create contacts','ROLE_FORBIDDEN');
  const contactName=clean(req.body?.contact_name),contactId=String(req.body?.contact_id||'').replace(/\D/g,'');
  if(!contactName||!/^\d{8,15}$/.test(contactId))throw new HttpError(400,'Provide a contact name and country-code phone number (digits only)','INVALID_CONTACT');
  const body={contact_name:contactName,contact_id:contactId};
  if(req.body?.labels!==undefined)body.labels=req.body.labels;
  const data=await scopedPeriskopeRequest(req,'/contacts/create',{method:'POST',body});
  await audit(req.ctx,'periskope.contact_created',{contactId});
  res.status(201).json(data);
}catch(e){next(e);}});
app.post('/api/integrations/periskope/broadcast',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Broadcasts are disabled in the demo workspace','DEMO_ACTION_DISABLED');
  const chatIds=Array.isArray(req.body?.chat_ids)?[...new Set(req.body.chat_ids.map(x=>String(x).trim()).filter(Boolean))]:[];
  const label=clean(req.body?.label||'').slice(0,80);
  const message=clean(req.body?.message||'');
  const media=req.body?.media&&typeof req.body.media==='object'&&!Array.isArray(req.body.media)?req.body.media:null;
  const poll=req.body?.poll&&typeof req.body.poll==='object'&&!Array.isArray(req.body.poll)?req.body.poll:null;
  if(chatIds.length>1000||chatIds.some(id=>id.length>200)||(!chatIds.length&&!label))throw new HttpError(400,'Provide 1–1,000 valid chat IDs or a chat label','INVALID_BROADCAST');
  if((!message&&!media&&!poll)||message.length>4000)throw new HttpError(400,'Provide message text, media or a poll','INVALID_BROADCAST');
  const body={};
  if(chatIds.length)body.chat_ids=chatIds;else body.label=label;
  if(message)body.message=message;
  if(media)body.media=media;
  if(poll)body.poll=poll;
  if(req.body?.reply_to)body.reply_to=String(req.body.reply_to).slice(0,220);
  if(Array.isArray(req.body?.variables))body.variables=req.body.variables.slice(0,100);
  if(req.body?.options&&typeof req.body.options==='object')body.options=req.body.options;
  if(Array.isArray(req.body?.org_phones)&&req.body.org_phones.length)body.org_phones=req.body.org_phones.map(x=>String(x).trim()).filter(Boolean).slice(0,20);
  if(req.body?.scheduled_at){
    const scheduledAt=new Date(req.body.scheduled_at);
    if(!Number.isFinite(scheduledAt.getTime())||scheduledAt.getTime()<Date.now()+60000)throw new HttpError(400,'Choose a valid scheduled time at least one minute in the future','INVALID_BROADCAST_TIME');
    body.scheduled_at=scheduledAt.toISOString();
  }
  if(req.body?.delay!==undefined){
    const delay=Number(req.body.delay);
    if(!Number.isFinite(delay)||delay<0||delay>60)throw new HttpError(400,'Broadcast delay must be between 0 and 60 seconds','INVALID_BROADCAST_DELAY');
    body.delay=delay;
  }
  const data=await scopedPeriskopeRequest(req,'/message/broadcast',{method:'POST',body});
  const broadcastId=String(data.broadcast_id||data.id||'');
  if(broadcastId){
    const history={
      tenantId:req.ctx.tenantId,broadcastId,recipientCount:chatIds.length,label:label||null,
      chatIds,message,media,poll,scheduledAt:body.scheduled_at||null,delay:body.delay??null,
      requestBody:body,createdAt:new Date(),createdBy:req.ctx.userId
    };
    await col('broadcastHistory').updateOne({tenantId:req.ctx.tenantId,broadcastId},{$setOnInsert:history},{upsert:true});
  }
  await audit(req.ctx,'periskope.broadcast_created',{recipientCount:chatIds.length,label:label||null,scheduled:Boolean(body.scheduled_at),broadcastId});
  res.status(201).json({ok:true,recipientCount:chatIds.length,label:label||null,...data});
}catch(e){next(e);}});

app.get('/api/integrations/periskope/broadcast-lists',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({lists:[],demo:true});
  const rows=await col('broadcastLists').find({tenantId:req.ctx.tenantId}).sort({updatedAt:-1,createdAt:-1}).limit(100).toArray();
  res.json({lists:rows.map(({_id,tenantId,...x})=>({...x,id:String(_id)}))});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/broadcast-lists',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Saved recipient lists are disabled in demo workspace','DEMO_ACTION_DISABLED');
  const name=clean(req.body?.name).slice(0,100),description=clean(req.body?.description||'').slice(0,300);
  const chatIds=Array.isArray(req.body?.chatIds)?[...new Set(req.body.chatIds.map(x=>String(x).trim()).filter(Boolean))]:[];
  if(!name||!chatIds.length||chatIds.length>1000||chatIds.some(x=>x.length>200))throw new HttpError(400,'Provide a name and 1–1,000 valid chat IDs','INVALID_BROADCAST_LIST');
  const now=new Date();
  const result=await col('broadcastLists').insertOne({tenantId:req.ctx.tenantId,name,description,chatIds,createdBy:req.ctx.userId,createdAt:now,updatedAt:now});
  await audit(req.ctx,'periskope.broadcast_list_created',{listId:String(result.insertedId),name,count:chatIds.length});
  res.status(201).json({ok:true,id:String(result.insertedId),name,count:chatIds.length});
}catch(e){
  if(e?.code===11000)return next(new HttpError(409,'A saved recipient list with this name already exists','BROADCAST_LIST_EXISTS'));
  next(e);
}});
app.patch('/api/integrations/periskope/broadcast-lists/:listId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Saved recipient lists are disabled in demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.listId||'');if(!ObjectId.isValid(id))throw new HttpError(400,'List ID is invalid','INVALID_BROADCAST_LIST_ID');
  const set={updatedAt:new Date(),updatedBy:req.ctx.userId};
  if(req.body?.name!==undefined){const name=clean(req.body.name).slice(0,100);if(!name)throw new HttpError(400,'List name is required','INVALID_BROADCAST_LIST');set.name=name;}
  if(req.body?.description!==undefined)set.description=clean(req.body.description).slice(0,300);
  if(req.body?.chatIds!==undefined){
    if(!Array.isArray(req.body.chatIds)||!req.body.chatIds.length||req.body.chatIds.length>1000)throw new HttpError(400,'A saved list must contain 1–1,000 chat IDs','INVALID_BROADCAST_LIST');
    set.chatIds=[...new Set(req.body.chatIds.map(x=>String(x).trim()).filter(Boolean))];
    if(set.chatIds.some(x=>x.length>200))throw new HttpError(400,'A chat ID is too long','INVALID_BROADCAST_LIST');
  }
  const result=await col('broadcastLists').updateOne({_id:new ObjectId(id),tenantId:req.ctx.tenantId},{$set:set});
  if(!result.matchedCount)throw new HttpError(404,'Saved recipient list not found','BROADCAST_LIST_NOT_FOUND');
  await audit(req.ctx,'periskope.broadcast_list_updated',{listId:id});
  res.json({ok:true});
}catch(e){next(e);}});
app.delete('/api/integrations/periskope/broadcast-lists/:listId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Saved recipient lists are disabled in demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.listId||'');if(!ObjectId.isValid(id))throw new HttpError(400,'List ID is invalid','INVALID_BROADCAST_LIST_ID');
  const result=await col('broadcastLists').deleteOne({_id:new ObjectId(id),tenantId:req.ctx.tenantId});
  if(!result.deletedCount)throw new HttpError(404,'Saved recipient list not found','BROADCAST_LIST_NOT_FOUND');
  await audit(req.ctx,'periskope.broadcast_list_deleted',{listId:id});
  res.json({ok:true});
}catch(e){next(e);}});
app.get('/api/integrations/periskope/broadcasts',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({broadcasts:[],demo:true});
  const rows=await col('broadcastHistory').find({tenantId:req.ctx.tenantId}).sort({createdAt:-1}).limit(100).toArray();
  res.json({broadcasts:rows.map(({_id,tenantId,...x})=>({...x,id:String(_id)}))});
}catch(e){next(e);}});
app.get('/api/integrations/periskope/broadcasts/:broadcastId',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({demo:true});
  const id=String(req.params.broadcastId||'');
  if(!/^[A-Za-z0-9-]{8,120}$/.test(id))throw new HttpError(400,'Broadcast ID is invalid','INVALID_BROADCAST_ID');
  const [summary,queueData]=await Promise.all([
    scopedPeriskopeRequest(req,'/queue/broadcast',{query:{broadcast_id:id}}),
    scopedPeriskopeRequest(req,'/message/queues',{method:'POST',body:{broadcast_id:id}})
  ]);
  const rows=Array.isArray(queueData)?queueData:(queueData.jobs||queueData.queues||queueData.data||[]);
  const logs=Array.isArray(summary.logs)?summary.logs:[];
  const jobs=rows.length?rows:logs.map(log=>({
    ...log,
    status:log.is_success?'sent':'failed',
    attempts:log.retry_count??'—',
    status_description:log.remarks||''
  }));
  res.json({
    ...summary,
    broadcastId:id,
    status:summary.broadcast_status||'unknown',
    totalChats:Number(summary.total_chats??jobs.length),
    sentChats:Number(summary.sent_chats??0),
    failedChats:Number(summary.failed_chats??0),
    pendingChats:Number(summary.pending_chats??0),
    deliveredPercentage:summary.delivered_percentage??null,
    readPercentage:summary.read_percentage??null,
    jobs
  });
}catch(e){next(e);}});
app.get('/api/integrations/periskope/broadcasts/:broadcastId/status',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({demo:true});
  const id=String(req.params.broadcastId||'');
  if(!/^[A-Za-z0-9-]{8,120}$/.test(id))throw new HttpError(400,'Broadcast ID is invalid','INVALID_BROADCAST_ID');
  const data=await scopedPeriskopeRequest(req,'/queue/broadcast',{query:{broadcast_id:id}});
  res.json(data);
}catch(e){next(e);}});
app.delete('/api/integrations/periskope/broadcasts/:broadcastId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Broadcast cancellation is disabled in demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.broadcastId||'');
  if(!/^[A-Za-z0-9-]{8,120}$/.test(id))throw new HttpError(400,'Broadcast ID is invalid','INVALID_BROADCAST_ID');
  const data=await scopedPeriskopeRequest(req,'/message/broadcast/'+encodeURIComponent(id),{method:'DELETE'});
  await audit(req.ctx,'periskope.broadcast_stopped',{broadcastId:id,status:data.status||'stopped'});
  res.json(data);
}catch(e){next(e);}});


app.get('/api/integrations/periskope/groups/:chatId/messages',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({messages:[],demo:true});
  const chatId=String(req.params.chatId||'');
  if(!chatId.endsWith('@g.us'))throw new HttpError(400,'A WhatsApp group chat ID is required','INVALID_GROUP_ID');
  const limit=Math.min(200,Math.max(1,Number.parseInt(req.query.limit,10)||100));
  const rows=await col('periskopeGroupMessages').find({tenantId:req.ctx.tenantId,chatId}).sort({createdAt:-1}).limit(limit).toArray();
  res.json({messages:rows.map(x=>({id:String(x._id),chatId:x.chatId,groupName:x.groupName,author:x.author,body:x.body,messageType:x.messageType,createdAt:x.createdAt,source:x.source})),count:rows.length});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/groups/:chatId/sync',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Group sync is unavailable in the demo workspace','DEMO_ACTION_DISABLED');
  const chatId=String(req.params.chatId||'');
  if(!chatId.endsWith('@g.us'))throw new HttpError(400,'A WhatsApp group chat ID is required','INVALID_GROUP_ID');
  const prefs=await col('periskopeGroupPreferences').findOne({tenantId:req.ctx.tenantId});
  if((prefs?.hiddenChatIds||[]).includes(chatId))throw new HttpError(403,'Unhide this group before syncing it','GROUP_HIDDEN');
  if(Array.isArray(prefs?.selectedChatIds)&&prefs.selectedChatIds.length&&!prefs.selectedChatIds.includes(chatId))throw new HttpError(403,'Activate this group before syncing it','GROUP_NOT_ACTIVE');
  const limit=Math.min(1000,Math.max(1,Number.parseInt(req.body?.limit,10)||500));
  const data=await scopedPeriskopeRequest(req,'/chats/'+encodeURIComponent(chatId)+'/messages',{query:{limit,offset:0}});
  const messages=Array.isArray(data.messages)?data.messages:(data.data?.messages||[]);
  const group=await scopedPeriskopeRequest(req,'/chats/'+encodeURIComponent(chatId));
  const groupData=group.chat||group.data?.chat||group;
  const groupName=String(groupData.chat_name||groupData.name||req.body?.groupName||chatId);
  let stored=0,signals=0;
  for(const message of messages){
    const result=await persistPeriskopeGroupMessage(req.ctxTenant||{_id:req.ctx.tenantId},{...message,chat_id:chatId,chat_name:groupName},'manual-sync',groupName);
    if(result.stored)stored++;
    signals+=result.signals;
  }
  await audit(req.ctx,'periskope.group_messages_synced',{chatId,groupName,messageCount:stored,signals});
  res.json({ok:true,chatId,groupName,fetched:messages.length,stored,signals});
}catch(e){next(e);}});
app.get('/api/integrations/periskope/group-signals',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({signals:[],count:0,demo:true});
  const status=['pending_review','approved','rejected'].includes(String(req.query.status||''))?String(req.query.status):'pending_review';
  const limit=Math.min(200,Math.max(1,Number.parseInt(req.query.limit,10)||100));
  const rows=await col('periskopeGroupSignals').find({tenantId:req.ctx.tenantId,status}).sort({sourceTimestamp:-1}).limit(limit).toArray();
  res.json({signals:rows.map(({_id,tenantId,...x})=>({...x,id:String(_id)})),count:rows.length});
}catch(e){next(e);}});
app.patch('/api/integrations/periskope/group-signals/:signalId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Signal review is unavailable in the demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.signalId||'');
  if(!ObjectId.isValid(id))throw new HttpError(400,'Signal ID is invalid','INVALID_SIGNAL_ID');
  const status=String(req.body?.status||'');
  if(!['approved','rejected'].includes(status))throw new HttpError(400,'Choose approved or rejected','INVALID_SIGNAL_STATUS');
  const result=await col('periskopeGroupSignals').updateOne(
    {_id:new ObjectId(id),tenantId:req.ctx.tenantId,status:'pending_review'},
    {$set:{status,reviewNote:clean(req.body?.reviewNote||'').slice(0,500),reviewedAt:new Date(),reviewedBy:req.ctx.userId,updatedAt:new Date()}}
  );
  if(!result.modifiedCount)throw new HttpError(404,'Pending signal not found','SIGNAL_NOT_FOUND');
  await audit(req.ctx,'periskope.group_signal_reviewed',{signalId:id,status});
  res.json({ok:true,status});
}catch(e){next(e);}});
app.get('/api/automation/rules',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({rules:[],demo:true});
  const rows=await col('automationRules').find({tenantId:req.ctx.tenantId}).sort({createdAt:-1}).toArray();
  res.json({rules:rows.map(({_id,tenantId,...x})=>({...x,id:String(_id)}))});
}catch(e){next(e);}});
app.post('/api/automation/rules',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Automation rules cannot be created in the demo workspace','DEMO_ACTION_DISABLED');
  const name=clean(req.body?.name).slice(0,100),keywords=Array.isArray(req.body?.keywords)?req.body.keywords.map(x=>clean(x).toLowerCase()).filter(Boolean).slice(0,20):[];
  const action=String(req.body?.action||'create_ticket');
  if(!name||!keywords.length)throw new HttpError(400,'Give the rule a name and at least one keyword','INVALID_AUTOMATION_RULE');
  if(!['create_ticket','create_task'].includes(action))throw new HttpError(400,'Choose create_ticket or create_task','INVALID_AUTOMATION_ACTION');
  const doc={tenantId:req.ctx.tenantId,name,description:clean(req.body?.description||'').slice(0,500),enabled:req.body?.enabled!==false,trigger:'inbound_message',keywords,action,priority:['low','medium','high','urgent'].includes(req.body?.priority)?req.body.priority:'medium',ticketSubject:clean(req.body?.ticketSubject||'').slice(0,180),taskTitle:clean(req.body?.taskTitle||'').slice(0,180),labels:Array.isArray(req.body?.labels)?req.body.labels.map(x=>clean(x)).filter(Boolean).slice(0,10):[],createdBy:req.ctx.userId,createdAt:new Date(),updatedAt:new Date()};
  const result=await col('automationRules').insertOne(doc);
  await audit(req.ctx,'automation.rule_created',{ruleId:String(result.insertedId),name,action});
  res.status(201).json({ok:true,rule:{...doc,id:String(result.insertedId)}});
}catch(e){next(e);}});
app.patch('/api/automation/rules/:ruleId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Automation rules cannot be changed in the demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.ruleId||'');
  if(!ObjectId.isValid(id))throw new HttpError(400,'Rule ID is invalid','INVALID_AUTOMATION_RULE');
  const set={updatedAt:new Date(),updatedBy:req.ctx.userId};
  for(const key of ['name','description','ticketSubject','taskTitle'])if(req.body?.[key]!==undefined)set[key]=clean(req.body[key]).slice(0,key==='description'?500:180);
  if(req.body?.enabled!==undefined)set.enabled=Boolean(req.body.enabled);
  if(req.body?.priority!==undefined){if(!['low','medium','high','urgent'].includes(req.body.priority))throw new HttpError(400,'Invalid priority','INVALID_AUTOMATION_PRIORITY');set.priority=req.body.priority;}
  if(req.body?.keywords!==undefined){if(!Array.isArray(req.body.keywords)||req.body.keywords.length>20)throw new HttpError(400,'Keywords must be an array of at most 20 values','INVALID_AUTOMATION_KEYWORDS');set.keywords=req.body.keywords.map(x=>clean(x).toLowerCase()).filter(Boolean);}
  if(req.body?.action!==undefined){if(!['create_ticket','create_task'].includes(req.body.action))throw new HttpError(400,'Invalid automation action','INVALID_AUTOMATION_ACTION');set.action=req.body.action;}
  const result=await col('automationRules').updateOne({_id:new ObjectId(id),tenantId:req.ctx.tenantId},{$set:set});
  if(!result.matchedCount)throw new HttpError(404,'Automation rule not found','AUTOMATION_RULE_NOT_FOUND');
  await audit(req.ctx,'automation.rule_updated',{ruleId:id});
  res.json({ok:true});
}catch(e){next(e);}});
app.delete('/api/automation/rules/:ruleId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Automation rules cannot be deleted in the demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.ruleId||'');
  if(!ObjectId.isValid(id))throw new HttpError(400,'Rule ID is invalid','INVALID_AUTOMATION_RULE');
  const result=await col('automationRules').deleteOne({_id:new ObjectId(id),tenantId:req.ctx.tenantId});
  if(!result.deletedCount)throw new HttpError(404,'Automation rule not found','AUTOMATION_RULE_NOT_FOUND');
  await audit(req.ctx,'automation.rule_deleted',{ruleId:id});
  res.json({ok:true});
}catch(e){next(e);}});
app.get('/api/integrations/periskope/scheduled',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({scheduled_messages:[],demo:true});
  const query={limit:Math.min(500,Math.max(1,Number.parseInt(req.query.limit,10)||100)),offset:Math.max(0,Number.parseInt(req.query.offset,10)||0)};
  for(const key of ['q','chat_id','status','start_time','end_time','is_repeat'])if(req.query[key]!==undefined)query[key]=String(req.query[key]).slice(0,500);
  const data=await scopedPeriskopeRequest(req,'/message/scheduled',{query});
  res.json(data);
}catch(e){next(e);}});
app.post('/api/integrations/periskope/scheduled',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Scheduled messages are disabled in demo workspace','DEMO_ACTION_DISABLED');
  const chatId=String(req.body?.chat_id||'').trim(),message=clean(req.body?.message||''),scheduledAt=new Date(req.body?.scheduled_at||'');
  if(!chatId||chatId.length>200||(!chatId.endsWith('@g.us')&&!/^\d{8,20}(?:@c\.us)?$/.test(chatId)))throw new HttpError(400,'Enter a valid WhatsApp chat ID','INVALID_SCHEDULED_CHAT');
  if(!message||message.length>4000)throw new HttpError(400,'Message must contain 1–4,000 characters','INVALID_SCHEDULED_MESSAGE');
  if(!Number.isFinite(scheduledAt.getTime())||scheduledAt.getTime()<Date.now()+60000)throw new HttpError(400,'Schedule at least one minute in the future','INVALID_SCHEDULED_TIME');
  const body={chat_id:chatId,scheduled_at:scheduledAt.toISOString(),message};
  if(req.body?.is_repeat===true){
    const cfg=req.body.repeat_config||{};
    if(!['day','week','month'].includes(cfg.repeat_interval))throw new HttpError(400,'Repeat interval must be day, week or month','INVALID_REPEAT_CONFIG');
    body.is_repeat=true;body.repeat_config={repeat_interval:cfg.repeat_interval,repeat_value:Math.max(1,Math.min(365,Number(cfg.repeat_value)||1))};
    if(Array.isArray(cfg.repeat_days))body.repeat_config.repeat_days=cfg.repeat_days.filter(x=>['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].includes(x));
    if(cfg.repeat_ends){const end=new Date(cfg.repeat_ends);if(!Number.isFinite(end.getTime())||end<=scheduledAt)throw new HttpError(400,'Repeat end must be after the first scheduled time','INVALID_REPEAT_END');body.repeat_config.repeat_ends=end.toISOString();}
  }
  const data=await scopedPeriskopeRequest(req,'/message/scheduled',{method:'POST',body});
  await audit(req.ctx,'periskope.scheduled_message_created',{chatId,scheduledAt:body.scheduled_at,repeating:Boolean(body.is_repeat)});
  res.status(201).json(data);
}catch(e){next(e);}});
app.patch('/api/integrations/periskope/scheduled/:scheduledId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Scheduled messages are disabled in demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.scheduledId||'');
  if(!/^[A-Za-z0-9-]{8,120}$/.test(id))throw new HttpError(400,'Scheduled message ID is invalid','INVALID_SCHEDULED_ID');
  const body={};
  if(req.body?.status!==undefined){if(!['scheduled','paused'].includes(req.body.status))throw new HttpError(400,'Status must be scheduled or paused','INVALID_SCHEDULED_STATUS');body.paused=req.body.status==='paused';}
  if(req.body?.paused!==undefined)body.paused=Boolean(req.body.paused);
  if(req.body?.skip_next!==undefined)body.skip_next=Boolean(req.body.skip_next);
  if(req.body?.scheduled_at!==undefined){const d=new Date(req.body.scheduled_at);if(!Number.isFinite(d.getTime())||d.getTime()<Date.now()+60000)throw new HttpError(400,'Choose a future scheduled time','INVALID_SCHEDULED_TIME');body.scheduled_at=d.toISOString();}
  if(!Object.keys(body).length)throw new HttpError(400,'No supported schedule change was supplied','EMPTY_SCHEDULE_UPDATE');
  const data=await scopedPeriskopeRequest(req,'/message/scheduled/'+encodeURIComponent(id),{method:'PATCH',body});
  await audit(req.ctx,'periskope.scheduled_message_updated',{scheduledId:id,changes:Object.keys(body)});
  res.json(data);
}catch(e){next(e);}});
app.delete('/api/integrations/periskope/scheduled/:scheduledId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Scheduled messages are disabled in demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.scheduledId||'');
  if(!/^[A-Za-z0-9-]{8,120}$/.test(id))throw new HttpError(400,'Scheduled message ID is invalid','INVALID_SCHEDULED_ID');
  const data=await scopedPeriskopeRequest(req,'/message/scheduled/'+encodeURIComponent(id),{method:'DELETE'});
  await audit(req.ctx,'periskope.scheduled_message_deleted',{scheduledId:id});
  res.json(data);
}catch(e){next(e);}});
app.get('/api/integrations/periskope/webhooks',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({webhooks:[],demo:true});
  const data=await scopedPeriskopeRequest(req,'/webhooks');
  const rows=Array.isArray(data)?data:(data.webhooks||data.data||[]);
  res.json({webhooks:rows});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/webhooks/ensure',auth,requireRole('owner','admin'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Webhook configuration is unavailable in demo workspace','DEMO_ACTION_DISABLED');
  const hookUrl=String(process.env.APP_ORIGIN||'https://app.tocstudios.com').replace(/\/$/,'')+'/api/webhooks/periskope';
  const desired=['chat.created','chat.notification.created','chat.custom_properties.updated','message.created','message.updated','message.deleted','message.ack.updated','message.flagged','message.unflagged','ticket.created','ticket.updated','ticket.deleted','note.created','reaction.created','org.phone.connected','org.phone.disconnected','org.phone.updated','org.phone.qr'];
  const current=await periskopeRequest('/webhooks');
  const allRows=Array.isArray(current)?current:(current.webhooks||current.data||[]);
  const rows=allRows.filter(x=>String(x.hook_url||'').replace(/\/$/,'')===hookUrl);
  const active=new Set(rows.filter(x=>x.is_subscribed!==false).map(x=>x.integration_name));
  const missing=desired.filter(x=>!active.has(x));
  if(!missing.length)return res.json({ok:true,hookUrl,created:[],existing:[...active]});
  const created=await periskopeRequest('/webhooks',{method:'POST',body:{hookUrl,integrationName:missing,integrationMetadata:{name:'TOC Studios · BrightDay Operations'}}});
  await audit(req.ctx,'periskope.webhooks_ensured',{hookUrl,created:missing});
  res.status(201).json({ok:true,hookUrl,created:missing,result:created});
}catch(e){next(e);}});
app.get('/api/integrations/periskope/properties',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({properties:[],demo:true});
  const data=await scopedPeriskopeRequest(req,'/properties');
  res.json({properties:Array.isArray(data)?data:(data.properties||data.data||[])});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/properties',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Custom properties are disabled in demo workspace','DEMO_ACTION_DISABLED');
  const name=clean(req.body?.name).slice(0,100),type=String(req.body?.type||''),kind=String(req.body?.kind||'');
  if(!name||!['chat','ticket'].includes(type)||!['text','date','file','dropdown','picklist'].includes(kind))throw new HttpError(400,'Provide a valid name, type and property kind','INVALID_CUSTOM_PROPERTY');
  const body={name,type,kind};
  if(req.body?.section)body.section=clean(req.body.section).slice(0,80);
  if(req.body?.mandatory!==undefined)body.mandatory=Boolean(req.body.mandatory);
  if(['dropdown','picklist'].includes(kind)){
    if(!Array.isArray(req.body?.options)||!req.body.options.length)throw new HttpError(400,'Dropdown and picklist properties need options','INVALID_PROPERTY_OPTIONS');
    body.options=req.body.options.map(x=>clean(x)).filter(Boolean).slice(0,100);
  }
  const data=await scopedPeriskopeRequest(req,'/properties/create',{method:'POST',body});
  await audit(req.ctx,'periskope.custom_property_created',{name,type,kind});
  res.status(201).json(data);
}catch(e){next(e);}});
app.patch('/api/integrations/periskope/properties/:propertyId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Custom properties are disabled in demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.propertyId||'');
  if(!/^[A-Za-z0-9_-]{3,160}$/.test(id))throw new HttpError(400,'Property ID is invalid','INVALID_PROPERTY_ID');
  const body={};
  for(const key of ['name','section','mandatory'])if(req.body?.[key]!==undefined)body[key]=req.body[key];
  if(!Object.keys(body).length)throw new HttpError(400,'No changes supplied','EMPTY_PROPERTY_UPDATE');
  const data=await periskopeRequest('/properties/'+encodeURIComponent(id),{method:'POST',body});
  await audit(req.ctx,'periskope.custom_property_updated',{propertyId:id,changes:Object.keys(body)});
  res.json(data);
}catch(e){next(e);}});
app.post('/api/integrations/periskope/properties/:propertyId/options',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Custom property options are disabled in demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.propertyId||'');
  if(!/^property-[A-Za-z0-9_-]{6,150}$/.test(id))throw new HttpError(400,'Property ID is invalid','INVALID_PROPERTY_ID');
  const operation=String(req.body?.operation||'');
  const options=Array.isArray(req.body?.options)?req.body.options.map(x=>String(x).trim()).filter(Boolean):[];
  if(!['add','remove'].includes(operation)||!options.length||options.length>100)throw new HttpError(400,'Choose add/remove and provide 1–100 options','INVALID_PROPERTY_OPTIONS');
  const data=await periskopeRequest('/properties/'+encodeURIComponent(id)+'/options',{method:'POST',body:{operation,options}});
  await audit(req.ctx,'periskope.custom_property_options_updated',{propertyId:id,operation,count:options.length});
  res.json(data);
}catch(e){next(e);}});
app.delete('/api/integrations/periskope/properties',auth,requireRole('owner','admin'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Custom properties are disabled in demo workspace','DEMO_ACTION_DISABLED');
  const ticketProperties=Array.isArray(req.body?.ticket_properties)?req.body.ticket_properties:[];
  const chatProperties=Array.isArray(req.body?.chat_properties)?req.body.chat_properties:[];
  const all=[...ticketProperties,...chatProperties];
  if(!all.length||all.length>50||all.some(x=>!/^[A-Za-z0-9_-]{3,160}$/.test(String(x))))throw new HttpError(400,'Provide up to 50 valid chat or ticket property IDs','INVALID_PROPERTY_IDS');
  const body={};
  if(ticketProperties.length)body.ticket_properties=ticketProperties;
  if(chatProperties.length)body.chat_properties=chatProperties;
  const data=await periskopeRequest('/properties',{method:'DELETE',body});
  await audit(req.ctx,'periskope.custom_properties_deleted',{count:all.length,chatCount:chatProperties.length,ticketCount:ticketProperties.length});
  res.json(data);
}catch(e){next(e);}});
app.get('/api/integrations/periskope/analytics',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({demo:true,summary:{incoming:0,outgoing:0,activeChats:0,firstResponseMinutes:null,groupMessages:0,openTickets:0},daily:[],agents:[]});
  const days=Math.min(90,Math.max(1,Number.parseInt(req.query.days,10)||7));
  const since=new Date(Date.now()-days*86400000);
  const messages=await col('messages').find({tenantId:req.ctx.tenantId,createdAt:{$gte:since}}).sort({createdAt:1}).limit(10000).toArray();
  const groupMessages=await col('periskopeGroupMessages').countDocuments({tenantId:req.ctx.tenantId,createdAt:{$gte:since}});
  const ticketsPayload=await scopedPeriskopeRequest(req,'/tickets',{query:{limit:500}});
  const tickets=Array.isArray(ticketsPayload.tickets)?ticketsPayload.tickets:(ticketsPayload.data?.tickets||[]);
  const incoming=messages.filter(x=>x.direction==='inbound'),outgoing=messages.filter(x=>x.direction==='outbound');
  const chats=new Set(messages.map(x=>String(x.conversationId||'' )).filter(Boolean));
  const byConversation=new Map();
  for(const m of messages){const key=String(m.conversationId||'');if(!key)continue;if(!byConversation.has(key))byConversation.set(key,[]);byConversation.get(key).push(m);}
  const responseTimes=[];
  for(const rows of byConversation.values()){
    let firstInbound=null;
    for(const row of rows){if(row.direction==='inbound'&&!firstInbound)firstInbound=new Date(row.createdAt).getTime();else if(row.direction==='outbound'&&firstInbound){const t=new Date(row.createdAt).getTime()-firstInbound;if(t>=0){responseTimes.push(t/60000);break;}}}
  }
  responseTimes.sort((a,b)=>a-b);
  const median=responseTimes.length?(responseTimes.length%2?responseTimes[Math.floor(responseTimes.length/2)]:(responseTimes[responseTimes.length/2-1]+responseTimes[responseTimes.length/2])/2):null;
  const dailyMap=new Map();
  for(const m of messages){const d=new Date(m.createdAt).toISOString().slice(0,10);const x=dailyMap.get(d)||{date:d,incoming:0,outgoing:0};if(m.direction==='inbound')x.incoming++;if(m.direction==='outbound')x.outgoing++;dailyMap.set(d,x);}
  const agentsMap=new Map();
  for(const m of outgoing){const name=String(m.performedBy||m.createdBy||'Team');const x=agentsMap.get(name)||{name,sent:0,conversations:new Set()};x.sent++;if(m.conversationId)x.conversations.add(String(m.conversationId));agentsMap.set(name,x);}
  const openTickets=tickets.filter(t=>['open','in_progress','in progress'].includes(String(t.status||'').toLowerCase())).length;
  res.json({days,summary:{incoming:incoming.length,outgoing:outgoing.length,activeChats:chats.size,firstResponseMinutes:median,groupMessages,openTickets,totalTickets:tickets.length},daily:[...dailyMap.values()].sort((a,b)=>a.date.localeCompare(b.date)),agents:[...agentsMap.values()].map(x=>({name:x.name,sent:x.sent,conversations:x.conversations.size})).sort((a,b)=>b.sent-a.sent)});
}catch(e){next(e);}});
app.get('/api/integrations/periskope/automation-runs',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({runs:[],demo:true});
  const rows=await col('automationRuns').find({tenantId:req.ctx.tenantId}).sort({createdAt:-1}).limit(100).toArray();
  res.json({runs:rows.map(({_id,tenantId,...x})=>({...x,id:String(_id)}))});
}catch(e){next(e);}});


app.get('/api/quick-replies',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({quickReplies:[],demo:true});
  const rows=await col('quickReplies').find({tenantId:req.ctx.tenantId,active:{$ne:false}}).sort({command:1}).limit(200).toArray();
  res.json({quickReplies:rows.map(({_id,tenantId,...x})=>({...x,id:String(_id)}))});
}catch(e){next(e);}});
app.post('/api/quick-replies',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Quick Replies are disabled in the demo workspace','DEMO_ACTION_DISABLED');
  const command=clean(req.body?.command).toLowerCase().replace(/^\/+/,'');
  const message=clean(req.body?.message);
  if(!/^[a-z0-9][a-z0-9_-]{1,30}$/.test(command))throw new HttpError(400,'Use a 2–31 character slash command with letters, numbers, hyphens or underscores','INVALID_QUICK_REPLY_COMMAND');
  if(!message||message.length>4000)throw new HttpError(400,'Quick Reply text must contain 1–4,000 characters','INVALID_QUICK_REPLY_MESSAGE');
  const now=new Date(),doc={tenantId:req.ctx.tenantId,command,message,active:true,createdAt:now,updatedAt:now,createdBy:req.ctx.userId};
  const result=await col('quickReplies').insertOne(doc);
  await audit(req.ctx,'quick_reply.created',{command});
  res.status(201).json({ok:true,quickReply:{...doc,id:String(result.insertedId)}});
}catch(e){
  if(e?.code===11000)return next(new HttpError(409,'That slash command already exists in this workspace','QUICK_REPLY_EXISTS'));
  next(e);
}});
app.patch('/api/quick-replies/:quickReplyId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Quick Replies are disabled in the demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.quickReplyId||'');if(!ObjectId.isValid(id))throw new HttpError(400,'Quick Reply ID is invalid','INVALID_QUICK_REPLY_ID');
  const set={updatedAt:new Date(),updatedBy:req.ctx.userId};
  if(req.body?.command!==undefined){
    const command=clean(req.body.command).toLowerCase().replace(/^\/+/,'');
    if(!/^[a-z0-9][a-z0-9_-]{1,30}$/.test(command))throw new HttpError(400,'Use a 2–31 character slash command','INVALID_QUICK_REPLY_COMMAND');
    set.command=command;
  }
  if(req.body?.message!==undefined){
    const message=clean(req.body.message);if(!message||message.length>4000)throw new HttpError(400,'Quick Reply text must contain 1–4,000 characters','INVALID_QUICK_REPLY_MESSAGE');set.message=message;
  }
  if(req.body?.active!==undefined)set.active=Boolean(req.body.active);
  const result=await col('quickReplies').updateOne({_id:new ObjectId(id),tenantId:req.ctx.tenantId},{$set:set});
  if(!result.matchedCount)throw new HttpError(404,'Quick Reply not found','QUICK_REPLY_NOT_FOUND');
  await audit(req.ctx,'quick_reply.updated',{quickReplyId:id,fields:Object.keys(set)});
  res.json({ok:true});
}catch(e){
  if(e?.code===11000)return next(new HttpError(409,'That slash command already exists in this workspace','QUICK_REPLY_EXISTS'));
  next(e);
}});
app.delete('/api/quick-replies/:quickReplyId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Quick Replies are disabled in the demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.quickReplyId||'');if(!ObjectId.isValid(id))throw new HttpError(400,'Quick Reply ID is invalid','INVALID_QUICK_REPLY_ID');
  const result=await col('quickReplies').deleteOne({_id:new ObjectId(id),tenantId:req.ctx.tenantId});
  if(!result.deletedCount)throw new HttpError(404,'Quick Reply not found','QUICK_REPLY_NOT_FOUND');
  await audit(req.ctx,'quick_reply.deleted',{quickReplyId:id});
  res.json({ok:true});
}catch(e){next(e);}});

app.get('/api/integrations/periskope/phones',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({phones:[],demo:true});
  if(!['owner','admin','manager'].includes(req.ctx.role))throw new HttpError(403,'Phone administration is restricted to Managers','ROLE_FORBIDDEN');
  const data=await scopedPeriskopeRequest(req,'/phones/all');
  const phones=Array.isArray(data)?data:(Array.isArray(data.phones)?data.phones:(Array.isArray(data.data)?data.data:[]));
  res.json({phones});
}catch(e){next(e);}});
app.get('/api/integrations/periskope/health',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({configured:false,demo:true});
  const keyConfigured=Boolean(String(process.env.PERISKOPE_API_KEY||'').trim());
  if(!keyConfigured)return res.json({configured:false,connected:false,reason:'API key is not configured'});
  try{
    const data=await scopedPeriskopeRequest(req,'/phones/all');
    const phones=Array.isArray(data)?data:(data.phones||data.data||[]);
    res.json({configured:true,connected:true,phoneCount:phones.length,phones:phones.map(p=>({phoneId:p.phone_id,name:p.phone_name,phone:p.org_phone,ready:p.is_ready??p.wa_state==='CONNECTED',state:p.wa_state}))});
  }catch(e){
    if(e.code==='PERISKOPE_API_ACCESS_DENIED')return res.json({configured:true,connected:false,reason:'Periskope API access denied. Check the token and API subscription.'});
    throw e;
  }
}catch(e){next(e);}});
app.post('/api/integrations/periskope/chats/:chatId/ai',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'AI controls are unavailable in the demo workspace','DEMO_ACTION_DISABLED');
  if(!['owner','admin','manager'].includes(req.ctx.role))throw new HttpError(403,'Manager permission is required to change Periskope AI settings','ROLE_FORBIDDEN');
  const chatId=String(req.params.chatId||'');
  if(!chatId||chatId.length>200)throw new HttpError(400,'Chat ID is invalid','INVALID_CHAT_ID');
  const body={};
  if(req.body?.is_agent_allowed!==undefined||req.body?.ai_reply!==undefined)body.is_agent_allowed=Boolean(req.body.is_agent_allowed??req.body.ai_reply);
  if(req.body?.is_flagging_allowed!==undefined||req.body?.ai_flagging!==undefined)body.is_flagging_allowed=Boolean(req.body.is_flagging_allowed??req.body.ai_flagging);
  if(!Object.keys(body).length)throw new HttpError(400,'Provide is_agent_allowed and/or is_flagging_allowed','INVALID_AI_SETTINGS');
  const data=await scopedPeriskopeRequest(req,'/chats/'+encodeURIComponent(chatId)+'/ai',{method:'PATCH',body});
  await audit(req.ctx,'periskope.chat_ai_updated',{chatId,settings:Object.keys(body)});
  res.json(data);
}catch(e){next(e);}});
app.get('/api/integrations/periskope/conversations/:conversationId/notes',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({notes:[],count:0,demo:true});
  const id=String(req.params.conversationId||'');
  if(!ObjectId.isValid(id))throw new HttpError(400,'Conversation ID is invalid','INVALID_CONVERSATION');
  const conv=await col('conversations').findOne(scopedStoreFilter(req.ctx,{_id:new ObjectId(id)}));
  if(!conv)throw new HttpError(404,'Conversation not found','CONVERSATION_NOT_FOUND');
  const data=await scopedPeriskopeRequest(req,'/chats/'+encodeURIComponent(conv.providerChatId||conv.phone+'@c.us')+'/notes',{query:{limit:100,offset:0}});
  const notes=Array.isArray(data.notes)?data.notes:(Array.isArray(data.data?.notes)?data.data.notes:[]);
  res.json({notes,count:Number(data.count??notes.length)});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/conversations/:conversationId/notes',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Private notes are disabled in the demo workspace','DEMO_ACTION_DISABLED');
  const id=String(req.params.conversationId||'');
  if(!ObjectId.isValid(id))throw new HttpError(400,'Conversation ID is invalid','INVALID_CONVERSATION');
  const conv=await col('conversations').findOne(scopedStoreFilter(req.ctx,{_id:new ObjectId(id)}));
  if(!conv)throw new HttpError(404,'Conversation not found','CONVERSATION_NOT_FOUND');
  const message=clean(req.body?.message);
  if(!message||message.length>4000)throw new HttpError(400,'Enter a private note up to 4,000 characters','INVALID_NOTE');
  const data=await scopedPeriskopeRequest(req,'/note/create',{method:'POST',body:{chat_id:conv.providerChatId||conv.phone+'@c.us',message}});
  await audit(req.ctx,'periskope.private_note_created',{conversationId:id});
  res.status(201).json(data);
}catch(e){next(e);}});
app.post('/api/integrations/periskope/conversations/:conversationId/read',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({ok:true,demo:true});
  const id=String(req.params.conversationId||'');
  if(!ObjectId.isValid(id))throw new HttpError(400,'Conversation ID is invalid','INVALID_CONVERSATION');
  const conv=await col('conversations').findOne(scopedStoreFilter(req.ctx,{_id:new ObjectId(id)}));
  if(!conv)throw new HttpError(404,'Conversation not found','CONVERSATION_NOT_FOUND');
  await scopedPeriskopeRequest(req,'/chats/'+encodeURIComponent(conv.providerChatId||conv.phone+'@c.us')+'/read',{method:'POST'});
  await col('conversations').updateOne({_id:conv._id,tenantId:req.ctx.tenantId},{$set:{unreadCount:0,updatedAt:new Date()}});
  res.json({ok:true});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/conversations/:conversationId/messages/:messageId/reaction',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Message reactions are disabled in the demo workspace','DEMO_ACTION_DISABLED');
  const conversationId=String(req.params.conversationId||''),messageId=String(req.params.messageId||''),reaction=String(req.body?.reaction||'').trim();
  if(!ObjectId.isValid(conversationId)||!messageId||messageId.length>220||!reaction||reaction.length>16)throw new HttpError(400,'Provide a valid conversation, message and emoji reaction','INVALID_REACTION');
  const conv=await col('conversations').findOne(scopedStoreFilter(req.ctx,{_id:new ObjectId(conversationId)}));
  if(!conv)throw new HttpError(404,'Conversation not found','CONVERSATION_NOT_FOUND');
  const message=await col('messages').findOne(scopedStoreFilter(req.ctx,{$or:[{_id:ObjectId.isValid(messageId)?new ObjectId(messageId):null},{externalMessageId:messageId},{providerMessageId:messageId}]}));
  if(!message||String(message.conversationId)!==String(conv._id))throw new HttpError(404,'Message not found','MESSAGE_NOT_FOUND');
  const externalId=String(message.externalMessageId||message.providerMessageId||messageId);
  const data=await scopedPeriskopeRequest(req,'/message/'+encodeURIComponent(externalId)+'/react',{method:'POST',body:{reaction}});
  await audit(req.ctx,'periskope.message_reaction_added',{conversationId,messageId:externalId,reaction});
  res.json({ok:true,...(data||{})});
}catch(e){next(e);}});
app.patch('/api/integrations/periskope/chats/labels',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Chat label updates are disabled in the demo workspace','DEMO_ACTION_DISABLED');
  const chatIds=Array.isArray(req.body?.chat_ids)?[...new Set(req.body.chat_ids.map(x=>String(x).trim()).filter(Boolean))]:[];
  const labels=String(req.body?.labels??'');
  const replace=req.body?.replace!==false;
  if(!chatIds.length||chatIds.length>200||chatIds.some(x=>x.length>200)||labels.length>500)throw new HttpError(400,'Provide 1–200 valid chat IDs and a labels value up to 500 characters','INVALID_CHAT_LABELS');
  const data=await scopedPeriskopeRequest(req,'/chats/labels',{method:'PATCH',body:{chat_ids:chatIds,labels,replace}});
  await audit(req.ctx,'periskope.chat_labels_updated',{chatCount:chatIds.length});
  res.json({ok:true,...(data||{})});
}catch(e){next(e);}});
app.patch('/api/integrations/periskope/contacts/labels',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Contact label updates are disabled in the demo workspace','DEMO_ACTION_DISABLED');
  const contactIds=Array.isArray(req.body?.contact_ids)?[...new Set(req.body.contact_ids.map(x=>String(x).replace(/\D/g,'' )).filter(Boolean))]:[];
  const labels=String(req.body?.labels??'');
  if(!contactIds.length||contactIds.length>200||contactIds.some(x=>!/^[0-9]{8,15}$/.test(x))||labels.length>500)throw new HttpError(400,'Provide 1–200 valid contact numbers and a labels value up to 500 characters','INVALID_CONTACT_LABELS');
  const data=await scopedPeriskopeRequest(req,'/contacts/labels',{method:'PATCH',body:{contact_ids:contactIds,labels}});
  await audit(req.ctx,'periskope.contact_labels_updated',{contactCount:contactIds.length});
  res.json({ok:true,...(data||{})});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/groups/:chatId/settings',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Group settings are disabled in the demo workspace','DEMO_ACTION_DISABLED');
  const chatId=String(req.params.chatId||'');
  if(!chatId.endsWith('@g.us')||chatId.length>200)throw new HttpError(400,'A valid WhatsApp group ID is required','INVALID_GROUP_ID');
  const prefs=await col('periskopeGroupPreferences').findOne({tenantId:req.ctx.tenantId});
  const allowed=[...(prefs?.selectedChatIds||[]),...(prefs?.hiddenChatIds||[])];
  if(!allowed.includes(chatId))throw new HttpError(403,'Select or discover the group in Group Intelligence before changing its settings','GROUP_ACCESS_REQUIRED');
  const body={};for(const key of ['addMembersAdminsOnly','description','image','infoAdminsOnly','messagesAdminsOnly','name','ephemeral','joinApprovalAdminsOnly'])if(req.body?.[key]!==undefined)body[key]=req.body[key];
  if(!Object.keys(body).length)throw new HttpError(400,'Provide at least one group setting','EMPTY_GROUP_UPDATE');
  const data=await scopedPeriskopeRequest(req,'/chats/'+encodeURIComponent(chatId)+'/settings',{method:'POST',body});
  await audit(req.ctx,'periskope.group_settings_updated',{chatId,fields:Object.keys(body)});
  res.json(data);
}catch(e){next(e);}});
app.get('/api/integrations/periskope/knowledge-base',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({items:[],total:0,demo:true});
  const type=String(req.query.type||'');
  if(type&&!['faq','document'].includes(type))throw new HttpError(400,'Knowledge base type must be faq or document','INVALID_KB_TYPE');
  const data=await scopedPeriskopeRequest(req,'/knowledge-base',{query:{offset:Math.max(0,Number.parseInt(req.query.offset,10)||0),limit:Math.min(100,Math.max(1,Number.parseInt(req.query.limit,10)||100)),type:type||undefined}});
  res.json({items:data.data||data.items||[],total:Number(data.total??data.count??0),offset:Number(data.offset||0),limit:Number(data.limit||100)});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/knowledge-base/faqs',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Knowledge base changes are disabled in demo','DEMO_ACTION_DISABLED');
  const question=clean(req.body?.question),answer=clean(req.body?.answer);
  if(!question||question.length>1000||!answer||answer.length>10000)throw new HttpError(400,'Provide a question (up to 1,000 characters) and answer (up to 10,000 characters)','INVALID_FAQ');
  const data=await scopedPeriskopeRequest(req,'/knowledge-base/faq/create',{method:'POST',body:{question,answer,is_active:req.body?.is_active!==false}});
  await audit(req.ctx,'periskope.knowledge_faq_created',{question:question.slice(0,160)});
  res.status(201).json(data);
}catch(e){next(e);}});
app.patch('/api/integrations/periskope/knowledge-base/faqs/:contextId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Knowledge base changes are disabled in demo','DEMO_ACTION_DISABLED');
  const id=String(req.params.contextId||'');if(!/^[A-Za-z0-9_-]{1,180}$/.test(id))throw new HttpError(400,'FAQ ID is invalid','INVALID_FAQ_ID');
  const body={};if(req.body?.question!==undefined)body.question=clean(req.body.question);if(req.body?.answer!==undefined)body.answer=clean(req.body.answer);if(req.body?.is_active!==undefined)body.is_active=Boolean(req.body.is_active);
  if(!Object.keys(body).length)throw new HttpError(400,'Provide FAQ fields to update','EMPTY_FAQ_UPDATE');
  const data=await scopedPeriskopeRequest(req,'/knowledge-base/faq/'+encodeURIComponent(id),{method:'PATCH',body:[body]});
  await audit(req.ctx,'periskope.knowledge_faq_updated',{contextId:id,fields:Object.keys(body)});
  res.json(data);
}catch(e){next(e);}});
app.delete('/api/integrations/periskope/knowledge-base/faqs/:contextId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Knowledge base changes are disabled in demo','DEMO_ACTION_DISABLED');
  const id=String(req.params.contextId||'');if(!/^[A-Za-z0-9_-]{1,180}$/.test(id))throw new HttpError(400,'FAQ ID is invalid','INVALID_FAQ_ID');
  const data=await scopedPeriskopeRequest(req,'/knowledge-base/faq/'+encodeURIComponent(id),{method:'DELETE'});
  await audit(req.ctx,'periskope.knowledge_faq_deleted',{contextId:id});
  res.json({ok:true,...(data||{})});
}catch(e){next(e);}});
app.post('/api/integrations/periskope/knowledge-base/documents',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Knowledge base changes are disabled in demo','DEMO_ACTION_DISABLED');
  const rawUrl=String(req.body?.url||'').trim();
  let parsed;try{parsed=new URL(rawUrl);}catch{throw new HttpError(400,'Provide a valid public document URL','INVALID_DOCUMENT_URL');}
  if(parsed.protocol!=='https:')throw new HttpError(400,'Knowledge base document URLs must use HTTPS','INVALID_DOCUMENT_URL');
  const data=await scopedPeriskopeRequest(req,'/knowledge-base/document/create',{method:'POST',body:{document:{url:parsed.toString()}}});
  await audit(req.ctx,'periskope.knowledge_document_created',{fileName:data.file_name||parsed.hostname});
  res.status(201).json(data);
}catch(e){next(e);}});
app.delete('/api/integrations/periskope/knowledge-base/documents/:documentId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Knowledge base changes are disabled in demo','DEMO_ACTION_DISABLED');
  const id=String(req.params.documentId||'');if(!/^[A-Za-z0-9_-]{1,180}$/.test(id))throw new HttpError(400,'Document ID is invalid','INVALID_DOCUMENT_ID');
  const data=await scopedPeriskopeRequest(req,'/knowledge-base/document/'+encodeURIComponent(id),{method:'DELETE'});
  await audit(req.ctx,'periskope.knowledge_document_deleted',{documentId:id});
  res.json({ok:true,...(data||{})});
}catch(e){next(e);}});
app.get('/api/integrations/periskope/team',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({members:[],demo:true});
  throw new HttpError(501,'Periskope member list is not available in the documented API. Invite and access changes are supported.','MEMBER_LIST_UNAVAILABLE');
}catch(e){next(e);}});
app.post('/api/integrations/periskope/team/invite',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Team invitations are disabled in demo','DEMO_ACTION_DISABLED');
  const emails=Array.isArray(req.body?.emails)?[...new Set(req.body.emails.map(x=>String(x).trim().toLowerCase()).filter(Boolean))]:[];
  if(!emails.length||emails.length>50||emails.some(x=>!validEmail(x)))throw new HttpError(400,'Provide 1–50 valid team email addresses','INVALID_INVITE');
  const role=String(req.body?.role||'member');
  if(!['admin','member'].includes(role))throw new HttpError(400,'Periskope role must be admin or member','INVALID_PERISKOPE_ROLE');
  if(role==='admin'&&!['owner','admin'].includes(req.ctx.role))throw new HttpError(403,'Only an owner or Admin can invite Periskope Admins','ROLE_FORBIDDEN');
  const body={emails,role};
  if(req.body?.labels!==undefined)body.labels=req.body.labels;
  if(req.body?.orgPhones!==undefined)body.orgPhones=req.body.orgPhones;
  const data=await scopedPeriskopeRequest(req,'/members/invite',{method:'POST',body});
  await audit(req.ctx,'periskope.team_members_invited',{count:emails.length,role});
  res.status(201).json(data);
}catch(e){next(e);}});
app.patch('/api/integrations/periskope/team/access',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Team access changes are disabled in demo','DEMO_ACTION_DISABLED');
  const emails=Array.isArray(req.body?.emails)?[...new Set(req.body.emails.map(x=>String(x).trim().toLowerCase()).filter(Boolean))]:[];
  if(!emails.length||emails.length>50||emails.some(x=>!validEmail(x)))throw new HttpError(400,'Provide 1–50 valid team email addresses','INVALID_MEMBER_ACCESS');
  const body={emails};if(req.body?.labels!==undefined)body.labels=req.body.labels;if(req.body?.orgPhones!==undefined)body.orgPhones=req.body.orgPhones;
  if(Object.keys(body).length===1)throw new HttpError(400,'Provide labels and/or orgPhones to update','EMPTY_MEMBER_ACCESS');
  const data=await scopedPeriskopeRequest(req,'/members/access',{method:'PATCH',body});
  await audit(req.ctx,'periskope.team_member_access_updated',{count:emails.length,fields:Object.keys(body).filter(k=>k!=='emails')});
  res.json(data);
}catch(e){next(e);}});
app.delete('/api/integrations/periskope/team/:email',auth,requireRole('owner','admin'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Team changes are disabled in demo','DEMO_ACTION_DISABLED');
  const email=String(req.params.email||'').toLowerCase();if(!validEmail(email))throw new HttpError(400,'Member email is invalid','INVALID_MEMBER_EMAIL');
  if(email===req.user.email)throw new HttpError(400,'You cannot remove your own Periskope account here','SELF_REMOVAL_BLOCKED');
  const data=await scopedPeriskopeRequest(req,'/members/'+encodeURIComponent(email),{method:'DELETE'});
  await audit(req.ctx,'periskope.team_member_removed',{email});
  res.json({ok:true,...(data||{})});
}catch(e){next(e);}});
app.get('/api/integrations/periskope/queue/health',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({health:null,demo:true});
  const data=await scopedPeriskopeRequest(req,'/message/queues/health');
  res.json(data);
}catch(e){next(e);}});
app.post('/api/integrations/periskope/queue/jobs',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({jobs:[],demo:true});
  const body={};if(req.body?.queue_id)body.queue_id=String(req.body.queue_id);if(req.body?.broadcast_id)body.broadcast_id=String(req.body.broadcast_id);
  if(Object.keys(body).length!==1)throw new HttpError(400,'Provide either a queue ID or a broadcast ID','INVALID_QUEUE_LOOKUP');
  const data=await scopedPeriskopeRequest(req,'/message/queues',{method:'POST',body});
  res.json({jobs:Array.isArray(data)?data:(data.jobs||data.data||[]),raw:data});
}catch(e){next(e);}});
app.get('/api/integrations/periskope/chats/:chatId',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Chat settings are unavailable in demo','DEMO_ACTION_DISABLED');
  const chatId=String(req.params.chatId||'');if(!chatId||chatId.length>200)throw new HttpError(400,'Chat ID is invalid','INVALID_CHAT_ID');
  const data=await scopedPeriskopeRequest(req,'/chats/'+encodeURIComponent(chatId));
  res.json(data.chat||data.data?.chat||data);
}catch(e){next(e);}});
app.patch('/api/integrations/periskope/chats/:chatId/ai',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'AI controls are unavailable in demo','DEMO_ACTION_DISABLED');
  if(!['owner','admin','manager'].includes(req.ctx.role))throw new HttpError(403,'Manager permission is required to change Periskope AI settings','ROLE_FORBIDDEN');
  const chatId=String(req.params.chatId||'');
  if(!chatId||chatId.length>200)throw new HttpError(400,'Chat ID is invalid','INVALID_CHAT_ID');
  const body={};
  if(req.body?.is_agent_allowed!==undefined||req.body?.ai_reply!==undefined)body.is_agent_allowed=Boolean(req.body.is_agent_allowed??req.body.ai_reply);
  if(req.body?.is_flagging_allowed!==undefined||req.body?.ai_flagging!==undefined)body.is_flagging_allowed=Boolean(req.body.is_flagging_allowed??req.body.ai_flagging);
  if(!Object.keys(body).length)throw new HttpError(400,'Provide is_agent_allowed and/or is_flagging_allowed','INVALID_AI_SETTINGS');
  const data=await scopedPeriskopeRequest(req,'/chats/'+encodeURIComponent(chatId)+'/ai',{method:'PATCH',body});
  await audit(req.ctx,'periskope.chat_ai_updated',{chatId,settings:Object.keys(body)});
  res.json(data);
}catch(e){next(e);}});
app.post('/api/integrations/periskope/chats/:chatId/send',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Message sending is disabled in demo','DEMO_ACTION_DISABLED');
  const chatId=String(req.params.chatId||'');if(!chatId||chatId.length>200)throw new HttpError(400,'Chat ID is invalid','INVALID_CHAT_ID');
  const isGroup=chatId.endsWith('@g.us');
  const payload={chat_id:chatId};
  const message=String(req.body?.message||'');
  if(message.length>4000)throw new HttpError(400,'Message text cannot exceed 4,000 characters','INVALID_MESSAGE');
  if(message.trim())payload.message=message.trim();
  if(req.body?.media&&typeof req.body.media==='object'){
    const m=req.body.media,url=String(m.url||'').trim(),filename=String(m.filename||'').trim(),mimetype=String(m.mimetype||'').trim(),type=String(m.type||'');
    let parsed;try{parsed=new URL(url);}catch{throw new HttpError(400,'Media must use a public HTTPS URL','INVALID_MEDIA');}
    if(parsed.protocol!=='https:'||!filename||!mimetype||!['document','image','video','audio'].includes(type))throw new HttpError(400,'Media requires a valid HTTPS URL, filename, MIME type and supported media type','INVALID_MEDIA');
    payload.media={type,url:parsed.toString(),filename,mimetype};
  }
  if(req.body?.poll&&typeof req.body.poll==='object'){
    const pollName=clean(req.body.poll.pollName),pollOptions=Array.isArray(req.body.poll.pollOptions)?req.body.poll.pollOptions.map(x=>clean(x)).filter(Boolean):[];
    if(!pollName||pollOptions.length<2||pollOptions.length>12)throw new HttpError(400,'A poll requires a question and 2–12 options','INVALID_POLL');
    payload.poll={pollName,pollOptions,allowMultipleAnswers:Boolean(req.body.poll.allowMultipleAnswers)};
  }
  if(!payload.message&&!payload.media&&!payload.poll)throw new HttpError(400,'Add message text, media or a poll','EMPTY_MESSAGE');
  if(req.body?.reply_to)payload.reply_to=String(req.body.reply_to).slice(0,220);
  if(req.body?.options&&typeof req.body.options==='object')payload.options={hide_url_preview:Boolean(req.body.options.hide_url_preview)};
  if(isGroup&&!['owner','admin','manager'].includes(req.ctx.role))throw new HttpError(403,'Only Managers can send group messages','ROLE_FORBIDDEN');
  if(isGroup){
    const prefs=await col('periskopeGroupPreferences').findOne({tenantId:req.ctx.tenantId});
    if(![...(prefs?.selectedChatIds||[]),...(prefs?.hiddenChatIds||[])].includes(chatId))throw new HttpError(403,'Group must be discovered and selected before sending','GROUP_ACCESS_REQUIRED');
  }else{
    const match=await col('conversations').findOne(scopedStoreFilter(req.ctx,{$or:[{providerChatId:chatId},{phone:chatId.replace(/@c\.us$/,'')},{phone:chatId.replace(/\D/g,'')}]}));
    if(!match)throw new HttpError(404,'Conversation not found in your assigned workspace','CONVERSATION_NOT_FOUND');
  }
  const data=await scopedPeriskopeRequest(req,'/message/send',{method:'POST',body:payload});
  await audit(req.ctx,'periskope.message_send_queued',{chatId,hasMedia:Boolean(payload.media),hasPoll:Boolean(payload.poll)});
  res.status(202).json(data);
}catch(e){next(e);}});
app.post('/api/integrations/periskope/groups',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Group creation is disabled in demo','DEMO_ACTION_DISABLED');
  const groupName=clean(req.body?.group_name),participants=Array.isArray(req.body?.participants)?[...new Set(req.body.participants.map(x=>String(x).replace(/\D/g,'')).filter(Boolean))]:[];
  if(!groupName||participants.length<2||participants.length>256||participants.some(x=>!/^[0-9]{8,15}$/.test(x)))throw new HttpError(400,'Provide a group name and 2–256 international participant numbers','INVALID_GROUP');
  const options={};for(const key of ['addMembersAdminsOnly','description','image','infoAdminsOnly','messagesAdminsOnly','force_add_participants'])if(req.body?.options?.[key]!==undefined)options[key]=req.body.options[key];
  const data=await scopedPeriskopeRequest(req,'/chats/create',{method:'POST',body:{group_name:groupName,participants,options}});
  await audit(req.ctx,'periskope.group_created',{groupName,participantCount:participants.length});
  res.status(201).json(data);
}catch(e){next(e);}});
app.post('/api/integrations/periskope/groups/:chatId/members/:action',auth,requireRole('owner','admin','manager'),async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)throw new HttpError(403,'Group member changes are disabled in demo','DEMO_ACTION_DISABLED');
  const chatId=String(req.params.chatId||''),action=String(req.params.action||'');
  if(!chatId.endsWith('@g.us')||chatId.length>200)throw new HttpError(400,'A valid group ID is required','INVALID_GROUP_ID');
  const prefs=await col('periskopeGroupPreferences').findOne({tenantId:req.ctx.tenantId});
  if(![...(prefs?.selectedChatIds||[]),...(prefs?.hiddenChatIds||[])].includes(chatId))throw new HttpError(403,'Group must be selected or discovered before management','GROUP_ACCESS_REQUIRED');
  const endpoint={add:'add',promote:'promote',demote:'demote',remove:'remove',leave:'leave',invite:'invite'}[action];
  if(!endpoint)throw new HttpError(400,'Unsupported group action','INVALID_GROUP_ACTION');
  let body={};
  if(action!=='leave'&&action!=='invite'){
    const participants=Array.isArray(req.body?.participants)?[...new Set(req.body.participants.map(x=>String(x).replace(/\D/g,'')).filter(Boolean))]:[];
    if(!participants.length||participants.length>100||participants.some(x=>!/^[0-9]{8,15}$/.test(x)))throw new HttpError(400,'Provide 1–100 international participant numbers','INVALID_GROUP_PARTICIPANTS');
    body={participants};if(action==='add')body.force_add_participants=Boolean(req.body?.force_add_participants);
  }
  const data=await scopedPeriskopeRequest(req,'/chats/'+encodeURIComponent(chatId)+'/'+endpoint,{method:'POST',body});
  await audit(req.ctx,'periskope.group_members_'+action,{chatId,participantCount:body.participants?.length||0});
  res.json(data);
}catch(e){next(e);}});
app.get('/api/integrations/periskope/groups',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo){const prefs=await col('periskopeGroupPreferences').findOne({tenantId:PREVIEW_DEMO_TENANT_ID});return res.json({connected:false,demo:true,count:previewDemoGroups.length,groups:previewDemoGroups,selectedChatIds:prefs?.selectedChatIds||previewDemoGroups.map(x=>x.chatId),hiddenChatIds:prefs?.hiddenChatIds||[]});}
  if(!process.env.PERISKOPE_API_KEY||!process.env.PERISKOPE_PHONE)throw new HttpError(503,'WhatsApp messaging is not configured','PERISKOPE_NOT_CONFIGURED');
  const url=new URL('https://api.periskope.app/v1/chats');
  url.searchParams.set('chat_type','group');url.searchParams.set('limit','2000');url.searchParams.set('sort_by','latest_message_timestamp');url.searchParams.set('sort_order','desc');
  const response=await fetch(url,{headers:{Authorization:'Bearer '+String(process.env.PERISKOPE_API_KEY),'x-phone':String(process.env.PERISKOPE_PHONE).replace(/\D/g,''),Accept:'application/json'},signal:AbortSignal.timeout(12000)});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new HttpError(502,'The connected WhatsApp account could not list groups. Please retry.','WHATSAPP_GROUPS_FAILED');
  const source=Array.isArray(payload)?payload:(payload.chats||payload.data?.chats||payload.data||payload.results||[]);
  const groups=source.filter(x=>String(x.chat_id||x.id||'').endsWith('@g.us')).map(x=>({chatId:String(x.chat_id||x.id),name:String(x.chat_name||x.name||x.title||'Unnamed WhatsApp group'),latestMessage:String(x.latest_message?.body||x.latest_message?.text||x.latest_message||''),latestMessageAt:x.latest_message?.timestamp||x.latest_message_timestamp||null,memberCount:x.member_count??null}));
  const prefs=await col('periskopeGroupPreferences').findOne({tenantId:req.ctx.tenantId});
  res.json({connected:true,count:groups.length,groups,selectedChatIds:prefs?.selectedChatIds||[],hiddenChatIds:prefs?.hiddenChatIds||[]});
}catch(e){next(e);}});
app.put('/api/integrations/periskope/groups/selection',auth,requireRole('owner','admin'),async(req,res,next)=>{try{
  const validIds=ids=>Array.isArray(ids)&&ids.length<=500&&ids.every(x=>typeof x==='string'&&x.endsWith('@g.us')&&x.length<=200);
  if(!validIds(req.body?.selectedChatIds)||!validIds(req.body?.hiddenChatIds))throw new HttpError(400,'Provide valid active and hidden WhatsApp group ID lists','INVALID_GROUP_SELECTION');
  const hiddenChatIds=[...new Set(req.body.hiddenChatIds)];
  const selectedChatIds=[...new Set(req.body.selectedChatIds)].filter(id=>!hiddenChatIds.includes(id));
  await col('periskopeGroupPreferences').updateOne({tenantId:req.ctx.tenantId},{$set:{tenantId:req.ctx.tenantId,selectedChatIds,hiddenChatIds,updatedAt:new Date(),updatedBy:req.ctx.userId}},{upsert:true});
  await audit(req.ctx,'periskope.groups_selection_updated',{selectedCount:selectedChatIds.length,hiddenCount:hiddenChatIds.length});
  res.json({ok:true,selectedChatIds,hiddenChatIds});
}catch(e){next(e);}});
app.get('/api/inbox/flagged',auth,async(req,res,next)=>{try{
  if(req.ctx.isPreviewDemo)return res.json({messages:[],count:0,demo:true});
  const filter={tenantId:req.ctx.tenantId,isFlagged:true,isDeleted:{$ne:true}};
  if(['operator','executive'].includes(req.ctx.role)){
    if(!req.ctx.storeId)throw new HttpError(403,'A store assignment is required','INBOX_STORE_REQUIRED');
    filter.storeId=req.ctx.storeId;
  }
  const limit=Math.min(200,Math.max(1,Number.parseInt(req.query.limit,10)||100));
  const rows=await col('messages').find(filter).sort({flagUpdatedAt:-1,createdAt:-1}).limit(limit).toArray();
  const ids=[...new Set(rows.map(x=>String(x.conversationId||'')).filter(x=>ObjectId.isValid(x)))].map(x=>new ObjectId(x));
  const conversations=ids.length?await col('conversations').find({tenantId:req.ctx.tenantId,_id:{$in:ids}}).toArray():[];
  const byId=new Map(conversations.map(x=>[String(x._id),x]));
  res.json({messages:rows.map(({_id,tenantId,rawPayload,...m})=>{
    const c=byId.get(String(m.conversationId));
    return {...m,id:String(_id),customerName:c?.customerName||c?.phone||'Customer',phone:c?.phone||'',conversationStatus:c?.status||'open'};
  }),count:rows.length});
}catch(e){next(e);}});
app.get('/api/inbox/conversations',auth,async(req,res,next)=>{try{if(req.ctx.isPreviewDemo)return res.json({conversations:previewDemoConversations});const filter=scopedStoreFilter(req.ctx,{status:'open'});const rows=await col('conversations').find(filter).sort({lastMessageAt:-1}).limit(100).toArray();res.json({conversations:rows.map(({_id,tenantId,...x})=>({...x,id:String(_id)}))});}catch(e){next(e);}});
app.get('/api/inbox/conversations/:id/messages',auth,async(req,res,next)=>{
  try {
    if(req.ctx.isPreviewDemo){
      const conversation=previewDemoConversations.find(x=>x.id===req.params.id);
      if(!conversation)throw new HttpError(404,'Demo conversation not found','CONVERSATION_NOT_FOUND');
      const replies=await col('messages').find({tenantId:PREVIEW_DEMO_TENANT_ID,conversationId:conversation.id}).sort({createdAt:1}).limit(100).toArray();
      const seeded=previewDemoMessageSeeds[conversation.id]||[];
      const messages=[...seeded,...replies.map(({_id,tenantId,...m})=>({...m,id:String(_id)}))];
      const sinceMs=Number(req.query.since||0);
      return res.json({messages:sinceMs?messages.filter(m=>new Date(m.createdAt).getTime()>=sinceMs-2000):messages,serverTime:Date.now()});
    }
    if(!ObjectId.isValid(req.params.id)) throw new HttpError(400,'Conversation id is invalid','INVALID_CONVERSATION');
    const filter=scopedStoreFilter(req.ctx,{_id:new ObjectId(req.params.id)});
    const conv=await col('conversations').findOne(filter);
    if(!conv) throw new HttpError(404,'Conversation not found','CONVERSATION_NOT_FOUND');
    const baseFilter=scopedStoreFilter(req.ctx,{conversationId:String(conv._id)});
    const hasSince=typeof req.query.since==='string' && /^\d{1,16}$/.test(req.query.since);
    if(hasSince) {
      // Small overlap avoids losing messages that share a millisecond timestamp.
      const sinceMs=Math.max(0,Number(req.query.since)-2000);
      baseFilter.createdAt={$gte:new Date(sinceMs)};
    } else {
      await col('conversations').updateOne({_id:conv._id,tenantId:req.ctx.tenantId},{$set:{unreadCount:0}});
    }
    const messages=await col('messages').find(baseFilter).sort({createdAt:1}).limit(hasSince?100:300).toArray();
    res.json({messages:messages.map(({_id,tenantId,rawPayload,...m})=>({...m,id:String(_id)})),serverTime:Date.now()});
  } catch(e) { next(e); }
});
app.post('/api/inbox/conversations/:id/reply',auth,async(req,res,next)=>{try{const text=clean(req.body?.message);if(!text||text.length>4000)throw new HttpError(400,'Enter a message up to 4,000 characters','INVALID_MESSAGE');if(req.ctx.isPreviewDemo){const conv=previewDemoConversations.find(x=>x.id===req.params.id);if(!conv)throw new HttpError(404,'Demo conversation not found','CONVERSATION_NOT_FOUND');const now=new Date();await col('messages').insertOne({tenantId:PREVIEW_DEMO_TENANT_ID,storeId:conv.storeId,conversationId:conv.id,direction:'outbound',type:'text',text,deliveryStatus:'demo-only',createdAt:now,createdBy:PREVIEW_DEMO_USER_ID});conv.lastMessageAt=now.toISOString();conv.lastMessagePreview=text.slice(0,180);return res.status(201).json({ok:true,status:'demo-only',message:'Saved in demo only; nothing was sent to WhatsApp.'});}const conv=await col('conversations').findOne(scopedStoreFilter(req.ctx,{_id:new ObjectId(req.params.id)}));if(!conv)throw new HttpError(404,'Conversation not found','CONVERSATION_NOT_FOUND');if(!process.env.PERISKOPE_API_KEY||!process.env.PERISKOPE_PHONE)throw new HttpError(503,'WhatsApp messaging is not configured','WHATSAPP_NOT_CONFIGURED');const key='toc-'+new ObjectId().toString();const response=await fetch('https://api.periskope.app/v1/message/send',{method:'POST',headers:{Authorization:'Bearer '+String(process.env.PERISKOPE_API_KEY),'x-phone':String(process.env.PERISKOPE_PHONE).replace(/\D/g,''),'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({chat_id:conv.providerChatId||conv.phone+'@c.us',message:text})});const result=await response.json().catch(()=>({}));if(!response.ok||result.error)throw new HttpError(502,'WhatsApp could not queue this message. Please retry.','WHATSAPP_SEND_FAILED');const now=new Date();await col('messages').insertOne({tenantId:req.ctx.tenantId,storeId:conv.storeId,conversationId:String(conv._id),provider:'periskope',externalMessageId:String(result.unique_id||key),direction:'outbound',type:'text',text,deliveryStatus:result.status||'queued',createdAt:now,createdBy:req.ctx.userId});await col('conversations').updateOne({_id:conv._id,tenantId:req.ctx.tenantId},{$set:{lastMessageAt:now,lastMessagePreview:text.slice(0,180),updatedAt:now}});await audit(req.ctx,'whatsapp.message_sent',{conversationId:String(conv._id)});res.status(201).json({ok:true,status:result.status||'queued'});}catch(e){next(e);}});

app.get('/api/audit',auth,requireRole('owner','admin'),async(req,res,next)=>{try{const logs=await col('auditLogs').find(tenantFilter(req.ctx)).sort({createdAt:-1}).limit(100).toArray();res.json({logs:logs.map(({_id,...x})=>x)});}catch(e){next(e);}});
app.use(express.static(path.join(root,'public'),{etag:true,maxAge:'5m',setHeaders(res,p){if(p.endsWith('.html'))res.setHeader('Cache-Control','no-store');}}));
app.get('*',(req,res,next)=>req.path.startsWith('/api/')?next(new HttpError(404,'API route not found','NOT_FOUND')):res.sendFile(path.join(root,'public','index.html')));
app.use((err,_req,res,_next)=>{const status=Number(err.status||500);if(status>=500)console.error('Platform request error:',String(err.message||err).slice(0,200));res.status(status).json({error:status>=500&&!err.status?'Unexpected server error':err.message,code:err.code||'INTERNAL_ERROR'});});
export default app;
