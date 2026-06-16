const express = require('express');
const { Telegraf } = require('telegraf');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

// Veri yapısı
let data = {
  tokens: [],
  messages: [],
  target: '',
  delay: 500,
  isRunning: false
};

let currentBot = null;
let isSpamming = false;
let spamInterval = null;

// Veri yükle
function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    }
  } catch(e) {}
}

// Veri kaydet
function saveData() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch(e) {}
}

// Token Ekle
app.post('/api/token/add', (req, res) => {
  const { token } = req.body;
  if (!token) return res.json({ error: 'Token gerekli' });
  if (data.tokens.includes(token)) return res.json({ error: 'Token zaten var' });
  data.tokens.push(token);
  saveData();
  res.json({ success: true, tokens: data.tokens });
});

// Token Sil
app.post('/api/token/remove', (req, res) => {
  const { token } = req.body;
  data.tokens = data.tokens.filter(t => t !== token);
  saveData();
  res.json({ success: true, tokens: data.tokens });
});

// Mesaj Ekle
app.post('/api/message/add', (req, res) => {
  const { message } = req.body;
  if (!message) return res.json({ error: 'Mesaj gerekli' });
  data.messages.push(message);
  saveData();
  res.json({ success: true, messages: data.messages });
});

// Mesaj Sil
app.post('/api/message/remove', (req, res) => {
  const { index } = req.body;
  if (index === undefined) return res.json({ error: 'Index gerekli' });
  data.messages.splice(index, 1);
  saveData();
  res.json({ success: true, messages: data.messages });
});

// Mesajları Temizle
app.post('/api/message/clear', (req, res) => {
  data.messages = [];
  saveData();
  res.json({ success: true, messages: data.messages });
});

// Hedef ve Delay ayarla
app.post('/api/settings', (req, res) => {
  const { target, delay } = req.body;
  if (target !== undefined) data.target = target;
  if (delay !== undefined) data.delay = parseInt(delay) || 500;
  saveData();
  res.json({ success: true, target: data.target, delay: data.delay });
});

// Başlat
app.post('/api/start', (req, res) => {
  if (isSpamming) return res.json({ error: 'Zaten çalışıyor' });
  if (!data.target) return res.json({ error: 'Hedef belirtilmemiş' });
  if (data.messages.length === 0) return res.json({ error: 'Mesaj yok' });
  if (data.tokens.length === 0) return res.json({ error: 'Token yok' });
  
  data.isRunning = true;
  isSpamming = true;
  saveData();
  startSpam();
  res.json({ success: true });
});

// Durdur
app.post('/api/stop', (req, res) => {
  isSpamming = false;
  data.isRunning = false;
  if (spamInterval) {
    clearTimeout(spamInterval);
    spamInterval = null;
  }
  if (currentBot) {
    try { currentBot.stop(); } catch(e) {}
    currentBot = null;
  }
  saveData();
  res.json({ success: true });
});

// Durum
app.get('/api/status', (req, res) => {
  res.json({
    tokens: data.tokens,
    messages: data.messages,
    target: data.target,
    delay: data.delay,
    isRunning: data.isRunning,
    totalTokens: data.tokens.length,
    totalMessages: data.messages.length
  });
});

// Self-Ping
app.get('/api/ping', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// Sonsuz Spam Döngüsü
async function startSpam() {
  if (!isSpamming) return;
  
  let botIndex = 0;
  
  while (isSpamming) {
    // Botları döndür
    if (botIndex >= data.tokens.length) botIndex = 0;
    const token = data.tokens[botIndex];
    botIndex++;
    
    try {
      const bot = new Telegraf(token);
      currentBot = bot;
      await bot.telegram.sendChatAction(data.target, 'typing');
      
      // Typing efekti (2 saniye)
      await sleep(2000);
      
      // Her mesajı gönder
      for (let i = 0; i < data.messages.length && isSpamming; i++) {
        const msg = data.messages[i];
        try {
          await bot.telegram.sendMessage(data.target, msg);
          console.log(`✓ ${msg.substring(0, 30)}...`);
        } catch(e) {
          console.log(`✗ ${e.message}`);
          // Hata alırsa sonraki bot'a geç
          break;
        }
        
        // Mesaj arası bekleme
        if (i < data.messages.length - 1 && isSpamming) {
          await sleep(data.delay);
        }
      }
      
    } catch(e) {
      console.log(`Bot hatası: ${e.message}`);
      // Hatalı bot'u geç
    }
    
    // Döngü bitince yeniden başla
    if (isSpamming) {
      await sleep(1000);
    }
  }
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// Ana sayfa
const HTML = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Wazer Spammer - Dünyanın En Sağlam Tool'u</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: #0a0a0f;
      color: #e2e8f0;
      font-family: 'Segoe UI', system-ui, sans-serif;
      min-height: 100vh;
    }
    .container {
      max-width: 700px;
      margin: 0 auto;
      padding: 20px;
    }
    .header {
      text-align: center;
      padding: 30px 0 20px;
      border-bottom: 1px solid #1a1a2e;
    }
    .header h1 {
      font-size: 36px;
      background: linear-gradient(135deg, #0088cc, #00ff88);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      font-weight: 900;
      letter-spacing: -1px;
    }
    .header .sub {
      color: #64748b;
      font-size: 13px;
      margin-top: 4px;
    }
    .header .version {
      display: inline-block;
      background: #0088cc20;
      border: 1px solid #0088cc40;
      border-radius: 20px;
      padding: 2px 12px;
      font-size: 10px;
      color: #0088cc;
      margin-top: 6px;
    }
    .card {
      background: #0d0d14;
      border: 1px solid #1a1a2e;
      border-radius: 16px;
      padding: 20px;
      margin-top: 16px;
    }
    .card-title {
      font-size: 12px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 12px;
      border-bottom: 1px solid #1a1a2e;
      padding-bottom: 10px;
    }
    .input-group {
      display: flex;
      gap: 8px;
      margin-bottom: 8px;
    }
    .input-group input, .input-group textarea {
      flex: 1;
      background: #12121e;
      border: 1px solid #1a1a2e;
      border-radius: 10px;
      padding: 10px 14px;
      color: #e2e8f0;
      font-size: 13px;
      outline: none;
      font-family: inherit;
    }
    .input-group input:focus, .input-group textarea:focus {
      border-color: #0088cc;
    }
    .input-group textarea {
      min-height: 120px;
      resize: vertical;
      font-size: 12px;
      line-height: 1.6;
    }
    button {
      border: none;
      border-radius: 10px;
      padding: 10px 18px;
      font-weight: 600;
      cursor: pointer;
      font-size: 13px;
      transition: all 0.2s;
      font-family: inherit;
      white-space: nowrap;
    }
    button:hover { transform: translateY(-1px); }
    .btn-primary { background: linear-gradient(135deg, #0088cc, #0077b6); color: white; }
    .btn-success { background: linear-gradient(135deg, #00cc88, #00aa66); color: white; }
    .btn-danger { background: linear-gradient(135deg, #ff4444, #cc2222); color: white; }
    .btn-warning { background: linear-gradient(135deg, #ff8800, #cc6600); color: white; }
    .btn-secondary { background: #1a1a2e; color: #94a3b8; }
    .btn-sm { padding: 6px 12px; font-size: 11px; }
    .btn-block { width: 100%; padding: 14px; font-size: 16px; font-weight: 800; }
    .flex { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .flex-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .tag {
      display: inline-block;
      background: #1a1a2e;
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 12px;
      margin: 3px 4px 3px 0;
    }
    .tag .remove {
      cursor: pointer;
      color: #ff4444;
      margin-left: 6px;
      font-weight: 700;
    }
    .tag .remove:hover { color: #ff6666; }
    .message-item {
      background: #12121e;
      border: 1px solid #1a1a2e;
      border-radius: 8px;
      padding: 8px 12px;
      margin-bottom: 4px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
    }
    .message-item .index { color: #64748b; font-size: 10px; margin-right: 10px; }
    .message-item .text { flex: 1; word-break: break-word; }
    .message-item .remove-btn {
      color: #ff4444;
      cursor: pointer;
      font-weight: 700;
      font-size: 14px;
      margin-left: 10px;
    }
    .message-item .remove-btn:hover { color: #ff6666; }
    .status {
      display: inline-block;
      padding: 4px 14px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
    }
    .status-running { background: #00cc8820; color: #00cc88; animation: pulse 1.5s infinite; }
    .status-stopped { background: #64748b20; color: #64748b; }
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.5; } }
    .token-list { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
    .token-tag {
      background: #1a1a2e;
      border-radius: 6px;
      padding: 2px 10px;
      font-size: 11px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: 1px solid #1a1a2e;
    }
    .token-tag .del { color: #ff4444; cursor: pointer; font-weight: 700; }
    .token-tag .del:hover { color: #ff6666; }
    .msg-count { color: #64748b; font-size: 11px; margin-left: 8px; }
    .inline { display: inline-flex; align-items: center; gap: 8px; }
    hr { border-color: #1a1a2e; margin: 12px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>WAZER SPAMMER</h1>
      <div class="sub">Dünyanın En Sağlam Spam Tool'u · Sonsuz Döngü · Token Havuzu</div>
      <div class="version">v6.0 · 🔥 ASLA DURMAZ</div>
    </div>

    <!-- Token Bölümü -->
    <div class="card">
      <div class="card-title">🔑 Bot Tokenleri</div>
      <div class="input-group">
        <input type="text" id="tokenInput" placeholder="8821561903:AAHNorlmW...">
        <button class="btn-primary" onclick="addToken()">+ Token Ekle</button>
      </div>
      <div class="token-list" id="tokenList"></div>
    </div>

    <!-- Mesaj Bölümü -->
    <div class="card">
      <div class="card-title">📝 Mesajlar <span class="msg-count" id="msgCount">0 mesaj</span></div>
      <div class="input-group">
        <textarea id="messageInput" placeholder="Nasıl konuşuyorsun sen lağh&#10;Hünkara saygısızlıktan kesinleşmiş&#10;30 sene + muhabbet veririm sana&#10;Yarrak kafalı seni QRQRRRRFA&#10;Sana 200 milyon ceza kestim." rows="5"></textarea>
      </div>
      <div class="flex">
        <button class="btn-primary" onclick="addMessage()">📝 Mesajları Kaydet</button>
        <button class="btn-danger" onclick="clearMessages()">🗑️ Temizle</button>
      </div>
      <div id="messageList" style="margin-top:12px;"></div>
    </div>

    <!-- Ayarlar Bölümü -->
    <div class="card">
      <div class="card-title">⚙️ Hedef & Ayarlar</div>
      <div class="input-group">
        <input type="text" id="targetInput" placeholder="Hedef Chat ID / @username">
        <input type="number" id="delayInput" placeholder="Gecikme (ms)" value="500" style="max-width:120px;">
        <button class="btn-secondary" onclick="saveSettings()">💾 Kaydet</button>
      </div>
      <div class="flex" style="font-size:12px;color:#64748b;margin-top:4px;">
        <span>🎯 Hedef: <span id="targetDisplay">Belirtilmemiş</span></span>
        <span>⏱️ Gecikme: <span id="delayDisplay">500</span> ms</span>
      </div>
    </div>

    <!-- Kontrol Bölümü -->
    <div class="card">
      <div class="card-title">🎮 Kontrol</div>
      <div class="flex" style="gap:10px;">
        <button class="btn-success btn-block" id="startBtn" onclick="startSpam()">▶ BAŞLAT</button>
        <button class="btn-danger btn-block" id="stopBtn" onclick="stopSpam()" style="display:none;">⏹ DURDUR</button>
      </div>
      <div style="margin-top:10px;text-align:center;">
        <span class="status status-stopped" id="statusBadge">⏹ Durdu</span>
        <span style="margin-left:16px;font-size:12px;color:#64748b;">
          🔑 <span id="tokenStatus">0</span> token · 📝 <span id="messageStatus">0</span> mesaj
        </span>
        <button class="btn-sm btn-secondary" onclick="clearLogs()" style="margin-left:12px;">🗑️ Log Temizle</button>
      </div>
      <div id="logContainer" style="margin-top:12px;max-height:200px;overflow-y:auto;background:#0a0a0f;border-radius:10px;padding:10px;font-family:monospace;font-size:11px;"></div>
    </div>
  </div>

  <script>
    let logs = [];
    let statusInterval = null;

    async function api(endpoint, method = 'GET', data = null) {
      try {
        const options = { method, headers: { 'Content-Type': 'application/json' } };
        if (data) options.body = JSON.stringify(data);
        const res = await fetch(endpoint, options);
        const text = await res.text();
        try { return JSON.parse(text); } catch(e) { return { error: text }; }
      } catch(e) { return { error: e.message }; }
    }

    // Token İşlemleri
    async function addToken() {
      const input = document.getElementById('tokenInput');
      const token = input.value.trim();
      if (!token) return alert('Token girin!');
      const res = await api('/api/token/add', 'POST', { token });
      if (res.error) alert(res.error);
      else { input.value = ''; loadStatus(); }
    }

    async function removeToken(token) {
      if (!confirm('Token silinsin mi?')) return;
      const res = await api('/api/token/remove', 'POST', { token });
      if (res.success) loadStatus();
    }

    // Mesaj İşlemleri
    async function addMessage() {
      const input = document.getElementById('messageInput');
      const lines = input.value.split('\\n').filter(l => l.trim());
      if (lines.length === 0) return alert('En az 1 mesaj girin!');
      
      // Her satırı ayrı ayrı ekle
      for (const line of lines) {
        await api('/api/message/add', 'POST', { message: line.trim() });
      }
      input.value = '';
      loadStatus();
    }

    async function removeMessage(index) {
      if (!confirm('Mesaj silinsin mi?')) return;
      await api('/api/message/remove', 'POST', { index });
      loadStatus();
    }

    async function clearMessages() {
      if (!confirm('Tüm mesajlar silinsin mi?')) return;
      await api('/api/message/clear', 'POST');
      loadStatus();
    }

    // Ayarlar
    async function saveSettings() {
      const target = document.getElementById('targetInput').value.trim();
      const delay = parseInt(document.getElementById('delayInput').value) || 500;
      const res = await api('/api/settings', 'POST', { target, delay });
      if (res.success) {
        loadStatus();
        alert('✅ Ayarlar kaydedildi!');
      }
    }

    // Spam Kontrol
    async function startSpam() {
      const res = await api('/api/start', 'POST');
      if (res.error) alert('Hata: ' + res.error);
      else loadStatus();
    }

    async function stopSpam() {
      await api('/api/stop', 'POST');
      loadStatus();
    }

    function clearLogs() {
      logs = [];
      document.getElementById('logContainer').innerHTML = '';
    }

    function addLog(msg, type = 'info') {
      const time = new Date().toLocaleTimeString('tr-TR');
      logs.unshift({ msg, type, time });
      if (logs.length > 100) logs.pop();
      renderLogs();
    }

    function renderLogs() {
      const container = document.getElementById('logContainer');
      let html = '';
      for (const log of logs.slice(0, 50)) {
        let color = '#94a3b8';
        if (log.type === 'success') color = '#00cc88';
        else if (log.type === 'error') color = '#ff4444';
        else if (log.type === 'warn') color = '#ff8800';
        html += `<div style="padding:2px 0;border-bottom:1px solid #0d0d14;color:${color}">
          <span style="color:#64748b;">[${log.time}]</span> ${log.msg}
        </div>`;
      }
      container.innerHTML = html || '<div style="color:#64748b;text-align:center;">Log bekleniyor...</div>';
    }

    // Durum Güncelleme
    async function loadStatus() {
      try {
        const res = await api('/api/status');
        if (res.error) return;
        
        // Tokenleri göster
        const tokenList = document.getElementById('tokenList');
        if (res.tokens.length === 0) {
          tokenList.innerHTML = '<span style="color:#64748b;font-size:12px;">Token yok</span>';
        } else {
          tokenList.innerHTML = res.tokens.map(t => 
            `<span class="token-tag">🔑 ${t.substring(0, 12)}... <span class="del" onclick="removeToken('${t}')">✕</span></span>`
          ).join('');
        }
        document.getElementById('tokenStatus').innerHTML = res.tokens.length;
        
        // Mesajları göster
        const messageList = document.getElementById('messageList');
        if (res.messages.length === 0) {
          messageList.innerHTML = '<div style="color:#64748b;font-size:12px;text-align:center;padding:10px;">Mesaj yok</div>';
        } else {
          messageList.innerHTML = res.messages.map((m, i) => 
            `<div class="message-item">
              <span><span class="index">#${i+1}</span><span class="text">${m}</span></span>
              <span class="remove-btn" onclick="removeMessage(${i})">✕</span>
            </div>`
          ).join('');
        }
        document.getElementById('msgCount').innerHTML = res.messages.length + ' mesaj';
        document.getElementById('messageStatus').innerHTML = res.messages.length;
        
        // Hedef ve Delay
        document.getElementById('targetDisplay').innerHTML = res.target || 'Belirtilmemiş';
        document.getElementById('delayDisplay').innerHTML = res.delay || 500;
        document.getElementById('targetInput').value = res.target || '';
        document.getElementById('delayInput').value = res.delay || 500;
        
        // Durum
        const isRunning = res.isRunning || false;
        const badge = document.getElementById('statusBadge');
        const startBtn = document.getElementById('startBtn');
        const stopBtn = document.getElementById('stopBtn');
        
        if (isRunning) {
          badge.className = 'status status-running';
          badge.innerHTML = '▶ Çalışıyor';
          startBtn.style.display = 'none';
          stopBtn.style.display = 'block';
        } else {
          badge.className = 'status status-stopped';
          badge.innerHTML = '⏹ Durdu';
          startBtn.style.display = 'block';
          stopBtn.style.display = 'none';
        }
        
      } catch(e) {}
    }

    // Her 2 saniyede güncelle
    setInterval(loadStatus, 2000);
    loadStatus();

    // Enter ile mesaj ekleme
    document.getElementById('messageInput').addEventListener('keydown', function(e) {
      if (e.key === 'Enter' && e.shiftKey) {
        e.preventDefault();
        addMessage();
      }
    });
  </script>
</body>
</html>`;

app.get('/', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(HTML);
});

// Başlat
loadData();
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════╗
║     🔥 WAZER SPAMMER v6.0               ║
║     Dünyanın En Sağlam Spam Tool'u      ║
║                                          ║
║     🚀 http://localhost:${PORT}          ║
║     ♾️  ASLA DURMAZ - SONSUZ DÖNGÜ       ║
║     🔑 Token Havuzu - Yedekleme          ║
╚══════════════════════════════════════════╝
  `);
});