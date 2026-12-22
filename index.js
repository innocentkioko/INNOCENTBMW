const express = require('express');
const pino = require('pino');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');

const app = express();
let sock;

app.get('/', (req, res) => {
  res.send(`<h1>INNOCENTBMW</h1>
  <p>Weka namba yako na country code, mfano 2547XXXXXXXX</p>
  <form action="/pair"><input name="number" placeholder="2547XXXXXXXX">
  <button>Pair</button></form>`);
});

app.get('/pair', async (req, res) => {
  try {
    const number = (req.query.number || '').replace(/[^0-9]/g, '');
    if (!number) return res.send('Weka namba');
    if (sock.authState.creds.registered) return res.send('Bot tayari ime-pair');
    const code = await sock.requestPairingCode(number);
    res.send(`<h1>Code yako: ${code}</h1><p>WhatsApp > Linked Devices > Link with phone number</p>`);
  } catch (e) { res.send('Error: ' + e.message); }
});

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('session');
  sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }), printQRInTerminal: false });
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') console.log('INNOCENTBMW imewaka');
    if (connection === 'close' && lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) startBot();
  });
  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe === false && !msg.key.remoteJid) return;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
    const jid = msg.key.remoteJid;
    if (text === '.ping') await sock.sendMessage(jid, { text: 'Pong! INNOCENTBMW iko online' }, { quoted: msg });
    if (text === '.alive') await sock.sendMessage(jid, { text: 'INNOCENTBMW iko alive' }, { quoted: msg });
    if (text === '.owner') await sock.sendMessage(jid, { text: 'Owner: Innocent' }, { quoted: msg });
    if (text === '.menu') await sock.sendMessage(jid, { text: `*INNOCENTBMW*\n\n.menu\n.ping\n.alive\n.owner\n\nCommands zingine zinakuja` }, { quoted: msg });
  });
}
startBot();
app.listen(process.env.PORT || 3000, () => console.log('Server imewaka'));
