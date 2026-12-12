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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4173);
const DB_NAME = process.env.MONGODB_DB?.trim() || 'brightday_florals';
const COOKIE_NAME = 'brightday_session';
const SESSION_MS = 8 * 60 * 60 * 1000;
import { STORES, MAP, ARRAY_KEYS, FLOIST_WRITABLE, HttpError, clone, emailKey, isEmail, stableStringify, deepEqual, emptyState, normalizeState, filterStateForUser, validateFloristChanges } from './lib/state-rules.js';
const MONGO_CONFIGURED = Boolean(process.env.MONGODB_URI?.trim());
const JWT_CONFIGURED = Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32);

let client = null;
let db = null;
let connecting = null;
let lastDbError = '';

function publicUser(user) {
  return {
    id: String(user._id),
    email: user.email,
    displayName: user.displayName || '',
    role: user.role,
    store: user.store || null,
    active: Boolean(user.active)
  };
}

function requireReady() {
  if (!MONGO_CONFIGURED) throw new HttpError(503, 'MongoDB is not configured. This app is running in local demo mode.', 'MONGODB_NOT_CONFIGURED');
  if (!JWT_CONFIGURED) throw new HttpError(503, 'JWT_SECRET is missing or too short. Set a random secret of at least 32 characters in .env and restart the app.', 'JWT_NOT_CONFIGURED');
  if (!db) throw new HttpError(503, `MongoDB Atlas is unavailable${lastDbError ? `: ${lastDbError}` : ''}. Check your URI, database user and Atlas IP access list.`, 'MONGODB_UNAVAILABLE');
}

async function connectMongo() {
  if (!MONGO_CONFIGURED) return false;
  if (db) return true;
  if (connecting) return connecting;
  connecting = (async () => {
    const nextClient = new MongoClient(process.env.MONGODB_URI.trim(), {
      serverSelectionTimeoutMS: 7000,
      connectTimeoutMS: 7000,
      maxPoolSize: 10,
      appName: 'BrightDayFloralsLocal'
    });
    try {
      await nextClient.connect();
      const nextDb = nextClient.db(DB_NAME);
      await nextDb.command({ ping: 1 });
      client = nextClient;
      db = nextDb;
      lastDbError = '';
      await createIndexes();
      await ensureWorkspace();
      await bootstrapManagerIfConfigured();
      console.log(`MongoDB Atlas connected; database "${DB_NAME}" ping succeeded.`);
      return true;
    } catch (error) {
      lastDbError = safeErrorText(error);
      await nextClient.close().catch(() => {});
      db = null;
      client = null;
      console.error('MongoDB connection attempt failed:', lastDbError);
      return false;
    } finally {
      connecting = null;
    }
  })();
  return connecting;
}
function safeErrorText(error) {
  const text = String(error?.message || error || 'unknown error');
  // Do not expose a connection string if a driver error includes one.
  return text.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, '[connection string hidden]').slice(0, 220);
}
function col(name) { if (!db) throw new HttpError(503, 'MongoDB is not connected.', 'MONGODB_UNAVAILABLE'); return db.collection(name); }

async function createIndexes() {
  for (const [, name] of MAP) {
    await col(name).createIndex({ workspaceId: 1, recordId: 1 }, { unique: true, name: 'workspace_record_unique' });
    await col(name).createIndex({ workspaceId: 1, ordinal: 1 }, { name: 'workspace_order' });
  }
  await col('users').createIndex({ email: 1 }, { unique: true, name: 'user_email_unique' });
  await col('users').createIndex({ role: 1, store: 1, active: 1 }, { name: 'user_role_store' });
  await col('auditLogs').createIndex({ createdAt: -1 }, { name: 'audit_recent_first' });
  await col('auditLogs').createIndex({ userId: 1, createdAt: -1 }, { name: 'audit_by_user' });
}
async function ensureWorkspace(session = undefined) {
  await col('appSettings').updateOne(
    { _id: 'workspace' },
    { $setOnInsert: { version: 0, meta: { date: new Date().toISOString().slice(0, 10), bunchSizes: {} }, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } },
    { upsert: true, ...(session ? { session } : {}) }
  );
}
async function bootstrapManagerIfConfigured() {
  if (!db) return { ready: false, reason: 'database_not_connected' };
  if (!JWT_CONFIGURED) return { ready: false, reason: 'jwt_secret_missing_or_too_short' };
  const email = emailKey(process.env.INITIAL_MANAGER_EMAIL);
  const password = String(process.env.INITIAL_MANAGER_PASSWORD || '');
  if (!email || !isEmail(email)) return { ready: false, reason: 'initial_manager_email_missing_or_invalid' };
  if (password.length < 14) return { ready: false, reason: 'initial_manager_password_missing_or_under_14_characters' };
  const hasUsers = await col('users').countDocuments({});
  if (hasUsers > 0) return { ready: true, created: false, reason: 'users_already_exist' };
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    await col('users').insertOne({ email, displayName: String(process.env.INITIAL_MANAGER_NAME || 'BrightDay Manager').slice(0, 100), role: 'manager', store: null, passwordHash, active: true, createdAt: new Date().toISOString(), lastLoginAt: null });
    console.log(`Initial manager account created for ${email}. The password was hashed before storage.`);
    return { ready: true, created: true, reason: 'created' };
  } catch (error) {
    if (error?.code !== 11000) throw error;
    return { ready: true, created: false, reason: 'duplicate_email' };
  }
}
async function readFullState(session = undefined) {
  await ensureWorkspace(session);
  const options = session ? { session } : {};
  const setting = await col('appSettings').findOne({ _id: 'workspace' }, options);
  const state = emptyState();
  for (const [key, collectionName] of MAP) {
    const rows = await col(collectionName).find({ workspaceId: 'default' }, options).sort({ ordinal: 1, recordId: 1 }).toArray();
    state[key] = rows.map(row => row.data);
  }
  state.bunchSizes = setting?.meta?.bunchSizes && typeof setting.meta.bunchSizes === 'object' ? setting.meta.bunchSizes : {};
  state.date = setting?.meta?.date || state.date;
  return { state, version: Number(setting?.version || 0), updatedAt: setting?.updatedAt || null };
}
async function writeStateDocuments(state, session) {
  for (const [key, name] of MAP) {
    const collection = col(name);
    const records = state[key];
    const ids = records.map(record => String(record.id));
    if (ids.length) await collection.deleteMany({ workspaceId: 'default', recordId: { $nin: ids } }, { session });
    else await collection.deleteMany({ workspaceId: 'default' }, { session });
    if (records.length) {
      await collection.bulkWrite(records.map((record, ordinal) => ({
        updateOne: {
          filter: { workspaceId: 'default', recordId: String(record.id) },
          update: { $set: { workspaceId: 'default', recordId: String(record.id), ordinal, data: record, updatedAt: new Date().toISOString() } },
          upsert: true
        }
      })), { session, ordered: true });
    }
  }
}
async function audit(session, user, event, details = {}) {
  await col('auditLogs').insertOne({ userId: user ? String(user._id) : 'system', email: user?.email || 'system', role: user?.role || 'system', event, details, createdAt: new Date().toISOString() }, session ? { session } : {});
}
async function saveFullState(state, expectedVersion, user, { migration = false } = {}) {
  const normalized = normalizeState(state);
  await ensureWorkspace();
  const session = client.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const setting = await col('appSettings').findOne({ _id: 'workspace' }, { session });
      const currentVersion = Number(setting?.version || 0);
      if (currentVersion !== Number(expectedVersion)) throw new HttpError(409, 'This workspace changed after the data was loaded. Reload the latest database data before saving again.', 'VERSION_CONFLICT');
      if (migration) {
        if (currentVersion !== 0) throw new HttpError(409, 'Migration is allowed only into a brand-new empty workspace.', 'WORKSPACE_NOT_EMPTY');
        for (const [, collectionName] of MAP) {
          if (await col(collectionName).countDocuments({ workspaceId: 'default' }, { session })) throw new HttpError(409, 'The database already contains business records; migration was blocked to prevent overwriting them.', 'WORKSPACE_NOT_EMPTY');
        }
      }
      await writeStateDocuments(normalized, session);
      const newVersion = currentVersion + 1;
      const update = await col('appSettings').updateOne(
        { _id: 'workspace', version: currentVersion },
        { $set: { version: newVersion, meta: { date: normalized.date, bunchSizes: normalized.bunchSizes }, updatedAt: new Date().toISOString() } },
        { session }
      );
      if (!update.matchedCount) throw new HttpError(409, 'The workspace changed while saving. Reload and try again.', 'VERSION_CONFLICT');
      await audit(session, user, migration ? 'data.migrate' : 'state.save', { version: newVersion, recordCounts: Object.fromEntries(MAP.map(([key]) => [key, normalized[key].length])) });
      result = { state: normalized, version: newVersion, updatedAt: new Date().toISOString() };
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, readPreference: 'primary' });
    return result;
  } finally {
    await session.endSession();
  }
}
async function requireUser(req, _res, next) {
  try {
    requireReady();
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) throw new HttpError(401, 'Please sign in to continue.', 'AUTH_REQUIRED');
    let payload;
    try { payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'brightday-florals', audience: 'brightday-florals-app' }); }
    catch { throw new HttpError(401, 'Your session expired or is invalid. Please sign in again.', 'SESSION_INVALID'); }
    if (!ObjectId.isValid(payload.sub)) throw new HttpError(401, 'Invalid account session.', 'SESSION_INVALID');
    const user = await col('users').findOne({ _id: new ObjectId(payload.sub) });
    if (!user || !user.active) throw new HttpError(401, 'This account is inactive or no longer exists.', 'ACCOUNT_INACTIVE');
    req.user = user;
    next();
  } catch (error) { next(error); }
}
function requireManager(req, _res, next) {
  if (req.user?.role !== 'manager') return next(new HttpError(403, 'Manager permission is required for this action.', 'MANAGER_REQUIRED'));
  next();
}
function setSessionCookie(res, token) {
  res.cookie(COOKIE_NAME, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', maxAge: SESSION_MS, path: '/' });
}
function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' });
}

app.disable('x-powered-by');
// Vercel terminates TLS and forwards the client IP through X-Forwarded-For.
// Trust the single platform proxy so express-rate-limit can identify clients safely.
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-inline'"], styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"], objectSrc: ["'none'"], baseUri: ["'self'"],
      frameAncestors: ["'none'"], formAction: ["'self'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.use(express.json({ limit: '3mb', strict: true }));
app.use(cookieParser());
app.use((req, res, next) => { if (req.path.startsWith('/api/')) { res.set('Cache-Control', 'no-store'); res.set('Pragma', 'no-cache'); } next(); });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many sign-in attempts. Wait 15 minutes and try again.', code: 'LOGIN_RATE_LIMIT' } });

app.get('/api/status', async (_req, res) => {
  if (MONGO_CONFIGURED && !db) await connectMongo();
  // Retry first-manager bootstrap on status checks as well. This covers warm
  // serverless instances where env vars were corrected after initial startup.
  const managerBootstrap = db ? await bootstrapManagerIfConfigured() : { ready: false, reason: 'database_not_connected' };
  let connected = false;
  let usersExist = false;
  let version = 0;
  if (db) {
    try {
      await db.command({ ping: 1 });
      connected = true;
      usersExist = (await col('users').countDocuments({})) > 0;
      const setting = await col('appSettings').findOne({ _id: 'workspace' });
      version = Number(setting?.version || 0);
    } catch (error) { lastDbError = safeErrorText(error); connected = false; }
  }
  const mode = !MONGO_CONFIGURED ? 'local' : !connected ? 'unavailable' : !JWT_CONFIGURED ? 'setup-error' : 'mongodb';
  res.json({ mode, mongodbConfigured: MONGO_CONFIGURED, connected, jwtConfigured: JWT_CONFIGURED, canAuthenticate: Boolean(connected && JWT_CONFIGURED), managerBootstrap, usersExist, workspaceVersion: version,
    message: mode === 'local' ? 'MongoDB is not configured. The browser-local demo is available; no shared database sync is active.' : mode === 'unavailable' ? 'MongoDB Atlas is configured but unreachable. No remote save can be confirmed.' : mode === 'setup-error' ? 'MongoDB connects, but JWT_SECRET must be configured before authentication can be enabled.' : 'MongoDB connection ping and authentication configuration are ready.' });
});

app.post('/api/auth/login', loginLimiter, async (req, res, next) => {
  try {
    // Vercel may route login to a fresh serverless instance that has not
    // handled /api/status yet. Establish MongoDB before checking readiness.
    if (MONGO_CONFIGURED && !db) await connectMongo();
    requireReady();
    const email = emailKey(req.body?.email);
    const password = String(req.body?.password || '');
    if (!isEmail(email) || password.length < 1 || password.length > 200) throw new HttpError(400, 'Enter a valid email and password.', 'INVALID_LOGIN_INPUT');
    const user = await col('users').findOne({ email });
    const good = user && user.active && await bcrypt.compare(password, user.passwordHash);
    if (!good) throw new HttpError(401, 'Email or password is incorrect.', 'INVALID_CREDENTIALS');
    const token = jwt.sign({}, process.env.JWT_SECRET, { subject: String(user._id), expiresIn: '8h', issuer: 'brightday-florals', audience: 'brightday-florals-app', algorithm: 'HS256' });
    const lastLoginAt = new Date().toISOString();
    await col('users').updateOne({ _id: user._id }, { $set: { lastLoginAt } });
    user.lastLoginAt = lastLoginAt;
    setSessionCookie(res, token);
    await audit(undefined, user, 'auth.login', { store: user.store || null });
    res.json({ user: publicUser(user), expiresInSeconds: 8 * 60 * 60 });
  } catch (error) { next(error); }
});
app.post('/api/auth/logout', async (req, res) => { clearSessionCookie(res); res.json({ ok: true }); });
app.get('/api/auth/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }));

app.get('/api/state', requireUser, async (req, res, next) => {
  try {
    const snapshot = await readFullState();
    res.json({ state: filterStateForUser(snapshot.state, req.user), version: snapshot.version, updatedAt: snapshot.updatedAt, role: req.user.role, store: req.user.store || null });
  } catch (error) { next(error); }
});
app.put('/api/state', requireUser, async (req, res, next) => {
  try {
    const expectedVersion = Number(req.body?.version);
    if (!Number.isInteger(expectedVersion) || expectedVersion < 0) throw new HttpError(400, 'A valid workspace version is required.', 'VERSION_REQUIRED');
    const rawState = req.body?.state;
    let stateToSave;
    if (req.user.role === 'manager') stateToSave = normalizeState(rawState);
    else {
      const full = await readFullState();
      if (full.version !== expectedVersion) throw new HttpError(409, 'Another session changed this workspace. Reload latest database data before saving.', 'VERSION_CONFLICT');
      stateToSave = validateFloristChanges(full.state, rawState, req.user);
    }
    const saved = await saveFullState(stateToSave, expectedVersion, req.user);
    res.json({ ok: true, version: saved.version, updatedAt: saved.updatedAt });
  } catch (error) { next(error); }
});
app.post('/api/migrate', requireUser, requireManager, async (req, res, next) => {
  try {
    if (!req.body?.state) throw new HttpError(400, 'The browser-local state is missing.', 'MIGRATION_STATE_REQUIRED');
    const result = await saveFullState(req.body.state, 0, req.user, { migration: true });
    res.status(201).json({ ok: true, ...result });
  } catch (error) { next(error); }
});

app.get('/api/users', requireUser, requireManager, async (_req, res, next) => {
  try {
    const users = await col('users').find({}, { projection: { passwordHash: 0 } }).sort({ role: 1, displayName: 1, email: 1 }).toArray();
    res.json({ users: users.map(publicUser) });
  } catch (error) { next(error); }
});
app.post('/api/users', requireUser, requireManager, async (req, res, next) => {
  try {
    const email = emailKey(req.body?.email);
    const displayName = String(req.body?.displayName || '').trim().slice(0, 100);
    const password = String(req.body?.password || '');
    const store = String(req.body?.store || '');
    if (!isEmail(email)) throw new HttpError(400, 'Enter a valid email address.', 'INVALID_EMAIL');
    if (!displayName) throw new HttpError(400, 'Enter a display name.', 'DISPLAY_NAME_REQUIRED');
    if (password.length < 14 || password.length > 200) throw new HttpError(400, 'Use a unique password with 14–200 characters.', 'WEAK_PASSWORD');
    if (!STORES.includes(store)) throw new HttpError(400, 'Select a supported store.', 'INVALID_STORE');
    const passwordHash = await bcrypt.hash(password, 12);
    const record = { email, displayName, role: 'florist', store, passwordHash, active: true, createdAt: new Date().toISOString(), lastLoginAt: null };
    try { const result = await col('users').insertOne(record); record._id = result.insertedId; }
    catch (error) { if (error?.code === 11000) throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_EXISTS'); throw error; }
    await audit(undefined, req.user, 'user.create', { targetUserId: String(record._id), targetEmail: record.email, store });
    res.status(201).json({ user: publicUser(record) });
  } catch (error) { next(error); }
});
app.patch('/api/users/:id/status', requireUser, requireManager, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) throw new HttpError(400, 'User id is invalid.', 'INVALID_USER_ID');
    if (typeof req.body?.active !== 'boolean') throw new HttpError(400, 'Active must be true or false.', 'INVALID_ACTIVE_FLAG');
    const targetId = new ObjectId(req.params.id);
    const target = await col('users').findOne({ _id: targetId });
    if (!target) throw new HttpError(404, 'Account not found.', 'USER_NOT_FOUND');
    if (target.role === 'manager') throw new HttpError(403, 'This endpoint only activates or deactivates florist accounts.', 'MANAGER_ACCOUNT_PROTECTED');
    await col('users').updateOne({ _id: targetId }, { $set: { active: req.body.active, updatedAt: new Date().toISOString() } });
    await audit(undefined, req.user, req.body.active ? 'user.activate' : 'user.deactivate', { targetUserId: String(targetId), targetEmail: target.email, store: target.store });
    res.json({ ok: true, user: publicUser({ ...target, active: req.body.active }) });
  } catch (error) { next(error); }
});
app.get('/api/audit', requireUser, requireManager, async (req, res, next) => {
  try {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
    const logs = await col('auditLogs').find({}).sort({ createdAt: -1 }).limit(limit).toArray();
    res.json({ logs: logs.map(({ _id, ...rest }) => rest) });
  } catch (error) { next(error); }
});

app.get('/api/health', async (_req, res) => {
  if (MONGO_CONFIGURED && !db) await connectMongo();
  res.status(db && JWT_CONFIGURED ? 200 : 503).json({ ok: Boolean(db && JWT_CONFIGURED), databaseConnected: Boolean(db), authConfigured: JWT_CONFIGURED, time: new Date().toISOString() });
});
// Public OneTeam Digital product site and authenticated application entry point.
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'website.html')));
app.get(['/app', '/app/'], (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.use(express.static(path.join(__dirname, 'public'), { etag: true, maxAge: process.env.NODE_ENV === 'production' ? '5m' : 0, setHeaders(res, filePath) { if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-store'); } }));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next(new HttpError(404, 'API route not found.', 'NOT_FOUND'));
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});
app.use((err, _req, res, _next) => {
  const status = Number(err.status || 500);
  const known = err instanceof HttpError;
  if (status >= 500) console.error('Request failed:', safeErrorText(err));
  res.status(status).json({ error: status >= 500 && !known ? 'Unexpected server error. Check the local server terminal for details.' : err.message, code: err.code || 'INTERNAL_ERROR' });
});

// Vercel imports the Express app as a serverless handler. Local development
// still starts the standalone HTTP server when this file is run directly.
export default app;

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun && !process.env.VERCEL) {
  const server = app.listen(PORT, HOST, () => {
    console.log(`BrightDay Florals listening on http://${HOST}:${PORT}`);
    if (!MONGO_CONFIGURED) console.log('LOCAL DEMO MODE: MONGODB_URI is empty. No cloud sync is active.');
    else if (!JWT_CONFIGURED) console.warn('MongoDB URI is present, but JWT_SECRET is missing/too short. Authentication is disabled until it is configured.');
    else console.log('MongoDB mode will be shown as connected only after a successful database ping.');
  });
  if (MONGO_CONFIGURED) connectMongo().catch(error => { lastDbError = safeErrorText(error); console.error(lastDbError); });

  async function shutdown() {
    server.close(async () => {
      if (client) await client.close().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
