// Builds two TWA Android projects for Google Play from the live web manifests.
const {TwaGenerator, TwaManifest, ConsoleLog} = require('@bubblewrap/core');
const apps = [
  {dir: 'lawyerchi', manifest: 'https://qadiyati.app/manifest.json', pkg: 'com.lawyerchi.app',
   name: 'قضيتي للقانونيين', start: '/index.html?src=play#today'},
  {dir: 'lawyers', manifest: 'https://qadiyati.app/manifest.json', pkg: 'app.qadiyati.lawyers',
   name: 'قضيتي للقانونيين', start: '/index.html?src=play#today'},
  {dir: 'public', manifest: 'https://qadiyati.app/lawyers-manifest.json', pkg: 'app.qadiyati.people',
   name: 'قضيتي - قانونك ببساطة', start: '/lawyers.html?src=play'},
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
    m.appVersionCode = 1; m.appVersionName = '1.0.0';
    m.minSdkVersion = 24;
    m.fallbackType = 'customtabs';
    m.signingKey = {path: '../upload.keystore', alias: 'upload'};
    await new TwaGenerator().createTwaProject('out/' + a.dir, m, log);
    console.log('generated', a.dir);
  }
})().catch(e => { console.error(e); process.exit(1); });
