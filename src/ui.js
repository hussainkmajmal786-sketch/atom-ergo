// Atom's chat page: one self-contained HTML document (no build step, no CDN).
// Written with String.raw, so the client script below avoids backticks and "${".

export function renderPage() {
  return PAGE;
}

const PAGE = String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<title>Atom</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='6' fill='%23ff9933'/%3E%3Cellipse cx='32' cy='32' rx='26' ry='10' fill='none' stroke='%23ff9933' stroke-width='4'/%3E%3Cellipse cx='32' cy='32' rx='26' ry='10' fill='none' stroke='%2322a35a' stroke-width='4' transform='rotate(60 32 32)'/%3E%3Cellipse cx='32' cy='32' rx='26' ry='10' fill='none' stroke='%233b82f6' stroke-width='4' transform='rotate(120 32 32)'/%3E%3C/svg%3E">
<style>
:root{--bg:#0f1115;--panel:#161920;--panel2:#1d212b;--line:#2a2f3b;--text:#e8eaf0;--muted:#9aa1b2;--accent:#ff9933;--user:#22304a;--code:#0b0d11;--danger:#f87171}
@media (prefers-color-scheme: light){:root{--bg:#f7f7f8;--panel:#ffffff;--panel2:#f0f1f4;--line:#e2e4ea;--text:#1b1e25;--muted:#5f6675;--user:#e6eefc;--code:#f3f4f6}}
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{background:var(--bg);color:var(--text);font:15px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","Noto Sans Malayalam","Noto Sans Devanagari",sans-serif;display:flex}
button{font:inherit;color:inherit;cursor:pointer}
aside{width:260px;background:var(--panel);border-right:1px solid var(--line);display:flex;flex-direction:column;padding:12px;gap:8px}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:18px;padding:4px 6px 10px}
.brand svg{width:28px;height:28px}
.new{border:1px solid var(--line);background:var(--panel2);border-radius:10px;padding:10px;text-align:left}
.new:hover,.chat:hover{border-color:var(--accent)}
#chats{flex:1;overflow:auto;display:flex;flex-direction:column;gap:4px}
.chat{display:flex;align-items:center;gap:6px;border:1px solid transparent;background:none;border-radius:8px;padding:8px;text-align:left;white-space:nowrap;overflow:hidden}
.chat span{flex:1;overflow:hidden;text-overflow:ellipsis}
.chat.on{background:var(--panel2);border-color:var(--line)}
.chat .del{opacity:0;border:0;background:none;color:var(--muted);padding:0 4px}
.chat:hover .del{opacity:1}
.foot{font-size:12px;color:var(--muted);padding:6px}
main{flex:1;display:flex;flex-direction:column;min-width:0}
header{display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid var(--line)}
header .menu{display:none;border:0;background:none;font-size:20px}
.badge{font-size:12px;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:2px 10px}
.badge.mock{color:var(--accent);border-color:var(--accent)}
#log{flex:1;overflow:auto;padding:24px 16px}
.wrap{max-width:780px;margin:0 auto}
.msg{display:flex;gap:12px;margin:0 0 22px}
.msg .who{width:30px;height:30px;border-radius:8px;flex:none;display:grid;place-items:center;font-size:13px;font-weight:700;background:var(--panel2)}
.msg.user{flex-direction:row-reverse}
.msg.user .body{background:var(--user);border-radius:14px;padding:10px 14px;max-width:85%}
.msg .body{min-width:0;overflow-wrap:anywhere}
.msg .body p{margin:0 0 10px}.msg .body p:last-child{margin:0}
.msg .body pre{background:var(--code);border:1px solid var(--line);border-radius:10px;padding:12px;overflow:auto;position:relative}
.msg .body code{font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.msg .body :not(pre)>code{background:var(--panel2);padding:1px 5px;border-radius:5px}
.msg .body a{color:var(--accent)}
.copy{position:absolute;top:6px;right:6px;font-size:12px;border:1px solid var(--line);background:var(--panel);border-radius:6px;padding:2px 8px}
.meta{font-size:12px;color:var(--muted);margin-top:6px}
.err{color:var(--danger)}
.thinking{color:var(--muted);font-style:italic}
.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--accent);animation:p 1s infinite alternate}
@keyframes p{to{opacity:.25}}
.empty{text-align:center;color:var(--muted);margin-top:14vh}
.empty h1{color:var(--text);font-size:28px;margin:12px 0 6px}
.ideas{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:20px}
.ideas button{border:1px solid var(--line);background:var(--panel);border-radius:999px;padding:8px 14px}
form{padding:12px 16px calc(14px + env(safe-area-inset-bottom))}
.box{max-width:780px;margin:0 auto;display:flex;gap:8px;align-items:flex-end;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:8px}
textarea{flex:1;resize:none;border:0;outline:0;background:none;color:var(--text);font:inherit;max-height:200px;padding:6px 8px}
.send{border:0;border-radius:10px;background:var(--accent);color:#111;font-weight:700;padding:8px 14px}
.send:disabled{opacity:.4;cursor:default}
.note{max-width:780px;margin:6px auto 0;text-align:center;font-size:12px;color:var(--muted)}
dialog{border:1px solid var(--line);background:var(--panel);color:var(--text);border-radius:14px;padding:20px;max-width:340px}
dialog input{width:100%;padding:10px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--text);margin:10px 0}
@media (max-width:760px){aside{position:fixed;inset:0 auto 0 0;z-index:5;transform:translateX(-100%);transition:transform .2s}aside.open{transform:none}header .menu{display:block}}
</style>
</head>
<body>
<aside id="side">
  <div class="brand"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="6" fill="#ff9933"/><ellipse cx="32" cy="32" rx="26" ry="10" fill="none" stroke="#ff9933" stroke-width="4"/><ellipse cx="32" cy="32" rx="26" ry="10" fill="none" stroke="#22a35a" stroke-width="4" transform="rotate(60 32 32)"/><ellipse cx="32" cy="32" rx="26" ry="10" fill="none" stroke="#3b82f6" stroke-width="4" transform="rotate(120 32 32)"/></svg>Atom</div>
  <button class="new" id="newChat">+ New chat</button>
  <div id="chats"></div>
  <div class="foot">Chats are saved only in this browser.</div>
</aside>
<main>
  <header><button class="menu" id="menu" aria-label="Chats">&#9776;</button><strong id="title">Atom</strong><span class="badge" id="badge">connecting…</span></header>
  <div id="log"><div class="wrap" id="wrap"></div></div>
  <form id="form">
    <div class="box"><textarea id="input" rows="1" placeholder="Message Atom…" autofocus></textarea><button class="send" id="send" type="submit">Send</button></div>
    <div class="note">Atom can make mistakes. Check important facts.</div>
  </form>
</main>
<dialog id="pass"><form method="dialog" id="passForm"><strong>Enter Atom's passcode</strong><input id="passInput" type="password" autocomplete="current-password"><button class="send" type="submit">Unlock</button></form></dialog>
<script>
(function(){
  var $ = function(id){ return document.getElementById(id); };
  var KEY = 'atom.chats.v1', PASS = 'atom.passcode';
  var chats = load(), current = null, busy = false, controller = null;

  function load(){ try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function save(){ localStorage.setItem(KEY, JSON.stringify(chats.slice(0, 100))); }
  function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function esc(s){ return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

  // Small, safe Markdown: text is escaped first, then a few patterns are turned into tags.
  function inline(s){
    return s
      .replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
      .replace(/(https:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
  }
  function md(src){
    var parts = src.split(/\x60\x60\x60/), html = '';
    for (var i = 0; i < parts.length; i++) {
      if (i % 2) {
        var code = parts[i].replace(/^[\w+-]*\n/, '');
        html += '<pre><button class="copy" type="button">Copy</button><code>' + esc(code.replace(/\n$/, '')) + '</code></pre>';
        continue;
      }
      var blocks = parts[i].split(/\n{2,}/);
      for (var b = 0; b < blocks.length; b++) {
        var blk = blocks[b].trim(); if (!blk) continue;
        var lines = blk.split('\n');
        if (lines.every(function(l){ return /^\s*[-*•]\s+/.test(l); })) {
          html += '<ul>' + lines.map(function(l){ return '<li>' + inline(esc(l.replace(/^\s*[-*•]\s+/, ''))) + '</li>'; }).join('') + '</ul>';
        } else if (lines.every(function(l){ return /^\s*\d+[.)]\s+/.test(l); })) {
          html += '<ol>' + lines.map(function(l){ return '<li>' + inline(esc(l.replace(/^\s*\d+[.)]\s+/, ''))) + '</li>'; }).join('') + '</ol>';
        } else if (/^#{1,4}\s/.test(blk) && lines.length === 1) {
          html += '<p><strong>' + inline(esc(blk.replace(/^#+\s/, ''))) + '</strong></p>';
        } else {
          html += '<p>' + lines.map(function(l){ return inline(esc(l)); }).join('<br>') + '</p>';
        }
      }
    }
    return html;
  }

  function renderList(){
    var box = $('chats'); box.innerHTML = '';
    chats.forEach(function(c){
      var el = document.createElement('div');
      el.className = 'chat' + (current && c.id === current.id ? ' on' : '');
      el.innerHTML = '<span></span><button class="del" title="Delete chat">✕</button>';
      el.firstChild.textContent = c.title || 'New chat';
      el.onclick = function(){ open(c.id); $('side').classList.remove('open'); };
      el.lastChild.onclick = function(ev){ ev.stopPropagation(); chats = chats.filter(function(x){ return x.id !== c.id; }); save(); if (current && current.id === c.id) newChat(); else renderList(); };
      box.appendChild(el);
    });
  }

  function bubble(role, html, meta){
    var el = document.createElement('div');
    el.className = 'msg ' + role;
    el.innerHTML = '<div class="who">' + (role === 'user' ? 'You' : 'A') + '</div><div><div class="body"></div><div class="meta"></div></div>';
    el.querySelector('.body').innerHTML = html;
    if (meta) el.querySelector('.meta').textContent = meta;
    $('wrap').appendChild(el);
    return el;
  }

  function costText(m){ return m.costUsd ? ('≈ $' + m.costUsd.toFixed(4) + ' · ' + (m.usage ? m.usage.inputTokens + ' in / ' + m.usage.outputTokens + ' out tokens' : '')) : ''; }

  function renderChat(){
    var w = $('wrap'); w.innerHTML = '';
    if (!current || !current.messages.length) {
      w.innerHTML = '<div class="empty"><h1>Namaste, I\'m Atom</h1><div>Ask me anything, in English, Malayalam, Hindi or your language.</div><div class="ideas"></div></div>';
      ['Explain KTU grading in simple words', 'Write a Python script to rename files', 'ESP32 vs Arduino Uno for a smart home?', 'Plan a 2-day trip to Munnar'].forEach(function(t){
        var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = function(){ $('input').value = t; submit(); };
        w.querySelector('.ideas').appendChild(b);
      });
      return;
    }
    current.messages.forEach(function(m){ bubble(m.role, m.role === 'user' ? '<p>' + esc(m.content).replace(/\n/g, '<br>') + '</p>' : md(m.content), m.role === 'assistant' ? costText(m) : ''); });
    scroll();
  }

  function scroll(){ var l = $('log'); l.scrollTop = l.scrollHeight; }
  function open(id){ current = chats.find(function(c){ return c.id === id; }) || null; renderList(); renderChat(); }
  function newChat(){ current = null; renderList(); renderChat(); $('input').focus(); }

  function setBusy(b){ busy = b; $('send').textContent = b ? 'Stop' : 'Send'; }

  async function submit(){
    if (busy) { if (controller) controller.abort(); return; }
    var text = $('input').value.trim(); if (!text) return;
    $('input').value = ''; grow();
    if (!current) { current = { id: uid(), title: text.slice(0, 40), messages: [] }; chats.unshift(current); }
    current.messages.push({ role: 'user', content: text }); save(); renderList(); renderChat();
    var out = bubble('assistant', '<span class="dot"></span>');
    var body = out.querySelector('.body'), meta = out.querySelector('.meta');
    var reply = { role: 'assistant', content: '' };
    setBusy(true); controller = new AbortController();
    try {
      var res = await fetch('/api/chat', {
        method: 'POST', signal: controller.signal,
        headers: { 'content-type': 'application/json', 'x-atom-passcode': localStorage.getItem(PASS) || '' },
        body: JSON.stringify({ messages: current.messages.map(function(m){ return { role: m.role, content: m.content }; }) })
      });
      if (res.status === 401) { out.remove(); askPass(); return; }
      if (!res.ok || !res.body) { var j = await res.json().catch(function(){ return {}; }); throw new Error(j.error || ('Error ' + res.status)); }
      var reader = res.body.getReader(), dec = new TextDecoder(), buf = '';
      while (true) {
        var r = await reader.read(); if (r.done) break;
        buf += dec.decode(r.value, { stream: true });
        var i;
        while ((i = buf.indexOf('\n\n')) !== -1) {
          var raw = buf.slice(0, i); buf = buf.slice(i + 2);
          var ev = (raw.match(/^event: (.*)$/m) || [])[1], data = JSON.parse((raw.match(/^data: (.*)$/m) || [, '{}'])[1]);
          if (ev === 'thinking' && !reply.content) body.innerHTML = '<span class="thinking">Thinking…</span>';
          if (ev === 'delta') { reply.content += data.text; body.innerHTML = md(reply.content) + '<span class="dot"></span>'; scroll(); }
          if (ev === 'done') { reply.usage = data.usage; reply.costUsd = data.costUsd; meta.textContent = costText(reply); }
          if (ev === 'error') throw new Error(data.message);
        }
      }
      body.innerHTML = md(reply.content || '(no answer)');
    } catch (e) {
      if (e.name === 'AbortError') { body.innerHTML = md(reply.content) + '<p class="meta">Stopped.</p>'; }
      else { body.innerHTML = (reply.content ? md(reply.content) : '') + '<p class="err"></p>'; body.querySelector('.err').textContent = e.message; }
    } finally {
      if (reply.content) { current.messages.push(reply); save(); }
      else {
        // Nothing came back: drop the unanswered message and put it back in the box to retry.
        current.messages.pop();
        if (!$('input').value) { $('input').value = text; grow(); }
        if (!current.messages.length) { var gone = current; chats = chats.filter(function(c){ return c !== gone; }); current = null; }
        save();
      }
      setBusy(false); controller = null; renderList(); scroll();
    }
  }

  function askPass(){ $('passInput').value = ''; $('pass').showModal(); }
  $('passForm').onsubmit = function(){ localStorage.setItem(PASS, $('passInput').value); setTimeout(submit, 0); };

  function grow(){ var t = $('input'); t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 200) + 'px'; }
  $('input').addEventListener('input', grow);
  $('input').addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
  $('form').onsubmit = function(e){ e.preventDefault(); submit(); };
  $('newChat').onclick = newChat;
  $('menu').onclick = function(){ $('side').classList.toggle('open'); };
  $('wrap').addEventListener('click', function(e){
    if (!e.target.classList.contains('copy')) return;
    navigator.clipboard.writeText(e.target.nextSibling.textContent); e.target.textContent = 'Copied'; setTimeout(function(){ e.target.textContent = 'Copy'; }, 1200);
  });

  fetch('/api/config').then(function(r){ return r.json(); }).then(function(c){
    var b = $('badge'); b.textContent = c.backend === 'mock' ? 'mock mode, no AWS' : 'Amazon Ergo · ' + c.model;
    if (c.backend === 'mock') b.classList.add('mock');
  }).catch(function(){ $('badge').textContent = 'offline'; });

  renderList(); renderChat();
})();
</script>
</body>
</html>`;
