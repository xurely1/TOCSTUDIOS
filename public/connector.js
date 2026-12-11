/* BrightDay Florals v42 MongoDB connector. This script intentionally never contains Atlas credentials. */
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const BACKUP_KEY = 'bloomInventoryPrototype_preMongoBackup';
  let appMode = 'checking';
  let serverStatus = null;
  let currentUser = null;
  let stateVersion = 0;
  let saveQueue = Promise.resolve();
  let blockedByConflict = false;
  let lastServerUpdate = null;

  const clone = value => JSON.parse(JSON.stringify(value));
  const stable = value => {
    if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
    if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
    return JSON.stringify(value);
  };
  const localStateText = () => {
    try { return localStorage.getItem('bloomInventoryPrototype'); } catch { return null; }
  };
  function setBadge(text, title = text, tone = 'good') {
    const badge = el('localSaveStatus');
    if (badge) {
      badge.textContent = text;
      badge.title = title;
      badge.style.background = tone === 'bad' ? '#fff0ee' : tone === 'warn' ? '#fff4dc' : '#e6f3e8';
      badge.style.color = tone === 'bad' ? '#963d32' : tone === 'warn' ? '#805a12' : '#245b37';
    }
    const sync = el('mongoSyncLabel');
    if (sync) sync.textContent = ` · ${text.replace(/^●\s*/, '')}`;
  }
  function gateMessage(text, tone = 'good') {
    const msg = el('mongoGateMessage');
    if (!msg) return;
    msg.textContent = text;
    msg.className = 'mongo-status-msg' + (tone === 'bad' ? ' error' : tone === 'warn' ? ' warn' : '');
    msg.hidden = false;
  }
  function showGate({title, intro, message, tone = 'good', mode = 'login'} = {}) {
    el('mongoGate').hidden = false;
    if (title) el('mongoGateTitle').textContent = title;
    if (intro) el('mongoGateIntro').textContent = intro;
    if (message) gateMessage(message, tone);
    el('mongoLoginForm').hidden = mode !== 'login';
    el('mongoEmptyWorkspace').hidden = mode !== 'empty';
    el('mongoUnavailableActions').hidden = mode !== 'unavailable';
    if (mode === 'login') setTimeout(() => el('mongoLoginEmail')?.focus(), 25);
  }
  function showLocalDemo({message = 'Running in browser-local demo mode. Changes are stored on this device only and are not synced to MongoDB Atlas.'} = {}) {
    appMode = 'local';
    currentUser = null;
    blockedByConflict = false;
    document.body.classList.remove('mongo-connected');
    hideMongoOnlyChrome();
    el('mongoGate').hidden = true;
    el('mongoWorkspaceBar').hidden = true;
    if (el('localModeNotice')) {
      el('localModeNotice').style.display = '';
      el('localModeNotice').textContent = 'Local demo mode: ' + message;
    }
    const roleWrap = el('demoRoleWrap');
    if (roleWrap) roleWrap.style.display = '';
    setBadge('● Local demo · not synced', message, 'warn');
    window.brightdayMongoMode = 'local';
  }
  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: 'same-origin',
      headers: { ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
      ...options,
      body: options.body !== undefined && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body
    });
    let data = {};
    try { data = await response.json(); } catch { /* non-JSON server error */ }
    if (!response.ok) {
      const error = new Error(data.error || `Request failed (${response.status}).`);
      error.status = response.status;
      error.code = data.code;
      throw error;
    }
    return data;
  }
  function roleAndStoreUI(user) {
    document.body.classList.add('mongo-connected');
    el('demoRole').value = user.role === 'florist' ? 'florist' : 'manager';
    setDemoRole(el('demoRole').value);
    if (user.role === 'florist' && user.store) {
      for (const id of ['storeSelect', 'reqStore', 'intelStore']) {
        const control = el(id);
        if (control && [...control.options].some(o => o.value === user.store)) control.value = user.store;
      }
      // Restrict the visible store selector as well as server-side write permissions.
      const storeSelect = el('storeSelect');
      if (storeSelect) {
        [...storeSelect.options].forEach(option => { option.hidden = option.value !== user.store; option.disabled = option.value !== user.store; });
        storeSelect.value = user.store;
        storeSelect.disabled = true;
      }
      const reqStore = el('reqStore');
      if (reqStore) { [...reqStore.options].forEach(option => { option.hidden = option.value !== user.store; option.disabled = option.value !== user.store; }); reqStore.value = user.store; reqStore.disabled = true; }
    } else {
      for (const id of ['storeSelect', 'reqStore']) if (el(id)) el(id).disabled = false;
    }
    if (el('mongoUserLabel')) el('mongoUserLabel').textContent = `${user.displayName || user.email} · ${user.role === 'manager' ? 'Manager' : `Florist · ${user.store}`}`;
    el('mongoWorkspaceBar').hidden = false;
    el('mongoUsersBtn').hidden = user.role !== 'manager';
    if (el('localModeNotice')) el('localModeNotice').style.display = 'none';
    if (el('demoRoleWrap')) el('demoRoleWrap').style.display = 'none';
    if (el('sampleBtn')) el('sampleBtn').hidden = true;
    if (el('resetBtn')) el('resetBtn').hidden = true;
    if (user.role === 'florist') {
      if (el('exportBtn')) el('exportBtn').hidden = true;
      document.querySelector('.filelabel')?.setAttribute('hidden', 'hidden');
    } else {
      if (el('exportBtn')) el('exportBtn').hidden = false;
      document.querySelector('.filelabel')?.removeAttribute('hidden');
    }
    window.brightdayMongoMode = 'mongodb';
  }
  function hideMongoOnlyChrome() {
    el('mongoWorkspaceBar').hidden = true;
    if (el('sampleBtn')) el('sampleBtn').hidden = false;
    if (el('resetBtn')) el('resetBtn').hidden = false;
    if (el('exportBtn')) el('exportBtn').hidden = false;
    document.querySelector('.filelabel')?.removeAttribute('hidden');
    if (el('storeSelect')) el('storeSelect').disabled = false;
    if (el('reqStore')) el('reqStore').disabled = false;
    for (const id of ['storeSelect', 'reqStore']) if (el(id)) [...el(id).options].forEach(option => { option.hidden = false; option.disabled = false; });
  }
  function saveLocalCache(data) {
    try { localStorage.setItem('bloomInventoryPrototype', JSON.stringify(data)); }
    catch (error) { console.warn('Could not update browser recovery cache:', error); }
  }
  function preserveLocalBackup() {
    try {
      const current = localStorage.getItem('bloomInventoryPrototype');
      localStorage.setItem(BACKUP_KEY, current || JSON.stringify(state));
      return true;
    } catch (error) {
      gateMessage('Could not create the automatic browser backup. Export the current JSON data from the local demo before replacing it.', 'bad');
      console.error(error);
      return false;
    }
  }
  async function applyRemoteSnapshot(snapshot, {confirmReplace = true} = {}) {
    const currentText = localStateText();
    let localIsDifferent = false;
    if (currentText) {
      try { localIsDifferent = stable(JSON.parse(currentText)) !== stable(snapshot.state); } catch { localIsDifferent = true; }
    }
    if (confirmReplace && currentText && localIsDifferent) {
      const ok = confirm('This MongoDB workspace already has shared records. Replace this browser’s current local data with the shared database data? A backup will first be preserved locally as bloomInventoryPrototype_preMongoBackup. Choose Cancel to keep the local data and remain signed out.');
      if (!ok) {
        await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
        currentUser = null;
        el('mongoWorkspaceBar').hidden = true;
        showGate({ title: 'Local data preserved', intro: 'You are signed out. The browser-local data has not been replaced.', message: 'Sign in again and confirm when you are ready to use the shared MongoDB workspace.', tone: 'warn', mode: 'login' });
        return false;
      }
      if (!preserveLocalBackup()) return false;
    }
    state = clone(snapshot.state);
    stateVersion = Number(snapshot.version || 0);
    lastServerUpdate = snapshot.updatedAt || null;
    saveLocalCache(state);
    try { renderAll(); renderFieldGuide(); } catch (error) { console.error('The app failed to render database data:', error); }
    return true;
  }
  async function afterLogin(user) {
    currentUser = user;
    blockedByConflict = false;
    roleAndStoreUI(user);
    setBadge('● Connected to MongoDB', 'MongoDB connection has been verified; no changes have been written in this session yet.');
    let snapshot;
    try { snapshot = await api('/api/state'); }
    catch (error) {
      showGate({ title: 'Could not load workspace', intro: 'You are authenticated, but the shared records could not be loaded.', message: error.message, tone: 'bad', mode: 'unavailable' });
      el('mongoWorkspaceBar').hidden = true;
      return;
    }
    stateVersion = Number(snapshot.version || 0);
    if (stateVersion === 0) {
      el('mongoGateTitle').textContent = 'Initialize the shared workspace';
      el('mongoGateIntro').textContent = 'MongoDB is connected, but the BrightDay workspace has no records yet.';
      el('mongoLoginForm').hidden = true;
      el('mongoUnavailableActions').hidden = true;
      el('mongoEmptyWorkspace').hidden = false;
      el('mongoEmptyLogout').hidden = false;
      if (user.role !== 'manager') {
        el('mongoMigrateBtn').hidden = true;
        el('mongoCleanBtn').hidden = true;
        el('mongoMigrateFileBtn').hidden = true;
        el('mongoMigrationFile').hidden = true;
        gateMessage('Ask your BrightDay manager to initialize this workspace before using the florist account.', 'warn');
      } else {
        el('mongoMigrateBtn').hidden = false;
        el('mongoCleanBtn').hidden = false;
        el('mongoMigrateFileBtn').hidden = false;
        el('mongoMigrationFile').hidden = false;
        gateMessage('Choose migration to copy this browser’s current data, or start clean while keeping the flower catalogue. The server will reject migration if any workspace records already exist.');
      }
      el('mongoGate').hidden = false;
      el('mongoWorkspaceBar').hidden = true;
      return;
    }
    const applied = await applyRemoteSnapshot(snapshot, { confirmReplace: true });
    if (!applied) {
      currentUser = null;
      return;
    }
    el('mongoEmptyWorkspace').hidden = true;
    el('mongoGate').hidden = true;
    setBadge('● Connected · ready', `MongoDB version ${stateVersion} loaded${lastServerUpdate ? `; last updated ${lastServerUpdate}` : ''}.`);
    if (typeof toast === 'function') toast('Shared MongoDB workspace loaded.');
  }
  async function performLogin(email, password) {
    const result = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    await afterLogin(result.user);
  }
  async function migrateCurrentBrowser(clean = false) {
    if (!currentUser || currentUser.role !== 'manager') return gateMessage('Only a manager can initialize or migrate the shared workspace.', 'bad');
    const payload = clean ? freshState() : clone(state);
    if (!preserveLocalBackup()) return;
    try {
      gateMessage(clean ? 'Creating a clean workspace…' : 'Migrating browser-local data…');
      el('mongoMigrateBtn').disabled = true;
      el('mongoCleanBtn').disabled = true;
      const result = await api('/api/migrate', { method: 'POST', body: { state: payload } });
      await applyRemoteSnapshot(result, { confirmReplace: false });
      el('mongoEmptyWorkspace').hidden = true;
      roleAndStoreUI(currentUser);
      el('mongoGate').hidden = true;
      setBadge('● Saved to MongoDB', 'Initial workspace state was committed to MongoDB successfully.');
      if (typeof toast === 'function') toast(clean ? 'Clean shared workspace initialized.' : 'Browser data migrated to MongoDB.');
    } catch (error) {
      gateMessage(error.message, 'bad');
    } finally {
      el('mongoMigrateBtn').disabled = false;
      el('mongoCleanBtn').disabled = false;
    }
  }
  async function migrateFromSelectedFile() {
    const file = el('mongoMigrationFile')?.files?.[0];
    if (!file) return gateMessage('Choose a JSON backup exported from BrightDay Florals first.', 'warn');
    if (file.size > 2_800_000) return gateMessage('This backup is larger than the supported 2.8 MB local migration limit. Use a smaller demo export or split the historical records before migration.', 'bad');
    if (!currentUser || currentUser.role !== 'manager') return gateMessage('Only a manager can migrate the shared workspace.', 'bad');
    let imported;
    try {
      imported = JSON.parse(await file.text());
      if (!imported || typeof imported !== 'object' || !Array.isArray(imported.flowers)) throw new Error('The file does not look like a BrightDay Florals JSON export (flowers/items array is missing).');
    } catch (error) { return gateMessage(`Could not read this backup: ${error.message}`, 'bad'); }
    try {
      localStorage.setItem('brightdayMongo_importBackup', JSON.stringify(imported));
    } catch (error) { return gateMessage('The chosen JSON is valid but could not be kept in local backup storage. Export the original file somewhere safe before continuing.', 'bad'); }
    if (!confirm(`Migrate ${file.name} into the empty MongoDB workspace? The backend will refuse if the workspace is no longer empty. Keep the original JSON file as an additional backup.`)) return;
    const button = el('mongoMigrateFileBtn'); button.disabled = true;
    try {
      if (!preserveLocalBackup()) return;
      gateMessage('Migrating the selected JSON backup…');
      const result = await api('/api/migrate', { method: 'POST', body: { state: imported } });
      await applyRemoteSnapshot(result, { confirmReplace: false });
      el('mongoEmptyWorkspace').hidden = true;
      el('mongoGate').hidden = true;
      setBadge('● Saved to MongoDB', 'Imported browser backup was committed to MongoDB successfully.');
      if (typeof toast === 'function') toast('JSON backup migrated to MongoDB.');
    } catch (error) { gateMessage(error.message, 'bad'); }
    finally { button.disabled = false; }
  }
  function queueSave() {
    if (!currentUser || appMode !== 'mongodb' || blockedByConflict) return;
    const snapshot = clone(state);
    saveQueue = saveQueue.catch(() => {}).then(async () => {
      if (!currentUser || blockedByConflict) return;
      setBadge('● Syncing to MongoDB…', 'The latest local changes are waiting for database confirmation.', 'warn');
      try {
        const result = await api('/api/state', { method: 'PUT', body: { state: snapshot, version: stateVersion } });
        stateVersion = Number(result.version);
        lastServerUpdate = result.updatedAt;
        setBadge('● Saved to MongoDB', `Database confirmed version ${stateVersion} at ${lastServerUpdate}.`);
      } catch (error) {
        if (error.status === 409 || error.code === 'VERSION_CONFLICT') {
          blockedByConflict = true;
          setBadge('⚠ Sync conflict · reload', 'Another session changed the database. The local cache was retained, but this save was not accepted.', 'bad');
          if (typeof toast === 'function') toast('Another session changed the shared data. Click “Reload latest database data” before making more edits.', 'error');
        } else {
          setBadge('⚠ Not synced to MongoDB', `The browser recovery copy was saved, but the database did not confirm this change: ${error.message}`, 'bad');
          if (typeof toast === 'function') toast('Browser backup updated, but MongoDB did not confirm the save. Keep the app open and resolve the connection before relying on this change.', 'error');
        }
      }
    });
    return saveQueue;
  }
  async function reloadRemoteState() {
    if (!currentUser) return;
    if (!confirm('Reload the latest shared records from MongoDB? Unsynced changes currently in this browser will be backed up locally first.')) return;
    if (!preserveLocalBackup()) return;
    try {
      const result = await api('/api/state');
      if (await applyRemoteSnapshot(result, { confirmReplace: false })) {
        stateVersion = Number(result.version || 0);
        blockedByConflict = false;
        setBadge('● Reloaded from MongoDB', `Loaded shared database version ${stateVersion}.`);
        if (typeof toast === 'function') toast('Latest database data loaded.');
      }
    } catch (error) { setBadge('⚠ Reload failed', error.message, 'bad'); if (typeof toast === 'function') toast(error.message, 'error'); }
  }
  async function showUsers() {
    el('mongoUsersModal').hidden = false;
    await refreshUsers();
  }
  function escapeText(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  async function refreshUsers() {
    try {
      const result = await api('/api/users');
      const rows = result.users.map(user => `<tr><td>${escapeText(user.displayName)}</td><td>${escapeText(user.email)}</td><td>${escapeText(user.store || 'All stores')}</td><td>${user.active ? 'Active' : 'Inactive'}</td><td>${user.role === 'florist' ? `<button class="secondary small" type="button" data-user-active="${escapeText(user.id)}" data-next-active="${!user.active}">${user.active ? 'Deactivate' : 'Reactivate'}</button>` : 'Manager'}</td></tr>`).join('');
      el('mongoUsersList').innerHTML = `<div class="tablewrap"><table class="mongo-users-table"><thead><tr><th>Name</th><th>Email</th><th>Store</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows || '<tr><td colspan="5">No accounts yet.</td></tr>'}</tbody></table></div>`;
      el('mongoUsersList').querySelectorAll('[data-user-active]').forEach(button => button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          await api(`/api/users/${encodeURIComponent(button.dataset.userActive)}/status`, { method: 'PATCH', body: { active: button.dataset.nextActive === 'true' } });
          userMessage('Account status updated.', false);
          await refreshUsers();
        } catch (error) { userMessage(error.message, true); button.disabled = false; }
      }));
    } catch (error) { userMessage(error.message, true); }
  }
  function userMessage(message, isError) {
    const elMsg = el('mongoUsersMessage');
    elMsg.textContent = message;
    elMsg.className = 'mongo-status-msg' + (isError ? ' error' : '');
    elMsg.hidden = false;
  }

  // The core v41 persist() function saves a local recovery copy then calls this queue.
  window.brightdayMongo = {
    isAuthenticated: () => Boolean(currentUser && appMode === 'mongodb'),
    queueSave,
    getUser: () => currentUser ? { ...currentUser } : null,
    reloadRemoteState,
    api
  };

  el('mongoLoginForm').addEventListener('submit', async event => {
    event.preventDefault();
    const button = el('mongoLoginForm').querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await performLogin(el('mongoLoginEmail').value.trim(), el('mongoLoginPassword').value);
      el('mongoLoginPassword').value = '';
    } catch (error) { gateMessage(error.message, 'bad'); }
    finally { button.disabled = false; }
  });
  el('mongoRetryBtn').addEventListener('click', () => startConnector(true));
  el('mongoLocalModeBtn').addEventListener('click', async () => { if (currentUser) await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); showLocalDemo({ message: 'You explicitly chose local demo mode because MongoDB was not ready. No changes will sync until Atlas is configured and you sign in.' }); });
  el('mongoEmptyLogout').addEventListener('click', async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); currentUser = null; showGate({ title: 'Sign in to BrightDay Florals', intro: 'Use your assigned account to access the shared workspace.', message: 'Signed out.', mode: 'login' }); });
  el('mongoMigrateBtn').addEventListener('click', () => migrateCurrentBrowser(false));
  el('mongoCleanBtn').addEventListener('click', () => { if (confirm('Start a clean shared workspace with the standard flower catalogue? Existing browser data will be preserved in a local backup, but it will not be migrated.')) migrateCurrentBrowser(true); });
  el('mongoMigrateFileBtn').addEventListener('click', migrateFromSelectedFile);
  el('mongoLogoutBtn').addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    currentUser = null;
    blockedByConflict = false;
    document.body.classList.add('mongo-connected');
    el('mongoWorkspaceBar').hidden = true;
    showGate({ title: 'Sign in to BrightDay Florals', intro: 'Use your assigned account to access the shared workspace.', message: 'You have been signed out.', mode: 'login' });
  });
  el('mongoReloadBtn').addEventListener('click', reloadRemoteState);
  el('mongoUsersBtn').addEventListener('click', showUsers);
  el('mongoUsersClose').addEventListener('click', () => { el('mongoUsersModal').hidden = true; });
  el('mongoUsersModal').addEventListener('click', event => { if (event.target === el('mongoUsersModal')) el('mongoUsersModal').hidden = true; });
  el('mongoCreateUserForm').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(form).entries());
    button.disabled = true;
    try {
      await api('/api/users', { method: 'POST', body: data });
      form.reset();
      userMessage('Florist account created. Give the user their credentials securely; never share passwords in this chat.', false);
      await refreshUsers();
    } catch (error) { userMessage(error.message, true); }
    finally { button.disabled = false; }
  });

  async function startConnector(isRetry = false) {
    appMode = 'checking';
    if (isRetry) showGate({ title: 'Checking MongoDB Atlas', intro: 'Retrying the local API and database connection.', message: 'Checking connection…', tone: 'warn', mode: 'unavailable' });
    try {
      serverStatus = await api('/api/status', { method: 'GET' });
    } catch (error) {
      appMode = 'unavailable';
      showGate({ title: 'Local API not reachable', intro: 'Open this project through the local Node.js server, not by double-clicking the HTML file.', message: `${error.message} Start it from the project folder with npm start, then open http://127.0.0.1:4173. You may continue in local demo mode if you only need a presentation.`, tone: 'warn', mode: 'unavailable' });
      return;
    }
    if (serverStatus.mode === 'local') {
      showLocalDemo({ message: serverStatus.message });
      return;
    }
    if (serverStatus.mode === 'unavailable' || serverStatus.mode === 'setup-error') {
      appMode = 'unavailable';
      showGate({ title: serverStatus.mode === 'setup-error' ? 'Finish the local environment setup' : 'MongoDB Atlas is not ready', intro: 'The app will not silently claim that your records were saved to the cloud.', message: serverStatus.message + (serverStatus.mode === 'setup-error' ? ' Set JWT_SECRET in .env and restart the server.' : ' Check MONGODB_URI, the Atlas database user, and the Atlas Network Access allowlist.'), tone: 'warn', mode: 'unavailable' });
      return;
    }
    appMode = 'mongodb';
    document.body.classList.add('mongo-connected');
    hideMongoOnlyChrome();
    el('mongoGateTitle').textContent = 'Sign in to BrightDay Florals';
    el('mongoGateIntro').textContent = 'Your records are shared through MongoDB Atlas. Sign in with your individual account; access is limited by role and store.';
    gateMessage(serverStatus.usersExist ? 'MongoDB ping succeeded. Sign in to load the shared workspace.' : 'MongoDB ping succeeded. No user account exists yet. Configure INITIAL_MANAGER_EMAIL and INITIAL_MANAGER_PASSWORD in .env, then restart the server to create the first manager.', serverStatus.usersExist ? 'good' : 'warn');
    el('mongoLoginForm').hidden = false;
    el('mongoEmptyWorkspace').hidden = true;
    el('mongoUnavailableActions').hidden = true;
    el('mongoGate').hidden = false;
    try {
      const me = await api('/api/auth/me');
      await afterLogin(me.user);
    } catch { /* no valid session: leave the login form visible */ }
  }

  startConnector();
})();
