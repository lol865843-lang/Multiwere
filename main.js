// MultiWere Ai: сервер + приложение в одном файле (Deno Deploy)
// Ключи сюда НЕ вписывать! Они добавляются в Environment variables:
// GEMINI_KEY, GROQ_KEY, OPENROUTER_KEY (хватит и одного)

const G = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const PROVIDERS = [
  ["GEMINI_KEY", G, "gemini-flash-latest"],
  ["GEMINI_KEY", G, "gemini-3.5-flash-lite"],
  ["GEMINI_KEY", G, "gemini-3.1-flash-lite"],
  ["GROQ_KEY", "https://api.groq.com/openai/v1/chat/completions", "openai/gpt-oss-120b"],
  ["GROQ_KEY", "https://api.groq.com/openai/v1/chat/completions", "openai/gpt-oss-20b"],
  ["OPENROUTER_KEY", "https://openrouter.ai/api/v1/chat/completions", "openrouter/free"],
];
const PER_MINUTE = 10; // сообщений в минуту с одного IP
const hits = new Map();

function limited(ip) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const a = (hits.get(ip) || []).filter(t => now - t < 60000);
  a.push(now); hits.set(ip, a);
  return a.length > PER_MINUTE;
}
const reply = (data, status = 200) => Response.json(data, { status });

async function chat(req, env) {
  if (limited((req.headers.get("x-forwarded-for") || "").split(",")[0])) return reply({ error: "Слишком часто. Подождите минуту." }, 429);
  let messages;
  try {
    messages = (await req.json()).messages.slice(-20).map(m => ({
      role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 12000) }));
  } catch { return reply({ error: "Неверный запрос." }, 400); }
  messages.unshift({ role: "system", content: "Ты MultiWere Ai, дружелюбный ИИ-помощник. Отвечай на языке пользователя." });
  const list = PROVIDERS.filter(p => env[p[0]]);
  if (!list.length) return reply({ error: "На сервере не добавлен ни один ключ." }, 500);
  for (const [k, url, model] of list) {
    try {
      const r = await fetch(url, {
        method: "POST", signal: AbortSignal.timeout(25000),
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + env[k].trim() },
        body: JSON.stringify({ model, messages }),
      });
      if (!r.ok) { console.log(model, r.status, (await r.text()).slice(0, 300)); continue; }
      const text = (await r.json()).choices?.[0]?.message?.content;
      if (text) return reply({ text });
    } catch (e) { console.log(model, String(e)); }
  }
  return reply({ error: "Все модели сейчас заняты или лимит кончился. Попробуйте позже." }, 503);
}

const HTML = "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content\">\n<title>MultiWere Ai</title>\n<style>\n*{box-sizing:border-box;margin:0}\n:root{--bg:#151517;--side:#1d1d20;--card:#2c2c2e;--text:#ececec;--mut:#94949c;--acc:#4d6bfe}\nhtml,body{height:100%}\nbody{background:var(--bg);color:var(--text);font:16px/1.5 system-ui,sans-serif;display:flex;flex-direction:column;height:100dvh}\nbutton,input,textarea{font:inherit;color:inherit}\nbutton{background:none;border:0;cursor:pointer}\nheader{display:flex;align-items:center;padding:8px;gap:8px}\nheader b{flex:1;text-align:center}\n.ic{width:44px;height:44px;font-size:22px;border-radius:12px}\n#chat{flex:1;overflow-y:auto;padding:12px 16px}\n.wrap{max-width:760px;margin:auto}\n.msg{margin:16px 0;overflow-wrap:anywhere;white-space:pre-wrap}\n.user{background:var(--card);border-radius:18px;padding:10px 14px;width:fit-content;max-width:88%;margin-left:auto}\n.msg pre{background:#0b0b0c;border-radius:10px;padding:12px;overflow-x:auto;font-size:13px;white-space:pre}\n.msg code{font-family:monospace;background:#242427;border-radius:4px}\n.copy{color:var(--mut);font-size:13px;padding:6px 0;display:block}\n.hello{text-align:center;margin-top:25vh;font-size:24px}\n.hello small{display:block;color:var(--mut);font-size:15px;margin-top:8px}\n.bar{padding:8px 12px calc(12px + env(safe-area-inset-bottom))}\n.box{display:flex;align-items:flex-end;background:var(--card);border-radius:24px;padding:6px;max-width:760px;margin:auto}\ntextarea{flex:1;background:none;border:0;outline:0;resize:none;padding:9px 12px;max-height:150px}\n#send{background:var(--acc);border-radius:50%;width:42px;height:42px;font-size:20px}\n#side{position:fixed;inset:0 auto 0 0;width:min(300px,82%);background:var(--side);transform:translateX(-100%);transition:.2s;z-index:3;display:flex;flex-direction:column;padding:12px}\n#side.on{transform:none}\n#shade{position:fixed;inset:0;background:#0009;z-index:2;display:none}\n#shade.on{display:block}\n.btn{background:var(--acc);border-radius:12px;padding:12px;width:100%}\n#list{flex:1;overflow-y:auto;margin-top:12px}\n.row{display:flex;border-radius:10px}\n.row.cur{background:var(--card)}\n.row button:first-child{flex:1;text-align:left;padding:11px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}\n.row button:last-child{padding:0 12px;color:var(--mut)}\ndialog{background:var(--side);color:var(--text);border:1px solid #333;border-radius:18px;padding:20px;width:min(400px,92%);margin:auto}\ndialog::backdrop{background:#000a}\ndialog label{display:block;margin:16px 0 6px;color:var(--mut);font-size:14px}\ndialog input{width:100%;background:var(--card);border:0;border-radius:10px;padding:12px}\ndialog a{color:#8da1ff}\ndialog .btn{margin-top:18px}\n</style>\n</head>\n<body>\n<header>\n  <button class=\"ic\" id=\"menu\" aria-label=\"Чаты\">☰</button>\n  <b>MultiWere Ai</b>\n  <span class=\"ic\"></span>\n</header>\n<div id=\"chat\"><div class=\"wrap\" id=\"msgs\"></div></div>\n<div class=\"bar\"><div class=\"box\">\n  <textarea id=\"inp\" rows=\"1\" placeholder=\"Напишите сообщение...\"></textarea>\n  <button id=\"send\" aria-label=\"Отправить\">↑</button>\n</div></div>\n<div id=\"shade\"></div>\n<aside id=\"side\"><button class=\"btn\" id=\"new\">+ Новый чат</button><div id=\"list\"></div></aside>\n<script>\nconst $=id=>document.getElementById(id);\nconst get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};\nconst put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};\nlet chats=get('chats',[]), cur=null, ctl=null;\nconst esc=s=>s.replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]));\nfunction md(t){\n  return t.split('```').map((p,i)=>i%2\n    ?'<pre>'+esc(p.replace(/^[^\\n]*\\n/,''))+'</pre>'\n    :esc(p).replace(/`([^`\\n]+)`/g,'<code>$1</code>').replace(/\\*\\*([^*\\n]+)\\*\\*/g,'<b>$1</b>').replace(/^#{1,4} (.+)$/gm,'<b>$1</b>')\n  ).join('');\n}\nfunction render(){\n  const box=$('msgs');box.innerHTML='';\n  if(!cur||!cur.m.length) box.innerHTML='<div class=\"hello\">Привет, я MultiWere Ai ✨<small>Чем могу помочь?</small></div>';\n  else cur.m.forEach(x=>add(x.r,x.t));\n  const l=$('list');l.innerHTML='';\n  chats.forEach(c=>{\n    const r=document.createElement('div');r.className='row'+(c===cur?' cur':'');\n    const a=document.createElement('button');a.textContent=c.title;\n    a.onclick=()=>{if(ctl)return;cur=c;render();side(false)};\n    const d=document.createElement('button');d.textContent='✕';\n    d.onclick=()=>{if(ctl||!confirm('Удалить чат?'))return;chats=chats.filter(z=>z!==c);if(cur===c)cur=null;put('chats',chats);render()};\n    r.append(a,d);l.append(r);\n  });\n  down();\n}\nfunction add(role,text){\n  const e=document.createElement('div');e.className='msg '+role;\n  fill(e,role,text);$('msgs').append(e);return e;\n}\nfunction fill(e,role,text){\n  if(role==='user'){e.textContent=text;return}\n  e.innerHTML=md(text);\n  const b=document.createElement('button');b.className='copy';b.textContent='Копировать';\n  b.onclick=()=>navigator.clipboard?.writeText(text).then(()=>b.textContent='Скопировано',()=>{});\n  e.append(b);\n}\nconst down=()=>$('chat').scrollTop=1e9;\nconst side=on=>{$('side').classList.toggle('on',on);$('shade').classList.toggle('on',on)};\nasync function ask(history,onText,signal){\n  const res=await fetch('/api/chat',{method:'POST',signal,headers:{'Content-Type':'application/json'},\n    body:JSON.stringify({messages:history.slice(-20).map(x=>({role:x.r==='user'?'user':'assistant',content:x.t}))})});\n  let j;try{j=await res.json()}catch{throw new Error('Ошибка сервера '+res.status)}\n  if(!res.ok)throw new Error(j.error);\n  onText(j.text);\n}\nasync function send(){\n  if(ctl){ctl.abort();return}\n  const t=$('inp').value.trim();if(!t)return;\n  if(!cur){cur={title:t.slice(0,40),m:[]};chats.unshift(cur)}\n  cur.m.push({r:'user',t});\n  $('inp').value='';$('inp').style.height='auto';\n  render();\n  const e=add('bot','');e.textContent='Думаю...';down();\n  ctl=new AbortController();$('send').textContent='■';\n  let out='',fail='';\n  try{\n    await ask(cur.m,c=>{out+=c;e.innerHTML=md(out);down()},ctl.signal);\n    if(!out)fail='Модель не дала ответа. Переформулируйте вопрос.';\n  }catch(x){\n    fail=x.name==='AbortError'?'Остановлено.':x instanceof TypeError?'Нет связи. Проверьте интернет.':x.message;\n  }\n  ctl=null;$('send').textContent='↑';\n  if(out){cur.m.push({r:'bot',t:out});render()}\n  else{cur.m.pop();$('inp').value=t}\n  if(fail){const f=add('bot','');f.textContent='⚠️ '+fail;down()}\n  if(!out)e.remove();\n  if(!cur.m.length){chats=chats.filter(z=>z!==cur);cur=null}\n  put('chats',chats);\n}\n$('send').onclick=send;\n$('inp').oninput=e=>{e.target.style.height='auto';e.target.style.height=e.target.scrollHeight+'px'};\n$('menu').onclick=()=>side(true);\n$('shade').onclick=()=>side(false);\n$('new').onclick=()=>{if(ctl)return;cur=null;render();side(false)};\nrender();\n</script>\n</body>\n</html>\n";

Deno.serve(async (req) => {
    const env = {};
    for (const k of ["GEMINI_KEY", "GROQ_KEY", "OPENROUTER_KEY"]) env[k] = Deno.env.get(k);
    const path = new URL(req.url).pathname;
    if (path === "/api/chat" && req.method === "POST") return chat(req, env);
    if (path === "/") return new Response(HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    return new Response("Not found", { status: 404 });
});
