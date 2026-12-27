const {app,BrowserWindow,Menu}=require('electron'),path=require('path');
if(!app.requestSingleInstanceLock())app.quit();
app.whenReady().then(()=>{Menu.setApplicationMenu(null);
  const w=new BrowserWindow({width:1100,height:820,minWidth:420,backgroundColor:'#0b1f3a',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:!app.isPackaged}});
  w.setContentProtection(true);
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  w.webContents.on('will-navigate',(e,url)=>{if(url!==w.webContents.getURL())e.preventDefault()});
  if(app.isPackaged)try{require('electron-updater').autoUpdater.checkForUpdatesAndNotify().catch(()=>{})}catch(e){}
  w.loadFile(path.join(__dirname,'../www/index.html'));
});
app.on('window-all-closed',()=>app.quit());
