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
function sessionCookie(res,token) { res.cookie(COOKIE,token,{httpOnly:true,secure:true,sameSite:'lax',maxAge:SESSION_SECONDS*1000,path:'/'}); }

app.disable('x-powered-by');
app.set('trust proxy',1);
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'","'unsafe-inline'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'",'data:'],connectSrc:["'self'"],objectSrc:["'none'"],baseUri:["'self'"],frameAncestors:["'none'"],formAction:["'self'"]}}}));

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
    const event=String(envelope.event_type||'');
    const d=envelope.data||{};
    deliveryId=String(d.message_id||d.id?._serialized||d.unique_id||d.message_id||crypto.createHash('sha256').update(raw).digest('hex'));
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
    if(event==='message.created' && phone && !chatId.endsWith('@g.us')) {
      const store=await col('stores').findOne({tenantId:tenant._id,status:'active',code:'MAIN'});
      if(!store) throw new Error('Default store is not configured');
      const now=new Date(),externalId=String(d.message_id||d.id?._serialized||d.unique_id||deliveryId);
      const update=await col('conversations').findOneAndUpdate(
        {tenantId:tenant._id,storeId:store._id,providerChatId:chatId||phone},
        {$set:{lastMessageAt:d.timestamp?new Date(d.timestamp):now,lastMessagePreview:body.slice(0,180)||('['+String(d.message_type||'message')+']'),updatedAt:now,status:'open'},$setOnInsert:{tenantId:tenant._id,storeId:store._id,providerChatId:chatId||phone,phone,customerName:phone,channel:'whatsapp',createdAt:now},$inc:{unreadCount:fromMe?0:1}},
        {upsert:true,returnDocument:'after'}
      );
      const conv=update.value||update;
      await col('messages').updateOne({tenantId:tenant._id,provider:'periskope',externalMessageId:externalId},{$setOnInsert:{tenantId:tenant._id,storeId:store._id,conversationId:String(conv._id),provider:'periskope',externalMessageId:externalId,direction:fromMe?'outbound':'inbound',type:String(d.message_type||'text'),text:body,deliveryStatus:String(d.ack||''),media:d.media||null,createdAt:d.timestamp?new Date(d.timestamp):now}}, {upsert:true});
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

app.get('/api/health',async(_req,res)=>{try{await connect();res.json({ok:true,database:'connected',authConfigured:jwtConfigured,app:'toc-platform'});}catch(e){res.status(503).json({ok:false,code:e.code||'DATABASE_UNAVAILABLE'});}});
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
    const token=jwt.sign({tenantId:tenant._id,sv:Number(user.sessionVersion||0)},process.env.JWT_SECRET,{subject:String(user._id),expiresIn:2*60*60,issuer:'toc-studios',audience:'toc-platform',algorithm:'HS256'});
    res.cookie(COOKIE,token,{httpOnly:true,secure:true,sameSite:'lax',maxAge:2*60*60*1000,path:'/'});
    await audit({tenantId:tenant._id,userId:String(user._id)},'auth.temporary_owner_access');
    res.json({user:publicUser(user,{...membership,tenantName:tenant.name}),temporaryAccess:true,expiresIn:7200});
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
    const token=jwt.sign({tenantId:tenant._id,sv:Number(user.sessionVersion || 0)},process.env.JWT_SECRET,{subject:String(user._id),expiresIn:SESSION_SECONDS,issuer:'toc-studios',audience:'toc-platform',algorithm:'HS256'});
    sessionCookie(res,token);
    await audit({tenantId:tenant._id,userId:String(user._id)},'auth.login');
    res.json({user:publicUser(user,{...membership,tenantName:tenant.name})});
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
app.get('/api/stores',auth,async(req,res,next)=>{try{const filter=tenantFilter(req.ctx,{status:'active'});if(req.ctx.role==='operator')filter._id=req.ctx.storeId;const stores=await col('stores').find(filter).sort({name:1}).toArray();res.json({stores:stores.map(s=>({id:s._id,name:s.name,code:s.code,status:s.status}))});}catch(e){next(e);}});
app.post('/api/stores',auth,requireRole('owner','admin'),async(req,res,next)=>{try{const name=clean(req.body?.name).slice(0,100),code=clean(req.body?.code).toUpperCase();if(!name||!/^[A-Z0-9_-]{2,24}$/.test(code))throw new HttpError(400,'Valid store name and 2–24 character code required','INVALID_STORE');const store={_id:new ObjectId().toString(),tenantId:req.ctx.tenantId,name,code,status:'active',createdAt:new Date()};await col('stores').insertOne(store);await audit(req.ctx,'store.created',{storeId:store._id,code});res.status(201).json({store:{id:store._id,name,code,status:'active'}});}catch(e){if(e.code===11000)return next(new HttpError(409,'Store code already exists in this workspace','STORE_CODE_EXISTS'));next(e);}});
app.get('/api/records',auth,async(req,res,next)=>{try{const type=clean(req.query.type);if(!['product','order','customer','stock-movement'].includes(type))throw new HttpError(400,'Unsupported record type','INVALID_RECORD_TYPE');const filter=scopedStoreFilter(req.ctx,{type,...(req.query.storeId?{storeId:String(req.query.storeId)}:{})});const rows=await col('records').find(filter).sort({updatedAt:-1}).limit(500).toArray();res.json({records:rows.map(({_id,tenantId,...r})=>({...r,id:String(_id)}))});}catch(e){next(e);}});
app.post('/api/records',auth,async(req,res,next)=>{try{const type=clean(req.body?.type),data=req.body?.data||{},storeId=clean(req.body?.storeId);if(!['product','order','customer','stock-movement'].includes(type)||!data||typeof data!=='object'||Array.isArray(data))throw new HttpError(400,'Invalid record','INVALID_RECORD');const store=await col('stores').findOne(tenantFilter(req.ctx,{_id:storeId,status:'active'}));if(!store)throw new HttpError(404,'Store not found in this workspace','STORE_NOT_FOUND');if(req.ctx.role==='operator'&&req.ctx.storeId!==storeId)throw new HttpError(403,'Access to this store is not allowed','STORE_FORBIDDEN');if(JSON.stringify(data).length>12000)throw new HttpError(413,'Record too large','RECORD_TOO_LARGE');const record={_id:new ObjectId(),tenantId:req.ctx.tenantId,storeId,type,data,createdBy:req.ctx.userId,createdAt:new Date(),updatedAt:new Date()};await col('records').insertOne(record);await audit(req.ctx,type+'.created',{recordId:String(record._id),storeId});res.status(201).json({record:{id:String(record._id),type,storeId,data,createdAt:record.createdAt}});}catch(e){next(e);}});
app.get('/api/summary',auth,async(req,res,next)=>{try{const base=scopedStoreFilter(req.ctx,{});const [products,orders,customers,movements,stores]=await Promise.all([col('records').countDocuments({...base,type:'product'}),col('records').countDocuments({...base,type:'order'}),col('records').countDocuments({...base,type:'customer'}),col('records').countDocuments({...base,type:'stock-movement'}),col('stores').countDocuments(tenantFilter(req.ctx,{status:'active'}))]);res.json({products,orders,customers,stockMovements:movements,stores});}catch(e){next(e);}});

app.get('/api/integrations/periskope/groups',auth,async(req,res,next)=>{try{
  if(!process.env.PERISKOPE_API_KEY||!process.env.PERISKOPE_PHONE)throw new HttpError(503,'Periskope API key or connected phone is not configured','PERISKOPE_NOT_CONFIGURED');
  const url=new URL('https://api.periskope.app/v1/chats');
  url.searchParams.set('chat_type','group');url.searchParams.set('limit','2000');url.searchParams.set('sort_by','latest_message_timestamp');url.searchParams.set('sort_order','desc');
  const response=await fetch(url,{headers:{Authorization:'Bearer '+String(process.env.PERISKOPE_API_KEY),'x-phone':String(process.env.PERISKOPE_PHONE).replace(/\D/g,''),Accept:'application/json'},signal:AbortSignal.timeout(12000)});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new HttpError(502,payload.error||'Periskope could not list groups','PERISKOPE_GROUPS_FAILED');
  const source=Array.isArray(payload)?payload:(payload.chats||payload.data?.chats||payload.data||payload.results||[]);
  const groups=source.filter(x=>String(x.chat_id||x.id||'').endsWith('@g.us')).map(x=>({chatId:String(x.chat_id||x.id),name:String(x.chat_name||x.name||x.title||'Unnamed WhatsApp group'),latestMessage:String(x.latest_message?.body||x.latest_message?.text||x.latest_message||''),latestMessageAt:x.latest_message?.timestamp||x.latest_message_timestamp||null,memberCount:x.member_count??null}));
  const prefs=await col('periskopeGroupPreferences').findOne({tenantId:req.ctx.tenantId});
  res.json({connected:true,count:groups.length,groups,selectedChatIds:prefs?.selectedChatIds||[],hiddenChatIds:prefs?.hiddenChatIds||[]});
}catch(e){next(e);}});
app.put('/api/integrations/periskope/groups/selection',auth,requireRole('owner','admin'),async(req,res,next)=>{try{
  const ids=req.body?.selectedChatIds;
  if(!Array.isArray(ids)||ids.length>500||ids.some(x=>typeof x!=='string'||!x.endsWith('@g.us')||x.length>200))throw new HttpError(400,'Provide a valid list of WhatsApp group IDs','INVALID_GROUP_SELECTION');
  const selectedChatIds=[...new Set(ids)];
  await col('periskopeGroupPreferences').updateOne({tenantId:req.ctx.tenantId},{$set:{tenantId:req.ctx.tenantId,selectedChatIds,updatedAt:new Date(),updatedBy:req.ctx.userId}},{upsert:true});
  await audit(req.ctx,'periskope.groups_selection_updated',{selectedCount:selectedChatIds.length});
  res.json({ok:true,selectedChatIds});
}catch(e){next(e);}});
app.get('/api/inbox/conversations',auth,async(req,res,next)=>{try{const filter=scopedStoreFilter(req.ctx,{status:'open'});const rows=await col('conversations').find(filter).sort({lastMessageAt:-1}).limit(100).toArray();res.json({conversations:rows.map(({_id,tenantId,...x})=>({...x,id:String(_id)}))});}catch(e){next(e);}});
app.get('/api/inbox/conversations/:id/messages',auth,async(req,res,next)=>{try{const filter=scopedStoreFilter(req.ctx,{_id:new ObjectId(req.params.id)});const conv=await col('conversations').findOne(filter);if(!conv)throw new HttpError(404,'Conversation not found','CONVERSATION_NOT_FOUND');const messages=await col('messages').find(scopedStoreFilter(req.ctx,{conversationId:String(conv._id)})).sort({createdAt:1}).limit(300).toArray();await col('conversations').updateOne({_id:conv._id,tenantId:req.ctx.tenantId},{$set:{unreadCount:0}});res.json({messages:messages.map(({_id,tenantId,rawPayload,...m})=>({...m,id:String(_id)}))});}catch(e){next(e);}});
app.post('/api/inbox/conversations/:id/reply',auth,async(req,res,next)=>{try{const text=clean(req.body?.message);if(!text||text.length>4000)throw new HttpError(400,'Enter a message up to 4,000 characters','INVALID_MESSAGE');const conv=await col('conversations').findOne(scopedStoreFilter(req.ctx,{_id:new ObjectId(req.params.id)}));if(!conv)throw new HttpError(404,'Conversation not found','CONVERSATION_NOT_FOUND');if(!process.env.PERISKOPE_API_KEY||!process.env.PERISKOPE_PHONE)throw new HttpError(503,'Periskope API key or sending phone is not configured','WHATSAPP_NOT_CONFIGURED');const key='toc-'+new ObjectId().toString();const response=await fetch('https://api.periskope.app/v1/message/send',{method:'POST',headers:{Authorization:'Bearer '+String(process.env.PERISKOPE_API_KEY),'x-phone':String(process.env.PERISKOPE_PHONE).replace(/\D/g,''),'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({chat_id:conv.providerChatId||conv.phone+'@c.us',message:text})});const result=await response.json().catch(()=>({}));if(!response.ok||result.error)throw new HttpError(502,result.error||'Periskope could not queue this message','WHATSAPP_SEND_FAILED');const now=new Date();await col('messages').insertOne({tenantId:req.ctx.tenantId,storeId:conv.storeId,conversationId:String(conv._id),provider:'periskope',externalMessageId:String(result.unique_id||key),direction:'outbound',type:'text',text,deliveryStatus:result.status||'queued',createdAt:now,createdBy:req.ctx.userId});await col('conversations').updateOne({_id:conv._id,tenantId:req.ctx.tenantId},{$set:{lastMessageAt:now,lastMessagePreview:text.slice(0,180),updatedAt:now}});await audit(req.ctx,'whatsapp.message_sent',{conversationId:String(conv._id)});res.status(201).json({ok:true,status:result.status||'queued'});}catch(e){next(e);}});

app.get('/api/audit',auth,requireRole('owner','admin'),async(req,res,next)=>{try{const logs=await col('auditLogs').find(tenantFilter(req.ctx)).sort({createdAt:-1}).limit(100).toArray();res.json({logs:logs.map(({_id,...x})=>x)});}catch(e){next(e);}});
app.use(express.static(path.join(root,'public'),{etag:true,maxAge:'5m',setHeaders(res,p){if(p.endsWith('.html'))res.setHeader('Cache-Control','no-store');}}));
app.get('*',(req,res,next)=>req.path.startsWith('/api/')?next(new HttpError(404,'API route not found','NOT_FOUND')):res.sendFile(path.join(root,'public','index.html')));
app.use((err,_req,res,_next)=>{const status=Number(err.status||500);if(status>=500)console.error('Platform request error:',String(err.message||err).slice(0,200));res.status(status).json({error:status>=500&&!err.status?'Unexpected server error':err.message,code:err.code||'INTERNAL_ERROR'});});
export default app;
