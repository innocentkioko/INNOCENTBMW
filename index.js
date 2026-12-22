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
      const args = text.trim().split(/\s+/);
    const cmd = (args.shift() || '').toLowerCase();
    const q = args.join(' ');
    const reply = (t) => sock.sendMessage(jid, { text: t }, { quoted: msg });

    if (cmd === '.uptime' || cmd === '.runtime') {
      const s = Math.floor(process.uptime());
      await reply(`⏱️ Uptime: ${Math.floor(s/3600)}h ${Math.floor(s%3600/60)}m ${s%60}s`);
    }
    if (cmd === '.jid') await reply(`🆔 JID: ${jid}`);
    if (cmd === '.genpass') {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$%';
      let pass = '';
      for (let i = 0; i < 16; i++) pass += chars[Math.floor(Math.random() * chars.length)];
      await reply(`🔐 Password: ${pass}`);
    }
    if (cmd === '.genusername') {
      const names = ['shadow','ghost','king','boss','ninja','alpha','storm','viper','legend','phantom'];
      await reply(`👤 Username: ${names[Math.floor(Math.random()*names.length)]}_${Math.floor(100+Math.random()*900)}`);
    }
    if (cmd === '.fliptext') await reply(q ? q.split('').reverse().join('') : 'Tumia: .fliptext hello');
    if (cmd === '.base64') await reply(q ? Buffer.from(q).toString('base64') : 'Tumia: .base64 hello');
    if (cmd === '.decode64') await reply(q ? Buffer.from(q, 'base64').toString() : 'Tumia: .decode64 aGVsbG8=');
    if (cmd === '.calculate' || cmd === '.calc') {
      if (!/^[0-9+\-*/().\s%]+$/.test(q)) await reply('Tumia: .calculate 25*4+10');
      else await reply(`🧮 ${q} = ${Function('return (' + q + ')')()}`);
    }
    if (cmd === '.bmi') {
      const [kg, m] = args.map(Number);
      await reply(kg && m ? `⚖️ BMI yako: ${(kg/(m*m)).toFixed(1)}` : 'Tumia: .bmi 70 1.75');
    }
    if (cmd === '.getpp') {
      try {
        const pp = await sock.profilePictureUrl(msg.key.participant || jid, 'image');
        await sock.sendMessage(jid, { image: { url: pp }, caption: '🖼️ Profile picture' }, { quoted: msg });
      } catch { await reply('Hakuna profile picture ama iko private.'); }
    }});
}
startBot();
app.listen(process.env.PORT || 3000, () => console.log('Server imewaka'));
