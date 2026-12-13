const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const { search, resolveUrl } = require('./src/sources');
let win;

function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 780, minWidth: 900, minHeight: 600,
    backgroundColor: '#0c1a22', title: 'رصيف',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  // لا نوافذ منبثقة ولا تنقّل خارج التطبيق
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.session.on('will-download', (_e, item) => {
    item.on('updated', () => win.webContents.send('dl-progress', { name: item.getFilename(), received: item.getReceivedBytes(), total: item.getTotalBytes() }));
    item.once('done', (_ev, state) => win.webContents.send('dl-done', { name: item.getFilename(), state, path: item.getSavePath() }));
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

ipcMain.handle('search', (_e, q, cat) => search(String(q || '').slice(0, 120), cat));
ipcMain.handle('download', async (_e, item) => {
  const url = await resolveUrl(item);
  if (!url || !url.startsWith('https://')) return false; // نقبل HTTPS فقط
  win.webContents.downloadURL(url);
  return true;
});
ipcMain.on('show', (_e, p) => shell.showItemInFolder(p));
