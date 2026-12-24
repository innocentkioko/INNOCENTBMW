const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, downloadMediaMessage } = require('@whiskeysockets/baileys');
const express = require('express');
const pino = require('pino');
const QRCode = require('qrcode');

const app = express();
let qrImage = '';
let pairingCode = '';
let sock;
const antilinkGroups = new Set();
const startTime = Date.now();

app.get('/', (req, res) => {
  res.send(`<h1>INNOCENTBMW BOT</h1>${qrImage ? `<img src="${qrImage}" width="300">` : '<p>Bot iko online ama inawaka...</p>'}${pairingCode ? `<h2>Pairing Code: ${pairingCode}</h2>` : ''}`);
});
app.get('/pair/:number', async (req, res) => {
  try {
    const number = req.params.number.replace(/\D/g, '');
    for (let i = 0; i < 30 && !qrImage; i++) {
      await new Promise(r => setTimeout(r, 1000));
    }
    if (!qrImage) return res.send('Bot haijawa ready, refresh baada ya sekunde 10');
    const pairingCode = await sock.requestPairingCode(number);
    res.send(`Pairing Code: ${pairingCode}`);
  } catch (e) { res.send('Error: ' + e.message); }
});
app.listen(process.env.PORT || 3000, () => console.log('Server imewaka'));

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }), printQRInTerminal: false });

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async (u) => {
    if (u.qr) qrImage = await QRCode.toDataURL(u.qr);
    if (u.connection === 'open') { qrImage = ''; pairingCode = ''; console.log('Bot imeconnect!'); }
    if (u.connection === 'close') {
      const code = u.lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) startBot();
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message) return;
    const jid = msg.key.remoteJid;
    const sender = msg.key.participant || jid;
    if (jid === 'status@broadcast') {
  await sock.readMessages([msg.key]);
  const emojis = ['❤️','🔥','😍','👏','💯','😮','🥰','✨'];
  const emoji = emojis[Math.floor(Math.random() * emojis.length)];
  await sock.sendMessage('status@broadcast', {
    react: { text: emoji, key: msg.key }
  }, { statusJidList: [sender] });
  return;
    }
    const isGroup = jid.endsWith('@g.us');
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || msg.message.imageMessage?.caption || msg.message.videoMessage?.caption || '';
    const reply = (t) => sock.sendMessage(jid, { text: t }, { quoted: msg });

    if (isGroup && antilinkGroups.has(jid) && /chat\.whatsapp\.com|https?:\/\//i.test(text) && !msg.key.fromMe) {
      await sock.sendMessage(jid, { delete: msg.key });
      return reply('🚫 Link hairuhusiwi hapa!');
    }
    if (!text.startsWith('.')) return;

    const args = text.trim().split(/\s+/);
    const cmd = (args.shift() || '').toLowerCase();
    const q = args.join(' ');
    const mentioned = msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const quoted = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;

    const groupMeta = async () => isGroup ? await sock.groupMetadata(jid) : null;
    const isAdmin = async () => {
      const meta = await groupMeta();
      return meta?.participants.find(p => p.id === sender)?.admin;
    };

    if (cmd === '.ping') await reply('🏓 Pong! INNOCENTBMW iko online.');
    if (cmd === '.alive') await reply('✅ INNOCENTBMW iko alive na inafanya kazi!');
    if (cmd === '.owner') await reply('👑 Owner: Innocent Kioko');
    if (cmd === '.menu' || cmd === '.help') await reply(`🤖 *INNOCENTBMW MENU*\n\n👑 *Owner*\n.alive .ping .uptime .owner .jid .block .unblock\n\n👥 *Group*\n.tagall .hidetag .kick .promote .demote .antilink .groupinfo .link\n\n🛠️ *Tools*\n.calculate .bmi .genpass .genusername .fliptext .base64 .decode64 .getpp .vv .toimage\n\n🤖 *AI*\n.ai .gpt\n\n😂 *Fun*\n.joke .quote .fact .truth .dare .rate .ship .coinflip .dice`);

    if (cmd === '.uptime' || cmd === '.runtime') {
      const s = Math.floor((Date.now() - startTime) / 1000);
      await reply(`⏱️ Uptime: ${Math.floor(s/3600)}h ${Math.floor(s%3600/60)}m ${s%60}s`);
    }
    if (cmd === '.jid') await reply(`🆔 JID: ${jid}\n👤 Sender: ${sender}`);
    if (cmd === '.genpass') {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$%';
      let pass = ''; for (let i = 0; i < 16; i++) pass += chars[Math.floor(Math.random() * chars.length)];
      await reply(`🔐 Password: ${pass}`);
    }
    if (cmd === '.genusername') {
      const n = ['shadow','ghost','king','boss','ninja','alpha','storm','viper','legend','phantom'];
      await reply(`👤 Username: ${n[Math.floor(Math.random()*n.length)]}_${Math.floor(100+Math.random()*900)}`);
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
        const target = mentioned[0] || sender;
        const pp = await sock.profilePictureUrl(target, 'image');
        await sock.sendMessage(jid, { image: { url: pp }, caption: '🖼️ Profile picture' }, { quoted: msg });
      } catch { await reply('Hakuna profile picture ama iko private.'); }
    }
    if (cmd === '.ai' || cmd === '.gpt') {
      if (!q) return reply('Tumia: .ai habari yako');
      try {
        await reply('🤖 Nafikiria...');
        const r = await fetch('https://text.pollinations.ai/' + encodeURIComponent(q));
        await reply(await r.text());
      } catch { await reply('AI imefail, jaribu tena.'); }
    }
    if (cmd === '.vv' || cmd === '.vv2' || cmd === '.toimage') {
      try {
        const mediaMsg = quoted?.viewOnceMessageV2?.message || quoted?.viewOnceMessage?.message || quoted;
        const type = mediaMsg?.imageMessage ? 'image' : mediaMsg?.videoMessage ? 'video' : mediaMsg?.stickerMessage ? 'image' : null;
        if (!type) return reply('Reply kwa view-once ama sticker ukitumia .vv');
        const buffer = await downloadMediaMessage({ message: mediaMsg, key: msg.key }, 'buffer', {});
        await sock.sendMessage(jid, type === 'image' ? { image: buffer, caption: '👁️ INNOCENTBMW' } : { video: buffer, caption: '👁️ INNOCENTBMW' }, { quoted: msg });
      } catch { await reply('Imeshindwa ku-download hiyo media.'); }
    }

    if (cmd === '.tagall' || cmd === '.hidetag') {
      if (!isGroup) return reply('Hii ni ya group pekee.');
      const meta = await groupMeta();
      const members = meta.participants.map(p => p.id);
      const txt = cmd === '.tagall' ? `📢 ${q || 'Attention!'}\n\n` + members.map(m => '@' + m.split('@')[0]).join('\n') : (q || '👀');
      await sock.sendMessage(jid, { text: txt, mentions: members }, { quoted: msg });
    }
    if (['.kick','.promote','.demote'].includes(cmd)) {
      if (!isGroup) return reply('Hii ni ya group pekee.');
      if (!await isAdmin() && !msg.key.fromMe) return reply('Wewe si admin.');
      if (!mentioned.length) return reply(`Tumia: ${cmd} @mtu`);
      const action = cmd === '.kick' ? 'remove' : cmd === '.promote' ? 'promote' : 'demote';
      await sock.groupParticipantsUpdate(jid, mentioned, action);
      await reply(`✅ ${cmd} imefanyika.`);
    }
    if (cmd === '.antilink') {
      if (!isGroup) return reply('Hii ni ya group pekee.');
      if (q === 'on') { antilinkGroups.add(jid); await reply('🚫 Antilink ON'); }
      else if (q === 'off') { antilinkGroups.delete(jid); await reply('✅ Antilink OFF'); }
      else await reply('Tumia: .antilink on / off');
    }
    if (cmd === '.groupinfo') {
      if (!isGroup) return reply('Hii ni ya group pekee.');
      const meta = await groupMeta();
      await reply(`👥 *${meta.subject}*\nMembers: ${meta.participants.length}\nDesc: ${meta.desc || '-'}`);
    }
    if (cmd === '.link' || cmd === '.grouplink') {
      if (!isGroup) return reply('Hii ni ya group pekee.');
      try { await reply('🔗 https://chat.whatsapp.com/' + await sock.groupInviteCode(jid)); }
      catch { await reply('Bot lazima iwe admin kupata link.'); }
    }
    if (cmd === '.block' || cmd === '.unblock') {
      const target = mentioned[0] || (isGroup ? sender : jid);
      await sock.updateBlockStatus(target, cmd === '.block' ? 'block' : 'unblock');
      await reply(`✅ ${cmd} imefanyika.`);
    }

    const jokes = ['Kwa nini simu ilienda shule? Ilitaka kuwa smart phone 😂','Mwalimu: 2+2? Mwanafunzi: Inategemea network 😂'];
    const quotes = ['Usikate tamaa, mwanzo ni mgumu.','Kazi bila malengo ni kelele tu.','Leo ni siku yako, itumie.'];
    const facts = ['Octopus ana mioyo mitatu.','Asali haiharibiki haraka, inaweza kukaa miaka mingi.','Banana ni berry kimaumbile.'];
    if (cmd === '.joke') await reply(jokes[Math.floor(Math.random()*jokes.length)]);
    if (cmd === '.quote') await reply('💬 ' + quotes[Math.floor(Math.random()*quotes.length)]);
    if (cmd === '.fact') await reply('🧠 ' + facts[Math.floor(Math.random()*facts.length)]);
    if (cmd === '.truth') await reply('🤔 Truth: Umewahi kulala ukiwa umevaa viatu?');
    if (cmd === '.dare') await reply('🔥 Dare: Tuma voice note ukiimba sekunde 10.');
    if (cmd === '.rate') await reply(`⭐ ${q || 'Wewe'}: ${Math.floor(Math.random()*101)}%`);
    if (cmd === '.ship') await reply(`💘 Compatibility: ${Math.floor(Math.random()*101)}%`);
    if (cmd === '.coinflip') await reply(Math.random() < 0.5 ? '🪙 Heads' : '🪙 Tails');
    if (cmd === '.dice') await reply(`🎲 ${1 + Math.floor(Math.random()*6)}`);
  });
}
startBot();
