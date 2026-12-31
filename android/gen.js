// Builds the TWA Android project (com.lawyerchi.app) for Google Play.
const {TwaGenerator, TwaManifest, ConsoleLog} = require('@bubblewrap/core');
const apps = [
  {dir: 'lawyerchi', manifest: 'https://qadiyati.app/manifest.json', pkg: 'com.lawyerchi.app',
   name: 'قضيتي للقانونيين', start: '/index.html?src=play#today'},
];
(async () => {
  const log = new ConsoleLog('gen');
  for (const a of apps) {
    const m = await TwaManifest.fromWebManifest(a.manifest);
    m.packageId = a.pkg;
    m.host = 'qadiyati.app';
    m.name = a.name;
    m.launcherName = 'قضيتي';
    m.startUrl = a.start;
    m.fullScopeUrl = new URL('https://qadiyati.app/');
    m.themeColor = m.themeColor; m.navigationColor = m.themeColor;
    m.enableNotifications = true;
    m.appVersionCode = 2; m.appVersionName = '1.0.1';
    // أيقونة المطرقة الذهبية
    const R = 'https://raw.githubusercontent.com/qadiyati/qadiyati.github.io/48da459e90f13ce47c4aa0aa270e826b13a80d68/';
    m.iconUrl = R + 'icon-512.png'; m.maskableIconUrl = R + 'icon-maskable-512.png'; m.monochromeIconUrl = undefined;
    m.minSdkVersion = 24;
    m.fallbackType = 'customtabs';
    m.signingKey = {path: '../upload.keystore', alias: 'upload'};
    await new TwaGenerator().createTwaProject('out/' + a.dir, m, log);
    console.log('generated', a.dir);
  }
})().catch(e => { console.error(e); process.exit(1); });
