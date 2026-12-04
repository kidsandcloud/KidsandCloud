const { spawn } = require('child_process');
const http = require('http');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9250',
    '--disable-gpu',
    '--no-sandbox'
  ]);

  await new Promise(r => setTimeout(r, 1500));

  // Get debug target
  const getTabs = () => new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9250/json', res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve(JSON.parse(d)));
    }).on('error', reject);
  });

  const tabs = await getTabs();
  const wsUrl = tabs[0].webSocketDebuggerUrl;
  console.log('Connected to Chrome WebSocket:', wsUrl);

  const WebSocket = require('c:/Users/jawak/.npm/node_modules/ws/index.js') || null;
}

run().catch(console.error);
