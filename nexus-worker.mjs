
const APP='YASH CLOUD STORAGE';
const MAIN='🏠 Main Menu',STORE='📤 Store a File',FILES='📋 My Stored Files',ALL='👑 All Users Storage',BACK='🔙 Back',NEXT='Next ▶',PREV='◀ Previous',DOWNLOAD='⬇️ Download',NEW='🔄 New Link',DEL='🗑️ Delete',CONFIRM='✅ Confirm Delete';
const expiryOptions=[['2 Hours',7200],['24 Hours',86400],['7 Days',604800],['30 Days',2592000],['1 Year',31536000],['♾️ Never Expire',0]];
const expiryRows=[[expiryOptions[0][0],expiryOptions[1][0]],[expiryOptions[2][0],expiryOptions[3][0]],[expiryOptions[4][0],expiryOptions[5][0]],[BACK]];
const NEVER=253402300799;
const expiryText=n=>n===NEVER?'Never':new Date(n*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
const configured=e=>!!(e.BOT_TOKEN&&/^\d+$/.test(e.OWNER_ID||'')&&/^[A-Za-z0-9_-]{24,256}$/.test(e.WEBHOOK_SECRET||''));
const html=s=>new Response(s,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",'referrer-policy':'no-referrer'}});
let botInfo25=null; async function tg(e,method,data={}){if(method==='getMe'&&botInfo25?.token===e.BOT_TOKEN&&botInfo25.until>Date.now())return botInfo25.result;let r=await fetch('https://api.telegram.org/bot'+e.BOT_TOKEN+'/'+method,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});let j=await r.json();if(!j.ok){let err=new Error('Telegram '+method+' '+(j.error_code||r.status)+' '+String(j.description||'').slice(0,140));err.retryAfter=j.parameters?.retry_after;throw err;}if(method==='getMe')botInfo25={token:e.BOT_TOKEN,until:Date.now()+600000,result:j.result};return j.result;}
const q=(e,s,...p)=>e.DB.prepare(s).bind(...p);
const first=(e,s,...p)=>q(e,s,...p).first();
const run=(e,s,...p)=>q(e,s,...p).run();
const rows=async(e,s,...p)=>(await q(e,s,...p).all()).results;
const send=(e,id,text,kb)=>tg(e,'sendMessage',{chat_id:id,text:nxPlain(mbPublicText(e,text)),parse_mode:'HTML',link_preview_options:{is_disabled:true},...(kb?{reply_markup:nxKeyboard(e,kb)}:{})});
const ui=(e,id)=>first(e,'SELECT * FROM storage_ui WHERE owner=?',id);
const state=(e,id,mode,file=null,duration=null,page=0)=>run(e,'INSERT INTO storage_ui(owner,mode,file_id,duration,page) VALUES(?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET mode=excluded.mode,file_id=excluded.file_id,duration=excluded.duration,page=excluded.page',id,mode,file,duration,page);
const mainKeys=(e,id)=>nxMainKeys(e,id);
function size(n){let v=Number(n)||0;for(let u of ['B','KB','MB','GB','TB']){if(v<1024||u==='TB')return v.toFixed(u==='B'?0:2)+' '+u;v/=1024;}}
function media(m){for(let kind of ['document','video','audio','animation','voice','video_note','sticker','photo']){let v=m[kind];if(kind==='photo'&&Array.isArray(v))v=v[v.length-1];if(v?.file_id&&v.file_unique_id)return {kind,unique:v.file_unique_id,telegramId:v.file_id,name:(v.file_name||kind+'_'+m.message_id).replace(/[\r\n]/g,' ').slice(0,180),bytes:v.file_size||0};}return null;}
const get=(e,id,fid)=>first(e,'SELECT * FROM files WHERE owner=? AND id=? AND deleted=0',id,fid);
async function home(e,id,notice=''){await state(e,id,'home');let n=await first(e,'SELECT COUNT(*) AS n,COALESCE(SUM(bytes),0) AS b FROM files WHERE owner=? AND deleted=0',id);return send(e,id,(notice?notice+'\n\n':'')+'🗄️ MY STORAGE\n\n📦 Total Files: '+n.n+'\n💾 Total Size: '+size(n.b)+'\n\nStore and share your files. Files are stored on Telegram, not end-to-end encrypted. The bot owner can see storage metadata. Anyone with a valid share link can retrieve that file.',mainKeys(e,id));}
async function chooseExpiry(e,id,mode='expiry',fid=null){await state(e,id,mode,fid);return send(e,id,'⏰ Select link expiry',expiryRows);}
async function newLink(e,id,f,seconds){let bot=await tg(e,'getMe');let token=crypto.randomUUID().replaceAll('-',''),expires=seconds===0?NEVER:Math.floor(Date.now()/1000)+seconds;let old=await first(e,'SELECT p.recipient FROM shares s JOIN nx_policy p ON p.bot=? AND p.token=s.token WHERE s.owner=? AND s.file_id=? LIMIT 1',nxBot(e),id,f.id);let tasks=[q(e,'DELETE FROM shares WHERE owner=? AND file_id=?',id,f.id),q(e,'INSERT INTO shares(token,file_id,owner,expires) VALUES(?,?,?,?)',token,f.id,id,expires)];if(old)tasks.push(q(e,'INSERT INTO nx_policy(bot,token,recipient) VALUES(?,?,?)',nxBot(e),token,old.recipient));await e.DB.batch(tasks);return {url:'https://t.me/'+bot.username+'?start=s_'+token,expires};}
async function deliver(e,to,f){let methods={document:'sendDocument',photo:'sendPhoto',video:'sendVideo',audio:'sendAudio',animation:'sendAnimation',voice:'sendVoice',video_note:'sendVideoNote',sticker:'sendSticker'};if(f.telegram_file_id&&methods[f.kind]){try{return await tg(e,methods[f.kind],{chat_id:to,[f.kind]:f.telegram_file_id});}catch(err){if(!f.archive_message||transient22(err))throw err;}}if(f.archive_message&&(f.archive_chat||e.STORAGE_CHAT_ID))return tg(e,'copyMessage',{chat_id:to,from_chat_id:f.archive_chat||e.STORAGE_CHAT_ID,message_id:f.archive_message});throw new Error('unavailable');}
async function fileDetail(e,id,f){await state(e,id,'detail',f.id);let s=await first(e,'SELECT token,expires FROM shares WHERE owner=? AND file_id=? ORDER BY expires DESC LIMIT 1',id,f.id);let link='Not generated';if(s&&s.expires>Math.floor(Date.now()/1000)){let bot=await tg(e,'getMe');link='https://t.me/'+bot.username+'?start=s_'+s.token;}else if(s)link='Expired';return send(e,id,'📄 '+f.name+'\n💾 Size: '+size(f.bytes)+'\n📥 Downloads: '+f.downloads+'\n⏰ Expires: '+(s?expiryText(s.expires):'Not generated')+'\n🔗 '+link,[[DOWNLOAD,NEW],[DEL],[FILES,MAIN]]);}
async function list(e,id,page=0){page=Math.max(0,Math.min(100000,Number(page)||0));let rs=await rows(e,'SELECT id,name,bytes FROM files WHERE owner=? AND deleted=0 ORDER BY id DESC LIMIT 9 OFFSET ?',id,page*8);if(!rs.length&&page>0)return list(e,id,page-1);await state(e,id,'list',null,null,page);let kb=rs.slice(0,8).map(f=>['📄 #'+f.id+' '+f.name.slice(0,40)]),nav=[];if(page)nav.push(PREV);if(rs.length>8)nav.push(NEXT);if(nav.length)kb.push(nav);kb.push([BACKUP25,MAIN]);return send(e,id,'📋 MY STORED FILES\nPage '+(page+1)+'\n\n'+(rs.slice(0,8).map(f=>'#'+f.id+' · '+f.name+' · '+size(f.bytes)).join('\n')||'No files stored yet.'),kb);}
async function all(e,id,page=0){if(id!==e.OWNER_ID)return home(e,id);page=Math.max(0,Math.min(100000,Number(page)||0));let rs=await rows(e,'SELECT owner,id,name,kind,bytes,created FROM files WHERE deleted=0 AND note<>\'google-photos-import\' ORDER BY id DESC LIMIT 9 OFFSET ?',page*8);if(!rs.length&&page>0)return all(e,id,page-1);await state(e,id,'admin',null,null,page);let nav=[],kb=[];if(page)nav.push(PREV);if(rs.length>8)nav.push(NEXT);if(nav.length)kb.push(nav);kb.push([MAIN]);return send(e,id,'👑 ALL USERS STORAGE\nPage '+(page+1)+'\n\n'+(rs.slice(0,8).map(f=>'#'+f.id+' · '+f.name+'\nUser ID: '+f.owner+' · '+size(f.bytes)+' · '+f.kind).join('\n\n')||'No files stored yet.'),kb);}
async function receive(e,id,m,f,s){if(s?.mode!=='waiting'||!expiryOptions.some(x=>x[1]===s.duration))return send(e,id,'Choose Store a File and expiry first. This file has not been saved.',mainKeys(e,id));let old=await first(e,'SELECT * FROM files WHERE owner=? AND source_message=?',id,m.message_id);if(old)return old.deleted?home(e,id):fileDetail(e,id,old);await run(e,'INSERT OR IGNORE INTO files(owner,source_message,archive_message,unique_file,name,kind,bytes,folder,telegram_file_id) VALUES(?,?,0,?,?,?,?,?,?)',id,m.message_id,f.unique,f.name,f.kind,f.bytes,'',f.telegramId);let saved=await first(e,'SELECT * FROM files WHERE owner=? AND source_message=?',id,m.message_id);if(!saved)throw new Error('metadata');let link;try{link=await newLink(e,id,saved,s.duration);}catch{await state(e,id,'detail',saved.id);return send(e,id,'File saved. Link creation failed; tap New Link.',[[NEW,DOWNLOAD],[FILES,MAIN]]);}await state(e,id,'home');return send(e,id,'✅ File Stored Successfully!\n\n📄 File: '+saved.name+'\n💾 Size: '+size(saved.bytes)+'\n⏰ Link expires: '+expiryText(link.expires)+'\n\n🔗 '+link.url,mainKeys(e,id));}
async function redeem(e,id,token){let f=await first(e,'SELECT f.* FROM shares s JOIN files f ON f.id=s.file_id AND f.owner=s.owner WHERE s.token=? AND s.expires>unixepoch() AND f.deleted=0',token);if(!f||!await nxAllowed(e,id,token))return send(e,id,'This link has expired, is private or was revoked.',mainKeys(e,id));try{await deliver(e,id,f);}catch{return send(e,id,'File unavailable.',mainKeys(e,id));}await run(e,'UPDATE files SET downloads=downloads+1 WHERE id=? AND owner=?',f.id,f.owner);return send(e,id,'File delivered.',mainKeys(e,id));}
async function handle(e,u){if(u.callback_query){let c=u.callback_query;try{await tg(e,'answerCallbackQuery',{callback_query_id:c.id,text:'Old menu. Send /start.',show_alert:true});}catch{}return;}let m=u.message;if(!m||m.chat?.type!=='private'||!m.from)return;let id=String(m.from.id),t=(m.text||'').trim(),s=await ui(e,id),f=media(m);
let share=/^\/start(?:@\w+)? s_([a-f0-9]{32})$/.exec(t);if(share)return redeem(e,id,share[1]);
if(/^\/start(?:@\w+)?$/.test(t)||t===MAIN)return home(e,id);
if(f)return receive(e,id,m,f,s);
if(t===STORE)return chooseExpiry(e,id);
if(t===FILES)return list(e,id);
if(t===ALL&&id===e.OWNER_ID)return all(e,id);
if(t===BACK){if(s?.mode==='regen'&&s.file_id){let file=await get(e,id,s.file_id);if(file)return fileDetail(e,id,file);}if(s?.mode==='confirm'&&s.file_id){let file=await get(e,id,s.file_id);if(file)return fileDetail(e,id,file);}return home(e,id);}
if((t===NEXT||t===PREV)&&['list','admin'].includes(s?.mode))return (s.mode==='admin'?all:list)(e,id,Math.max(0,s.page+(t===NEXT?1:-1)));
let exp=expiryOptions.find(x=>x[0]===t);
if(exp&&s?.mode==='expiry'){await state(e,id,'waiting',null,exp[1]);return send(e,id,'📤 Send one photo, video, audio or document.\n⏰ Expiry: '+exp[0]+'\nThe bot will save its Telegram file ID and generate a link.',[[BACK,MAIN]]);}
if(exp&&s?.mode==='regen'){let file=await get(e,id,s.file_id);if(!file)return list(e,id);await newLink(e,id,file,exp[1]);return fileDetail(e,id,file);}
let selected=/^📄 #(\d+)(?:\s|$)/.exec(t);if(selected&&s?.mode==='list'){let file=await get(e,id,Number(selected[1]));return file?fileDetail(e,id,file):list(e,id);}
if(['detail','confirm'].includes(s?.mode)){let file=await get(e,id,s.file_id);if(!file)return list(e,id);
if(t===DOWNLOAD&&s.mode==='detail'){try{await deliver(e,id,file);}catch{return send(e,id,'File unavailable.',[[DOWNLOAD,NEW],[DEL],[FILES,MAIN]]);}await run(e,'UPDATE files SET downloads=downloads+1 WHERE id=? AND owner=?',file.id,id);return;}
if(t===NEW&&s.mode==='detail')return chooseExpiry(e,id,'regen',file.id);
if(t===DEL&&s.mode==='detail'){await state(e,id,'confirm',file.id);return send(e,id,'Delete this storage record and revoke its link? Telegram may retain the underlying media and any previous archive copy.',[[CONFIRM,BACK],[MAIN]]);}
if(t===CONFIRM&&s.mode==='confirm'){await e.DB.batch([q(e,'UPDATE files SET deleted=1 WHERE id=? AND owner=?',file.id,id),q(e,'DELETE FROM shares WHERE file_id=? AND owner=?',file.id,id)]);return home(e,id,'✅ File removed from your storage list.');}}
return home(e,id);}
export default {async scheduled(event,e,ctx){ctx.waitUntil(Promise.allSettled([scheduled22(e),mbScheduled(e),nxBroadcastPump(e),nxMaintenance(e),gpScheduled(e)]));},async fetch(req,e,ctx){let url=new URL(req.url);

if(url.pathname.startsWith('/google-photos/'))return gpRoute(req,e,url,ctx);
if(url.pathname==='/health'&&req.method==='GET'){try{await e.DB.prepare('SELECT 1').first();return json({ok:true,name:APP,version:'4.4.0',database:'connected',telegram_configured:configured(e),mode:'my_storage_multi_upload',keyboard:'reply'});}catch{return json({ok:false,database:'unavailable'},503);}}
if(url.pathname==='/'&&req.method==='GET')return html('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>YASH CLOUD STORAGE</title><style>body{background:#111827;color:#eee;font:16px system-ui;max-width:500px;margin:40px auto;padding:20px}input,button{box-sizing:border-box;width:100%;padding:12px;margin:10px 0;border-radius:10px}a{color:#9bf}</style><h1>☁ YASH CLOUD STORAGE</h1><p>Original My Storage mode</p><p>Telegram configuration: '+(configured(e)?'Ready':'Waiting for variables')+'</p><form method="post" action="/setup"><label>Webhook secret <input name="secret" type="password" autocomplete="off" required></label><button>Activate Telegram webhook</button></form><p><a href="/health">Health status</a></p>');
if(url.pathname==='/setup'&&req.method==='POST'){if(!configured(e))return json({ok:false,error:'Set required variables first'},503);let form=await req.formData();if(form.get('secret')!==e.WEBHOOK_SECRET)return json({ok:false,error:'Unauthorized'},403);try{let bot=await tg(e,'getMe');await tg(e,'setWebhook',{url:url.origin+'/telegram/webhook',secret_token:e.WEBHOOK_SECRET,allowed_updates:['message','callback_query','managed_bot'],max_connections:1});return json({ok:true,bot:bot.username,webhook:url.origin+'/telegram/webhook'});}catch{return json({ok:false,error:'Telegram setup failed'},502);}}
const managedRoute=/^\/telegram\/managed\/([1-9]\d{0,15})$/.exec(url.pathname);if(managedRoute&&req.method==='POST')return mbRoute(req,e,managedRoute[1],ctx);
if(url.pathname==='/telegram/webhook'&&req.method==='POST'){if(!configured(e)||req.headers.get('X-Telegram-Bot-Api-Secret-Token')!==e.WEBHOOK_SECRET)return json({ok:false},403);let u;try{u=await req.json();}catch{return json({ok:false},400);}try{if(u.managed_bot){await mbProvision(e,u,url.origin);return json({ok:true});}let mm=u.message;if(mm?.from?.is_bot)return json({ok:true});if(await nxAdmin(e,mm,ctx,url.origin)||await bcAdmin(e,mm))return json({ok:true});if(await bcAudience(e,e,'main',mm,ctx))return json({ok:true});if(mm?.chat?.type==='private'&&String(mm.from?.id)===e.OWNER_ID&&await adHandle(e,mm,url.origin))return json({ok:true});if(mm?.chat?.type==='private'&&mm.from&&String(mm.from.id)!==e.OWNER_ID&&adIsCommand((mm.text||'').trim())){await send(e,String(mm.from.id),'This panel is restricted to the service administrator.',mainKeys(e,String(mm.from.id)));return json({ok:true});}if(mm?.chat?.type==='private'&&mm.from&&[MB_CREATE,MB_LIST,'/createbot','/mybots'].includes((mm.text||'').trim())){await mbMenu(e,mm,url.origin);return json({ok:true});}if(await nxUser(e,u,ctx,e)||await fastMedia23(e,u,ctx))return json({ok:true});await handle(e,u);let t=(u.message?.text||'').trim();if(u.message?.chat?.type==='private'&&u.message.from&&(/^\/start(?:@\w+)? g_[a-f0-9]{32}$/.test(t)||t===ALLDOWNLOAD21||t===MORE21))ctx.waitUntil(deliveryPump24(e,String(u.message.from.id)).catch(()=>{}));return json({ok:true});}catch(err){if(/Telegram \w+ (400|403) /.test(String(err?.message||err)))return json({ok:true});console.error('Update processing failed');try{await run(e,"INSERT INTO runtime_errors(scope,detail) VALUES('main',?)",String(err?.message||err).replace(/\d{5,}:[A-Za-z0-9_-]+/g,'[redacted]').slice(0,300));}catch{}return json({ok:false},500);}}
return json({ok:false,error:'Not found'},404);}};


const baseHome21=home,baseList21=list,baseHandle21=handle,baseReceive21=receive;
const COUNT21='🔄 Refresh Count',ALLDOWNLOAD21='⬇️ Download All',MORE21='⬇️ Download More',VIEW21='📋 View Files',GROUPBACK21='🔙 Back to Upload';
const groupActive=(e,id)=>first(e,"SELECT * FROM storage_groups WHERE owner=? AND state='active'",id);
const groupOwned=(e,id,g)=>first(e,"SELECT * FROM storage_groups WHERE owner=? AND id=? AND state='done'",id,g);
const groupCount=(e,g)=>first(e,'SELECT COUNT(*) AS n,COALESCE(SUM(bytes),0) AS b FROM files WHERE owner=? AND batch_id=? AND deleted=0',g.owner,g.id);
async function eraseStatus(e,id,mid){if(mid)try{await tg(e,'deleteMessage',{chat_id:id,message_id:mid});}catch{}}
async function uploadStatus(e,id,g,force=false){let c=await groupCount(e,g),fresh=await first(e,'SELECT status_message,status_count,status_updated FROM storage_groups WHERE id=? AND owner=?',g.id,id);let now=Math.floor(Date.now()/1000);if(!force&&fresh.status_message&&(fresh.status_count===c.n||now-fresh.status_updated<2))return;let msg;try{msg=await send(e,id,'📤 Send photos, videos, documents or audio.\n\n📦 Files: '+c.n+'\n💾 Total Size: '+size(c.b)+'\n⏰ Expiry: '+(expiryOptions.find(x=>x[1]===g.seconds)?.[0]||'Never')+'\n\nSend more files, then tap Done after all uploads finish.',[['✅ Done ('+c.n+' Files)'],[COUNT21]]);}catch(err){if(fresh.status_message)return;throw err;}await run(e,'UPDATE storage_groups SET status_message=?,status_count=?,status_updated=? WHERE id=? AND owner=?',msg.message_id,c.n,now,g.id,id);if(fresh.status_message!==msg.message_id)await eraseStatus(e,id,fresh.status_message);}
async function beginGroup(e,id,seconds){let g=await groupActive(e,id);if(!g){let gid=crypto.randomUUID().replaceAll('-','');await run(e,'INSERT OR IGNORE INTO storage_groups(id,owner,seconds) VALUES(?,?,?)',gid,id,seconds);g=await groupActive(e,id);}await state(e,id,'waiting',null,g.seconds);return uploadStatus(e,id,g,true);}
home=async(e,id,notice='')=>{let g=await groupActive(e,id);if(g){await state(e,id,'waiting',null,g.seconds);return uploadStatus(e,id,g,true);}return baseHome21(e,id,notice);};
receive=async(e,id,m,f,s)=>{let g=await groupActive(e,id);if(!g){if(s?.mode==='waiting'&&expiryOptions.some(x=>x[1]===s.duration)){await beginGroup(e,id,s.duration);g=await groupActive(e,id);}else return baseReceive21(e,id,m,f,s);}let existing=await first(e,'SELECT id,batch_id FROM files WHERE owner=? AND source_message=?',id,m.message_id);if(!existing){await run(e,'INSERT OR IGNORE INTO files(owner,source_message,archive_message,unique_file,name,kind,bytes,folder,telegram_file_id,batch_id) VALUES(?,?,0,?,?,?,?,?,?,?)',id,m.message_id,f.unique,f.name,f.kind,f.bytes,'',f.telegramId,g.id);}return uploadStatus(e,id,g,false);};
async function groupResult(e,id,g){let c=await groupCount(e,g),bot=await tg(e,'getMe');return send(e,id,'✅ Files Stored Successfully!\n\n📦 Total Files: '+c.n+'\n💾 Total Size: '+size(c.b)+'\n⏰ Expires: '+expiryText(g.expires)+'\n\n🔗 https://t.me/'+bot.username+'?start=g_'+g.token+'\n\nOne link for all files. Anyone holding it can receive these files.',mainKeys(e,id));}
async function completeGroup(e,id){let g=await groupActive(e,id);if(!g){let latest=await first(e,"SELECT * FROM storage_groups WHERE owner=? AND state='done' ORDER BY finished DESC,rowid DESC LIMIT 1",id);return latest?.token?groupResult(e,id,latest):home(e,id);}let c=await groupCount(e,g);if(!c.n)return uploadStatus(e,id,g,true);let token=crypto.randomUUID().replaceAll('-',''),expires=g.seconds===0?NEVER:Math.floor(Date.now()/1000)+g.seconds;await run(e,"UPDATE storage_groups SET state='done',finished=unixepoch(),token=?,expires=? WHERE id=? AND owner=? AND state='active'",token,expires,g.id,id);let done=await groupOwned(e,id,g.id);await state(e,id,'home');await groupResult(e,id,done);await eraseStatus(e,id,g.status_message);}
async function setGroupUi(e,id,mode,g,page=0){await state(e,id,mode,null,null,page);await run(e,'UPDATE storage_ui SET group_id=? WHERE owner=?',g,id);}
list=async(e,id,page=0)=>{page=Math.max(0,Math.floor(Number(page)||0));let rs=await rows(e,"SELECT 'f' AS kind,f.id AS item,f.name AS label,f.bytes AS bytes,1 AS n,f.created AS created FROM files f WHERE f.owner=? AND f.deleted=0 AND NOT EXISTS(SELECT 1 FROM storage_groups g WHERE g.id=f.batch_id AND g.owner=f.owner) UNION ALL SELECT 'g',g.rowid,'Upload',COALESCE(SUM(f.bytes),0),COUNT(f.id),g.created FROM storage_groups g JOIN files f ON f.batch_id=g.id AND f.owner=g.owner AND f.deleted=0 WHERE g.owner=? AND g.state='done' GROUP BY g.id ORDER BY created DESC,item DESC LIMIT 9 OFFSET ?",id,id,page*8);if(!rs.length&&page>0)return list(e,id,page-1);await state(e,id,'list',null,null,page);let label=r=>r.kind==='g'?'📦 #'+r.item+' · '+r.n+' files':'📄 #'+r.item+' '+r.label.slice(0,40);let kb=rs.slice(0,8).map(r=>[label(r)]),nav=[];if(page)nav.push(PREV);if(rs.length>8)nav.push(NEXT);if(nav.length)kb.push(nav);kb.push([BACKUP25,MAIN]);return send(e,id,'📋 MY STORED FILES\nPage '+(page+1)+'\n\n'+(rs.slice(0,8).map(r=>label(r)+' · '+size(r.bytes)).join('\n')||'No files stored yet.'),kb);};
async function groupDetail(e,id,g){await setGroupUi(e,id,'group_detail',g.id);let c=await groupCount(e,g),link='Expired or revoked';if(g.token&&g.expires>Math.floor(Date.now()/1000)){let bot=await tg(e,'getMe');link='https://t.me/'+bot.username+'?start=g_'+g.token;}return send(e,id,'📦 Stored Upload\n📦 Files: '+c.n+'\n💾 Size: '+size(c.b)+'\n⏰ Expires: '+expiryText(g.expires)+'\n🔗 '+link,[[ALLDOWNLOAD21,NEW],[VIEW21,DEL],[FILES,MAIN]]);}
async function groupFiles(e,id,g,page=0){page=Math.max(0,Math.floor(Number(page)||0));let rs=await rows(e,'SELECT id,name,bytes FROM files WHERE owner=? AND batch_id=? AND deleted=0 ORDER BY id LIMIT 9 OFFSET ?',id,g.id,page*8);await setGroupUi(e,id,'group_files',g.id,page);let kb=rs.slice(0,8).map(f=>['📄 #'+f.id+' '+f.name.slice(0,40)]);let nav=[];if(page)nav.push(PREV);if(rs.length>8)nav.push(NEXT);if(nav.length)kb.push(nav);kb.push([GROUPBACK21,MAIN]);return send(e,id,'📋 Files in upload\nPage '+(page+1)+'\n'+(rs.slice(0,8).map(f=>f.name+' · '+size(f.bytes)).join('\n')||'No files.'),kb);}
async function beginDelivery(e,id,g,token){await run(e,'INSERT INTO storage_delivery(viewer,group_id,token,cursor) VALUES(?,?,?,0) ON CONFLICT(viewer) DO UPDATE SET group_id=excluded.group_id,token=excluded.token,cursor=0',id,g.id,token);return continueDelivery(e,id);}
async function continueDelivery(e,id){let d=await first(e,'SELECT * FROM storage_delivery WHERE viewer=?',id);if(!d)return send(e,id,'No pending download.',mainKeys(e,id));let g=d.token?await first(e,"SELECT * FROM storage_groups WHERE id=? AND token=? AND state='done' AND expires>unixepoch()",d.group_id,d.token):await groupOwned(e,id,d.group_id);if(!g){await run(e,'DELETE FROM storage_delivery WHERE viewer=?',id);return send(e,id,'Link expired or revoked.',mainKeys(e,id));}let rs=await rows(e,'SELECT * FROM files WHERE owner=? AND batch_id=? AND deleted=0 AND id>? ORDER BY id LIMIT 11',g.owner,g.id,d.cursor);let sent=0,failed=0,cursor=d.cursor,paused=false;for(let f of rs.slice(0,10)){try{await deliver(e,id,f);sent++;await run(e,'UPDATE files SET downloads=downloads+1 WHERE id=? AND owner=?',f.id,g.owner);}catch(err){if(String(err.message||err).includes('429')||String(err.message||err).includes('503')){paused=true;break;}failed++;}cursor=f.id;await run(e,'UPDATE storage_delivery SET cursor=? WHERE viewer=? AND group_id=?',cursor,id,g.id);}

let remaining=paused||rs.length>10;if(remaining)return;await run(e,'DELETE FROM storage_delivery WHERE viewer=? AND group_id=?',id,g.id);return send(e,id,'✅ Delivery complete.'+(failed?' '+failed+' file(s) unavailable in this part.':''),mainKeys(e,id));}
handle=async(e,u)=>{let m=u.message;if(!m||m.chat?.type!=='private'||!m.from)return baseHandle21(e,u);let id=String(m.from.id),t=(m.text||'').trim(),s=await ui(e,id),g=await groupActive(e,id);let exp=expiryOptions.find(x=>x[0]===t);let shared=/^\/start(?:@\w+)? g_([a-f0-9]{32})$/.exec(t);if(shared){let group=await first(e,"SELECT * FROM storage_groups WHERE token=? AND state='done' AND expires>unixepoch()",shared[1]);if(!group)return send(e,id,'This link has expired or was revoked.',mainKeys(e,id));return beginDelivery(e,id,group,shared[1]);}
if(t===MORE21)return continueDelivery(e,id);
if(g){if(/^✅ Done(?: \(\d+ Files\))?$/.test(t)||/^\/done(?:@\w+)?$/.test(t))return completeGroup(e,id);if(media(m))return receive(e,id,m,media(m),s);return uploadStatus(e,id,g,true);}
if(exp&&s?.mode==='expiry')return beginGroup(e,id,exp[1]);
let chosen=/^📦 #(\d+)(?:\s|$)/.exec(t);if(chosen&&s?.mode==='list'){let group=await first(e,"SELECT * FROM storage_groups WHERE rowid=? AND owner=? AND state='done'",Number(chosen[1]),id);return group?groupDetail(e,id,group):list(e,id);}
if(s?.group_id&&['group_detail','group_files','group_regen','group_delete'].includes(s.mode)){let group=await groupOwned(e,id,s.group_id);if(!group)return list(e,id);if(t===GROUPBACK21||t===BACK)return groupDetail(e,id,group);if(t===ALLDOWNLOAD21&&s.mode==='group_detail')return beginDelivery(e,id,group,'');if(t===VIEW21&&s.mode==='group_detail')return groupFiles(e,id,group);if((t===NEXT||t===PREV)&&s.mode==='group_files')return groupFiles(e,id,group,Math.max(0,s.page+(t===NEXT?1:-1)));let f=/^📄 #(\d+)(?:\s|$)/.exec(t);if(f&&s.mode==='group_files'){let file=await get(e,id,Number(f[1]));if(file&&file.batch_id===group.id)return fileDetail(e,id,file);}
if(t===NEW&&s.mode==='group_detail'){await setGroupUi(e,id,'group_regen',group.id);return send(e,id,'⏰ Select new expiry',expiryRows);}if(exp&&s.mode==='group_regen'){let expires=exp[1]===0?NEVER:Math.floor(Date.now()/1000)+exp[1];let token=nxUUID(),old=group.token?await first(e,'SELECT recipient FROM nx_policy WHERE bot=? AND token=?',nxBot(e),group.token):null;let tasks=[q(e,'UPDATE storage_groups SET token=?,expires=?,seconds=? WHERE id=? AND owner=?',token,expires,exp[1],group.id,id)];if(old)tasks.push(q(e,'INSERT INTO nx_policy(bot,token,recipient) VALUES(?,?,?)',nxBot(e),token,old.recipient));await e.DB.batch(tasks);return groupDetail(e,id,await groupOwned(e,id,group.id));}
if(t===DEL&&s.mode==='group_detail'){await setGroupUi(e,id,'group_delete',group.id);return send(e,id,'Delete all files in this upload and revoke its link? This removes records, not underlying Telegram media.',[[CONFIRM,BACK],[MAIN]]);}if(t===CONFIRM&&s.mode==='group_delete'){await e.DB.batch([q(e,"UPDATE storage_groups SET state='deleted',token=NULL WHERE id=? AND owner=?",group.id,id),q(e,'UPDATE files SET deleted=1 WHERE batch_id=? AND owner=?',group.id,id),q(e,'DELETE FROM shares WHERE owner=? AND file_id IN (SELECT id FROM files WHERE batch_id=? AND owner=?)',id,group.id,id)]);return home(e,id,'✅ Upload removed.');}}
return baseHandle21(e,u);};


const ADD22='➕ Add Files',AGREE22='✅ Agree & Continue',REMOVE22='🗑️ Remove File',DONE22=/^✅ Done(?: \(\d+ Files\))?$/;
const oldHandle22=handle,oldHome22=home,oldDetail22=fileDetail,oldGroupFiles22=groupFiles;
const archiveConsent22=(e,id)=>first(e,'SELECT owner FROM storage_archive_consent WHERE owner=?',id);
const archiveNotice22='🛡 Storage notice: New uploads are queued for copying to the owner-managed private Telegram archive channel no earlier than 10 minutes after upload. Authorized channel members can see the original file and its name, size, type, upload date and uploader Telegram ID. Files are not end-to-end encrypted. Anyone with your active collection link can access newly added files too. Do not upload sensitive material unless you trust the archive operator. Select Store & Back Up and choose an expiry to enable uploads.';
async function consent22(e,id,mode,g=null){await state(e,id,mode);await run(e,'UPDATE storage_ui SET group_id=? WHERE owner=?',g,id);return send(e,id,archiveNotice22,[[mode==='consent_append'?APPEND25:BACKUP25],[BACK]]);}
async function channel22(e){if(!/^-100\d+$/.test(e.STORAGE_CHAT_ID||''))throw new Error('channel not configured');let c=await tg(e,'getChat',{chat_id:e.STORAGE_CHAT_ID});if(c.type!=='channel'||c.username||c.active_usernames?.length)throw new Error('channel not private');let bot=await tg(e,'getMe'),m=await tg(e,'getChatMember',{chat_id:e.STORAGE_CHAT_ID,user_id:bot.id});if(!['administrator','creator'].includes(m.status)||m.can_post_messages===false)throw new Error('channel permission');return String(c.id);}
const transient22=err=>/429|500|502|503|504|timeout|network/i.test(String(err?.message||err));
function retryDelay22(err,attempts){return Math.max(60,Number(err?.retryAfter)||0,Math.min(3600,60*Math.pow(2,Math.min(attempts,5))));}
async function archiveTick22(e,owner=null,mid=null,validated=null){let job=owner?await first(e,'SELECT j.* FROM storage_archive_jobs j JOIN files f ON f.id=j.file_id AND f.owner=j.owner WHERE j.owner=? AND f.source_message=? AND j.next_at<=unixepoch() AND j.lease_until<=unixepoch() LIMIT 1',owner,mid):await first(e,'SELECT * FROM storage_archive_jobs WHERE next_at<=unixepoch() AND lease_until<=unixepoch() ORDER BY next_at,file_id LIMIT 1');if(!job)return;let claim=await run(e,'UPDATE storage_archive_jobs SET lease_until=unixepoch()+180 WHERE file_id=? AND lease_until<=unixepoch()',job.file_id);if(!claim.meta?.changes)return;let f=await first(e,'SELECT * FROM files WHERE id=? AND owner=?',job.file_id,job.owner);try{if(!f){await run(e,'DELETE FROM storage_archive_jobs WHERE file_id=?',job.file_id);return;}if(job.operation==='delete'||f.deleted){if(f.archive_message||f.archive_details_message){let c=validated||await channel22(e);if(f.archive_chat&&String(f.archive_chat)!==c)throw new Error('archive channel differs');for(let key of ['archive_details_message','archive_message'])if(f[key]){try{await tg(e,'deleteMessage',{chat_id:c,message_id:f[key]});}catch(err){if(!/message to delete not found|message not found/i.test(String(err?.message||err)))throw err;}await run(e,'UPDATE files SET '+key+'=? WHERE id=? AND owner=?',key==='archive_message'?0:null,f.id,f.owner);}}await run(e,'DELETE FROM storage_archive_jobs WHERE file_id=?',f.id);return;}
if(!await archiveConsent22(e,f.owner))throw new Error('consent missing');if(f.created+600>Math.floor(Date.now()/1000)){await run(e,'UPDATE storage_archive_jobs SET next_at=?,lease_until=0 WHERE file_id=?',f.created+600,f.id);return;}let c=validated||await channel22(e);if(!f.archive_message){let copied;try{copied=await tg(e,'copyMessage',{chat_id:c,from_chat_id:f.owner,message_id:f.source_message,protect_content:true});}catch(err){if(transient22(err))throw err;let methods={document:'sendDocument',photo:'sendPhoto',video:'sendVideo',audio:'sendAudio',animation:'sendAnimation',voice:'sendVoice',video_note:'sendVideoNote',sticker:'sendSticker'};if(!methods[f.kind]||!f.telegram_file_id)throw err;copied=await tg(e,methods[f.kind],{chat_id:c,[f.kind]:f.telegram_file_id,protect_content:true});}await run(e,'UPDATE files SET archive_message=?,archive_chat=? WHERE id=? AND owner=?',copied.message_id,c,f.id,f.owner);f.archive_message=copied.message_id;f.archive_chat=c;}
if(f.archive_chat&&String(f.archive_chat)!==c)throw new Error('archive channel differs');
let fresh=await first(e,'SELECT deleted FROM files WHERE id=? AND owner=?',f.id,f.owner);if(fresh?.deleted){await run(e,"UPDATE storage_archive_jobs SET operation='delete',next_at=max(next_at,unixepoch()),lease_until=0 WHERE file_id=?",f.id);return;}
if(!f.archive_details_message){let info='📦 NEW STORAGE FILE\n🆔 Record: '+f.id+'\n👤 Uploader ID: '+f.owner+'\n📄 File: '+f.name+'\n💾 Size: '+size(f.bytes)+' ('+f.bytes+' bytes)\n🗂 Type: '+f.kind+'\n📅 Uploaded: '+new Date(f.created*1000).toISOString();let details=await tg(e,'sendMessage',{chat_id:c,text:info,protect_content:true,reply_parameters:{message_id:f.archive_message,allow_sending_without_reply:true}});await run(e,'UPDATE files SET archive_details_message=? WHERE id=? AND owner=?',details.message_id,f.id,f.owner);}
await run(e,"DELETE FROM storage_archive_jobs WHERE file_id=? AND operation='copy' AND EXISTS(SELECT 1 FROM files WHERE id=? AND deleted=0)",f.id,f.id);await run(e,'UPDATE storage_archive_jobs SET lease_until=0 WHERE file_id=?',f.id);
}catch(err){await run(e,'UPDATE storage_archive_jobs SET attempts=attempts+1,next_at=unixepoch()+?,lease_until=0,last_error=? WHERE file_id=?',retryDelay22(err,job.attempts),String(err?.message||err).slice(0,180),job.file_id);}}
async function record22(e,id,m,f,g){if(e.MB_TENANT&&!e.STORAGE_CHAT_ID){return run(e,'INSERT OR IGNORE INTO files(owner,source_message,archive_message,unique_file,name,kind,bytes,folder,telegram_file_id,batch_id) VALUES(?,?,0,?,?,?,?,?,?,?)',id,m.message_id,f.unique,f.name,f.kind,f.bytes,'',f.telegramId,g.id);}await e.DB.batch([q(e,'INSERT OR IGNORE INTO files(owner,source_message,archive_message,unique_file,name,kind,bytes,folder,telegram_file_id,batch_id) VALUES(?,?,0,?,?,?,?,?,?,?)',id,m.message_id,f.unique,f.name,f.kind,f.bytes,'',f.telegramId,g.id),q(e,"INSERT OR IGNORE INTO storage_archive_jobs(file_id,owner,operation,next_at) SELECT id,owner,'copy',created+600 FROM files WHERE owner=? AND source_message=? AND batch_id=?",id,m.message_id,g.id)]);}
async function appendStart22(e,id,g){if(!await archiveConsent22(e,id))return consent22(e,id,'consent_append',g.id);await setGroupUi(e,id,'group_append',g.id);await run(e,'UPDATE storage_groups SET status_message=NULL,status_updated=0,status_count=0 WHERE id=? AND owner=?',g.id,id);return uploadStatus(e,id,g,true);}
groupDetail=async(e,id,g)=>{await setGroupUi(e,id,'group_detail',g.id);let c=await groupCount(e,g),link='Expired or revoked';if(g.token&&g.expires>Math.floor(Date.now()/1000)){let bot=await tg(e,'getMe');link='https://t.me/'+bot.username+'?start=g_'+g.token;}let backup=await first(e,'SELECT COUNT(*) AS n FROM files WHERE owner=? AND batch_id=? AND deleted=0 AND archive_message>0 AND archive_details_message IS NOT NULL',id,g.id);return send(e,id,'📦 Stored Upload\n📦 Files: '+c.n+'\n💾 Size: '+size(c.b)+'\n🗄 Channel backup: '+backup.n+'/'+c.n+'\n⏰ Expires: '+expiryText(g.expires)+'\n🔗 '+link,[[ALLDOWNLOAD21,ADD22],[VIEW21,NEW],[DEL],[FILES,MAIN]]);};
async function member22(e,id,g,f){await state(e,id,'group_member',f.id);await run(e,'UPDATE storage_ui SET group_id=? WHERE owner=?',g.id,id);return send(e,id,'📄 '+f.name+'\n💾 '+size(f.bytes),[[DOWNLOAD,REMOVE22],[GROUPBACK21,MAIN]]);}
async function removeOne22(e,id,g,f){await e.DB.batch([q(e,'UPDATE files SET deleted=1 WHERE id=? AND owner=? AND batch_id=?',f.id,id,g.id),q(e,'DELETE FROM shares WHERE file_id=? AND owner=?',f.id,id),q(e,"INSERT INTO storage_archive_jobs(file_id,owner,operation) VALUES(?,?,'delete') ON CONFLICT(file_id) DO UPDATE SET operation='delete',next_at=0,attempts=0",f.id,id)]);return groupDetail(e,id,g);}
async function removeGroup22(e,id,g){await e.DB.batch([q(e,"UPDATE storage_groups SET state='deleted',token=NULL WHERE id=? AND owner=?",g.id,id),q(e,'UPDATE files SET deleted=1 WHERE batch_id=? AND owner=?',g.id,id),q(e,'DELETE FROM shares WHERE owner=? AND file_id IN (SELECT id FROM files WHERE batch_id=? AND owner=?)',id,g.id,id),q(e,"INSERT INTO storage_archive_jobs(file_id,owner,operation) SELECT id,owner,'delete' FROM files WHERE owner=? AND batch_id=? ON CONFLICT(file_id) DO UPDATE SET operation='delete',next_at=0,attempts=0",id,g.id)]);return baseHome21(e,id,'✅ Upload removed. Archive deletion will be attempted automatically; Telegram may retain copies.');}
beginDelivery=async(e,id,g,token)=>{let job=crypto.randomUUID().replaceAll('-','');let r=await run(e,"INSERT INTO storage_delivery(viewer,group_id,token,cursor,lease_until,next_at,sent,failed,job_id,retries) VALUES(?,?,?,0,0,0,0,0,?,0) ON CONFLICT(viewer) DO UPDATE SET group_id=excluded.group_id,token=excluded.token,cursor=0,lease_until=0,next_at=0,sent=0,failed=0,job_id=excluded.job_id,retries=0 WHERE storage_delivery.lease_until<=unixepoch()",id,g.id,token,job);if(!r.meta?.changes)return send(e,id,'A delivery is already running. It will continue automatically.');return continueDelivery(e,id);};
continueDelivery=async(e,id)=>{let d=await first(e,'SELECT * FROM storage_delivery WHERE viewer=? AND next_at<=unixepoch() AND lease_until<=unixepoch()',id);if(!d)return;let claim=await run(e,'UPDATE storage_delivery SET lease_until=unixepoch()+180 WHERE viewer=? AND job_id=? AND lease_until<=unixepoch() AND next_at<=unixepoch()',id,d.job_id);if(!claim.meta?.changes)return;let cursor=d.cursor,sent=d.sent,failed=d.failed,retries=d.retries,delay=0;
try{let g=d.token?await first(e,"SELECT * FROM storage_groups WHERE id=? AND token=? AND state='done' AND expires>unixepoch()",d.group_id,d.token):await groupOwned(e,id,d.group_id);if(!g){await run(e,'DELETE FROM storage_delivery WHERE viewer=? AND job_id=?',id,d.job_id);return send(e,id,'This delivery stopped because the link expired or was revoked.',mainKeys(e,id));}
let files=await rows(e,'SELECT * FROM files WHERE owner=? AND batch_id=? AND deleted=0 AND id>? ORDER BY id LIMIT 9',g.owner,g.id,cursor);
for(let f of files.slice(0,8)){let valid=d.token?await first(e,"SELECT 1 AS ok FROM storage_groups WHERE id=? AND token=? AND state='done' AND expires>unixepoch()",g.id,d.token):await first(e,"SELECT 1 AS ok FROM storage_groups WHERE id=? AND owner=? AND state='done'",g.id,id);if(!valid){await run(e,'DELETE FROM storage_delivery WHERE viewer=? AND job_id=?',id,d.job_id);return send(e,id,'Delivery stopped: link unavailable.',mainKeys(e,id));}
let still=await first(e,'SELECT id FROM files WHERE id=? AND owner=? AND batch_id=? AND deleted=0',f.id,g.owner,g.id);if(!still){cursor=f.id;await run(e,'UPDATE storage_delivery SET cursor=? WHERE viewer=? AND job_id=?',cursor,id,d.job_id);continue;}try{await deliver(e,id,f);sent++;cursor=f.id;retries=0;await e.DB.batch([q(e,'UPDATE files SET downloads=downloads+1 WHERE id=? AND owner=?',f.id,g.owner),q(e,'UPDATE storage_delivery SET cursor=?,sent=?,failed=?,retries=0 WHERE viewer=? AND job_id=?',cursor,sent,failed,id,d.job_id)]);}catch(err){if(transient22(err)&&retries<6){retries++;delay=retryDelay22(err,retries-1);break;}failed++;cursor=f.id;retries=0;await run(e,'UPDATE storage_delivery SET cursor=?,sent=?,failed=?,retries=0 WHERE viewer=? AND job_id=?',cursor,sent,failed,id,d.job_id);}}
if(delay||files.length>8){await run(e,'UPDATE storage_delivery SET lease_until=0,next_at=unixepoch()+?,retries=? WHERE viewer=? AND job_id=?',delay||1,retries,id,d.job_id);return;}
await run(e,'DELETE FROM storage_delivery WHERE viewer=? AND job_id=?',id,d.job_id);return send(e,id,'✅ Delivery complete.\n📦 Files delivered: '+sent+(failed?'\n⚠️ Unavailable: '+failed:''),mainKeys(e,id));
}catch(err){await run(e,'UPDATE storage_delivery SET lease_until=0,next_at=unixepoch()+60 WHERE viewer=? AND job_id=?',id,d.job_id);}};
async function scheduled22(e){let job=await first(e,'SELECT viewer FROM storage_delivery WHERE next_at<=unixepoch() AND lease_until<=unixepoch() ORDER BY next_at,viewer LIMIT 1');if(job){await continueDelivery(e,job.viewer);await archiveTick22(e);}else{for(let i=0;i<3;i++)await archiveTick22(e);}}
handle=async(e,u)=>{let m=u.message;if(!m||m.chat?.type!=='private'||!m.from)return oldHandle22(e,u);let id=String(m.from.id),t=(m.text||'').trim(),s=await ui(e,id),g=await groupActive(e,id),f=media(m);let consent=await archiveConsent22(e,id);
if(t===AGREE22&&['consent_store','consent_append'].includes(s?.mode)){await run(e,'INSERT OR IGNORE INTO storage_archive_consent(owner) VALUES(?)',id);if(s.mode==='consent_append'){let target=await groupOwned(e,id,s.group_id);return target?appendStart22(e,id,target):list(e,id);}if(g){await state(e,id,'waiting',null,g.seconds);return uploadStatus(e,id,g,true);}return chooseExpiry(e,id);}
if(t===STORE&&!consent)return consent22(e,id,'consent_store');
if(f&&g){if(!consent)return consent22(e,id,'consent_store');await record22(e,id,m,f,g);return uploadStatus(e,id,g,false);}
if(!g&&f&&s?.mode==='waiting'){if(!consent)return consent22(e,id,'consent_store');if(expiryOptions.some(x=>x[1]===s.duration)){await beginGroup(e,id,s.duration);g=await groupActive(e,id);await record22(e,id,m,f,g);return uploadStatus(e,id,g,false);}}
if(!g&&s?.mode==='expiry'&&expiryOptions.some(x=>x[0]===t)&&!consent)return consent22(e,id,'consent_store');
if(s?.group_id&&['group_detail','group_append','group_files','group_member','group_member_delete','group_delete'].includes(s.mode)){let group=await groupOwned(e,id,s.group_id);if(!group)return list(e,id);
if(t===ADD22&&s.mode==='group_detail')return appendStart22(e,id,group);
if(s.mode==='group_append'){if(!consent)return consent22(e,id,'consent_append',group.id);if(f){await record22(e,id,m,f,group);return uploadStatus(e,id,group,false);}if(DONE22.test(t)||/^\/done(?:@\w+)?$/.test(t)){let fresh=await groupOwned(e,id,group.id);await eraseStatus(e,id,fresh.status_message);await run(e,'UPDATE storage_groups SET status_message=NULL WHERE id=? AND owner=?',group.id,id);return groupDetail(e,id,group);}if(t===MAIN||t===BACK){await eraseStatus(e,id,group.status_message);return groupDetail(e,id,group);}return uploadStatus(e,id,group,true);}
let chosen=/^📄 #(\d+)(?:\s|$)/.exec(t);if(chosen&&s.mode==='group_files'){let item=await get(e,id,Number(chosen[1]));if(item&&item.batch_id===group.id)return member22(e,id,group,item);}
if(['group_member','group_member_delete'].includes(s.mode)){let item=await get(e,id,s.file_id);if(!item||item.batch_id!==group.id)return groupFiles(e,id,group);if(t===GROUPBACK21||t===BACK)return groupFiles(e,id,group);if(t===DOWNLOAD&&s.mode==='group_member'){try{await deliver(e,id,item);await run(e,'UPDATE files SET downloads=downloads+1 WHERE id=? AND owner=?',item.id,id);}catch{return send(e,id,'File unavailable.',[[DOWNLOAD,REMOVE22],[GROUPBACK21,MAIN]]);}return;}if(t===REMOVE22&&s.mode==='group_member'){await state(e,id,'group_member_delete',item.id);await run(e,'UPDATE storage_ui SET group_id=? WHERE owner=?',group.id,id);return send(e,id,'Remove this file from the shared collection? Its old downloads cannot be recalled. Channel deletion will be attempted.',[[CONFIRM,BACK],[MAIN]]);}if(t===CONFIRM&&s.mode==='group_member_delete')return removeOne22(e,id,group,item);}
if(t===CONFIRM&&s.mode==='group_delete')return removeGroup22(e,id,group);}
return oldHandle22(e,u);};


const wait23=ms=>new Promise(r=>setTimeout(r,ms));
const archiveConsentGate23=archiveConsent22;
const countText23=(n)=>'✅ Done ('+n+' Files)';
const keyboard23=c=>[[countText23(c.n)],[COUNT21]];
const bar23=(n,t)=>{let k=t?Math.min(10,Math.floor(n/t*10)):0;return '▰'.repeat(k)+'▱'.repeat(10-k);};
async function status23(e,id,g,force=false){let claim=await run(e,'UPDATE storage_groups SET status_lease=unixepoch()+15 WHERE id=? AND owner=? AND status_lease<=unixepoch()',g.id,id);if(!claim.meta?.changes)return;try{let fresh=await first(e,"SELECT g.*,u.mode AS ui_mode,u.group_id AS ui_group FROM storage_groups g LEFT JOIN storage_ui u ON u.owner=g.owner WHERE g.id=? AND g.owner=?",g.id,id);if(!fresh||!(fresh.state==='active'||fresh.state==='done'&&fresh.ui_mode==='group_append'&&fresh.ui_group===g.id))return;let c=await groupCount(e,g);if(!force&&fresh.status_message&&fresh.status_count===c.n)return;if(!force&&fresh.status_message&&Date.now()/1000-fresh.status_updated<1.5)await wait23(1200);let check=await first(e,"SELECT g.state,u.mode,u.group_id FROM storage_groups g LEFT JOIN storage_ui u ON u.owner=g.owner WHERE g.id=? AND g.owner=?",g.id,id);if(!check||!(check.state==='active'||check.state==='done'&&check.mode==='group_append'&&check.group_id===g.id))return;c=await groupCount(e,g);let msg=await send(e,id,'☁️ YASH CLOUD STORAGE\n━━━━━━━━━━━━━━━━━━\n📥 UPLOAD IN PROGRESS\n\n📦 Files received  •  '+c.n+'\n💾 Total size  •  '+size(c.b)+'\n⏳ Link validity  •  '+(expiryOptions.find(x=>x[1]===g.seconds)?.[0]||'Never')+'\n\nSend more media or tap Done below.',keyboard23(c));let after=await first(e,"SELECT g.state,u.mode,u.group_id FROM storage_groups g LEFT JOIN storage_ui u ON u.owner=g.owner WHERE g.id=? AND g.owner=?",g.id,id);if(!after||!(after.state==='active'||after.state==='done'&&after.mode==='group_append'&&after.group_id===g.id)){await eraseStatus(e,id,msg.message_id);return;}await run(e,'UPDATE storage_groups SET status_message=?,status_count=?,status_updated=unixepoch() WHERE id=? AND owner=?',msg.message_id,c.n,g.id,id);if(fresh.status_message!==msg.message_id)await eraseStatus(e,id,fresh.status_message);}catch{}finally{await run(e,'UPDATE storage_groups SET status_lease=0 WHERE id=? AND owner=?',g.id,id).catch(()=>{});}}
uploadStatus=status23;
async function countPump23(e,id,g){await status23(e,id,g,false);let x=await first(e,'SELECT status_count,status_lease FROM storage_groups WHERE id=? AND owner=?',g.id,id);let c=await groupCount(e,g);if(x&&x.status_count!==c.n){await wait23(1600);await status23(e,id,g,false);}}
async function fastMedia23(e,u,ctx){let m=u.message;if(!m||m.chat?.type!=='private'||!m.from)return false;let f=media(m);if(!f)return false;let id=String(m.from.id);let g=await first(e,"SELECT g.* FROM storage_groups g JOIN storage_archive_consent c ON c.owner=g.owner LEFT JOIN storage_ui u ON u.owner=g.owner WHERE g.owner=? AND (g.state='active' OR (g.state='done' AND u.mode='group_append' AND u.group_id=g.id)) ORDER BY CASE g.state WHEN 'active' THEN 0 ELSE 1 END LIMIT 1",id);if(!g)return false;await record22(e,id,m,f,g);if(e.NX_BOT)await nxDirty(e);ctx.waitUntil(countPump23(e,id,g).catch(err=>nxLog(e,'upload-count',err)));return true;}
const mediaFamily23=f=>!f.telegram_file_id?null: ['photo','video'].includes(f.kind)?'visual':['document','audio'].includes(f.kind)?f.kind:null;
function nextPack23(files){let family=mediaFamily23(files[0]);let p=[files[0]];if(!family)return p;for(let f of files.slice(1,10)){if(mediaFamily23(f)!==family)break;p.push(f);}return p;}
async function deliverPack23(e,id,pack){if(pack.length===1)return deliver(e,id,pack[0]);return tg(e,'sendMediaGroup',{chat_id:id,media:pack.map(f=>({type:f.kind,media:f.telegram_file_id}))});}
beginDelivery=async(e,id,g,token)=>{let job=crypto.randomUUID().replaceAll('-','');let r=await run(e,"INSERT INTO storage_delivery(viewer,group_id,token,cursor,lease_until,next_at,sent,failed,job_id,retries) VALUES(?,?,?,0,0,0,0,0,?,0) ON CONFLICT(viewer) DO UPDATE SET group_id=excluded.group_id,token=excluded.token,cursor=0,lease_until=0,next_at=0,sent=0,failed=0,job_id=excluded.job_id,retries=0 WHERE storage_delivery.lease_until<=unixepoch()",id,g.id,token,job);if(!r.meta?.changes)return send(e,id,'⏳ Your previous delivery is already running.');return send(e,id,'⚡ Preparing your files…\nAll media will arrive automatically.');};
continueDelivery=async(e,id,budget=17000)=>{let d=await first(e,'SELECT * FROM storage_delivery WHERE viewer=? AND next_at<=unixepoch() AND lease_until<=unixepoch()',id);if(!d)return;let claim=await run(e,'UPDATE storage_delivery SET lease_until=unixepoch()+90 WHERE viewer=? AND job_id=? AND lease_until<=unixepoch() AND next_at<=unixepoch()',id,d.job_id);if(!claim.meta?.changes)return;let cursor=d.cursor,sent=d.sent,failed=d.failed,retries=d.retries,started=Date.now(),delay=0,steps=0;try{while(steps<10&&Date.now()-started<budget){let filter=d.token?"g.token=? AND g.expires>unixepoch()":"g.owner=?";let access=d.token||id;let files=await rows(e,"SELECT f.* FROM storage_groups g JOIN files f ON f.owner=g.owner AND f.batch_id=g.id WHERE g.id=? AND g.state='done' AND "+filter+" AND f.deleted=0 AND f.id>? ORDER BY f.id LIMIT 10",d.group_id,access,cursor);if(!files.length){let valid=await first(e,"SELECT id FROM storage_groups g WHERE g.id=? AND g.state='done' AND "+filter,d.group_id,access);if(!valid){await run(e,'DELETE FROM storage_delivery WHERE viewer=? AND job_id=?',id,d.job_id);return send(e,id,'🔒 Link expired or revoked.',mainKeys(e,id));}await run(e,'DELETE FROM storage_delivery WHERE viewer=? AND job_id=?',id,d.job_id);return send(e,id,'✅ DELIVERY COMPLETE\n━━━━━━━━━━━━━━━━━━\n📦 Delivered: '+sent+(failed?'\n⚠️ Unavailable: '+failed:''),mainKeys(e,id));}
let pack=nextPack23(files);try{try{await deliverPack23(e,id,pack);}catch(err){if(pack.length===1||transient22(err))throw err;pack=pack.slice(0,1);await deliver(e,id,pack[0]);}let ids=pack.map(f=>f.id);cursor=ids[ids.length-1];sent+=ids.length;retries=0;await e.DB.batch([q(e,'UPDATE files SET downloads=downloads+1 WHERE owner=? AND id IN ('+ids.map(()=>'?').join(',')+')',pack[0].owner,...ids),q(e,'UPDATE storage_delivery SET cursor=?,sent=?,failed=?,retries=0 WHERE viewer=? AND job_id=?',cursor,sent,failed,id,d.job_id)]);}catch(err){if(transient22(err)&&(retries<6||String(err.message).includes("429"))){retries=Math.min(8,retries+1);delay=Math.max(2,Number(err.retryAfter)||Math.min(60,2**retries));break;}failed++;cursor=pack[0].id;retries=0;await run(e,'UPDATE storage_delivery SET cursor=?,sent=?,failed=?,retries=0 WHERE viewer=? AND job_id=?',cursor,sent,failed,id,d.job_id);}steps++;if(steps<10)await wait23(1050);}
await run(e,'UPDATE storage_delivery SET lease_until=0,next_at=unixepoch()+?,retries=? WHERE viewer=? AND job_id=?',delay,retries,id,d.job_id);}catch(err){await run(e,'UPDATE storage_delivery SET lease_until=0,next_at=unixepoch()+15 WHERE viewer=? AND job_id=?',id,d.job_id).catch(()=>{});}};
async function archivePump23(e){if(e.MB_TENANT&&!e.STORAGE_CHAT_ID)return;let claim=await run(e,"UPDATE storage_engine SET lease_until=unixepoch()+45 WHERE name='archive' AND lease_until<=unixepoch() AND next_at<=unixepoch()");if(!claim.meta?.changes)return;let delay=0;try{let j=await first(e,'SELECT file_id FROM storage_archive_jobs WHERE next_at<=unixepoch() AND lease_until<=unixepoch() LIMIT 1');if(!j)return;let c;try{c=await channel22(e);}catch(err){delay=String(err.message).includes('403')?300:Math.max(30,Number(err.retryAfter)||30);return;}let start=Date.now();for(let i=0;i<8&&Date.now()-start<19000;i++){let next=await first(e,'SELECT file_id FROM storage_archive_jobs WHERE next_at<=unixepoch() AND lease_until<=unixepoch() ORDER BY next_at,file_id LIMIT 1');if(!next)break;await archiveTick22(e,null,null,c);let failed=await first(e,'SELECT last_error,next_at FROM storage_archive_jobs WHERE file_id=?',next.file_id);if(failed?.last_error?.includes('429')){delay=Math.max(10,failed.next_at-Math.floor(Date.now()/1000));break;}if(failed?.last_error?.includes('403')){delay=300;break;}if(i<7)await wait23(1000);}}finally{await run(e,"UPDATE storage_engine SET lease_until=0,next_at=unixepoch()+? WHERE name='archive'",delay).catch(()=>{});}}
scheduled22=async(e)=>{let due=await first(e,'SELECT viewer FROM storage_delivery WHERE next_at<=unixepoch() AND lease_until<=unixepoch() ORDER BY next_at,viewer LIMIT 1');let tasks=[archivePump23(e)];if(due)tasks.push(continueDelivery(e,due.viewer));await Promise.allSettled(tasks);};
const prevHome23=home;
home=async(e,id,notice='')=>{let g=await groupActive(e,id);if(g){await state(e,id,'waiting',null,g.seconds);return uploadStatus(e,id,g,true);}await state(e,id,'home');let n=await first(e,'SELECT COUNT(*) AS n,COALESCE(SUM(bytes),0) AS b FROM files WHERE owner=? AND deleted=0',id);return send(e,id,(notice?notice+'\n\n':'')+'☁️ YASH CLOUD STORAGE\n━━━━━━━━━━━━━━━━━━\n🗄️ YOUR PERSONAL VAULT\n\n📦 Stored files  •  '+n.n+'\n💾 Total size  •  '+size(n.b)+'\n\n⚡ Store multiple files. Share one link.\n🔐 Private archive notice applies before uploads.',mainKeys(e,id));};
groupDetail=async(e,id,g)=>{await setGroupUi(e,id,'group_detail',g.id);let c=await groupCount(e,g),link='Expired or revoked';if(g.token&&g.expires>Math.floor(Date.now()/1000)){let bot=await tg(e,'getMe');link='https://t.me/'+bot.username+'?start=g_'+g.token;}let a=await first(e,'SELECT COUNT(*) AS n FROM files WHERE owner=? AND batch_id=? AND deleted=0 AND archive_message>0 AND archive_details_message IS NOT NULL',id,g.id);return send(e,id,'📦 COLLECTION DETAILS\n━━━━━━━━━━━━━━━━━━\n📁 Files  •  '+c.n+'\n💾 Size  •  '+size(c.b)+'\n🗄️ Backup  •  '+a.n+'/'+c.n+'\n'+bar23(a.n,c.n)+'\n⏳ Expires  •  '+expiryText(g.expires)+'\n\n🔗 '+link,[[ALLDOWNLOAD21,ADD22],[VIEW21,NEW],[DEL],[FILES,MAIN]]);};


const rich24=(e,id,text,kb)=>tg(e,'sendMessage',{chat_id:id,text:mbPublicText(e,text),parse_mode:'HTML',link_preview_options:{is_disabled:true},...(kb?{reply_markup:nxKeyboard(e,kb)}:{})});
const esc24=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const sep24='━━━━━━━━━━━━━━━━━━';
const count24=(e,id,g)=>first(e,"SELECT g.*,u.mode AS ui_mode,u.group_id AS ui_group,count(f.id) AS n,count(f.id)-count(DISTINCT f.unique_file) AS dup,coalesce(sum(f.bytes),0) AS b FROM storage_groups g LEFT JOIN storage_ui u ON u.owner=g.owner LEFT JOIN files f ON f.owner=g.owner AND f.batch_id=g.id AND f.deleted=0 WHERE g.id=? AND g.owner=? GROUP BY g.id",g,id);
const isUploading24=x=>x&&(x.state==='active'||x.state==='done'&&x.ui_mode==='group_append'&&x.ui_group===x.id);
uploadStatus=async(e,id,g,force=false)=>{let fresh=await count24(e,id,g.id);if(!isUploading24(fresh)||!force&&fresh.status_count===fresh.n&&fresh.status_message)return;let claim=await run(e,'UPDATE storage_groups SET status_lease=unixepoch()+20 WHERE id=? AND owner=? AND status_lease<=unixepoch()',g.id,id);if(!claim.meta?.changes)return;try{if(!force&&fresh.status_message&&Date.now()/1000-fresh.status_updated<1)await wait23(1000);fresh=await count24(e,id,g.id);if(!isUploading24(fresh)||!force&&fresh.status_message&&fresh.status_count===fresh.n)return;let msg=await rich24(e,id,'<b>📥 UPLOAD SESSION</b>\n'+sep24+'\n\n<b>'+fresh.n+' files received</b>  •  '+size(fresh.b)+'\n⏳ '+esc24(expiryOptions.find(x=>x[1]===fresh.seconds)?.[0]||'Never')+'\n\nSend more files, or tap <b>Done</b>.\n🗄 Backup is queued 10 minutes after each upload.',[[countText23(fresh.n)],[COUNT21]]);let upd=await run(e,"UPDATE storage_groups SET status_message=?,status_count=?,status_updated=unixepoch() WHERE id=? AND owner=? AND (state='active' OR (state='done' AND EXISTS(SELECT 1 FROM storage_ui u WHERE u.owner=storage_groups.owner AND u.mode='group_append' AND u.group_id=storage_groups.id)))",msg.message_id,fresh.n,g.id,id);if(!upd.meta?.changes){await eraseStatus(e,id,msg.message_id);return;}if(fresh.status_message!==msg.message_id)await eraseStatus(e,id,fresh.status_message);}catch{}finally{await run(e,'UPDATE storage_groups SET status_lease=0 WHERE id=? AND owner=?',g.id,id).catch(()=>{});}};
countPump23=async(e,id,g)=>{await uploadStatus(e,id,g,false);let x=await count24(e,id,g.id);if(isUploading24(x)&&x.status_count!==x.n&&!x.status_lease){await wait23(1200);await uploadStatus(e,id,g,false);}};
home=async(e,id,notice='')=>{let g=await groupActive(e,id);if(g){await state(e,id,'waiting',null,g.seconds);return uploadStatus(e,id,g,true);}await state(e,id,'home');let n=await first(e,'SELECT COUNT(*) AS n,COALESCE(SUM(bytes),0) AS b FROM files WHERE owner=? AND deleted=0',id);return rich24(e,id,(notice?esc24(notice)+'\n\n':'')+'<b>☁️ YASH CLOUD STORAGE</b>\n'+sep24+'\n\n<b>Your personal vault</b>\n📦 '+n.n+' files  •  '+size(n.b)+'\n\n📤 Upload anything in one session.\n🔗 Share everything with one link.\n🗄 Private channel backup starts after 10 min.\n\nChoose an option below.',mainKeys(e,id));};
chooseExpiry=async(e,id,mode='expiry',fid=null)=>{await state(e,id,mode,fid);return rich24(e,id,'<b>⏳ LINK VALIDITY</b>\n'+sep24+'\n\nChoose how long your share link stays active.\nThe timer begins when you tap Done.',expiryRows);};
groupResult=async(e,id,g)=>{let c=await groupCount(e,g),bot=await tg(e,'getMe');return rich24(e,id,'<b>✅ UPLOAD COMPLETE</b>\n'+sep24+'\n\n📦 <b>'+c.n+'</b> files  •  '+size(c.b)+'\n⏳ '+esc24(expiryText(g.expires))+'\n🗄 Backup queued after 10 minutes per file.\n\n<b>🔗 Share all files</b>\nhttps://t.me/'+esc24(bot.username)+'?start=g_'+g.token+'\n\nAnyone with this link can receive all media.',mainKeys(e,id));};
groupDetail=async(e,id,g)=>{await setGroupUi(e,id,'group_detail',g.id);let c=await first(e,'SELECT COUNT(*) AS n,COALESCE(SUM(bytes),0) AS b,COALESCE(SUM(CASE WHEN archive_message>0 AND archive_details_message IS NOT NULL THEN 1 ELSE 0 END),0) AS backed FROM files WHERE owner=? AND batch_id=? AND deleted=0',id,g.id),link='Expired or revoked';if(g.token&&g.expires>Math.floor(Date.now()/1000)){let bot=await tg(e,'getMe');link='https://t.me/'+bot.username+'?start=g_'+g.token;}return rich24(e,id,'<b>📦 COLLECTION</b>\n'+sep24+'\n\n<b>'+c.n+' files</b>  •  '+size(c.b)+'\n🗄 Backup: '+c.backed+'/'+c.n+'\n'+bar23(c.backed,c.n)+'\n⏳ '+esc24(expiryText(g.expires))+'\n\n<b>🔗 Shared link</b>\n'+esc24(link),[[ALLDOWNLOAD21,ADD22],[VIEW21,NEW],[DEL],[FILES,MAIN]]);};
const beginDelivery24Old=beginDelivery;
beginDelivery=async(e,id,g,token)=>{let d=await first(e,'SELECT * FROM storage_delivery WHERE viewer=?',id);if(d){if(d.group_id===g.id&&d.token===token)return rich24(e,id,'<b>⚡ Delivery already in progress</b>\n📦 '+d.sent+' files delivered. Remaining files arrive automatically.');return rich24(e,id,'<b>⏳ Another delivery is running.</b>\nTry this link after it finishes.');}return beginDelivery24Old(e,id,g,token);};
async function deliveryPump24(e,id){let start=Date.now();await continueDelivery(e,id);if(Date.now()-start>19000)return;let d=await first(e,'SELECT next_at,lease_until FROM storage_delivery WHERE viewer=?',id);if(!d||d.lease_until>Math.floor(Date.now()/1000))return;let delay=Math.max(0,d.next_at*1000-Date.now());if(delay>1800)return;await wait23(Math.max(1000,delay));let remaining=24500-(Date.now()-start);if(remaining>3000)await continueDelivery(e,id,remaining);}
scheduled22=async(e)=>{let due=await first(e,'SELECT viewer FROM storage_delivery WHERE next_at<=unixepoch() AND lease_until<=unixepoch() ORDER BY next_at,viewer LIMIT 1');let stale=await first(e,"SELECT g.id,g.owner FROM storage_groups g LEFT JOIN storage_ui u ON u.owner=g.owner WHERE (g.state='active' OR g.state='done' AND u.mode='group_append' AND u.group_id=g.id) AND g.status_lease<=unixepoch() AND (g.status_message IS NULL OR g.status_count<>(SELECT count(*) FROM files f WHERE f.owner=g.owner AND f.batch_id=g.id AND f.deleted=0)) ORDER BY g.status_updated LIMIT 1");let tasks=[];if(due){tasks.push((async()=>{await continueDelivery(e,due.viewer);if(Math.floor(Date.now()/60000)%3===0)await archivePump23(e);})());}else tasks.push(archivePump23(e));if(stale)tasks.push(uploadStatus(e,stale.owner,{id:stale.id},false));await Promise.allSettled(tasks);};


const BACKUP25='📤 Store & Back Up',APPEND25='➕ Add & Back Up';
const oldHandle25=handle;
const notice25='New uploads are copied to the owner-managed private channel after at least 10 minutes. Authorized channel members can see the files, uploader ID and file details. Files are not end-to-end encrypted.';
async function expiry25(e,id){await state(e,id,'expiry');return rich24(e,id,'<b>⏳ SELECT EXPIRY</b>\n'+sep24+'\n\n'+esc24(mbNotice(e))+'\n\nChoose the validity of your share link.',expiryRows);}
async function allow25(e,id){await run(e,'INSERT OR IGNORE INTO storage_archive_consent(owner) VALUES(?)',id);}
home=async(e,id,notice='')=>{let g=await groupActive(e,id);if(g&&await archiveConsent22(e,id)){await state(e,id,'waiting',null,g.seconds);return uploadStatus(e,id,g,true);}await state(e,id,'home');let n=await first(e,'SELECT COUNT(*) AS n,COALESCE(SUM(bytes),0) AS b FROM files WHERE owner=? AND deleted=0',id);return rich24(e,id,(notice?esc24(notice)+'\n\n':'')+'<b>☁️ YASH CLOUD STORAGE</b>\n'+sep24+'\n\n<b>📦 '+n.n+' files</b>  •  '+size(n.b)+'\n\nUpload many files. Share one link.\n\n🗄 '+esc24(mbNotice(e))+'\n\nTap <b>Store &amp; Back Up</b> to begin.',mainKeys(e,id));};
groupDetail=async(e,id,g)=>{await setGroupUi(e,id,'group_detail',g.id);let c=await first(e,'SELECT COUNT(*) AS n,COALESCE(SUM(bytes),0) AS b,COALESCE(SUM(CASE WHEN archive_message>0 AND archive_details_message IS NOT NULL THEN 1 ELSE 0 END),0) AS backed FROM files WHERE owner=? AND batch_id=? AND deleted=0',id,g.id),link='Expired or revoked';if(g.token&&g.expires>Math.floor(Date.now()/1000)){let bot=await tg(e,'getMe');link='https://t.me/'+bot.username+'?start=g_'+g.token;}return rich24(e,id,'<b>📦 COLLECTION</b>\n'+sep24+'\n\n<b>'+c.n+' files</b>  •  '+size(c.b)+(e.MB_TENANT?'':'\n🗄 Backup: '+c.backed+'/'+c.n+'\n'+bar23(c.backed,c.n))+'\n⏳ '+esc24(expiryText(g.expires))+'\n\n<b>🔗 Shared link</b>\n'+esc24(link)+'\n\n'+esc24(e.MB_TENANT&&!e.STORAGE_CHAT_ID?'Add more files to this collection.':'Add & Back Up saves new files to the private owner-managed channel (10 min delay).')+' Existing link holders can receive added files.',[[ALLDOWNLOAD21,APPEND25],[VIEW21,NEW],[DEL],[FILES,MAIN]]);};
handle=async(e,u)=>{let m=u.message;if(!m||m.chat?.type!=='private'||!m.from)return oldHandle25(e,u);let id=String(m.from.id),t=(m.text||'').trim(),s=await ui(e,id);
if(t===BACKUP25||t===STORE||t===AGREE22){let g=await groupActive(e,id);if(g&&await archiveConsent22(e,id)){await state(e,id,'waiting',null,g.seconds);return uploadStatus(e,id,g,true);}return expiry25(e,id);}
let exp=expiryOptions.find(x=>x[0]===t);if(exp&&s?.mode==='expiry'){await allow25(e,id);return beginGroup(e,id,exp[1]);}
if((t===APPEND25||t===ADD22)&&s?.group_id&&['group_detail','consent_append'].includes(s.mode)){let g=await groupOwned(e,id,s.group_id);if(!g)return list(e,id);if(t===ADD22)return groupDetail(e,id,g);await allow25(e,id);return appendStart22(e,id,g);}
if(media(m)&&!await archiveConsent22(e,id))return expiry25(e,id);
return oldHandle25(e,u);};

/* Managed private storage bots: separate namespace, no automatic copy to main archive. */
const MB_CREATE='➕ Create Storage Bot',MB_LIST='🤖 My Storage Bots';
const mbId=x=>/^[1-9]\d{0,15}$/.test(String(x??''));
const mbHex=a=>Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('');
async function mbSecret(e,id){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(e.WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return mbHex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode('managed-storage-v1:'+id)));
}
async function mbChild(e,id){
  const token=await tg(e,'getManagedBotToken',{user_id:Number(id)});
  if(typeof token!=='string'||!token.startsWith(id+':'))throw new Error('Managed token unavailable');
  return {...e,BOT_TOKEN:token};
}
async function mbMenu(e,m,origin){
  const id=String(m.from.id),t=(m.text||'').trim();
  if(t===MB_LIST||t==='/mybots'){
    const pending=await rows(e,"SELECT * FROM managed_storage_bots WHERE owner=? AND status='pending' ORDER BY updated DESC LIMIT 2",id);let failures=[];for(const p of pending){try{if(!await adEnabled(e,'creation'))throw Error('Creation paused');await mbActivate(e,p,origin);}catch(err){failures.push('@'+p.username+': '+mbSafeError(err));}}const bots=await rows(e,'SELECT username,status FROM managed_storage_bots WHERE owner=? ORDER BY updated DESC LIMIT 30',id);if(failures.length)return send(e,id,'Activation pending. Tap My Storage Bots to retry.\n'+failures.join('\n'),mainKeys(e,id));
    return send(e,id,bots.length?'🤖 Your storage bots\n\n'+bots.map(b=>'@'+b.username+' — '+b.status).join('\n'):'No personal storage bot yet. Create one first.',mainKeys(e,id));
  }
  if(t!==MB_CREATE&&t!=='/createbot')return false;
  if(!await adEnabled(e,'creation'))return send(e,id,'New bot creation is temporarily paused.',mainKeys(e,id));
  const me=await tg(e,'getMe');
  if(!me.can_manage_bots)return send(e,id,'Managed Bots is not enabled for this main bot yet. Ask the operator to enable it in BotFather.',mainKeys(e,id));
  const suggested='ys_'+crypto.randomUUID().replaceAll('-','').slice(0,16)+'_bot';
  const link='https://t.me/newbot/'+me.username+'/'+suggested+'?name='+encodeURIComponent('My Cloud Storage');
  return nxCreateLink(e,e,id,link);
}
async function mbProvision(e,u,origin){
  const ev=u.managed_bot,id=String(ev?.bot?.id??''),owner=String(ev?.user?.id??''),username=String(ev?.bot?.username??'');
  if(!mbId(id)||!mbId(owner)||!ev.bot.is_bot||!/^[A-Za-z0-9_]{5,32}$/.test(username)||!Number.isSafeInteger(u.update_id))return;
  const old=await first(e,'SELECT * FROM managed_storage_bots WHERE bot_id=?',id);
  if(old&&old.event_id>u.update_id)return;
  await run(e,"INSERT INTO managed_storage_bots(bot_id,owner,username,status,event_id,updated) VALUES(?,?,?,'pending',?,unixepoch()) ON CONFLICT(bot_id) DO UPDATE SET owner=excluded.owner,username=excluded.username,status='pending',event_id=excluded.event_id,updated=excluded.updated WHERE excluded.event_id>=managed_storage_bots.event_id",id,owner,username,u.update_id);
  if(old?.status==='ready'||await adEnabled(e,'creation'))await mbActivate(e,{bot_id:id,owner,event_id:u.update_id},origin);
}
const mbHelp='☁️ PERSONAL CLOUD STORAGE\n\nSend a file, photo, video or audio to save it here.\n/files — list files\n/get ID — download\n/share ID — create a 24-hour share link\n/delete ID — remove from storage index\n\nFiles are stored by Telegram and indexed by this service; not end-to-end encrypted. No automatic main-channel backup.';
async function mbUpdate(e,b,u){
  const m=u.message;if(m?.from?.is_bot)return;if(!m?.from||m.chat?.type!=='private'||String(m.chat.id)!==String(m.from.id))return;
  const id=String(m.from.id),bot=b.bot_id,t=(m.text||'').trim(),child=await mbChild(e,bot);
  const tell=text=>send(child,id,text);
  const share=/^\/start(?:@\w+)? f_([a-f0-9]{32})$/.exec(t);
  if(share){
    const f=await first(e,'SELECT f.* FROM managed_storage_shares s JOIN managed_storage_files f ON f.id=s.file_id AND f.bot_id=s.bot_id AND f.owner=s.owner WHERE s.bot_id=? AND s.owner=? AND s.token=? AND s.expires>unixepoch()',bot,b.owner,share[1]);
    return f?deliver(child,id,f):tell('Link expired or unavailable.');
  }
  if(id!==b.owner)return tell('This is a private storage bot. Only its owner can save and manage files.');
  const file=media(m);
  if(file){
    await run(e,'INSERT OR IGNORE INTO managed_storage_files(bot_id,owner,source_message,kind,name,bytes,telegram_file_id) VALUES(?,?,?,?,?,?,?)',bot,id,m.message_id,file.kind,file.name,file.bytes,file.telegramId);
    const stored=await first(e,'SELECT id FROM managed_storage_files WHERE bot_id=? AND owner=? AND source_message=?',bot,id,m.message_id);
    return tell('✅ Saved: '+file.name+'\nID: '+stored.id+'\nDownload: /get '+stored.id+'\nShare: /share '+stored.id);
  }
  const listing=/^\/files(?:@\w+)?(?:\s+(\d{1,6}))?$/.exec(t);
  if(listing||t==='📋 My Files'){
    const page=Math.max(1,Math.min(100000,Number(listing?.[1]||1)));
    const files=await rows(e,'SELECT id,name,bytes FROM managed_storage_files WHERE bot_id=? AND owner=? ORDER BY id DESC LIMIT 11 OFFSET ?',bot,id,(page-1)*10);
    return tell(files.length?'📋 Your files • Page '+page+'\n\n'+files.slice(0,10).map(f=>'#'+f.id+' '+f.name+' ('+size(f.bytes)+')').join('\n')+'\n\n/get ID • /share ID • /delete ID'+(files.length>10?'\nNext: /files '+(page+1):''):'No files on this page.');
  }
  const cmd=/^\/(get|share|delete)(?:@\w+)?\s+([1-9]\d{0,14})$/.exec(t);
  if(!cmd)return send(child,id,mbHelp,[['📋 My Files']]);
  const f=await first(e,'SELECT * FROM managed_storage_files WHERE bot_id=? AND owner=? AND id=?',bot,id,Number(cmd[2]));
  if(!f)return tell('File not found.');
  if(cmd[1]==='get')return deliver(child,id,f);
  if(cmd[1]==='delete'){
    await e.DB.batch([q(e,'DELETE FROM managed_storage_shares WHERE bot_id=? AND owner=? AND file_id=?',bot,id,f.id),q(e,'DELETE FROM managed_storage_files WHERE bot_id=? AND owner=? AND id=?',bot,id,f.id)]);
    return tell('Removed from storage index; share links revoked. Telegram chat copies may remain.');
  }
  const token=crypto.randomUUID().replaceAll('-','');
  await run(e,'INSERT INTO managed_storage_shares(token,bot_id,owner,file_id,expires) VALUES(?,?,?,?,unixepoch()+86400)',token,bot,id,f.id);
  return tell('Anyone with this link can download the file for 24 hours:\nhttps://t.me/'+b.username+'?start=f_'+token);
}
async function mbRoute(req,e,id,ctx){
  if(!configured(e)||req.headers.get('X-Telegram-Bot-Api-Secret-Token')!==await mbSecret(e,id))return json({ok:false},403);
  const b=await first(e,"SELECT * FROM managed_storage_bots WHERE bot_id=? AND status='ready'",id);
  if(!b)return json({ok:false},404);
  let u;try{u=await req.json();}catch{return json({ok:false},400);}
  try{if(await adPaused(e,id)){if(/^\/start(?:@\w+)?(?:\s|$)/.test(u.message?.text||'')&&u.message?.chat?.type==='private'&&u.message.from){try{await send(await mbChild(e,id),String(u.message.from.id),'This storage bot is temporarily paused. Your files are retained. Please try again later.');}catch{}}return json({ok:true});}await mbFullUpdate(e,b,u,ctx);return json({ok:true});}catch(err){await nxLog(e,'clone:'+id,err);if(/Telegram \w+ (400|403) /.test(String(err?.message||err)))return json({ok:true});return json({ok:false},500);}
}

/* v2.7: full original storage engine for each managed bot; tenant tables are isolated by bot and owner. */
const MB_CHANNEL='🗄 Backup Channel';
const mbTables=['files','shares','storage_archive_consent','storage_archive_jobs','storage_delivery','storage_engine','storage_groups','storage_ui'];
const mbTablePattern=new RegExp('\\b('+mbTables.join('|')+')\\b','g');
const mbDDL=[{"type":"table","name":"files","tbl_name":"files","sql":"CREATE TABLE files (id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT NOT NULL, source_message INTEGER NOT NULL, archive_message INTEGER NOT NULL, unique_file TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, bytes INTEGER NOT NULL DEFAULT 0, folder TEXT NOT NULL DEFAULT '', favorite INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT (unixepoch()), archive_chat TEXT, tags TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', mirror_chat TEXT, mirror_message INTEGER, telegram_file_id TEXT, encrypted INTEGER NOT NULL DEFAULT 0, downloads INTEGER NOT NULL DEFAULT 0, archive_details_message INTEGER, batch_id TEXT, UNIQUE(owner,source_message))"},{"type":"table","name":"shares","tbl_name":"shares","sql":"CREATE TABLE shares (token TEXT PRIMARY KEY, file_id INTEGER NOT NULL, owner TEXT NOT NULL, expires INTEGER NOT NULL, recipient TEXT, max_uses INTEGER NOT NULL DEFAULT 0, used_count INTEGER NOT NULL DEFAULT 0)"},{"type":"table","name":"storage_archive_consent","tbl_name":"storage_archive_consent","sql":"CREATE TABLE storage_archive_consent (owner TEXT PRIMARY KEY, accepted INTEGER NOT NULL DEFAULT (unixepoch()))"},{"type":"table","name":"storage_archive_jobs","tbl_name":"storage_archive_jobs","sql":"CREATE TABLE storage_archive_jobs (file_id INTEGER PRIMARY KEY,owner TEXT NOT NULL,operation TEXT NOT NULL DEFAULT 'copy',attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,lease_until INTEGER NOT NULL DEFAULT 0,last_error TEXT)"},{"type":"table","name":"storage_delivery","tbl_name":"storage_delivery","sql":"CREATE TABLE storage_delivery (viewer TEXT PRIMARY KEY,group_id TEXT NOT NULL,token TEXT NOT NULL,cursor INTEGER NOT NULL DEFAULT 0, lease_until INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0, job_id TEXT NOT NULL DEFAULT '', retries INTEGER NOT NULL DEFAULT 0)"},{"type":"table","name":"storage_engine","tbl_name":"storage_engine","sql":"CREATE TABLE storage_engine (name TEXT PRIMARY KEY,lease_until INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0)"},{"type":"table","name":"storage_groups","tbl_name":"storage_groups","sql":"CREATE TABLE storage_groups (id TEXT PRIMARY KEY,owner TEXT NOT NULL,seconds INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'active',created INTEGER NOT NULL DEFAULT (unixepoch()),finished INTEGER,token TEXT UNIQUE,expires INTEGER,status_message INTEGER,status_count INTEGER NOT NULL DEFAULT 0,status_updated INTEGER NOT NULL DEFAULT 0, status_lease INTEGER NOT NULL DEFAULT 0)"},{"type":"table","name":"storage_ui","tbl_name":"storage_ui","sql":"CREATE TABLE storage_ui (owner TEXT PRIMARY KEY, mode TEXT NOT NULL DEFAULT 'home', file_id INTEGER, duration INTEGER, page INTEGER NOT NULL DEFAULT 0, group_id TEXT)"},{"type":"index","name":"files_batch_idx","tbl_name":"files","sql":"CREATE INDEX files_batch_idx ON files(batch_id,owner,id)"},{"type":"index","name":"files_owner_bytes","tbl_name":"files","sql":"CREATE INDEX files_owner_bytes ON files(owner,deleted,bytes,id)"},{"type":"index","name":"files_owner_fav","tbl_name":"files","sql":"CREATE INDEX files_owner_fav ON files(owner,deleted,favorite,id)"},{"type":"index","name":"files_owner_folder","tbl_name":"files","sql":"CREATE INDEX files_owner_folder ON files(owner,deleted,folder,id DESC)"},{"type":"index","name":"files_owner_kind","tbl_name":"files","sql":"CREATE INDEX files_owner_kind ON files(owner,deleted,kind,id DESC)"},{"type":"index","name":"files_owner_name","tbl_name":"files","sql":"CREATE INDEX files_owner_name ON files(owner,deleted,name COLLATE NOCASE,id)"},{"type":"index","name":"files_owner_state","tbl_name":"files","sql":"CREATE INDEX files_owner_state ON files(owner,deleted,id DESC)"},{"type":"index","name":"files_owner_unique","tbl_name":"files","sql":"CREATE INDEX files_owner_unique ON files(owner,unique_file,deleted)"},{"type":"index","name":"shares_expiry","tbl_name":"shares","sql":"CREATE INDEX shares_expiry ON shares(expires)"},{"type":"index","name":"shares_file_owner","tbl_name":"shares","sql":"CREATE INDEX shares_file_owner ON shares(file_id,owner)"},{"type":"index","name":"shares_owner_expiry","tbl_name":"shares","sql":"CREATE INDEX shares_owner_expiry ON shares(owner,expires)"},{"type":"index","name":"shares_owner_file","tbl_name":"shares","sql":"CREATE INDEX shares_owner_file ON shares(owner,file_id)"},{"type":"index","name":"storage_archive_due","tbl_name":"storage_archive_jobs","sql":"CREATE INDEX storage_archive_due ON storage_archive_jobs(next_at,lease_until)"},{"type":"index","name":"storage_delivery_due","tbl_name":"storage_delivery","sql":"CREATE INDEX storage_delivery_due ON storage_delivery(next_at,lease_until)"},{"type":"index","name":"storage_file_list","tbl_name":"files","sql":"CREATE INDEX storage_file_list ON files(owner,deleted,id)"},{"type":"index","name":"storage_group_files","tbl_name":"files","sql":"CREATE INDEX storage_group_files ON files(owner,batch_id,deleted,id)"},{"type":"index","name":"storage_groups_active","tbl_name":"storage_groups","sql":"CREATE UNIQUE INDEX storage_groups_active ON storage_groups(owner) WHERE state='active'"},{"type":"index","name":"storage_groups_owner","tbl_name":"storage_groups","sql":"CREATE INDEX storage_groups_owner ON storage_groups(owner,created)"}];
function mbPrefix(b){if(!mbId(b.bot_id)||!mbId(b.owner))throw new Error('Invalid tenant');return 'mb_'+b.bot_id+'_'+b.owner+'_';}
function mbScopedDB(db,b){
  const prefix=mbPrefix(b);
  return {prepare(sql){return db.prepare(sql.replace(mbTablePattern,(_,t)=>prefix+t));},batch(stmts){return db.batch(stmts);}};
}
function mbNotice(e){return e.MB_TENANT?'Files use Telegram storage with separate user vaults. Anyone with a valid unrestricted link can access its collection. Media is not end-to-end encrypted, and clones do not have an independent archive.':notice25;}
async function mbInstance(e,b){
  let i=await first(e,'SELECT * FROM managed_storage_instances WHERE bot_id=? AND owner=?',b.bot_id,b.owner);
  if(i)return i;
  const p=mbPrefix(b),db=e.DB,statements=[];
  for(const d of mbDDL){
    let sql=d.sql.replace(mbTablePattern,(_,t)=>p+t);
    if(d.type==='table')sql=sql.replace(/^CREATE TABLE /,'CREATE TABLE IF NOT EXISTS ');
    else{
      sql=sql.replace(new RegExp('^(CREATE (?:UNIQUE )?INDEX )'+d.name+'\\b'),'$1'+p+d.name);
      sql=sql.replace(/^CREATE (UNIQUE )?INDEX /,(_,u)=>'CREATE '+(u||'')+'INDEX IF NOT EXISTS ');
    }
    statements.push(db.prepare(sql));
  }
  statements.push(db.prepare("INSERT OR IGNORE INTO "+p+"storage_engine(name) VALUES('archive')"));
  // Preserve files and existing unexpired share links from v2.6, without copying any bytes.
  statements.push(db.prepare("INSERT OR IGNORE INTO "+p+"files(id,owner,source_message,archive_message,unique_file,name,kind,bytes,telegram_file_id) SELECT id,owner,source_message,0,'legacy:'||id,name,kind,bytes,telegram_file_id FROM managed_storage_files WHERE bot_id=? AND owner=?").bind(b.bot_id,b.owner));
  statements.push(db.prepare("INSERT OR IGNORE INTO "+p+"shares(token,file_id,owner,expires) SELECT token,file_id,owner,expires FROM managed_storage_shares WHERE bot_id=? AND owner=?").bind(b.bot_id,b.owner));
  statements.push(db.prepare('INSERT OR IGNORE INTO managed_storage_instances(bot_id,owner) VALUES(?,?)').bind(b.bot_id,b.owner));
  await db.batch(statements);
  return first(e,'SELECT * FROM managed_storage_instances WHERE bot_id=? AND owner=?',b.bot_id,b.owner);
}
async function mbEngine(e,b,i){
  const child=await mbChild(e,b.bot_id);
  return {...child,DB:mbScopedDB(e.DB,b),OWNER_ID:'',STORAGE_CHAT_ID:'',MB_TENANT:true,NX_BOT:b.bot_id,NX_ROOT:e};
}
async function mbSetChannel(e,c,b,i,id,ch){
  if(!/^-100\d{5,16}$/.test(ch))return send(c,id,'Invalid channel ID. Forward a post from your private channel, or use /channel -100…');
  if(i.channel_id&&i.channel_id!==ch)return send(c,id,'A backup channel is already configured. To protect existing backups, changing it requires a separate migration.');
  try{
    const bot=await tg(c,'getMe'),chat=await tg(c,'getChat',{chat_id:ch});
    if(chat.type!=='channel'||chat.username||chat.active_usernames?.length)throw Error('private channel required');
    const [owner,member]=await Promise.all([tg(c,'getChatMember',{chat_id:ch,user_id:Number(id)}),tg(c,'getChatMember',{chat_id:ch,user_id:bot.id})]);
    if(!['creator','administrator'].includes(owner.status)||!['creator','administrator'].includes(member.status)||member.can_post_messages===false||member.can_delete_messages===false)throw Error('permissions required');
    await run(e,'UPDATE managed_storage_instances SET channel_id=? WHERE bot_id=? AND owner=? AND (channel_id IS NULL OR channel_id=?)',ch,b.bot_id,b.owner,ch);
    const actual=await first(e,'SELECT channel_id FROM managed_storage_instances WHERE bot_id=? AND owner=?',b.bot_id,b.owner);
    if(actual?.channel_id!==ch)return send(c,id,'Channel was not changed.');
    c.STORAGE_CHAT_ID=ch;
    return home(c,id,'✅ Private backup channel connected. Only future uploads will be backed up (10-minute minimum delay).');
  }catch{return send(c,id,'Could not connect. Use your own private channel, add this bot as administrator with post/delete permissions, then forward a post again.');}
}
async function mbFullUpdate(e,b,u,ctx){
  const m=u.message;if(!m?.from||m.from.is_bot||m.chat?.type!=='private'||String(m.chat.id)!==String(m.from.id))return;
  const id=String(m.from.id),t=(m.text||'').trim();
  const i=await mbInstance(e,b),c=await mbEngine(e,b,i);
  if(await bcAudience(e,c,b.bot_id,m,ctx))return;if(await nxUser(c,u,ctx,e))return;
  if(id===b.owner&&/^\/start(?:@\w+)?$/.test(t)){try{await tg(c,'setMyCommands',{commands:[{command:'start',description:'Main menu'},{command:'files',description:'List stored files'},{command:'createbot',description:'Create your own storage bot'}]});}catch{}}
  if(t===MB_CREATE||t==='/createbot')return mbCloneLink(e,c,id);
  if(t===MB_CHANNEL||/^\/channel(?:\s|$)/.test(t)||t===ALL)return home(c,id);
  if(t==='/files'||t==='📋 My Files')return list(c,id,0);
  const legacy=/^\/(get|share|delete)(?:@\w+)?\s+([1-9]\d{0,14})$/.exec(t);
  if(legacy){
    let f=await get(c,id,Number(legacy[2]));if(!f)return send(c,id,'File not found.');
    if(legacy[1]==='get')return deliver(c,id,f);
    return fileDetail(c,id,f);
  }
  let shared=/^\/start(?:@\w+)? ([gfs])_([a-f0-9]{32})$/.exec(t);
  if(shared?.[1]==='f')return redeem(c,id,shared[2]);
  const mapped=t===MB_STORE?BACKUP25:t===MB_ADD?APPEND25:null;
  if(mapped)u={...u,message:{...m,text:mapped}};
  if(await fastMedia23(c,u,ctx))return;
  await handle(c,u);
  if(shared?.[1]==='g'||t===ALLDOWNLOAD21||t===MORE21)ctx.waitUntil(deliveryPump24(c,id).catch(()=>{}));
}
async function mbScheduled(e){
  if(!await adEnabled(e,'service'))return;
  // One ready tenant per cron tick, oldest first, keeps shared free-tier work bounded.
  const b=await first(e,"SELECT b.*,i.channel_id FROM managed_storage_instances i JOIN managed_storage_bots b ON b.bot_id=i.bot_id AND b.owner=i.owner WHERE b.status='ready' AND NOT EXISTS(SELECT 1 FROM managed_admin_flags f WHERE f.bot_id=b.bot_id AND f.paused=1) ORDER BY i.last_tick ASC,b.bot_id LIMIT 1");
  if(!b)return;
  await run(e,'UPDATE managed_storage_instances SET last_tick=unixepoch() WHERE bot_id=? AND owner=?',b.bot_id,b.owner);
  try{
    const db=mbScopedDB(e.DB,b),tmp={DB:db};
    const d=await first(tmp,'SELECT viewer FROM storage_delivery WHERE next_at<=unixepoch() AND lease_until<=unixepoch() LIMIT 1');
    const a=null;
    const stale=await first(tmp,"SELECT g.id FROM storage_groups g LEFT JOIN storage_ui u ON u.owner=g.owner WHERE (g.state='active' OR g.state='done' AND u.mode='group_append' AND u.group_id=g.id) AND g.status_lease<=unixepoch() AND (g.status_message IS NULL OR g.status_count<>(SELECT count(*) FROM files f WHERE f.owner=g.owner AND f.batch_id=g.id AND f.deleted=0)) LIMIT 1");
    if(d||a||stale)await scheduled22(await mbEngine(e,b,b));
  }catch{}
}

function mbSafeError(err){
 const msg=String(err?.message||'');
 const match=/Telegram (getManagedBotToken|setWebhook) (\d{3}) ([^\r\n]*)/.exec(msg);
 if(match){return match[1]+' '+match[2]+': '+match[3].replace(/\d{5,}:[A-Za-z0-9_-]+/g,'[redacted]').replace(/https?:\/\/\S+/g,'[url]').slice(0,120);}
 return msg==='Managed token unavailable'?msg:'Backend activation error';
}
async function mbActivate(e,b,origin){
 const id=b.bot_id,child=await mbChild(e,id);
 await tg(child,'setWebhook',{url:origin+'/telegram/managed/'+id,secret_token:await mbSecret(e,id),allowed_updates:['message'],max_connections:1});
 await run(e,"UPDATE managed_storage_bots SET status='ready' WHERE bot_id=? AND owner=? AND event_id=?",id,b.owner,b.event_id);
 try{await tg(child,'setMyCommands',{commands:[{command:'start',description:'Main menu'},{command:'files',description:'List stored files'},{command:'createbot',description:'Create your own storage bot'},{command:'help',description:'Storage help'}]});}catch{}
}

const MB_STORE='📤 Store Files',MB_ADD='➕ Add More Files';
function mbPublicText(e,t){
 if(!e.MB_TENANT)return t;
 return String(t).replaceAll(BACKUP25,MB_STORE).replaceAll(APPEND25,MB_ADD).replaceAll('Store &amp; Back Up','Store Files').replaceAll('Add &amp; Back Up','Add More Files').replaceAll('Store & Back Up','Store Files').replaceAll('Add & Back Up','Add More Files');
}
async function mbCloneLink(e,c,id){
 if(!await adEnabled(e,'creation'))return send(c,id,'New bot creation is temporarily paused.');
 const me=await tg(e,'getMe');
 if(!me.can_manage_bots)return send(c,id,'Bot creation is temporarily unavailable.');
 const suggested='ys_'+crypto.randomUUID().replaceAll('-','').slice(0,16)+'_bot';
 const link='https://t.me/newbot/'+me.username+'/'+suggested+'?name='+encodeURIComponent('My Cloud Storage');
 return nxCreateLink(e,c,id,link);
}

/* Admin Panel: operator-only. Controls service availability, not ownership or private content. */
const AD_HOME='🛡 Admin Panel',AD_LIST='🤖 Manage Clones',AD_STATS='📊 System Stats',AD_CREATION='➕ Bot Creation',AD_SERVICE='🛠 Maintenance',AD_STORAGE='📁 Original Storage',AD_NAME='🏷 Apply Admin Name',AD_NEXT='➡️ Next Clones',AD_PREV='⬅️ Previous Clones',AD_PAUSE='⏸ Pause Clone',AD_RESUME='▶️ Resume Clone',AD_CHECK='🔍 Check Clone',AD_REPAIR='🔄 Repair Webhook';
const BC_NEW='📣 New Broadcast',BC_STATUS='📡 Broadcast Status',BC_SEND='✅ Send Broadcast',BC_CANCEL='❌ Cancel Broadcast';
const adKeys=[[BC_NEW,BC_STATUS],[AD_LIST,AD_STATS],[AD_CREATION,AD_SERVICE],[AD_STORAGE,AD_NAME],[AD_HOME]];
async function adEnabled(e,key){return (await first(e,'SELECT value FROM managed_admin_settings WHERE key=?',key))?.value!=='0';}
async function adSet(e,key,on){return run(e,'INSERT INTO managed_admin_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,on?'1':'0');}
async function adPaused(e,id){return !await adEnabled(e,'service')||!!(await first(e,'SELECT paused FROM managed_admin_flags WHERE bot_id=?',id))?.paused;}
async function adState(e,id,bot=null,page=0,mode='home'){return run(e,'INSERT INTO managed_admin_ui(owner,bot_id,page,mode) VALUES(?,?,?,?) ON CONFLICT(owner) DO UPDATE SET bot_id=excluded.bot_id,page=excluded.page,mode=excluded.mode',id,bot,page,mode);}
async function adName(e,id){try{await tg(e,'setMyName',{name:'YASH CLOUD STORAGE'});await adSet(e,'brand_applied_v41',false);return true;}catch{return false;}}
async function adSummary(e,id){
 const stats=await first(e,"SELECT COUNT(*) AS total,COALESCE(SUM(CASE WHEN b.status='ready' THEN 1 ELSE 0 END),0) AS ready,COALESCE(SUM(CASE WHEN b.status='pending' THEN 1 ELSE 0 END),0) AS pending,COALESCE(SUM(CASE WHEN f.paused=1 THEN 1 ELSE 0 END),0) AS paused FROM managed_storage_bots b LEFT JOIN managed_admin_flags f ON f.bot_id=b.bot_id");
 const main=await first(e,'SELECT COUNT(*) AS n,COALESCE(SUM(bytes),0) AS b FROM files WHERE deleted=0');
 return '🤖 Clones: '+stats.total+'\n✅ Registered ready: '+stats.ready+'\n⏳ Pending: '+stats.pending+'\n⏸ Individually paused: '+stats.paused+'\n📦 Original bot files: '+main.n+' • '+size(main.b)+'\n➕ New bot creation: '+(await adEnabled(e,'creation')?'ON':'OFF')+'\n🛠 Clone service: '+(await adEnabled(e,'service')?'ONLINE':'MAINTENANCE');
}
async function adHome(e,id,notice=''){
 await adState(e,id);
 return send(e,id,(notice?notice+'\n\n':'')+'🛡 ADMIN PANEL\n━━━━━━━━━━━━━━━━━━\nYASH CLOUD STORAGE\n\n'+await adSummary(e,id)+'\n\nManage the central service and clones. Private clone file lists are not exposed here.',adKeys);
}
async function adList(e,id,page=0){
 page=Math.max(0,Math.min(100000,Number(page)||0));const bots=await rows(e,'SELECT b.bot_id,b.username,b.status,COALESCE(f.paused,0) AS paused FROM managed_storage_bots b LEFT JOIN managed_admin_flags f ON f.bot_id=b.bot_id ORDER BY b.updated DESC,b.bot_id LIMIT 9 OFFSET ?',page*8);
 if(!bots.length&&page)return adList(e,id,page-1);
 await adState(e,id,null,page,'list');const kb=bots.slice(0,8).map(b=>['🔧 @'+b.username]);let nav=[];if(page)nav.push(AD_PREV);if(bots.length===9)nav.push(AD_NEXT);if(nav.length)kb.push(nav);kb.push([AD_HOME]);
 return send(e,id,'🤖 MANAGE CLONES\nPage '+(page+1)+'\n\n'+(bots.slice(0,8).map(b=>'@'+b.username+' • '+(b.paused?'paused':b.status)).join('\n')||'No clones yet.'),kb);
}
async function adDetail(e,id,b,notice=''){
 await adState(e,id,b.bot_id,0,'detail');
 let inst=await first(e,'SELECT bot_id FROM managed_storage_instances WHERE bot_id=? AND owner=?',b.bot_id,b.owner),data={n:0,b:0,users:0},groups={n:0};
 if(inst){let tmp={DB:mbScopedDB(e.DB,b)};data=await first(tmp,'SELECT COUNT(*) AS n,COALESCE(SUM(bytes),0) AS b,COUNT(DISTINCT owner) AS users FROM files WHERE deleted=0');groups=await first(tmp,"SELECT COUNT(*) AS n FROM storage_groups WHERE state='done'");}
 const flag=await first(e,'SELECT paused FROM managed_admin_flags WHERE bot_id=?',b.bot_id);
 return send(e,id,(notice?notice+'\n\n':'')+'🤖 @'+b.username+'\n━━━━━━━━━━━━━━━━━━\nStatus: '+b.status+'\nIndividual pause: '+(flag?.paused?'ON':'OFF')+'\nFiles: '+data.n+' • '+size(data.b)+'\nUsers with stored files: '+data.users+'\nCollections: '+groups.n+'\n\nPausing keeps existing files and links; it temporarily prevents use.',[[flag?.paused?AD_RESUME:AD_PAUSE,AD_CHECK],[AD_REPAIR],[AD_LIST,AD_HOME]]);
}
async function adHandle(e,m,origin){
 const id=String(m.from?.id||''),t=(m.text||'').trim();if(id!==e.OWNER_ID||m.chat?.type!=='private'||String(m.chat.id)!==id)return false;
 if(/^\/start(?:@\w+)?$/.test(t)||t==='/admin'||t===AD_HOME){
   let notice='';if(await adEnabled(e,'brand_applied_v41')){notice=await adName(e,id)?'✅ Telegram display name set to YASH CLOUD STORAGE.':'Display name update is pending. Use Apply Admin Name to retry.';}
   await adHome(e,id,notice);return true;
 }
 if(t===AD_NAME){await adHome(e,id,await adName(e,id)?'✅ Telegram display name updated.':'Telegram name update failed. Retry later.');return true;}
 if(t===AD_STORAGE){await home(e,id);return true;}
 if(t===AD_STATS){await adHome(e,id,'📊 Live database summary');return true;}
 if(t===AD_CREATION){let enabled=await adEnabled(e,'creation');await adSet(e,'creation',!enabled);await adHome(e,id,'New bot creation '+(!enabled?'enabled.':'paused. Earlier Telegram creation links may still create accounts, but new activation is paused.'));return true;}
 if(t===AD_SERVICE){let enabled=await adEnabled(e,'service');await adSet(e,'service',!enabled);await adHome(e,id,'Clone service '+(!enabled?'resumed.':'paused for maintenance. Current in-flight requests may finish.'));return true;}
 if(t===AD_LIST){await adList(e,id);return true;}
 const ui=await first(e,'SELECT * FROM managed_admin_ui WHERE owner=?',id);
 if(t===AD_NEXT||t===AD_PREV){await adList(e,id,(ui?.page||0)+(t===AD_NEXT?1:-1));return true;}
 const chosen=/^🔧 @([A-Za-z0-9_]{5,32})$/.exec(t);
 if(chosen){let b=await first(e,'SELECT * FROM managed_storage_bots WHERE lower(username)=lower(?)',chosen[1]);if(!b)await adList(e,id);else await adDetail(e,id,b);return true;}
 if([AD_PAUSE,AD_RESUME,AD_CHECK,AD_REPAIR].includes(t)){
   const b=ui?.mode==='detail'&&ui.bot_id?await first(e,'SELECT * FROM managed_storage_bots WHERE bot_id=?',ui.bot_id):null;
   if(!b){await adList(e,id);return true;}
   let notice='';
   if(t===AD_PAUSE||t===AD_RESUME){await run(e,'INSERT INTO managed_admin_flags(bot_id,paused) VALUES(?,?) ON CONFLICT(bot_id) DO UPDATE SET paused=excluded.paused',b.bot_id,t===AD_PAUSE?1:0);notice=t===AD_PAUSE?'Clone paused. Data retained.':'Clone resumed.';}
   if(t===AD_CHECK){try{const child=await mbChild(e,b.bot_id);const info=await tg(child,'getWebhookInfo');notice='Telegram API reachable. Webhook: '+(info.url===origin+'/telegram/managed/'+b.bot_id?'correct':'missing or different')+' • pending updates: '+(Number(info.pending_update_count)||0);}catch(err){notice='Telegram health check failed.';}}
   if(t===AD_REPAIR){try{await mbActivate(e,b,origin);notice='Webhook reconfigured.';}catch(err){notice='Repair failed: '+mbSafeError(err);}}
   await adDetail(e,id,await first(e,'SELECT * FROM managed_storage_bots WHERE bot_id=?',b.bot_id),notice);return true;
 }
 return false;
}

function adIsCommand(t){return t==='/admin'||[AD_HOME,AD_LIST,AD_STATS,AD_CREATION,AD_SERVICE,AD_STORAGE,AD_NAME,AD_NEXT,AD_PREV,AD_PAUSE,AD_RESUME,AD_CHECK,AD_REPAIR].includes(t)||t.startsWith('🔧 @');}


async function bcAudience(e,c,bot,m,ctx){
 if(!m?.from||m.chat?.type!=='private'||String(m.chat.id)!==String(m.from.id))return false;
 const id=String(m.from.id),t=(m.text||'').trim();
 await run(e,'INSERT INTO broadcast_users(bot_id,user_id,seen) VALUES(?,?,unixepoch()) ON CONFLICT(bot_id,user_id) DO UPDATE SET seen=unixepoch(),subscribed=1',bot,id);
 if(/^\/start(?:@\w+)?(?:\s|$)/.test(t))ctx.waitUntil(bcPin(e,c,bot,id).catch(()=>{}));
 return false;
}
async function bcPin(e,c,bot,id){return nxPin(e,c,bot,id);}
async function bcAdmin(e,m){
 if(!m?.from||m.chat?.type!=='private'||String(m.chat.id)!==e.OWNER_ID||String(m.from.id)!==e.OWNER_ID)return false;
 const id=e.OWNER_ID,t=(m.text||'').trim();
 if(t===BC_NEW){await run(e,"INSERT INTO broadcast_draft(owner,mode) VALUES(?,'compose') ON CONFLICT(owner) DO UPDATE SET body=NULL,mode='compose'",id);await send(e,id,'Send announcement text (up to 3500 characters). It will go to all registered users in every bot. The next screen shows a preview.',[[BC_CANCEL]]);return true;}
 if(t===BC_STATUS){const j=await rows(e,'SELECT id,state,sent,failed FROM broadcast_jobs ORDER BY id DESC LIMIT 5');await send(e,id,j.length?j.map(x=>'#'+x.id+' '+x.state+' • sent '+x.sent+' • failed '+x.failed).join('\n'):'No broadcasts yet.',adKeys);return true;}
 const d=await first(e,'SELECT * FROM broadcast_draft WHERE owner=?',id);if(!d)return false;
 if(t===BC_CANCEL||t===AD_HOME||t==='/start'||t==='/admin'){await run(e,'DELETE FROM broadcast_draft WHERE owner=?',id);if(t===BC_CANCEL){await adHome(e,id,'Broadcast cancelled.');return true;}return false;}
 if(t===BC_SEND&&d.mode==='preview'&&d.body){
  const active=await first(e,"SELECT id FROM broadcast_jobs WHERE state='queued' LIMIT 1");if(active){await send(e,id,'Another broadcast is still queued. Check Broadcast Status.',adKeys);return true;}
  const max=await first(e,'SELECT COALESCE(MAX(id),0) n FROM broadcast_users');
  await e.DB.batch([q(e,'INSERT INTO broadcast_jobs(body,max_user) VALUES(?,?)',d.body,max.n),q(e,'DELETE FROM broadcast_draft WHERE owner=?',id)]);
  await send(e,id,'Broadcast queued. Delivery continues on scheduled ticks. Check Broadcast Status.',adKeys);return true;
 }
 if(d.mode==='compose'&&t&&!t.startsWith('/')){
  if(t.length>3500){await send(e,id,'Please keep the announcement within 3500 characters.');return true;}
  await run(e,"UPDATE broadcast_draft SET body=?,mode='preview' WHERE owner=?",t,id);
  const n=await first(e,'SELECT COUNT(*) n FROM broadcast_users');
  await send(e,id,'PREVIEW • '+n.n+' registered bot chats\n\n'+t,[[BC_SEND,BC_CANCEL]]);return true;
 }
 return false;
}
async function bcPump(e){
 const job=await first(e,"SELECT * FROM broadcast_jobs WHERE state='queued' AND next_at<=unixepoch() AND lease_until<=unixepoch() ORDER BY id LIMIT 1");if(!job)return;
 const claim=await run(e,"UPDATE broadcast_jobs SET lease_until=unixepoch()+60 WHERE id=? AND state='queued' AND lease_until<=unixepoch()",job.id);if(!claim.meta?.changes)return;
 try{
 const recipients=await rows(e,'SELECT * FROM broadcast_users WHERE id>? AND id<=? ORDER BY id LIMIT 8',job.cursor,job.max_user);
 for(const u of recipients){
  {
   try{
    let c=e;if(u.bot_id!=='main'){
     const b=await first(e,"SELECT bot_id FROM managed_storage_bots WHERE bot_id=? AND status='ready'",u.bot_id);
     if(!b||await adPaused(e,u.bot_id))throw Error('unavailable');
     c=await mbChild(e,u.bot_id);
    }
    await send(c,u.user_id,'📣 Service announcement\n\n'+job.body);
    await run(e,'UPDATE broadcast_jobs SET sent=sent+1 WHERE id=?',job.id);
   }catch(err){
    if(err.retryAfter||/429/.test(String(err.message))){await run(e,'UPDATE broadcast_jobs SET next_at=unixepoch()+?,lease_until=0 WHERE id=?',Math.max(5,Number(err.retryAfter)||60),job.id);return;}
    if(/403/.test(String(err.message)))await run(e,'UPDATE broadcast_users SET subscribed=0 WHERE id=?',u.id);
    await run(e,'UPDATE broadcast_jobs SET failed=failed+1 WHERE id=?',job.id);
   }
  }
  await run(e,'UPDATE broadcast_jobs SET cursor=? WHERE id=?',u.id,job.id);
 }
 await run(e,"UPDATE broadcast_jobs SET state=CASE WHEN NOT EXISTS(SELECT 1 FROM broadcast_users WHERE id>broadcast_jobs.cursor AND id<=broadcast_jobs.max_user) THEN 'done' ELSE 'queued' END,lease_until=0,next_at=unixepoch()+2 WHERE id=?",job.id);
 }catch{await run(e,'UPDATE broadcast_jobs SET lease_until=0,next_at=unixepoch()+60 WHERE id=?',job.id);}
}


/* YASH CLOUD STORAGE v4.4 — native reply keyboards and progress UI. */
const NX={gpImport:'📸 Import Google Photos',gpStatus:'📥 Google Photos Status',gpCancel:'✖ Cancel Google Import',codeEntry:'🔢 Download by Code',shareTools:'🔗 Sharing Tools',regenCode:'♻ Regenerate Code',owner:'👑 Owner',upload:'📤 Smart Upload',vault:'📁 My Vault',transfers:'⚡ Transfers',find:'🔎 Find Files',links:'🔗 My Links',settings:'⚙ Settings',create:'🤖 Create Your Bot',favorite:'⭐ Favourites',trash:'🗑 Recycle Bin',activity:'🕒 Activity',rename:'✏ Rename',star:'⭐ Toggle Favourite',revoke:'🔒 Revoke Link',private:'🔐 Restrict Link',sharePublic:'🌐 Public Link',pause:'⏸ Pause Transfer',resume:'▶ Resume Transfer',cancel:'✖ Stop Transfer',retry:'🔄 Retry Failed',pauseUpload:'⏸ Pause Upload',resumeUpload:'▶ Resume Upload',endUpload:'✅ Finish & Keep',trashConfirm:'✅ Move to Trash',restore:'♻ Restore',history:'🕒 Transfer History',promo:'🔔 Promo Notifications',storageInfo:'ℹ️ Storage Info',analytics:'📊 My Statistics',admin:'🛡 Admin Panel',network:'🤖 Bot Network',broadcast:'📡 Broadcast',health:'🩺 System Health',recovery:'💾 Data Recovery',engine:'⚡ Transfer Engine',security:'🛡 Security',config:'⚙ Configuration',metrics:'📊 Analytics',newBC:'📣 New Announcement',bcService:'🛠 Service Notice',bcPromo:'📢 Optional Promotion',bcSchedule:'🕒 Schedule',bcNow:'⚡ Send Now',bcConfirm:'✅ Confirm Send',bcAbort:'✖ Discard Draft',bcJobs:'📋 Announcement History',bcStop:'✖ Cancel Announcement',bcRetry:'🔄 Retry Announcement',bcBack:'📡 Broadcast Menu'};
const nxBot=e=>e.NX_BOT||'main';
const nxRoot=e=>e.NX_ROOT||e;
const nxNow=()=>Math.floor(Date.now()/1000);
const nxUUID=()=>crypto.randomUUID().replaceAll('-','');
const nxPrivate=m=>m?.from&&!m.from.is_bot&&m.chat?.type==='private'&&String(m.chat.id)===String(m.from.id);
const nxTitle=(name,body)=>'<b>☁ YASH CLOUD STORAGE</b>\n<i>'+esc24(name)+'</i>\n'+sep24+'\n\n'+body;
const nxPlain=s=>{let safe=esc24(String(s));let i=safe.indexOf('\n');return i<0?'<b>'+safe+'</b>':'<b>'+safe.slice(0,i)+'</b>'+safe.slice(i);};
function nxKeyboard(e,kb){
 return {keyboard:kb.map(row=>row.map(label=>{let text=mbPublicText(e,label);let style=/^(✖|❌|🗑|⏸|🛠 Maintenance)/u.test(text)?'danger':/^(✅|▶|📤|➕|♻)/u.test(text)?'success':/^(⚡|🤖|📡|🔄|⬇|📁|🛡)/u.test(text)?'primary':undefined;return {text,...(style?{style}:{})};})),resize_keyboard:true,is_persistent:true,input_field_placeholder:'Choose an action or send a message'};
}
function nxMainKeys(e,id){return [[NX.upload,NX.vault],[NX.transfers,NX.find],[NX.links,NX.settings],[NX.create,NX.codeEntry],...(gpVisible(e,id)?[[NX.gpImport,NX.gpStatus]]:[]),...(!e.MB_TENANT?[[MB_LIST],...(id===e.OWNER_ID?[[AD_HOME,ALL]]:[])]:[]),[NX.owner]];}
const nxAdminKeys=[[NX.network,NX.broadcast],[NX.engine,NX.metrics],[NX.recovery,NX.health],[NX.security,NX.config],[AD_STORAGE,AD_SERVICE],[NX.gpImport,NX.gpStatus],[NX.owner]];
async function nxOwner(e,id){await tg(e,'sendMessage',{chat_id:id,text:'@Yash_help_robot'});return true;}
// A short alias maps to the existing canonical share token; no new media or access permissions are created.
const nxCodeTTL=86400;
const nxRandomSlug=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function nxRandomCode(){const a=new Uint32Array(1),range=900000,limit=Math.floor(0x100000000/range)*range;do{crypto.getRandomValues(a);}while(a[0]>=limit);return String(100000+a[0]%range);}
async function nxAlias(e,id,kind,token,expires,rotate=false){
 if(!token||expires<=nxNow())return null;
 let bot=nxBot(e),a=await first(e,'SELECT * FROM nx_share_alias WHERE bot=? AND kind=? AND token=? AND owner=?',bot,kind,token,id);
 for(let i=0;!a&&i<4;i++){
  await run(e,'INSERT OR IGNORE INTO nx_share_alias(bot,kind,token,owner,slug) VALUES(?,?,?,?,?)',bot,kind,token,id,nxRandomSlug());
  a=await first(e,'SELECT * FROM nx_share_alias WHERE bot=? AND kind=? AND token=? AND owner=?',bot,kind,token,id);
 }
 if(!a)return null;
 if(rotate||!a.code){
  for(let i=0;i<12;i++){
   let code=nxRandomCode(),reserved=await run(e,'INSERT OR IGNORE INTO nx_used_codes(bot,code) VALUES(?,?)',bot,code);
   if(!reserved.meta?.changes)continue;
   // Never reassign a previously issued number to another share in the same bot.
   // Compare-and-set handles repeated or concurrent regeneration safely.
   let updated=await run(e,'UPDATE nx_share_alias SET code=?,code_expires=? WHERE bot=? AND kind=? AND token=? AND owner=? AND code IS ?',code,Math.min(expires,nxNow()+nxCodeTTL),bot,kind,token,id,a.code);
   if(!updated.meta?.changes)break;
   break;
  }
  a=await first(e,'SELECT * FROM nx_share_alias WHERE bot=? AND kind=? AND token=? AND owner=?',bot,kind,token,id);
 }
 return a;
}
async function nxShareText(e,id,kind,token,expires,rotate=false){
 if(!token||expires<=nxNow())return 'No active share link. Tap New Link to choose validity.';
 let bot=await tg(e,'getMe'),base='https://t.me/'+bot.username+'?start=',canonical=base+kind+'_'+token,a=null;
 try{a=await nxAlias(e,id,kind,token,expires,rotate);}catch(err){await nxLog(e,'short-share',err);}
 if(!a)return '<b>Original link</b>\n'+esc24(canonical)+'\n\nShort link temporarily unavailable. Your original link still works.';
 let active=a.code&&a.code_expires>nxNow(),code=active?'<code>'+a.code+'</code>\nCode expires: '+esc24(expiryText(a.code_expires)):'Expired or unavailable — tap Regenerate Code.';
 return '<b>🔗 Short link</b>\n'+esc24(base+'k_'+a.slug)+'\n\n<b>🔢 Download code</b>\n'+code+'\nSend the code to this same bot. Codes last up to 24 hours; they are not passwords. Use recipient restriction for private files.\n\n<b>Original link</b>\n'+esc24(canonical);
}
async function nxCodeLimit(e,scope,max){
 let w=Math.floor(nxNow()/600);
 let r=await run(e,'INSERT INTO nx_code_limits(scope,window,hits) VALUES(?,?,1) ON CONFLICT(scope) DO UPDATE SET hits=CASE WHEN window=excluded.window THEN hits+1 ELSE 1 END,window=excluded.window WHERE window<>excluded.window OR hits<?',scope,w,max);
 return !!r.meta?.changes;
}
const nxBadShare=(e,id)=>rich24(e,id,nxTitle('SHARE UNAVAILABLE','This link or code is invalid, expired, revoked, or restricted.'),[[NX.codeEntry,NX.vault],[MAIN]]);
async function nxRedeemAlias(e,id,a,ctx){
 if(!a||!await nxAllowed(e,id,a.token))return nxBadShare(e,id);
 if(a.kind==='g'){
  let g=await first(e,"SELECT * FROM storage_groups WHERE token=? AND owner=? AND state='done' AND expires>unixepoch()",a.token,a.owner);
  if(!g)return nxBadShare(e,id);
  await nxBeginDelivery(e,id,g,a.token);
  ctx.waitUntil(deliveryPump24(e,id).catch(err=>nxLog(e,'share-transfer',err)));
  return;
 }
 if(a.kind==='s'){
  let f=await first(e,'SELECT f.id FROM shares s JOIN files f ON f.id=s.file_id AND f.owner=s.owner WHERE s.token=? AND s.owner=? AND s.expires>unixepoch() AND f.deleted=0',a.token,a.owner);
  if(!f)return nxBadShare(e,id);
  return redeem(e,id,a.token);
 }
 return nxBadShare(e,id);
}
async function nxRedeemCode(e,id,code,ctx){
 // User budget applies across the network, bot budget bounds distributed guessing.
 if(!await nxCodeLimit(e,'user:'+id,5)||!await nxCodeLimit(e,'bot:'+nxBot(e),100)){
  return rich24(e,id,nxTitle('TRY AGAIN LATER','Too many code attempts. Wait up to 10 minutes or use the original share link.'),[[NX.codeEntry,NX.vault],[MAIN]]);
 }
 let a=await first(e,'SELECT * FROM nx_share_alias WHERE bot=? AND code=? AND code_expires>unixepoch()',nxBot(e),code);
 return nxRedeemAlias(e,id,a,ctx);
}
async function nxShareTools(e,id,rotate=false){
 let target=await nxTarget(e,id);if(!target)return nxLinks(e,id);
 let kind=target.kind==='g'?'g':'s',expires=target.kind==='g'?target.value.expires:(target.token?await first(e,'SELECT expires FROM shares WHERE token=? AND owner=?',target.token,id):null)?.expires;
 if(rotate&&!await nxCodeLimit(e,'rotate:'+id,5))return rich24(e,id,nxTitle('TRY AGAIN LATER','Code regeneration limit reached. Wait up to 10 minutes.'),[[NX.shareTools,MAIN]]);
 if(rotate&&(!target.token||expires<=nxNow()))return rich24(e,id,nxTitle('SHARING TOOLS','Create a new active link before generating a code.'),[[NEW,NX.vault],[MAIN]]);
 return rich24(e,id,nxTitle('SHARING TOOLS',await nxShareText(e,id,kind,target.token,expires,rotate)),[[NX.regenCode,NEW],[NX.private,NX.sharePublic],[NX.revoke,NX.vault],[MAIN]]);
}

const nxVaultKeys=[[FILES,NX.favorite],[NX.find,NX.links],[NX.trash,NX.activity],[NX.upload,MAIN]];
const nxBCKeys=[[NX.newBC,NX.bcJobs],[AD_HOME]];
const nxSession=(e,id)=>first(e,'SELECT * FROM nx_sessions WHERE bot=? AND user=?',nxBot(e),id);
const nxState=(e,id,mode,data='',page=0)=>run(e,'INSERT INTO nx_sessions(bot,user,mode,data,page,touched) VALUES(?,?,?,?,?,unixepoch()) ON CONFLICT(bot,user) DO UPDATE SET mode=excluded.mode,data=excluded.data,page=excluded.page,touched=excluded.touched',nxBot(e),id,mode,String(data),page);
const nxClear=(e,id)=>run(e,'DELETE FROM nx_sessions WHERE bot=? AND user=?',nxBot(e),id);
const nxDirty=e=>run(e,'INSERT INTO nx_dirty(bot,touched) VALUES(?,unixepoch()) ON CONFLICT(bot) DO UPDATE SET touched=excluded.touched',nxBot(e));
async function nxLog(e,scope,err){try{await run(nxRoot(e),'INSERT INTO runtime_errors(scope,detail) VALUES(?,?)',scope,String(err?.message||err).replace(/\d{5,}:[A-Za-z0-9_-]+/g,'[redacted]').replace(/https?:\/\/\S+/g,'[url]').slice(0,200));}catch{}}
async function nxAllowed(e,id,token){if(!token)return true;let r=await first(e,'SELECT recipient FROM nx_policy WHERE bot=? AND token=?',nxBot(e),token);return !r||r.recipient===id;}
async function nxCreateLink(root,e,id,link=null){
 if(!await adEnabled(root,'creation'))return rich24(e,id,nxTitle('BOT NETWORK','Bot creation is paused.'),nxMainKeys(e,id));
 if(!link){const me=await tg(root,'getMe');if(!me.can_manage_bots)return rich24(e,id,nxTitle('BOT NETWORK','Managed bot creation is unavailable.'),nxMainKeys(e,id));link='https://t.me/newbot/'+me.username+'/ys_'+nxUUID().slice(0,16)+'_bot?name='+encodeURIComponent('My Cloud Storage');}
 return rich24(e,id,nxTitle('CREATE YOUR BOT','Launch your own cloud storage bot in seconds. Give users their own private collections, smart transfers and easy sharing — powered by YASH CLOUD STORAGE.\nYour bot uses Telegram-backed storage; see Storage Info before uploading.\n\n<a href="'+esc24(link)+'">Open Telegram bot creation</a>'),nxMainKeys(e,id));
}
mbCloneLink=async(root,e,id)=>nxCreateLink(root,e,id);
async function nxPin(root,e,bot,id){
 if(!await adEnabled(root,'creation'))return;
 const old=await first(root,'SELECT pin_message FROM broadcast_users WHERE bot_id=? AND user_id=?',bot,id),last=await first(root,'SELECT checked FROM nx_pins WHERE bot=? AND user=?',bot,id);
 if(old?.pin_message&&last?.checked>nxNow()-3600)return;
 const me=await tg(root,'getMe');if(!me.can_manage_bots)return;
 const link='https://t.me/newbot/'+me.username+'/ys_'+nxUUID().slice(0,16)+'_bot?name='+encodeURIComponent('My Cloud Storage');
 const text='<b>☁ YASH CLOUD STORAGE</b>\n<a href="'+esc24(link)+'">Launch your own storage bot</a>';
 let mid=old?.pin_message||0;
 if(mid&&!last){try{await tg(e,'unpinChatMessage',{chat_id:id,message_id:mid});}catch{}await eraseStatus(e,id,mid);mid=0;}
 if(mid){try{await tg(e,'editMessageText',{chat_id:id,message_id:mid,text,parse_mode:'HTML',link_preview_options:{is_disabled:true}});}catch(err){if(/message is not modified/i.test(err.message)){}else if(/400/.test(err.message))mid=0;else throw err;}}
 if(!mid){let m=await tg(e,'sendMessage',{chat_id:id,text,parse_mode:'HTML',link_preview_options:{is_disabled:true}});mid=m.message_id;try{await tg(e,'pinChatMessage',{chat_id:id,message_id:mid,disable_notification:true});}catch(err){await eraseStatus(e,id,mid);throw err;}}
 await root.DB.batch([q(root,'UPDATE broadcast_users SET pin_message=? WHERE bot_id=? AND user_id=?',mid,bot,id),q(root,'INSERT INTO nx_pins(bot,user,checked) VALUES(?,?,unixepoch()) ON CONFLICT(bot,user) DO UPDATE SET checked=excluded.checked',bot,id)]);
}
home=async(e,id,notice='')=>{
 await nxClear(e,id);let g=await groupActive(e,id);
 if(g&&await archiveConsent22(e,id)){let name=await first(e,'SELECT title FROM nx_titles WHERE bot=? AND user=? AND group_id=?',nxBot(e),id,g.id);if(!name?.title)return nxNamePrompt(e,id);await state(e,id,'waiting',null,g.seconds);return uploadStatus(e,id,g,true);}
 await state(e,id,'home');let n=await first(e,'SELECT count(*) n,coalesce(sum(bytes),0) b FROM files WHERE owner=? AND deleted=0',id);
 return rich24(e,id,nxTitle('MY CLOUD',(notice?esc24(notice)+'\n\n':'')+'<b>YOUR CLOUD, SIMPLIFIED.</b>\n\n📦 <b>'+n.n+' files</b>  ·  <b>'+size(n.b)+'</b>\n<blockquote>🟢 Cloud storage ready\nKeep your collections organized, access them in Telegram and share everything with one link.</blockquote>\n✨ Choose a share link with no scheduled expiry, or set your own duration.'),nxMainKeys(e,id));
};
const nxCleanName=t=>String(t||'').replace(/[\s\u0000-\u001f\u007f]+/gu,' ').trim();
const nxShort=(t,n=48)=>Array.from(nxCleanName(t)).slice(0,n).join('');
async function nxCollectionName(e,id,g){let t=await first(e,'SELECT title FROM nx_titles WHERE bot=? AND user=? AND group_id=?',nxBot(e),id,g.id);if(t?.title)return t.title;let f=await first(e,'SELECT name FROM files WHERE owner=? AND batch_id=? AND deleted=0 ORDER BY id LIMIT 1',id,g.id);return f?.name||'Collection · '+new Date((g.created||nxNow())*1000).toISOString().slice(0,10);}
function nxMenuItems(rs){let used=new Set();return rs.map(r=>{let prefix=r.k==='g'?'📁 ':r.k==='trash'?'♻️ ':'📄 ',base=prefix+(nxShort(r.label)||'Untitled'),label=base,i=2;while(used.has(label))label=base+' · '+i++;used.add(label);return {label,k:r.k,id:String(r.item)};});}
const nxMenuData=(s)=>{try{let d=JSON.parse(s?.data||'{}');return d&&typeof d==='object'?d:{query:s?.data||'',items:[]};}catch{return {query:s?.data||'',items:[]};}};
async function nxPickNamed(e,id,s,t){let d=nxMenuData(s),item=Array.isArray(d.items)?d.items.find(x=>x.label===t):null;if(!item)return false;
 if(item.k==='trash'){await nxRestore(e,id,Number(item.id));return true;}
 if(item.k==='g'){let g=await groupOwned(e,id,item.id);if(g)await groupDetail(e,id,g);else await nxVault(e,id);return true;}
 if(item.k==='member'){let u=await ui(e,id),g=u?.group_id?await groupOwned(e,id,u.group_id):null,f=await get(e,id,Number(item.id));if(g&&f&&f.batch_id===g.id){await nxClear(e,id);await member22(e,id,g,f);}else await nxVault(e,id);return true;}
 let f=await get(e,id,Number(item.id));if(f)await fileDetail(e,id,f);else await nxVault(e,id);return true;
}
async function nxNamePrompt(e,id){let g=await groupActive(e,id);if(g){let name=await first(e,'SELECT title FROM nx_titles WHERE bot=? AND user=? AND group_id=?',nxBot(e),id,g.id);if(!name?.title){await nxState(e,id,'name_existing',g.id);return rich24(e,id,nxTitle('NAME YOUR COLLECTION','Give your current upload a name. Its files and chosen link validity will stay unchanged.'),[[NX.endUpload],[MAIN]]);}await nxClear(e,id);await state(e,id,'waiting',null,g.seconds);return uploadStatus(e,id,g,true);}await state(e,id,'nx_title');await nxState(e,id,'new_title');return rich24(e,id,nxTitle('NAME YOUR COLLECTION','<b>Give your collection a name.</b>\nSend a name such as <i>School Notes</i>, <i>Family Photos</i> or <i>Important Files</i>.\nYou can rename it whenever you like.'),[[MAIN]]);}
async function nxNamedBegin(e,id,title,seconds){await allow25(e,id);let g=await groupActive(e,id);if(!g){let gid=nxUUID();await e.DB.batch([q(e,'INSERT OR IGNORE INTO storage_groups(id,owner,seconds) VALUES(?,?,?)',gid,id,seconds),q(e,'INSERT OR IGNORE INTO nx_titles(bot,user,group_id,title) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM storage_groups WHERE owner=? AND id=?)',nxBot(e),id,gid,title,id,gid)]);g=await groupActive(e,id);}if(!g)throw Error('Could not start collection');await nxClear(e,id);await state(e,id,'waiting',null,g.seconds);return uploadStatus(e,id,g,true);}
const nxMeter=(done,total)=>{let pct=total>0?Math.max(0,Math.min(100,Math.floor(done*100/total))):0;let filled=Math.floor(pct/10);return '▰'.repeat(filled)+'▱'.repeat(10-filled)+'  '+pct+'%';};
const nxProgressText=(sent,failed,total,state='running')=>nxTitle('SMART TRANSFER','<b>'+({'running':'⚡ Delivering your collection','paused':'⏸ Transfer paused','cancelled':'Transfer stopped'}[state]||state)+'</b>\n<code>'+nxMeter(sent+failed,total)+'</code>\n\n📦 Delivered: <b>'+sent+'/'+total+'</b>'+(failed?'\n⚠️ Unavailable: '+failed:'')+'\n<i>Progress updates as files are delivered.</i>');
async function nxAnimateTransfer(e,id,d,sent,failed,state='running',force=false){try{let p=await first(e,'SELECT * FROM nx_motion WHERE bot=? AND job=?',nxBot(e),d.job_id);if(!p||(!force&&(p.last_done===sent+failed||p.last_edit>nxNow()-2)))return;let lock=await run(e,'UPDATE nx_motion SET last_edit=unixepoch(),last_done=? WHERE bot=? AND job=? AND (last_edit<=unixepoch()-2 OR ?=1)',sent+failed,nxBot(e),d.job_id,force?1:0);if(!lock.meta?.changes)return;await tg(e,'editMessageText',{chat_id:id,message_id:p.message_id,text:nxProgressText(sent,failed,p.total,state),parse_mode:'HTML',link_preview_options:{is_disabled:true}});}catch{}}
const nxUploadKeys=(n,paused=false)=>paused?[[NX.resumeUpload,NX.endUpload],[MAIN]]:[[countText23(n),COUNT21],[NX.pauseUpload,NX.endUpload]];
uploadStatus=async(e,id,g,force=false)=>{
 let f=await count24(e,id,g.id);if(!isUploading24(f))return;let p=await first(e,'SELECT group_id FROM nx_upload_pause WHERE bot=? AND user=?',nxBot(e),id);let paused=p?.group_id===g.id;
 if(!force&&f.status_message&&f.status_count===f.n)return;
 let lock=await run(e,'UPDATE storage_groups SET status_lease=unixepoch()+20 WHERE id=? AND owner=? AND status_lease<=unixepoch()',g.id,id);if(!lock.meta?.changes)return;
 try{
 f=await count24(e,id,g.id);if(!isUploading24(f))return;
 let title=await nxCollectionName(e,id,g);let pulse=paused?'Ⅱ':['◐','◓','◑','◒'][f.n%4];let text=nxTitle(paused?'UPLOAD PAUSED':'SMART UPLOAD','📁 <b>'+esc24(title)+'</b>\n\n<b>'+pulse+'</b>  '+(paused?'Paused':'Receiving files')+'\n\n📦 <b>'+f.n+' files</b>  ·  '+size(f.b)+(f.dup?'\n↻ Repeated files: '+f.dup:'')+'\n🔗 Link validity: '+esc24(expiryOptions.find(x=>x[1]===f.seconds)?.[0]||'Never')+'\n<blockquote>'+(paused?'Resume to accept more files.':'Send all your media, then tap Done. We will organize them into a single collection.')+'</blockquote>');
 // Telegram cannot edit a reply keyboard, so send on mode/keyboard changes; otherwise edit progress only.
 let mid=f.status_message;let changed=force||!mid;
 if(mid&&!changed){try{await tg(e,'editMessageText',{chat_id:id,message_id:mid,text,parse_mode:'HTML',link_preview_options:{is_disabled:true}});}catch(err){if(/message is not modified/i.test(err.message)){}else if(/400/.test(err.message))changed=true;else throw err;}}
 // Static keyboard action avoids stale count-dependent labels when editing.
 if(changed){let m=await rich24(e,id,text,paused?[[NX.resumeUpload,NX.endUpload],[MAIN]]:[['✅ Done',COUNT21],[NX.pauseUpload,NX.endUpload]]);if(mid&&mid!==m.message_id)await eraseStatus(e,id,mid);mid=m.message_id;}
 await run(e,'UPDATE storage_groups SET status_message=?,status_count=?,status_updated=unixepoch() WHERE id=? AND owner=?',mid,f.n,g.id,id);
 }catch(err){await nxLog(e,'upload-status',err);}finally{await run(e,'UPDATE storage_groups SET status_lease=0 WHERE id=? AND owner=?',g.id,id).catch(()=>{});}
};
groupResult=async(e,id,g)=>{
 await run(e,'DELETE FROM nx_upload_pause WHERE bot=? AND user=?',nxBot(e),id);let c=await groupCount(e,g),title=await nxCollectionName(e,id,g);
 await setGroupUi(e,id,'group_detail',g.id);
 return rich24(e,id,nxTitle('COLLECTION READY','📁 <b>'+esc24(title)+'</b>\n\n✅ <b>All received files stored</b>\n▰▰▰▰▰▰▰▰▰▰\n\n📦 '+c.n+' files · '+size(c.b)+'\n🔗 Link validity: '+esc24(expiryText(g.expires))+'\n\n'+await nxShareText(e,id,'g',g.token,g.expires)+'\n\n<i>Anyone holding an unrestricted active link or code can open the collection.</i>'),[[NX.vault,NX.links],[NX.shareTools,NX.regenCode],[NX.upload,MAIN]]);
};
groupDetail=async(e,id,g)=>{
 await nxClear(e,id);await setGroupUi(e,id,'group_detail',g.id);let c=await first(e,'SELECT count(*) n,coalesce(sum(bytes),0) b,coalesce(sum(CASE WHEN archive_message>0 AND archive_details_message IS NOT NULL THEN 1 ELSE 0 END),0) backed FROM files WHERE owner=? AND batch_id=? AND deleted=0',id,g.id),title=await nxCollectionName(e,id,g);
 let policy=g.token?await first(e,'SELECT recipient FROM nx_policy WHERE bot=? AND token=?',nxBot(e),g.token):null;
 return rich24(e,id,nxTitle(title,'<b>'+c.n+' files</b> · '+size(c.b)+(e.MB_TENANT?'':'\n🗄 Backup records: '+c.backed+'/'+c.n)+'\n⏳ '+esc24(expiryText(g.expires))+'\n🔐 '+(policy?'Recipient restricted':'Anyone with valid link')+'\n\n'+await nxShareText(e,id,'g',g.token,g.expires)),[[ALLDOWNLOAD21,APPEND25],[VIEW21,NX.rename],[NX.shareTools,NX.regenCode],[NEW,NX.revoke],[NX.private,NX.sharePublic],[DEL,NX.vault],[MAIN]]);
};
fileDetail=async(e,id,f)=>{
 await nxClear(e,id);await state(e,id,'detail',f.id);let s=await first(e,'SELECT token,expires FROM shares WHERE owner=? AND file_id=? ORDER BY expires DESC LIMIT 1',id,f.id);
 return rich24(e,id,nxTitle('FILE DETAILS','<b>'+esc24(f.name)+'</b>\n💾 '+size(f.bytes)+' · '+esc24(f.kind)+'\n📥 '+f.downloads+' downloads\n⭐ '+(f.favorite?'Favourite':'Not starred')+'\n\n'+await nxShareText(e,id,'s',s?.token,s?.expires)),[[DOWNLOAD,NX.star],[NX.rename,NEW],[NX.shareTools,NX.regenCode],[NX.private,NX.revoke],[DEL,NX.vault],[MAIN]]);
};
async function nxVault(e,id){await nxClear(e,id);let d=await first(e,'SELECT count(*) n,coalesce(sum(bytes),0) b FROM files WHERE owner=? AND deleted=0',id);return rich24(e,id,nxTitle('MY VAULT','<b>'+d.n+' files</b> · '+size(d.b)),nxVaultKeys);}
const nxGroupLabelSQL="coalesce(t.title,(SELECT name FROM files f0 WHERE f0.owner=g.owner AND f0.batch_id=g.id AND f0.deleted=0 ORDER BY f0.id LIMIT 1),'Collection')";
list=async(e,id,page=0)=>{
 page=Math.max(0,page|0);let rs=await rows(e,"SELECT 'f' k,cast(f.id AS TEXT) item,f.name label,1 n,f.bytes b,f.created created FROM files f WHERE f.owner=? AND f.deleted=0 AND NOT EXISTS(SELECT 1 FROM storage_groups g WHERE g.id=f.batch_id AND g.owner=f.owner) UNION ALL SELECT 'g',g.id,"+nxGroupLabelSQL+",count(f.id),coalesce(sum(f.bytes),0),g.created FROM storage_groups g JOIN files f ON f.owner=g.owner AND f.batch_id=g.id AND f.deleted=0 LEFT JOIN nx_titles t ON t.bot=? AND t.user=g.owner AND t.group_id=g.id WHERE g.owner=? AND g.state='done' GROUP BY g.id ORDER BY created DESC,item DESC LIMIT 7 OFFSET ?",id,nxBot(e),id,page*6);
 if(!rs.length&&page)return list(e,id,page-1);await state(e,id,'list',null,null,page);let shown=rs.slice(0,6),items=nxMenuItems(shown),kb=items.map(x=>[x.label]),nav=[];await nxState(e,id,'vaultlist',JSON.stringify({items}),page);if(page)nav.push(PREV);if(rs.length>6)nav.push(NEXT);if(nav.length)kb.push(nav);kb.push([NX.find,NX.upload],[NX.vault,MAIN]);return rich24(e,id,nxTitle('MY COLLECTIONS',shown.map((r,i)=>'<b>'+esc24(items[i].label)+'</b>\n'+r.n+' '+(r.n===1?'file':'files')+' · '+size(r.b)).join('\n\n')||'Your vault is ready for its first collection.'),kb);
};
groupFiles=async(e,id,g,page=0)=>{
 page=Math.max(0,page|0);let rs=await rows(e,"SELECT 'member' k,id item,name label,bytes FROM files WHERE owner=? AND batch_id=? AND deleted=0 ORDER BY id LIMIT 7 OFFSET ?",id,g.id,page*6);
 if(!rs.length&&page)return groupFiles(e,id,g,page-1);await setGroupUi(e,id,'group_files',g.id,page);let shown=rs.slice(0,6),items=nxMenuItems(shown),kb=items.map(x=>[x.label]),nav=[];await nxState(e,id,'groupfiles',JSON.stringify({items,group:g.id}),page);if(page)nav.push(PREV);if(rs.length>6)nav.push(NEXT);if(nav.length)kb.push(nav);kb.push([GROUPBACK21,NX.vault],[MAIN]);return rich24(e,id,nxTitle(await nxCollectionName(e,id,g),shown.map((r,i)=>'<b>'+esc24(items[i].label)+'</b>\n'+size(r.bytes)).join('\n\n')||'No files.'),kb);
};
async function nxFileList(e,id,mode,query='',page=0){
 page=Math.max(0,page|0);let args=[id],where='owner=? AND deleted=0';if(mode==='favorite')where+=' AND favorite=1';if(mode==='search'){where+=' AND instr(lower(name),lower(?))>0';args.push(query);}
 let sql="SELECT 'f' k,cast(id AS TEXT) item,name label,bytes,kind,created FROM files WHERE "+where;
 if(mode==='search'){sql+=" UNION ALL SELECT 'g',g.id,"+nxGroupLabelSQL+",coalesce((SELECT sum(f1.bytes) FROM files f1 WHERE f1.owner=g.owner AND f1.batch_id=g.id AND f1.deleted=0),0),'collection',g.created FROM storage_groups g LEFT JOIN nx_titles t ON t.bot=? AND t.user=g.owner AND t.group_id=g.id WHERE g.owner=? AND g.state='done' AND instr(lower("+nxGroupLabelSQL+"),lower(?))>0";args.push(nxBot(e),id,query);}
 let rs=await rows(e,sql+' ORDER BY created DESC,item DESC LIMIT 7 OFFSET ?',...args,page*6);if(!rs.length&&page)return nxFileList(e,id,mode,query,page-1);
 let shown=rs.slice(0,6),items=nxMenuItems(shown),kb=items.map(x=>[x.label]);await nxState(e,id,mode,JSON.stringify({query,items}),page);let nav=[];if(page)nav.push(PREV);if(rs.length>6)nav.push(NEXT);if(nav.length)kb.push(nav);kb.push([NX.find,NX.vault],[MAIN]);
 return rich24(e,id,nxTitle(mode==='favorite'?'FAVOURITES':mode==='search'?'SEARCH RESULTS':'RECENT FILES',(shown.map((f,i)=>'<b>'+esc24(items[i].label)+'</b>\n'+size(f.bytes)+' · '+esc24(f.kind)).join('\n\n')||'No matching files.')+'\n\nPage '+(page+1)),kb);
}
async function nxLinks(e,id,page=0){
 let rs=await rows(e,"SELECT 'g' k,g.id item,"+nxGroupLabelSQL+" label,g.expires FROM storage_groups g LEFT JOIN nx_titles t ON t.bot=? AND t.user=g.owner AND t.group_id=g.id WHERE g.owner=? AND g.state='done' AND g.token IS NOT NULL AND g.expires>unixepoch() UNION ALL SELECT 'f',cast(f.id AS TEXT),f.name,s.expires FROM shares s JOIN files f ON f.id=s.file_id AND f.owner=s.owner WHERE s.owner=? AND f.deleted=0 AND s.expires>unixepoch() ORDER BY expires DESC LIMIT 7 OFFSET ?",nxBot(e),id,id,page*6);
 if(!rs.length&&page)return nxLinks(e,id,page-1);let shown=rs.slice(0,6),items=nxMenuItems(shown),kb=items.map(x=>[x.label]),nav=[];await nxState(e,id,'links',JSON.stringify({items}),page);if(page)nav.push(PREV);if(rs.length>6)nav.push(NEXT);if(nav.length)kb.push(nav);kb.push([NX.vault,MAIN]);
 return rich24(e,id,nxTitle('ACTIVE LINKS',shown.map((x,i)=>'<b>'+esc24(items[i].label)+'</b>\n'+esc24(expiryText(x.expires))).join('\n\n')||'No active links.'),kb);
}
async function nxStats(e,id){let r=await rows(e,'SELECT kind,count(*) n,coalesce(sum(bytes),0) b,sum(downloads) d FROM files WHERE owner=? AND deleted=0 GROUP BY kind ORDER BY b DESC',id);return rich24(e,id,nxTitle('MY STATISTICS',r.map(x=>esc24(x.kind)+' · <b>'+x.n+'</b> · '+size(x.b)+' · '+x.d+' downloads').join('\n')||'No files yet.'),[[NX.settings,NX.vault],[MAIN]]);}
async function nxSettings(e,id){await nxClear(e,id);let p=await first(e,'SELECT promos FROM nx_preferences WHERE user=?',id);return rich24(e,id,nxTitle('SETTINGS','<b>Make your cloud your own.</b>\nOptional promotional notifications: <b>'+(p?.promos?'ON':'OFF')+'</b>\nOperational notices remain available.'),[[NX.promo,NX.analytics],[NX.storageInfo,NX.vault],[MAIN]]);}
async function nxStorageInfo(e,id){return rich24(e,id,nxTitle('STORAGE INFO','<b>Built for organized, long-term access</b>\nTelegram stores the file media; our database keeps your file IDs, collections and share links. Google Photos imports are user-selected exports, initially private, and do not receive an automatic owner-channel archive copy. Choose Never Expire for links without a scheduled expiration. Storage access still depends on the bot, Telegram and retained records.\n\n<b>Privacy & storage details</b>\n'+esc24(mbNotice(e))),[[NX.settings,NX.upload],[MAIN]]);}
expiry25=async(e,id)=>{let pending=await nxSession(e,id);if(pending?.mode!=='new_expiry')return nxNamePrompt(e,id);await state(e,id,'expiry');let accepted=await archiveConsent22(e,id);return rich24(e,id,nxTitle('SELECT LINK VALIDITY','📁 <b>'+esc24(pending.data)+'</b>\n\n<b>One collection, one link.</b>\nChoose how long the link stays active. The timer begins when you tap Done.\n\n♾ Never Expire means no scheduled link expiration.'+(!accepted?'\n\n<blockquote>'+esc24(mbNotice(e))+'</blockquote>':'\nStorage details are available in Settings → Storage Info.')),expiryRows);};
async function nxTransferScreen(e,id){
 let d=await first(e,'SELECT * FROM storage_delivery WHERE viewer=?',id);if(d){let h=await first(e,'SELECT * FROM nx_transfer WHERE bot=? AND job=?',nxBot(e),d.job_id),g=await first(e,'SELECT * FROM storage_groups WHERE id=?',d.group_id),n=g?await groupCount(e,g):{n:0};let total=h?.retry_of?((await first(e,'SELECT count(*) n FROM nx_failed WHERE bot=? AND job=?',nxBot(e),h.retry_of))?.n||0):n.n;
 return rich24(e,id,nxProgressText(d.sent,d.failed,total,h?.state||'running'),[[NX.pause,NX.resume],[NX.cancel,NX.transfers],[NX.history,MAIN]]);}
 let h=await first(e,'SELECT * FROM nx_transfer WHERE bot=? AND viewer=? ORDER BY updated DESC,rowid DESC LIMIT 1',nxBot(e),id);
 return rich24(e,id,nxTitle('TRANSFER CENTER',h?'Last transfer: <b>'+esc24(h.state)+'</b>\nDelivered: '+h.sent+' · Failed: '+h.failed:'No active transfer.'),[...(h?.failed?[[NX.retry]]:[]),[NX.history,NX.vault],[MAIN]]);
}
async function nxTransferHistory(e,id){
 let rs=await rows(e,'SELECT state,sent,failed,created FROM nx_transfer WHERE bot=? AND viewer=? ORDER BY created DESC LIMIT 8',nxBot(e),id);return rich24(e,id,nxTitle('TRANSFER HISTORY',rs.map(x=>'<b>'+esc24(x.state)+'</b> · '+x.sent+' sent · '+x.failed+' failed\n'+esc24(expiryText(x.created))).join('\n\n')||'No recorded transfers.'),[[NX.transfers,NX.vault],[MAIN]]);
}
async function nxBeginDelivery(e,id,g,token='',retryOf=null){
 if(token&&!await nxAllowed(e,id,token))return rich24(e,id,nxTitle('PRIVATE LINK','This collection is restricted to its chosen recipient.'),nxMainKeys(e,id));
 let existing=await first(e,'SELECT * FROM storage_delivery WHERE viewer=?',id);if(existing)return nxTransferScreen(e,id);
 let job=nxUUID();let r=await run(e,'INSERT OR IGNORE INTO storage_delivery(viewer,group_id,token,cursor,lease_until,next_at,sent,failed,job_id,retries) VALUES(?,?,?,0,0,0,0,0,?,0)',id,g.id,token,job);
 if(!r.meta?.changes)return nxTransferScreen(e,id);
 await run(e,'INSERT INTO nx_transfer(bot,viewer,job,group_id,token,retry_of) VALUES(?,?,?,?,?,?)',nxBot(e),id,job,g.id,token,retryOf);
 if(e.NX_BOT)await nxDirty(e);
 let count=retryOf?await first(e,'SELECT count(*) n FROM nx_failed WHERE bot=? AND job=?',nxBot(e),retryOf):await groupCount(e,g);let message=await rich24(e,id,nxProgressText(0,0,count.n),[[NX.transfers,NX.pause],[NX.cancel,MAIN]]);await run(e,'INSERT OR REPLACE INTO nx_motion(bot,job,message_id,total,last_edit,last_done) VALUES(?,?,?,?,0,-1)',nxBot(e),job,message.message_id,count.n).catch(()=>{});return message;
}
beginDelivery=nxBeginDelivery;
async function nxDeliveryState(e,d,status,sent,failed){
 await run(e,'UPDATE nx_transfer SET state=?,sent=?,failed=?,updated=unixepoch() WHERE bot=? AND job=?',status,sent,failed,nxBot(e),d.job_id);
}
async function nxDeliveryFinish(e,id,d,status,sent,failed){
 await e.DB.batch([q(e,'DELETE FROM storage_delivery WHERE viewer=? AND job_id=?',id,d.job_id),q(e,'UPDATE nx_transfer SET state=?,sent=?,failed=?,updated=unixepoch() WHERE bot=? AND job=?',status,sent,failed,nxBot(e),d.job_id)]);
 let p=await first(e,'SELECT message_id FROM nx_motion WHERE bot=? AND job=?',nxBot(e),d.job_id);let result=await rich24(e,id,nxTitle(status==='complete'&&!failed?'DELIVERY SUCCESSFUL':'TRANSFER '+status.toUpperCase(),(status==='complete'&&!failed?'✅ <b>All available files delivered</b>\n▰▰▰▰▰▰▰▰▰▰\n\n':'')+'📦 Delivered: <b>'+sent+'</b>\nUnavailable: '+failed),[...(failed?[[NX.retry]]:[]),[NX.transfers,NX.vault],[MAIN]]);if(p?.message_id)await eraseStatus(e,id,p.message_id);await run(e,'DELETE FROM nx_motion WHERE bot=? AND job=?',nxBot(e),d.job_id).catch(()=>{});return result;
}
continueDelivery=async(e,id,budget=14000)=>{
 let d=await first(e,'SELECT * FROM storage_delivery WHERE viewer=? AND next_at<=unixepoch() AND lease_until<=unixepoch()',id);if(!d)return;
 let claim=await run(e,'UPDATE storage_delivery SET lease_until=unixepoch()+90 WHERE viewer=? AND job_id=? AND lease_until<=unixepoch() AND next_at<=unixepoch()',id,d.job_id);if(!claim.meta?.changes)return;
 await run(e,'INSERT OR IGNORE INTO nx_transfer(bot,viewer,job,group_id,token,sent,failed) VALUES(?,?,?,?,?,?,?)',nxBot(e),id,d.job_id,d.group_id,d.token,d.sent,d.failed);
 let cursor=d.cursor,sent=d.sent,failed=d.failed,retries=d.retries,start=Date.now(),delay=0;
 try{
 for(let i=0;i<8&&Date.now()-start<budget;i++){
  let h=await first(e,'SELECT * FROM nx_transfer WHERE bot=? AND job=?',nxBot(e),d.job_id);if(!h||h.state==='cancelled'){return nxDeliveryFinish(e,id,d,'cancelled',sent,failed);}if(h.state==='paused'){await run(e,'UPDATE storage_delivery SET lease_until=0,next_at=? WHERE viewer=? AND job_id=?',NEVER,id,d.job_id);return;}
  let guard=d.token?'g.token=? AND g.expires>unixepoch()':'g.owner=?',access=d.token||id;
  if(d.token&&!await nxAllowed(e,id,d.token))return nxDeliveryFinish(e,id,d,'restricted',sent,failed);
  let g=await first(e,"SELECT g.id FROM storage_groups g WHERE g.id=? AND g.state='done' AND "+guard,d.group_id,access);if(!g)return nxDeliveryFinish(e,id,d,'expired',sent,failed);
  let args=[d.group_id,access,cursor],retry=h.retry_of?' AND f.id IN (SELECT file_id FROM nx_failed WHERE bot=? AND job=?)':'';if(h.retry_of)args.push(nxBot(e),h.retry_of);
  let fs=await rows(e,"SELECT f.* FROM storage_groups g JOIN files f ON f.owner=g.owner AND f.batch_id=g.id WHERE g.id=? AND g.state='done' AND "+guard+" AND f.deleted=0 AND f.id>?"+retry+" ORDER BY f.id LIMIT 10",...args);
  if(!fs.length)return nxDeliveryFinish(e,id,d,'complete',sent,failed);
  let pack=nextPack23(fs);
  try{
   try{await deliverPack23(e,id,pack);}catch(err){if(pack.length===1||transient22(err))throw err;pack=pack.slice(0,1);await deliver(e,id,pack[0]);}
   let ids=pack.map(f=>f.id);cursor=ids.at(-1);sent+=ids.length;retries=0;
   await e.DB.batch([q(e,'UPDATE files SET downloads=downloads+1 WHERE owner=? AND id IN ('+ids.map(()=>'?').join(',')+')',pack[0].owner,...ids),q(e,'UPDATE storage_delivery SET cursor=?,sent=?,failed=?,retries=0 WHERE viewer=? AND job_id=?',cursor,sent,failed,id,d.job_id),q(e,'UPDATE nx_transfer SET sent=?,failed=?,updated=unixepoch() WHERE bot=? AND job=?',sent,failed,nxBot(e),d.job_id)]);
  }catch(err){
   if(transient22(err)&&(retries<6||/429/.test(err.message))){retries++;delay=Math.max(2,Number(err.retryAfter)||Math.min(60,2**Math.min(retries,6)));break;}
   failed++;cursor=pack[0].id;retries=0;
   await e.DB.batch([q(e,'INSERT OR IGNORE INTO nx_failed(bot,job,file_id) VALUES(?,?,?)',nxBot(e),d.job_id,cursor),q(e,'UPDATE storage_delivery SET cursor=?,sent=?,failed=?,retries=0 WHERE viewer=? AND job_id=?',cursor,sent,failed,id,d.job_id),q(e,'UPDATE nx_transfer SET sent=?,failed=?,updated=unixepoch() WHERE bot=? AND job=?',sent,failed,nxBot(e),d.job_id)]);
  }
  await nxAnimateTransfer(e,id,d,sent,failed);if(i<7)await wait23(1100);
 }
 let h=await first(e,'SELECT state FROM nx_transfer WHERE bot=? AND job=?',nxBot(e),d.job_id);if(h?.state==='cancelled')return nxDeliveryFinish(e,id,d,'cancelled',sent,failed);
 await run(e,'UPDATE storage_delivery SET lease_until=0,next_at=?,retries=? WHERE viewer=? AND job_id=?',h?.state==='paused'?NEVER:nxNow()+delay,retries,id,d.job_id);
 }catch(err){await nxLog(e,'delivery:'+nxBot(e),err);await run(e,'UPDATE storage_delivery SET lease_until=0,next_at=unixepoch()+30 WHERE viewer=? AND job_id=?',id,d.job_id).catch(()=>{});}
};
async function nxTransferCommand(e,id,t,ctx){
 let d=await first(e,'SELECT * FROM storage_delivery WHERE viewer=?',id);
 if(t===NX.retry){
  if(d)return nxTransferScreen(e,id);
  let h=await first(e,'SELECT * FROM nx_transfer WHERE bot=? AND viewer=? AND failed>0 ORDER BY updated DESC,rowid DESC LIMIT 1',nxBot(e),id);if(!h)return nxTransferScreen(e,id);
  let g=h.token?await first(e,"SELECT * FROM storage_groups WHERE id=? AND token=? AND state='done' AND expires>unixepoch()",h.group_id,h.token):await groupOwned(e,id,h.group_id);
  if(!g||!await nxAllowed(e,id,h.token))return rich24(e,id,nxTitle('RETRY UNAVAILABLE','The original collection is no longer accessible.'),[[NX.transfers,MAIN]]);
  await nxBeginDelivery(e,id,g,h.token,h.job);ctx.waitUntil(deliveryPump24(e,id).catch(x=>nxLog(e,'retry',x)));return;
 }
 if(!d)return nxTransferScreen(e,id);
 // Control requests are persisted independently of a running batch, checked before each media pack.
 await run(e,'INSERT OR IGNORE INTO nx_transfer(bot,viewer,job,group_id,token,sent,failed) VALUES(?,?,?,?,?,?,?)',nxBot(e),id,d.job_id,d.group_id,d.token,d.sent,d.failed);
 let next=t===NX.pause?'paused':t===NX.cancel?'cancelled':'running';await nxDeliveryState(e,d,next,d.sent,d.failed);
 if(next==='cancelled')await run(e,'UPDATE storage_delivery SET next_at=0 WHERE viewer=? AND job_id=?',id,d.job_id);
 if(next==='cancelled'&&d.lease_until<=nxNow())return nxDeliveryFinish(e,id,d,'cancelled',d.sent,d.failed);
 if(next==='paused'){await run(e,'UPDATE storage_delivery SET next_at=? WHERE viewer=? AND job_id=?',NEVER,id,d.job_id);await nxAnimateTransfer(e,id,d,d.sent,d.failed,'paused',true);}
 else if(next==='running'){await run(e,'UPDATE storage_delivery SET next_at=0 WHERE viewer=? AND job_id=?',id,d.job_id);if(e.NX_BOT)await nxDirty(e);ctx.waitUntil(deliveryPump24(e,id).catch(x=>nxLog(e,'resume',x)));}
 return nxTransferScreen(e,id);
}
async function nxTrashFile(e,id,f,gid=''){
 let tasks=[q(e,'INSERT OR IGNORE INTO nx_trash(bot,user,file_id,group_id) VALUES(?,?,?,?)',nxBot(e),id,f.id,gid),q(e,'UPDATE files SET deleted=1 WHERE owner=? AND id=?',id,f.id),q(e,'DELETE FROM shares WHERE owner=? AND file_id=?',id,f.id)];
 if(f.note===gpTag)tasks.push(q(e,'INSERT OR REPLACE INTO nx_gp_erase(bot,user,file_id,due) VALUES(?,?,?,unixepoch()+604800)',nxBot(e),id,f.id));
 if(!e.MB_TENANT&&f.note!==gpTag)tasks.push(q(e,"INSERT INTO storage_archive_jobs(file_id,owner,operation,next_at) VALUES(?,?,'delete',unixepoch()+604800) ON CONFLICT(file_id) DO UPDATE SET operation='delete',next_at=unixepoch()+604800,attempts=0",f.id,id));
 await e.DB.batch(tasks);return rich24(e,id,nxTitle('MOVED TO TRASH','Restore within 7 days if the underlying media remains available. The file is removed from active links.'),[[NX.trash,NX.vault],[MAIN]]);
}
removeOne22=async(e,id,g,f)=>nxTrashFile(e,id,f,g.id);
removeGroup22=async(e,id,g)=>{
 let tasks=[q(e,'INSERT OR IGNORE INTO nx_trash(bot,user,file_id,group_id) SELECT ?,?,id,? FROM files WHERE owner=? AND batch_id=? AND deleted=0',nxBot(e),id,g.id,id,g.id),q(e,"UPDATE storage_groups SET state='deleted',token=NULL WHERE id=? AND owner=?",g.id,id),q(e,'DELETE FROM shares WHERE owner=? AND file_id IN (SELECT id FROM files WHERE owner=? AND batch_id=?)',id,id,g.id)];
 tasks.push(q(e,"INSERT OR REPLACE INTO nx_gp_erase(bot,user,file_id,due) SELECT ?,?,id,unixepoch()+604800 FROM files WHERE owner=? AND batch_id=? AND deleted=0 AND note='google-photos-import'",nxBot(e),id,id,g.id));
 if(!e.MB_TENANT)tasks.push(q(e,"INSERT INTO storage_archive_jobs(file_id,owner,operation,next_at) SELECT id,owner,'delete',unixepoch()+604800 FROM files WHERE owner=? AND batch_id=? AND deleted=0 AND note<>'google-photos-import' ON CONFLICT(file_id) DO UPDATE SET operation='delete',next_at=unixepoch()+604800,attempts=0",id,g.id));
 tasks.push(q(e,'UPDATE files SET deleted=1 WHERE owner=? AND batch_id=?',id,g.id));await e.DB.batch(tasks);return rich24(e,id,nxTitle('COLLECTION IN TRASH','Restore individual files for 7 days. Old links stay revoked.'),[[NX.trash,NX.vault],[MAIN]]);
};
async function nxTrash(e,id,page=0){
 let rs=await rows(e,'SELECT f.id,f.name,f.bytes FROM nx_trash t JOIN files f ON f.id=t.file_id AND f.owner=t.user WHERE t.bot=? AND t.user=? AND t.deleted_at>unixepoch()-604800 AND f.deleted=1 ORDER BY t.deleted_at DESC,f.id DESC LIMIT 7 OFFSET ?',nxBot(e),id,page*6);if(!rs.length&&page)return nxTrash(e,id,page-1);
 let shown=rs.slice(0,6),items=nxMenuItems(shown.map(x=>({k:'trash',item:x.id,label:x.name}))),kb=items.map(x=>[x.label]),nav=[];await nxState(e,id,'trash',JSON.stringify({items}),page);if(page)nav.push(PREV);if(rs.length>6)nav.push(NEXT);if(nav.length)kb.push(nav);kb.push([NX.vault,MAIN]);return rich24(e,id,nxTitle('RECYCLE BIN',shown.map(f=>'• '+esc24(f.name)+' · '+size(f.bytes)).join('\n')||'Trash is empty.'),kb);
}
async function nxRestore(e,id,fid){
 let t=await first(e,'SELECT * FROM nx_trash WHERE bot=? AND user=? AND file_id=? AND deleted_at>unixepoch()-604800',nxBot(e),id,fid);if(!t)return nxTrash(e,id);
 let f=await first(e,'SELECT * FROM files WHERE owner=? AND id=? AND deleted=1',id,fid);if(!f)return nxTrash(e,id);
  // Restoration into a live collection may expose it to old link holders; detach instead.
 let jobs=[q(e,'UPDATE files SET deleted=0,batch_id=NULL WHERE owner=? AND id=?',id,fid),q(e,'DELETE FROM nx_trash WHERE bot=? AND user=? AND file_id=?',nxBot(e),id,fid),q(e,"DELETE FROM storage_archive_jobs WHERE file_id=? AND owner=? AND operation='delete'",fid,id),q(e,'DELETE FROM nx_gp_erase WHERE bot=? AND user=? AND file_id=?',nxBot(e),id,fid)];
 if(!e.MB_TENANT&&!f.archive_message&&f.note!==gpTag)jobs.push(q(e,"INSERT OR IGNORE INTO storage_archive_jobs(file_id,owner,operation,next_at) VALUES(?,?,'copy',unixepoch()+600)",fid,id));
 await e.DB.batch(jobs);await nxClear(e,id);return fileDetail(e,id,await get(e,id,fid));
}
async function nxTarget(e,id){let s=await ui(e,id);if(s?.mode==='group_detail'&&s.group_id){let g=await groupOwned(e,id,s.group_id);return g?{kind:'g',value:g,token:g.token}:null;}if(s?.mode==='detail'&&s.file_id){let f=await get(e,id,s.file_id);if(!f)return null;let l=await first(e,'SELECT token FROM shares WHERE owner=? AND file_id=? AND expires>unixepoch() ORDER BY expires DESC LIMIT 1',id,f.id);return {kind:'f',value:f,token:l?.token};}return null;}
async function nxUser(e,u,ctx,root){
 let m=u.message;if(!nxPrivate(m))return false;let id=String(m.from.id),t=(m.text||'').trim();if(t===NX.owner)return nxOwner(e,id);if(t===NX.gpImport){await gpStart(e,id);return true;}if(t===NX.gpStatus){await gpShow(e,id);return true;}if(t===NX.gpCancel){await gpCancel(e,id);return true;}let f=media(m),s=await nxSession(e,id);
 // Restrict expensive button bursts; files are not rejected simply for being in an album.
 if(t&&!f){let window=Math.floor(nxNow()/60);let rr=await run(e,'INSERT INTO nx_rate(bot,user,window,hits) VALUES(?,?,?,1) ON CONFLICT(bot,user) DO UPDATE SET hits=CASE WHEN window=excluded.window THEN hits+1 ELSE 1 END,window=excluded.window',nxBot(e),id,window);let rate=await first(e,'SELECT hits FROM nx_rate WHERE bot=? AND user=?',nxBot(e),id);if(rate?.hits>65){if(rate.hits===66)await send(e,id,'Too many actions. Please wait a minute.');return true;}}
 if(f){if(['new_title','new_expiry','name_existing'].includes(s?.mode)){await rich24(e,id,nxTitle('COMPLETE SETUP','Finish choosing the collection name and link validity before uploading. This file has not been stored.'),s.mode==='new_expiry'?expiryRows:[[MAIN]]);return true;}let p=await first(e,'SELECT group_id FROM nx_upload_pause WHERE bot=? AND user=?',nxBot(e),id);if(p){let ui0=await ui(e,id),g=await groupActive(e,id);if(g?.id===p.group_id||ui0?.group_id===p.group_id&&ui0.mode==='group_append'){await send(e,id,'Upload paused. This file was not saved.',[[NX.resumeUpload,NX.endUpload]]);return true;}}
  // Deduplicate retried Telegram updates by source message, not content: users can intentionally store copies.
  return false;
 }
 let short=/^\/start(?:@\w+)? k_([A-Za-z0-9_-]{16})$/.exec(t);
 if(short){await nxClear(e,id);let a=await first(e,'SELECT * FROM nx_share_alias WHERE bot=? AND slug=?',nxBot(e),short[1]);await nxRedeemAlias(e,id,a,ctx);return true;}
 if(t===NX.codeEntry){await nxState(e,id,'code_entry');await rich24(e,id,nxTitle('DOWNLOAD BY CODE','Send the six-digit code shared with you. Use the bot that generated the code.'),[[MAIN]]);return true;}
 let command=/^\/code(?:@\w+)?\s+([0-9]{6})$/.exec(t);
 if(command||(/^[0-9]{6}$/.test(t)&&!['new_title','name_existing','new_expiry','rename','recipient','query'].includes(s?.mode))){await nxClear(e,id);await nxRedeemCode(e,id,command?.[1]||t,ctx);return true;}
 if(s?.mode==='code_entry'&&!t.startsWith('/')&&t!==MAIN&&t!==BACK){await rich24(e,id,nxTitle('DOWNLOAD BY CODE','Enter exactly six digits, or return to the main menu.'),[[MAIN]]);return true;}
 if(t===NX.shareTools||t===NX.regenCode){await nxShareTools(e,id,t===NX.regenCode);return true;}
 if([NX.upload,NX.create,NX.find,NX.transfers,NX.links].includes(t))ctx.waitUntil(tg(e,'sendChatAction',{chat_id:id,action:'typing'}).catch(()=>{}));
 if([NX.upload,BACKUP25,STORE,MB_STORE].includes(t)){await nxNamePrompt(e,id);return true;}
 if(t===NX.vault){await nxVault(e,id);return true;}
 if(t===NX.create){await nxCreateLink(root,e,id);return true;}
 if(t===NX.transfers){await nxTransferScreen(e,id);return true;}
 if(t===NX.history){await nxTransferHistory(e,id);return true;}
 if([NX.pause,NX.resume,NX.cancel,NX.retry].includes(t)){await nxTransferCommand(e,id,t,ctx);return true;}
 if(t===NX.settings){await nxSettings(e,id);return true;}
 if(t===NX.storageInfo){await nxStorageInfo(e,id);return true;}
 if(t===NX.promo){await run(e,'INSERT INTO nx_preferences(user,promos) VALUES(?,1) ON CONFLICT(user) DO UPDATE SET promos=1-promos',id);await nxSettings(e,id);return true;}
 if(t===NX.analytics){await nxStats(e,id);return true;}
 if(t===NX.favorite||t===NX.activity){await nxFileList(e,id,t===NX.favorite?'favorite':'activity');return true;}
 if(t===NX.links){await nxLinks(e,id);return true;}
 if(t===NX.trash){await nxTrash(e,id);return true;}
 if(t===NX.find){await nxState(e,id,'query');await rich24(e,id,nxTitle('FIND FILES','Send part of the file name.'),[[NX.vault,MAIN]]);return true;}
 if([NX.pauseUpload,NX.resumeUpload,NX.endUpload].includes(t)){
 let g=await groupActive(e,id),ui0=await ui(e,id);if(!g&&ui0?.mode==='group_append')g=await groupOwned(e,id,ui0.group_id);if(!g){await home(e,id);return true;}
 if(t===NX.pauseUpload){await run(e,'INSERT INTO nx_upload_pause(bot,user,group_id) VALUES(?,?,?) ON CONFLICT(bot,user) DO UPDATE SET group_id=excluded.group_id',nxBot(e),id,g.id);await uploadStatus(e,id,g,true);return true;}
 await run(e,'DELETE FROM nx_upload_pause WHERE bot=? AND user=?',nxBot(e),id);
 if(t===NX.resumeUpload){await uploadStatus(e,id,g,true);return true;}
 if(g.state==='active'){let c=await groupCount(e,g);if(c.n){await completeGroup(e,id);}else{await run(e,"UPDATE storage_groups SET state='deleted' WHERE id=? AND owner=? AND state='active'",g.id,id);await eraseStatus(e,id,g.status_message);await home(e,id,'Empty upload cancelled.');}}else await handle(e,{...u,message:{...m,text:'✅ Done'}});return true;
 }
 if(t===FILES){await list(e,id,0);return true;}
 if(s?.mode==='new_expiry'&&t===BACK){await nxNamePrompt(e,id);return true;}
 if(t===MAIN||t===BACK||/^\/start(?:@\w+)?(?:\s|$)/.test(t)){await nxClear(e,id);return false;}
 let exp=expiryOptions.find(x=>x[0]===t);
 if(s?.mode==='name_existing'&&t&&!t.startsWith('/')){let name=nxCleanName(t),g=await groupActive(e,id);if(!g||g.id!==s.data){await nxNamePrompt(e,id);return true;}if(exp||!name||Array.from(name).length>100){await rich24(e,id,nxTitle('NAME YOUR COLLECTION','Enter a name between 1 and 100 characters.'),[[NX.endUpload],[MAIN]]);return true;}await run(e,'INSERT OR IGNORE INTO nx_titles(bot,user,group_id,title) VALUES(?,?,?,?)',nxBot(e),id,g.id,name);await nxClear(e,id);await state(e,id,'waiting',null,g.seconds);await uploadStatus(e,id,g,true);return true;}
 if(s?.mode==='new_title'&&t&&!t.startsWith('/')){let name=nxCleanName(t);if(exp||!name||Array.from(name).length>100){await rich24(e,id,nxTitle('NAME YOUR COLLECTION','Enter a name between 1 and 100 characters.'),[[MAIN]]);return true;}await nxState(e,id,'new_expiry',name);await expiry25(e,id);return true;}
 if(s?.mode==='new_expiry'&&exp){await nxNamedBegin(e,id,s.data,exp[1]);return true;}
 if(s?.mode==='new_expiry'&&t){await expiry25(e,id);return true;}
 if(exp&&(await ui(e,id))?.mode==='expiry'){await nxNamePrompt(e,id);return true;}
 if(s&&['vaultlist','groupfiles','search','activity','favorite','links','trash'].includes(s.mode)&&await nxPickNamed(e,id,s,t))return true;
 if(s?.mode==='query'&&t&&!t.startsWith('/')){await nxFileList(e,id,'search',t.slice(0,100));return true;}
 if(s&&[NEXT,PREV].includes(t)&&['vaultlist','groupfiles','search','activity','favorite','links','trash'].includes(s.mode)){let p=Math.max(0,s.page+(t===NEXT?1:-1));if(s.mode==='vaultlist')await list(e,id,p);else if(s.mode==='groupfiles'){let g=await groupOwned(e,id,nxMenuData(s).group);if(g)await groupFiles(e,id,g,p);else await nxVault(e,id);}else if(s.mode==='links')await nxLinks(e,id,p);else if(s.mode==='trash')await nxTrash(e,id,p);else await nxFileList(e,id,s.mode,nxMenuData(s).query||'',p);return true;}
 if(s?.mode==='trash'&&/^♻ #(\d+)/.test(t)){await nxRestore(e,id,Number(t.match(/^♻ #(\d+)/)[1]));return true;}
 if(s&&['search','activity','favorite','links'].includes(s.mode)){let a=/^(📄|📦) #(\d+)/.exec(t);if(a){if(a[1]==='📄'){let f0=await get(e,id,Number(a[2]));if(f0)await fileDetail(e,id,f0);else await nxVault(e,id);}else{let g=await first(e,"SELECT * FROM storage_groups WHERE owner=? AND rowid=? AND state='done'",id,Number(a[2]));if(g)await groupDetail(e,id,g);else await nxVault(e,id);}return true;}}
 if(s&&['rename','recipient'].includes(s.mode)&&t&&!t.startsWith('/')){
  let target=await nxTarget(e,id);if(!target||s.data!==target.kind+':'+target.value.id){await nxVault(e,id);return true;}
  if(s.mode==='rename'){let name=nxCleanName(t);if(!name||Array.from(name).length>100){await send(e,id,'Use a name between 1 and 100 characters.');return true;}if(target.kind==='f')await run(e,'UPDATE files SET name=? WHERE id=? AND owner=?',name,target.value.id,id);else await run(e,'INSERT INTO nx_titles(bot,user,group_id,title) VALUES(?,?,?,?) ON CONFLICT(bot,user,group_id) DO UPDATE SET title=excluded.title',nxBot(e),id,target.value.id,name);}
  else {if(!/^\d{1,16}$/.test(t)||!target.token){await send(e,id,'Enter the recipient’s numeric Telegram user ID. A valid link is required.');return true;}await run(e,'INSERT INTO nx_policy(bot,token,recipient) VALUES(?,?,?) ON CONFLICT(bot,token) DO UPDATE SET recipient=excluded.recipient',nxBot(e),target.token,t);}
  if(target.kind==='f')await fileDetail(e,id,await get(e,id,target.value.id));else await groupDetail(e,id,await groupOwned(e,id,target.value.id));return true;
 }
 if([NX.rename,NX.star,NX.private,NX.sharePublic,NX.revoke].includes(t)){
  let target=await nxTarget(e,id);if(!target){await nxVault(e,id);return true;}
  if(t===NX.rename||t===NX.private){if(t===NX.private&&!target.token){await send(e,id,'Generate a link first.',[[NEW,NX.vault]]);return true;}await nxState(e,id,t===NX.rename?'rename':'recipient',target.kind+':'+target.value.id);await rich24(e,id,nxTitle(t===NX.rename?'RENAME':'RESTRICT LINK',t===NX.rename?'Send a new display name (original media is unchanged).':'Send the intended recipient’s numeric Telegram user ID. Only that recipient can redeem this link.'),[[NX.vault,MAIN]]);return true;}
  if(t===NX.star&&target.kind==='f')await run(e,'UPDATE files SET favorite=1-favorite WHERE owner=? AND id=?',id,target.value.id);
  if(t===NX.sharePublic&&target.token)await run(e,'DELETE FROM nx_policy WHERE bot=? AND token=?',nxBot(e),target.token);
  if(t===NX.revoke){if(target.kind==='g')await run(e,'UPDATE storage_groups SET token=NULL WHERE id=? AND owner=?',target.value.id,id);else await run(e,'DELETE FROM shares WHERE owner=? AND file_id=?',id,target.value.id);}
  if(target.kind==='f')await fileDetail(e,id,await get(e,id,target.value.id));else await groupDetail(e,id,await groupOwned(e,id,target.value.id));return true;
 }
 if(t===CONFIRM){let u0=await ui(e,id);if(u0?.mode==='confirm'&&u0.file_id){let f0=await get(e,id,u0.file_id);if(f0){await nxTrashFile(e,id,f0);return true;}}}
 return false;
}
adHome=async(e,id,notice='')=>{
 await adState(e,id);let b=await first(e,"SELECT count(*) n,sum(CASE WHEN status='ready' THEN 1 ELSE 0 END) ready FROM managed_storage_bots"),users=await first(e,'SELECT count(DISTINCT user_id) n,count(*) chats FROM broadcast_users'),f=await first(e,'SELECT count(*) n,coalesce(sum(bytes),0) b FROM files WHERE deleted=0'),jobs=await first(e,"SELECT count(*) n FROM nx_transfer WHERE state='running'"),pending=await first(e,"SELECT count(*) n FROM nx_recipient WHERE state='queued'");
 return rich24(e,id,nxTitle('CONTROL CENTER',(notice?esc24(notice)+'\n\n':'')+'<b>🤖 '+(b.ready||0)+'/'+b.n+' ready clones</b>\n👤 '+users.n+' unique users · '+users.chats+' chats\n📦 '+f.n+' main files · '+size(f.b)+'\n⚡ '+jobs.n+' transfers · '+pending.n+' announcement deliveries queued\n<blockquote>● Clone service: '+(await adEnabled(e,'service')?'ONLINE':'MAINTENANCE')+'\nBot creation: '+(await adEnabled(e,'creation')?'ON':'OFF')+'</blockquote>'),nxAdminKeys);
};
async function nxAdmin(e,m,ctx,origin){
 if(!nxPrivate(m)||String(m.from.id)!==String(e.OWNER_ID))return false;let id=String(e.OWNER_ID),t=(m.text||'').trim();if(t===NX.owner)return nxOwner(e,id);let d=await first(e,'SELECT * FROM nx_draft WHERE owner=?',id);
 if(t===AD_HOME||t==='/start'||t==='/admin'||t===AD_STORAGE){if(d)await run(e,'DELETE FROM nx_draft WHERE owner=?',id);return false;}
 if([NX.network,NX.metrics,NX.health,NX.recovery,NX.broadcast].includes(t))ctx.waitUntil(tg(e,'sendChatAction',{chat_id:id,action:'typing'}).catch(()=>{}));
 if(t===NX.network){await adList(e,id,0);return true;}
 if(t===NX.metrics){await adHome(e,id,'Live database statistics');return true;}
 if(t===NX.engine){let rs=await rows(e,'SELECT state,count(*) n,coalesce(sum(sent),0) sent,coalesce(sum(failed),0) failed FROM nx_transfer GROUP BY state');return !!await rich24(e,id,nxTitle('TRANSFER ENGINE',rs.map(x=>esc24(x.state)+' · '+x.n+' jobs · '+x.sent+' sent · '+x.failed+' failed').join('\n')||'No recorded transfers yet.'),[[NX.engine,AD_HOME]]);}
 if(t===NX.health){let hs=await rows(e,'SELECT status,count(*) n,sum(pending) pending FROM nx_health GROUP BY status'),err=await first(e,'SELECT count(*) n FROM runtime_errors WHERE created>unixepoch()-86400'),a=await first(e,'SELECT count(*) n,sum(CASE WHEN next_at>? THEN 1 ELSE 0 END) deferred FROM storage_archive_jobs',nxNow()+86400);
 await rich24(e,id,nxTitle('SYSTEM HEALTH','<b>● Database reachable</b>\nArchive tasks: '+a.n+' · deferred: '+(a.deferred||0)+'\nRecorded errors (24h): '+err.n+'\n\n'+(hs.map(x=>esc24(x.status)+' · '+x.n+' bots · '+(x.pending||0)+' pending').join('\n')||'Clone health checks will populate automatically.')),[[NX.health,NX.network],[AD_HOME]]);return true;}
 if(t===NX.recovery){let r=await first(e,'SELECT count(*) n,coalesce(sum(CASE WHEN archive_message>0 THEN 1 ELSE 0 END),0) b FROM files WHERE deleted=0'),j=await first(e,'SELECT count(*) n FROM storage_archive_jobs');await rich24(e,id,nxTitle('DATA RECOVERY','<b>'+r.b+'/'+r.n+' main file archive records</b>\nQueued archive actions: '+j.n+'\n\nThe D1 database retains file IDs, collections and links. Use Cloudflare D1 Time Travel to recover recent metadata. Main-bot archive records and D1 recovery are available. Independent clone backups and tested restoration are not yet configured.'),[[NX.health,AD_HOME]]);return true;}
 if(t===NX.security){await rich24(e,id,nxTitle('SECURITY','<b>Administrator-only control</b>\n• Isolated personal vaults\n• Recipient-bound share links\n• Command rate protection\n• Private credentials\n\nTelegram file storage is not end-to-end encrypted.'),[[NX.config,AD_HOME]]);return true;}
 if(t===NX.config){await rich24(e,id,nxTitle('CONFIGURATION','Change clone creation or maintenance mode.'),[[AD_CREATION,AD_SERVICE],[AD_NAME,AD_HOME]]);return true;}
 if(t===NX.broadcast||t===NX.bcBack){await run(e,'DELETE FROM nx_draft WHERE owner=?',id);await rich24(e,id,nxTitle('BROADCAST CENTER','Send operational notices to registered chats, or optional promotions to users who opted in. Preview every announcement before sending.'),nxBCKeys);return true;}
 if(t===NX.newBC||t===BC_NEW){await run(e,'INSERT INTO nx_draft(owner,mode) VALUES(?,\'category\') ON CONFLICT(owner) DO UPDATE SET mode=\'category\',body=\'\',kind=\'text\',media_id=NULL,due=0,bytes=0,name=\'\'',id);await rich24(e,id,nxTitle('NEW ANNOUNCEMENT','Choose the type of announcement.'),[[NX.bcService,NX.bcPromo],[NX.bcAbort]]);return true;}
 if(t===NX.bcJobs||t===BC_STATUS){await nxBCList(e,id);return true;}
 if(/^📣 #[a-f0-9]{32}$/.test(t)){await nxBCDetail(e,id,t.slice(4));return true;}
 if(t===NX.bcStop||t===NX.bcRetry){let s=await nxSession(e,id);if(s?.mode!=='bc_detail'){await nxBCList(e,id);return true;}
 let j=await first(e,'SELECT * FROM nx_announcement WHERE id=?',s.data);if(!j){await nxBCList(e,id);return true;}
 if(t===NX.bcStop){await run(e,"UPDATE nx_announcement SET state='cancelled' WHERE id=? AND state='queued'",j.id);await run(e,"UPDATE nx_recipient SET state='cancelled' WHERE job=? AND state='queued'",j.id);}
 else if(j.state!=='queued'&&j.state!=='cancelled'){await e.DB.batch([q(e,"UPDATE nx_recipient SET state='queued',attempts=0,next_at=0 WHERE job=? AND state='failed'",j.id),q(e,"UPDATE nx_announcement SET state='queued',due=0,lease=0 WHERE id=?",j.id)]);ctx.waitUntil(nxBroadcastPump(e).catch(x=>nxLog(e,'announcement',x)));}
 if(t===NX.bcStop)await nxAnimateAnnouncement(e,j.id);await nxBCDetail(e,id,j.id);return true;
 }
 if(!d)return false;
 if(t===NX.bcAbort){await run(e,'DELETE FROM nx_draft WHERE owner=?',id);await rich24(e,id,nxTitle('DRAFT DISCARDED','No messages were sent.'),nxBCKeys);return true;}
 if(d.mode==='category'&&[NX.bcService,NX.bcPromo].includes(t)){await run(e,"UPDATE nx_draft SET category=?,mode='compose' WHERE owner=?",t===NX.bcPromo?'promo':'service',id);await rich24(e,id,nxTitle('COMPOSE','Send text (up to 3,500 characters) or a photo, video, animation, audio or document up to 10 MiB, with an optional caption.'),[[NX.bcAbort]]);return true;}
 if(d.mode==='compose'){
  let f=media(m);if(f){if(!['photo','video','document','audio','animation'].includes(f.kind)||!f.bytes||f.bytes>10*1024*1024){await send(e,id,'Choose a supported attachment up to 10 MiB.');return true;}await run(e,"UPDATE nx_draft SET kind=?,body=?,media_id=?,bytes=?,name=?,mode='preview' WHERE owner=?",f.kind,(m.caption||'').slice(0,850),f.telegramId,f.bytes,f.name,id);}
  else if(t&&!t.startsWith('/')){if(t.length>3500){await send(e,id,'Use at most 3500 characters.');return true;}await run(e,"UPDATE nx_draft SET kind='text',body=?,mode='preview' WHERE owner=?",t,id);}else return true;
  await nxBCPreview(e,id);return true;
 }
 if(d.mode==='preview'&&t===NX.bcSchedule){await run(e,"UPDATE nx_draft SET mode='schedule' WHERE owner=?",id);await rich24(e,id,nxTitle('SCHEDULE','Send date and time with timezone, for example:\n<code>2026-12-19T10:00:00+05:30</code>'),[[NX.bcAbort]]);return true;}
 if(d.mode==='schedule'&&t){let when=Date.parse(t);if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?(?:Z|[+-]\d\d:\d\d)$/.test(t)||!Number.isFinite(when)||when<=Date.now()||when>Date.now()+90*86400000){await send(e,id,'Enter a valid future ISO date/time within 90 days, including timezone.');return true;}await run(e,"UPDATE nx_draft SET due=?,mode='confirm' WHERE owner=?",Math.floor(when/1000),id);await nxBCPreview(e,id,true);return true;}
 if(d.mode==='preview'&&t===NX.bcNow){await run(e,"UPDATE nx_draft SET due=0,mode='confirm' WHERE owner=?",id);await nxBCPreview(e,id,true);return true;}
 if(d.mode==='confirm'&&(t===NX.bcConfirm||t===BC_SEND)){
  let job=nxUUID();let already=await first(e,"SELECT count(*) n FROM nx_announcement WHERE state='queued'");if(already.n>=5){await send(e,id,'There are already five queued announcements. Wait or cancel one.');return true;}
  await e.DB.batch([q(e,'INSERT INTO nx_announcement(id,kind,body,media_id,name,category,due) SELECT ?,kind,body,media_id,name,category,due FROM nx_draft WHERE owner=? AND mode=\'confirm\'',job,id),q(e,"INSERT INTO nx_recipient(job,bot,user) SELECT ?,b.bot_id,b.user_id FROM broadcast_users b LEFT JOIN nx_preferences p ON p.user=b.user_id WHERE EXISTS(SELECT 1 FROM nx_announcement WHERE id=?) AND (?='service' OR p.promos=1)",job,job,d.category),q(e,'DELETE FROM nx_draft WHERE owner=?',id),q(e,"INSERT INTO nx_audit(actor,action,target) VALUES(?,'announcement-queued',?)",id,job)]);
  await nxBCDetail(e,id,job);if(!d.due||d.due<=nxNow())ctx.waitUntil(nxBroadcastPump(e).catch(x=>nxLog(e,'announcement',x)));return true;
 }
 return true;
}
async function nxBCPreview(e,id,confirm=false){
 let d=await first(e,'SELECT * FROM nx_draft WHERE owner=?',id),n=await first(e,"SELECT count(*) n FROM broadcast_users b LEFT JOIN nx_preferences p ON p.user=b.user_id WHERE ?='service' OR p.promos=1",d.category);
 return rich24(e,id,nxTitle(confirm?'CONFIRM ANNOUNCEMENT':'ANNOUNCEMENT PREVIEW','Announcement type: '+esc24(d.category)+'\nRecipients: <b>'+n.n+' registered chats</b>\n'+(d.kind==='text'?'':'Attachment: '+esc24(d.name)+' · '+size(d.bytes)+'\n')+(confirm?'Due: '+(d.due?esc24(expiryText(d.due)):'Now')+'\n':'')+'\n<blockquote>'+esc24(d.body||'Media announcement')+'</blockquote>'),confirm?[[NX.bcConfirm,NX.bcAbort]]:[[NX.bcNow,NX.bcSchedule],[NX.bcAbort]]);
}
async function nxBCList(e,id){
 let js=await rows(e,'SELECT id,category,state,created FROM nx_announcement ORDER BY created DESC LIMIT 6'),old=await first(e,'SELECT count(*) n FROM broadcast_jobs');let kb=js.map(x=>['📣 #'+x.id]);kb.push([NX.newBC,NX.bcBack],[AD_HOME]);return rich24(e,id,nxTitle('ANNOUNCEMENT HISTORY',js.map(x=>'<b>'+esc24(x.category)+'</b> · '+esc24(x.state)+'\n'+esc24(expiryText(x.created))+' · #'+x.id.slice(0,8)).join('\n\n')+'\n\nLegacy announcement records: '+old.n),kb);
}
async function nxBCPanel(e,j){
 let rs=await rows(e,'SELECT state,count(*) n FROM nx_recipient WHERE job=? GROUP BY state',j.id),c=Object.fromEntries(rs.map(x=>[x.state,x.n])),total=rs.reduce((a,x)=>a+x.n,0),done=total-(c.queued||0);
 let text=nxTitle('ANNOUNCEMENT #'+j.id.slice(0,8),'<b>'+esc24(j.state)+'</b> · '+esc24(j.category)+'\n<code>'+nxMeter(done,total)+'</code>\n✅ Sent: '+(c.sent||0)+'/'+total+'\n⏳ Queued: '+(c.queued||0)+'\n⚠️ Failed: '+(c.failed||0)+'\nSkipped: '+((c.skipped||0)+(c.blocked||0)+(c.cancelled||0))+'\nDue: '+(j.due?esc24(expiryText(j.due)):'Now'));
 return {text,total,done,kb:[[NX.bcJobs,...(j.state==='queued'?[NX.bcStop]:c.failed&&j.state!=='cancelled'?[NX.bcRetry]:[])],[NX.bcBack,AD_HOME]]};
}
async function nxBCDetail(e,id,job){
 let j=await first(e,'SELECT * FROM nx_announcement WHERE id=?',job);if(!j)return nxBCList(e,id);await nxState(e,id,'bc_detail',job);let panel=await nxBCPanel(e,j),result=await rich24(e,id,panel.text,panel.kb);
 if(j.state==='queued')await run(e,"INSERT OR REPLACE INTO nx_motion(bot,job,message_id,total,last_edit,last_done) VALUES('announcement',?,?,?,unixepoch(),?)",job,result.message_id,panel.total,panel.done).catch(()=>{});
 return result;
}
async function nxAnimateAnnouncement(e,job){try{let p=await first(e,"SELECT * FROM nx_motion WHERE bot='announcement' AND job=?",job);if(!p)return;let j=await first(e,'SELECT * FROM nx_announcement WHERE id=?',job);if(!j)return;let panel=await nxBCPanel(e,j);if(panel.done!==p.last_done||j.state!=='queued'){await tg(e,'editMessageText',{chat_id:e.OWNER_ID,message_id:p.message_id,text:panel.text,parse_mode:'HTML',link_preview_options:{is_disabled:true}});await run(e,"UPDATE nx_motion SET last_edit=unixepoch(),last_done=? WHERE bot='announcement' AND job=?",panel.done,job);}if(j.state!=='queued')await run(e,"DELETE FROM nx_motion WHERE bot='announcement' AND job=?",job);}catch{}}
async function nxMediaSend(root,e,job,u,cache){
 let text='📣 '+(job.category==='promo'?'Optional update':'Service notice')+'\n\n'+job.body;
 if(job.kind==='text')return send(e,u,text);
 let method={photo:'sendPhoto',video:'sendVideo',document:'sendDocument',audio:'sendAudio',animation:'sendAnimation'}[job.kind],bot=nxBot(e),mediaId=bot==='main'?job.media_id:(await first(root,'SELECT file_id FROM nx_media_cache WHERE job=? AND bot=?',job.id,bot))?.file_id;
 if(mediaId)return tg(e,method,{chat_id:u,[job.kind]:mediaId,caption:text.slice(0,1000)});
 if(!cache.bytes){let f=await tg(root,'getFile',{file_id:job.media_id});if(!f.file_path||f.file_size>10*1024*1024)throw Error('Media unavailable or too large');let res=await fetch('https://api.telegram.org/file/bot'+root.BOT_TOKEN+'/'+f.file_path,{signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error('Media fetch '+res.status);let reader=res.body.getReader(),chunks=[],size=0;try{for(;;){let x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>10*1024*1024){await reader.cancel();throw Error('Media exceeds safe transfer size');}chunks.push(x.value);}}finally{reader.releaseLock();}cache.bytes=new Blob(chunks,{type:res.headers.get('content-type')||'application/octet-stream'});}
 let data=new FormData();data.append('chat_id',u);data.append('caption',text.slice(0,1000));data.append(job.kind,cache.bytes,job.name||'announcement');
 let r=await fetch('https://api.telegram.org/bot'+e.BOT_TOKEN+'/'+method,{method:'POST',body:data,signal:AbortSignal.timeout(20000)}),j=await r.json();if(!j.ok){let err=Error('Telegram '+method+' '+(j.error_code||r.status));err.retryAfter=j.parameters?.retry_after;throw err;}
 let value=j.result?.[job.kind];if(Array.isArray(value))value=value.at(-1);if(value?.file_id)await run(root,'INSERT OR REPLACE INTO nx_media_cache(job,bot,file_id) VALUES(?,?,?)',job.id,bot,value.file_id).catch(err=>nxLog(root,'media-cache',err));
}
async function nxBroadcastPump(e){
 // Retain completed historical broadcasts; finish newly queued legacy jobs if any before new engine.
 let old=await first(e,"SELECT id FROM broadcast_jobs WHERE state='queued' LIMIT 1");if(old){await bcPump(e);return;}
 let job=await first(e,"SELECT * FROM nx_announcement WHERE state='queued' AND due<=unixepoch() AND lease<=unixepoch() ORDER BY due,created LIMIT 1");if(!job)return;
 let lock=await run(e,"UPDATE nx_announcement SET lease=unixepoch()+90 WHERE id=? AND state='queued' AND lease<=unixepoch()",job.id);if(!lock.meta?.changes)return;
 let cache={},tokens=new Map(),started=Date.now();
 try{
 let recipients=await rows(e,"SELECT * FROM nx_recipient WHERE job=? AND state='queued' AND next_at<=unixepoch() ORDER BY bot,user LIMIT ?",job.id,job.kind==='text'?16:4);
 for(let u of recipients){
  if(Date.now()-started>22000)break;
  let j=await first(e,'SELECT state FROM nx_announcement WHERE id=?',job.id);if(j?.state!=='queued')break;
  let status='sent',delay=0;
  try{
   if(job.category==='promo'&&!(await first(e,'SELECT promos FROM nx_preferences WHERE user=?',u.user))?.promos){status='skipped';}
   else {
    let c=e;if(u.bot!=='main'){let b=await first(e,"SELECT bot_id FROM managed_storage_bots WHERE bot_id=? AND status='ready'",u.bot);if(!b){status='skipped';}else if(await adPaused(e,u.bot)){status='queued';delay=300;}else{if(!tokens.has(u.bot))tokens.set(u.bot,{...await mbChild(e,u.bot),NX_BOT:u.bot});c=tokens.get(u.bot);}}
    if(status==='sent')await nxMediaSend(e,c,job,u.user,cache);
   }
  }catch(err){if(/403/.test(err.message))status='blocked';else if((transient22(err)||err.retryAfter)&&u.attempts<6){status='queued';delay=Math.max(30,Number(err.retryAfter)||2**(u.attempts+4));}else status='failed';await nxLog(e,'announcement',err);}
  await run(e,"UPDATE nx_recipient SET state=?,attempts=attempts+1,next_at=unixepoch()+? WHERE job=? AND bot=? AND user=? AND state='queued'",status,delay,job.id,u.bot,u.user);
  if(delay&&status==='queued'&&delay<300)break;
  await wait23(70);
 }
 await run(e,"UPDATE nx_announcement SET state=CASE WHEN state='queued' AND NOT EXISTS(SELECT 1 FROM nx_recipient WHERE job=? AND state='queued') THEN 'done' ELSE state END,lease=0 WHERE id=?",job.id,job.id);await nxAnimateAnnouncement(e,job.id);
 }catch(err){await nxLog(e,'announcement',err);await run(e,'UPDATE nx_announcement SET lease=0 WHERE id=?',job.id).catch(()=>{});}
}
mbScheduled=async(e)=>{
 if(!await adEnabled(e,'service'))return;
 // Prefer bots with due transfer work, then refresh dirty upload status, then one oldest idle tenant.
 let bots=await rows(e,"SELECT b.*,i.last_tick FROM managed_storage_instances i JOIN managed_storage_bots b ON b.bot_id=i.bot_id AND b.owner=i.owner WHERE b.status='ready' AND NOT EXISTS(SELECT 1 FROM managed_admin_flags f WHERE f.bot_id=b.bot_id AND f.paused=1) ORDER BY CASE WHEN EXISTS(SELECT 1 FROM nx_transfer t WHERE t.bot=b.bot_id AND t.state='running') THEN 0 WHEN EXISTS(SELECT 1 FROM nx_dirty d WHERE d.bot=b.bot_id) THEN 1 ELSE 2 END,i.last_tick,b.bot_id LIMIT 2");
 for(let b of bots){
  await run(e,'UPDATE managed_storage_instances SET last_tick=unixepoch() WHERE bot_id=? AND owner=?',b.bot_id,b.owner);
  try{
   let db=mbScopedDB(e.DB,b),tmp={DB:db},d=await first(tmp,'SELECT viewer FROM storage_delivery WHERE next_at<=unixepoch() AND lease_until<=unixepoch() LIMIT 1');
   let stale=await first(tmp,"SELECT g.id FROM storage_groups g LEFT JOIN storage_ui u ON u.owner=g.owner WHERE (g.state='active' OR g.state='done' AND u.mode='group_append' AND u.group_id=g.id) AND g.status_lease<=unixepoch() AND (g.status_message IS NULL OR g.status_count<>(SELECT count(*) FROM files f WHERE f.owner=g.owner AND f.batch_id=g.id AND f.deleted=0)) LIMIT 1");
   if(d||stale)await scheduled22(await mbEngine(e,b,b));
   if(!stale)await run(e,'DELETE FROM nx_dirty WHERE bot=? AND touched<unixepoch()-20',b.bot_id);
  }catch(err){await nxLog(e,'clone-scheduler:'+b.bot_id,err);}
 }
};
async function nxMaintenance(e){
 const origin=String(e.PUBLIC_BASE_URL||'').replace(/\/$/,'');
 if(!/^https:\/\/[^/]+$/.test(origin))return;
 try{
  // Bounded upkeep: no storage records or links are deleted here.
  await run(e,'DELETE FROM nx_rate WHERE window<?',Math.floor(nxNow()/60)-1440);
  await run(e,'DELETE FROM nx_code_limits WHERE window<?',Math.floor(nxNow()/600)-144);
  await run(e,'DELETE FROM nx_sessions WHERE touched<unixepoch()-604800');
  if(await adEnabled(e,'brand_applied_v41'))await adName(e,e.OWNER_ID);
  let main=await first(e,"SELECT checked FROM nx_health WHERE bot='main'");
  if(!main||main.checked<=nxNow()-900){try{let info=await tg(e,'getWebhookInfo'),expected=origin+'/telegram/webhook',status=info.url===expected?'healthy':info.url?'external-webhook':'missing-webhook';await run(e,"INSERT INTO nx_health(bot,checked,status,pending) VALUES('main',unixepoch(),?,?) ON CONFLICT(bot) DO UPDATE SET checked=excluded.checked,status=excluded.status,pending=excluded.pending",status,Number(info.pending_update_count)||0);}catch(err){await nxLog(e,'main-health',err);}}
  if(!await adEnabled(e,'service'))return;
  if(await adEnabled(e,'creation')){let p=await first(e,"SELECT b.* FROM managed_storage_bots b LEFT JOIN nx_health h ON h.bot=b.bot_id WHERE b.status='pending' AND coalesce(h.checked,0)<=unixepoch()-300 AND NOT EXISTS(SELECT 1 FROM managed_admin_flags f WHERE f.bot_id=b.bot_id AND f.paused=1) ORDER BY b.updated LIMIT 1");if(p){let status='activated';try{await mbActivate(e,p,origin);}catch(err){status='activation-failed';await nxLog(e,'clone-provision:'+p.bot_id,err);}await run(e,'INSERT INTO nx_health(bot,checked,status) VALUES(?,unixepoch(),?) ON CONFLICT(bot) DO UPDATE SET checked=excluded.checked,status=excluded.status',p.bot_id,status);}}
  let b=await first(e,"SELECT b.* FROM managed_storage_bots b LEFT JOIN nx_health h ON h.bot=b.bot_id WHERE b.status='ready' AND coalesce(h.checked,0)<=unixepoch()-900 AND NOT EXISTS(SELECT 1 FROM managed_admin_flags f WHERE f.bot_id=b.bot_id AND f.paused=1) ORDER BY coalesce(h.checked,0),b.bot_id LIMIT 1");
  if(!b)return;let status='healthy',pending=0;
  try{
   let c=await mbChild(e,b.bot_id),info=await tg(c,'getWebhookInfo');pending=Number(info.pending_update_count)||0;
   let expected=origin+'/telegram/managed/'+b.bot_id;
   if(!info.url){await mbActivate(e,b,origin);status='repaired';}
   else if(info.url!==expected)status='external-webhook';
   else if(pending>0)status='pending-updates';
  }catch(err){status='check-failed';await nxLog(e,'clone-health:'+b.bot_id,err);}
  await run(e,'INSERT INTO nx_health(bot,checked,status,pending) VALUES(?,unixepoch(),?,?) ON CONFLICT(bot) DO UPDATE SET checked=excluded.checked,status=excluded.status,pending=excluded.pending',b.bot_id,status,pending);
 }catch(err){await nxLog(e,'maintenance',err);}
}

/* V4.4 Google Photos personal-media export pilot. No wide-library access or refresh tokens. */
const gpScope='https://www.googleapis.com/auth/photospicker.mediaitems.readonly';
const gpAPI='https://photospicker.googleapis.com/v1/';
const gpMaxItems=50,gpMaxBytes=20*1024*1024,gpTag='google-photos-import';
const gpActive="('new','oauth','exchange','picking','listing','importing')";
const gpOrigin=e=>String(nxRoot(e).GOOGLE_PHOTOS_ORIGIN||nxRoot(e).PUBLIC_BASE_URL||'').replace(/\/$/,'');
function gpConfigured(e){
 let r=nxRoot(e);try{let u=new URL(gpOrigin(r));return ['owner','public'].includes(r.GOOGLE_PHOTOS_MODE)&&u.protocol==='https:'&&u.origin===gpOrigin(r)&&!u.username&&!u.password&&String(r.GOOGLE_PHOTOS_CLIENT_ID||'').endsWith('.apps.googleusercontent.com')&&!!r.GOOGLE_PHOTOS_CLIENT_SECRET&&/^[a-fA-F0-9]{64}$/.test(r.GOOGLE_PHOTOS_KEY||'');}catch{return false;}
}
const gpAllowed=(e,id)=>gpConfigured(e)&&(nxRoot(e).GOOGLE_PHOTOS_MODE==='public'||String(id)===String(nxRoot(e).OWNER_ID));
const gpVisible=(e,id)=>gpAllowed(e,id)||String(id)===String(nxRoot(e).OWNER_ID);
const gpB64=a=>{let v=new Uint8Array(a),t='';for(let i=0;i<v.length;i+=8192)t+=String.fromCharCode(...v.subarray(i,i+8192));return btoa(t).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
const gpUn64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
const gpRandom=()=>gpB64(crypto.getRandomValues(new Uint8Array(32)));
const gpHash=async s=>gpB64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
async function gpKey(e){return crypto.subtle.importKey('raw',Uint8Array.from(nxRoot(e).GOOGLE_PHOTOS_KEY.match(/../g),x=>parseInt(x,16)),{name:'AES-GCM'},false,['encrypt','decrypt']);}
async function gpSeal(e,jid,field,s){let iv=crypto.getRandomValues(new Uint8Array(12)),key=await gpKey(e);let c=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(jid+':'+field)},key,new TextEncoder().encode(s));return gpB64(iv)+'.'+gpB64(c);}
async function gpOpen(e,jid,field,s){let [iv,c]=s.split('.');let key=await gpKey(e);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:gpUn64(iv),additionalData:new TextEncoder().encode(jid+':'+field)},key,gpUn64(c)));}
const gpCookie='__Host-ycgp';
const gpBrowser=req=>req.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(gpCookie+'='))?.slice(gpCookie.length+1)||'';
const gpValidKey=s=>/^[A-Za-z0-9_-]{43}$/.test(s||'');
const gpAttr=s=>esc24(s).replaceAll('"','&quot;').replaceAll("'",'&#39;');
const gpHeaders={'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'","permissions-policy":"camera=(), microphone=(), geolocation=()"};
function gpHTML(title,body,status=200,extra={}){
 return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc24(title)+' — YASH CLOUD STORAGE</title><style>body{margin:0;background:#091224;color:#edf3ff;font:16px system-ui;line-height:1.55}main{max-width:500px;margin:32px auto;padding:24px}h1{font-size:30px;line-height:1.15}p{color:#c0cee6}label{display:block;margin:15px 0 6px}input:not([type=checkbox]),select,button{box-sizing:border-box;width:100%;padding:13px;border-radius:10px;font:inherit;border:1px solid #354969;background:#131f35;color:white}button,.cta{display:block;border:0;border-radius:12px;margin:20px 0;padding:14px;background:#2764ee;color:white;text-decoration:none;text-align:center;font-weight:700}a{color:#90b8ff}small{color:#a4b4ce}aside{border:1px solid #30435e;border-radius:12px;padding:14px;margin:15px 0}</style><main><small>☁ YASH CLOUD STORAGE</small><h1>'+esc24(title)+'</h1>'+body+'<p><a href="/google-photos/privacy">Import privacy &amp; data controls</a></p></main></html>',{status,headers:{...gpHeaders,'content-type':'text/html; charset=utf-8',...extra}});
}
const gpBack=()=>gpHTML('Return to Telegram','<p>Open the bot that generated this link and tap Google Photos Status. You can cancel an unfinished import there.</p>');
function gpPrivacy(){return gpHTML('Google Photos import privacy','<p>YASH Cloud Storage uses Google Photos Picker only to export your explicitly selected personal photos and videos into your Telegram vault. We do not request your Google password or entire library access.</p><p>Selected media is transferred to Telegram as documents. Telegram and Cloudflare process data; the service operator has technical access to the database, which stores file identifiers and metadata. Imported media is not end-to-end encrypted and is not automatically copied into the owner-managed archive channel. The collection starts restricted to your Telegram account; you can explicitly enable link sharing later. Videos may be transcoded by Google.</p><p>Temporary Google access tokens and media retrieval URLs are encrypted, removed on completion, failure, cancellation or expiry, and not used for ads or resale. No refresh token is stored. Revoke Google access from your Google Account at any time. Cancel imports via the bot; remove imported media via My Vault. Deleted Google-imported file metadata is purged after the seven-day recycle-bin period unless restored. Telegram may retain delivered copies; expired or revoked share links cannot recall prior downloads.</p><p>Import support: <a href="https://t.me/Yash_help_robot">@Yash_help_robot</a>.</p>');}
const gpApi=async (token,path,opts={})=>{
 let r=await fetch(gpAPI+path,{signal:AbortSignal.timeout(30000),...opts,redirect:'error',headers:{authorization:'Bearer '+token,'content-type':'application/json',...(opts.headers||{})}});
 if(!r.ok){let err=Error('Google request failed '+r.status);err.status=r.status;throw err;}return r.status===204?{}:r.json();
};
function gpGoodPicker(s){try{let u=new URL(s);return u.protocol==='https:'&&u.hostname==='photos.google.com'&&!u.port&&!u.username&&!u.password;}catch{return false;}}
function gpMediaURL(s){try{let u=new URL(s);return u.protocol==='https:'&&(u.hostname==='googleusercontent.com'||u.hostname.endsWith('.googleusercontent.com'))&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash;}catch{return false;}}
async function gpBotEnv(root,j){if(j.bot==='main')return root;let b=await first(root,"SELECT * FROM managed_storage_bots WHERE bot_id=? AND status='ready'",j.bot);if(!b||await adPaused(root,j.bot))return null;let i=await mbInstance(root,b);return mbEngine(root,b,i);}
async function gpOfflineEnv(root,j){if(j.bot==='main')return root;let b=await first(root,'SELECT * FROM managed_storage_bots WHERE bot_id=?',j.bot);if(!b)return null;let i=await first(root,'SELECT bot_id FROM managed_storage_instances WHERE bot_id=? AND owner=?',b.bot_id,b.owner);return i?{...root,DB:mbScopedDB(root.DB,b),BOT_TOKEN:'',NX_BOT:b.bot_id,NX_ROOT:root,MB_TENANT:true,OWNER_ID:'',STORAGE_CHAT_ID:''}:null;}
const gpJob=(root,id)=>first(root,'SELECT * FROM nx_gp_jobs WHERE id=?',id);
const gpLatest=(root,e,id)=>first(root,'SELECT * FROM nx_gp_jobs WHERE bot=? AND user=? ORDER BY created DESC,rowid DESC LIMIT 1',nxBot(e),id);
const gpStatusKeys=[[NX.gpStatus,NX.gpCancel],[NX.vault,MAIN]];
async function gpStart(e,id){
 let root=nxRoot(e);if(!gpAllowed(e,id))return rich24(e,id,nxTitle('GOOGLE PHOTOS','Google Photos import is not enabled for this account yet.'),nxMainKeys(e,id));
 let active=await first(root,'SELECT * FROM nx_gp_jobs WHERE user=? AND state IN '+gpActive,id);
 if(active){if(active.bot!==nxBot(e))return rich24(e,id,nxTitle('IMPORT IN PROGRESS','Finish or cancel your existing import in the original bot first.'),nxMainKeys(e,id));return gpShow(e,id);}
 let ticket=gpRandom(),jid=nxUUID(),r=await run(root,'INSERT OR IGNORE INTO nx_gp_jobs(id,bot,user,ticket_hash,group_id,share_token,expires) VALUES(?,?,?,?,?,?,unixepoch()+900)',jid,nxBot(e),id,await gpHash(ticket),nxUUID(),nxUUID());
 if(!r.meta?.changes)return gpShow(e,id);
 let link=gpOrigin(root)+'/google-photos/connect?k='+ticket;
 return rich24(e,id,nxTitle('GOOGLE PHOTOS IMPORT','<b>Choose personal photos and videos from Google Photos.</b>\nOpen this one-time authorization link in your regular browser. It expires in 15 minutes. Do not forward it.\n\n<a href="'+gpAttr(link)+'">Connect Google Photos</a>\n\nUp to '+gpMaxItems+' items per import; files up to 20 MiB. Your selected media becomes a private Telegram collection. No automatic owner-channel copy.'),gpStatusKeys);
}
async function gpShow(e,id){
 let root=nxRoot(e),j=await gpLatest(root,e,id);if(!j)return gpStart(e,id);
 if(j.state==='complete'||j.state==='cancelled'||j.state==='failed'){
  return rich24(e,id,nxTitle('GOOGLE PHOTOS IMPORT','Status: '+esc24(j.state)+'\nImported: '+j.saved+'\nNot imported: '+j.skipped+'\n'+esc24(j.notice||'')+'\nFind your saved files in My Vault.'),[[NX.gpImport,NX.vault],[MAIN]]);
 }
 return rich24(e,id,nxTitle('GOOGLE PHOTOS IMPORT','Status: '+esc24(j.state==='picking'?'Waiting for your Google Photos selection':j.state==='new'||j.state==='oauth'?'Waiting for authorization':j.state==='listing'?'Preparing selected items':j.state==='importing'?'Importing selected files':'Connecting')+'\n'+(j.total?'<code>'+nxMeter(j.cursor,j.total)+'</code>\n':'')+'Imported: '+j.saved+' · Not imported: '+j.skipped+'\n'+(j.cancel?'Cancellation requested.':'Returning to the bot will not cancel your import.')),gpStatusKeys);
}
async function gpCancel(e,id){
 let root=nxRoot(e),j=await gpLatest(root,e,id);if(!j||!['new','oauth','exchange','picking','listing','importing'].includes(j.state))return gpShow(e,id);
 if(['new','oauth'].includes(j.state)){
  await run(root,"UPDATE nx_gp_jobs SET state='cancelled',cancel=1,ticket_hash=NULL,state_hash=NULL,browser_hash=NULL,verifier=NULL,access=NULL,queue=NULL,picker_url=NULL,notice='Cancelled before importing.' WHERE id=? AND state IN ('new','oauth')",j.id);
 }else await run(root,'UPDATE nx_gp_jobs SET cancel=1,next_at=0 WHERE id=?',j.id);
 return gpShow(e,id);
}
async function gpRoute(req,e,url,ctx){
 if(url.pathname==='/google-photos/privacy'&&req.method==='GET')return gpPrivacy();
 if(!gpConfigured(e)||url.origin!==gpOrigin(e))return gpHTML('Import unavailable','<p>Google Photos import has not been configured.</p>',503);
 if(url.pathname==='/google-photos/connect'&&req.method==='GET'){
  let k=url.searchParams.get('k');if(!gpValidKey(k))return gpHTML('Link unavailable','<p>Request a new link in Telegram.</p>',410);
  let j=await first(e,"SELECT * FROM nx_gp_jobs WHERE ticket_hash=? AND state='new' AND expires>unixepoch()",await gpHash(k));if(!j||!gpAllowed(e,j.user))return gpHTML('Link unavailable','<p>Request a new link in Telegram.</p>',410);
  return gpHTML('Import your Google Photos','<p>Continue only if you requested this link in Telegram. Choose a name for your Telegram collection, then sign in on Google and select up to '+gpMaxItems+' personal photos or videos.</p><form method="post" action="/google-photos/connect"><input type="hidden" name="k" value="'+gpAttr(k)+'"><label>Collection name</label><input name="name" maxlength="100" required value="Google Photos"><label>Link validity</label><select name="seconds">'+expiryOptions.map(([name,sec])=>'<option value="'+sec+'"'+(sec===86400?' selected':'')+'>'+esc24(name)+'</option>').join('')+'</select><aside><label><input name="consent" type="checkbox" value="yes" required> I choose to transfer my selected personal media to Telegram. Cloudflare stores identifiers and metadata; the service operator has technical access to the database. No automatic owner-channel backup. The collection is restricted to my Telegram account until I explicitly share it. Files are not end-to-end encrypted. Items over 20 MiB may be skipped.</label></aside><button type="submit">Continue with Google</button></form><p><small>Open this page in Chrome or another regular browser if Google sign-in does not open inside Telegram.</small></p>');
 }
 if(url.pathname==='/google-photos/connect'&&req.method==='POST'){
  if(req.headers.get('Origin')!==url.origin)return gpHTML('Invalid request','<p>Return to the bot.</p>',403);
  if(Number(req.headers.get('content-length')||0)>8192||!(req.headers.get('content-type')||'').startsWith('application/x-www-form-urlencoded'))return gpHTML('Invalid request','<p>Return to the bot.</p>',400);
  let form;try{let reader=req.body?.getReader(),parts=[],n=0;if(!reader)throw Error('empty');while(true){let {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>8192){await reader.cancel();throw Error('large');}parts.push(value);}form=new URLSearchParams(await new Blob(parts).text());}catch{return gpHTML('Invalid request','<p>Return to the bot.</p>',400);}
  let k=String(form.get('k')||''),name=nxCleanName(form.get('name')),seconds=Number(form.get('seconds'));if(!gpValidKey(k)||!name||Array.from(name).length>100||!expiryOptions.some(a=>a[1]===seconds)||form.get('consent')!=='yes')return gpHTML('Confirmation required','<p>Use a valid name, select validity and consent before continuing.</p>',400);
  let j=await first(e,"SELECT * FROM nx_gp_jobs WHERE ticket_hash=? AND state='new' AND expires>unixepoch()",await gpHash(k));if(!j||!gpAllowed(e,j.user))return gpHTML('Link unavailable','<p>Request a fresh link in the bot.</p>',410);
  let state=gpRandom(),browser=gpRandom(),verifier=gpRandom(),encrypted=await gpSeal(e,j.id,'verifier',verifier);
  let r=await run(e,"UPDATE nx_gp_jobs SET state='oauth',ticket_hash=NULL,state_hash=?,browser_hash=?,verifier=?,title=?,seconds=?,expires=unixepoch()+900 WHERE id=? AND state='new' AND expires>unixepoch()",await gpHash(state),await gpHash(browser),encrypted,name,seconds,j.id);if(!r.meta?.changes)return gpHTML('Link already used','<p>Request a new link in Telegram.</p>',410);
  let dest=new URL('https://accounts.google.com/o/oauth2/v2/auth');for(let [a,b] of Object.entries({client_id:e.GOOGLE_PHOTOS_CLIENT_ID,redirect_uri:gpOrigin(e)+'/google-photos/callback',response_type:'code',scope:gpScope,state,code_challenge:await gpHash(verifier),code_challenge_method:'S256',access_type:'online',prompt:'select_account'}))dest.searchParams.set(a,b);
  return new Response(null,{status:303,headers:{...gpHeaders,location:dest.href,'set-cookie':gpCookie+'='+browser+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=900'}});
 }
 if(url.pathname==='/google-photos/callback'&&req.method==='GET'){
  let nonce=url.searchParams.get('state'),browser=gpBrowser(req);if(!gpValidKey(nonce)||!gpValidKey(browser))return gpHTML('Authorization unavailable','<p>Return to Telegram and create a new link.</p>',403);
  let j=await first(e,"SELECT * FROM nx_gp_jobs WHERE state_hash=? AND browser_hash=? AND state='oauth' AND expires>unixepoch()",await gpHash(nonce),await gpHash(browser));
  if(!j||!gpAllowed(e,j.user))return gpHTML('Authorization unavailable','<p>Return to Telegram and create a new link.</p>',403);
  let claim=await run(e,"UPDATE nx_gp_jobs SET state='exchange',state_hash=NULL,browser_hash=NULL,expires=unixepoch()+300 WHERE id=? AND state='oauth' AND cancel=0",j.id);if(!claim.meta?.changes)return gpHTML('Authorization already used','<p>Return to Telegram.</p>',410);
  try{
   let code=url.searchParams.get('code');if(!code||url.searchParams.has('error'))throw Error('Authorization declined');
   let verifier=await gpOpen(e,j.id,'verifier',j.verifier),r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',signal:AbortSignal.timeout(30000),redirect:'error',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:e.GOOGLE_PHOTOS_CLIENT_ID,client_secret:e.GOOGLE_PHOTOS_CLIENT_SECRET,code,code_verifier:verifier,grant_type:'authorization_code',redirect_uri:gpOrigin(e)+'/google-photos/callback'})});
   if(!r.ok)throw Error('Google authorization failed');let tok=await r.json();if(!tok.access_token||!String(tok.scope||'').split(' ').includes(gpScope))throw Error('Required permission not granted');
   let ses=await gpApi(tok.access_token,'sessions',{method:'POST',body:JSON.stringify({pickingConfig:{maxItemCount:String(gpMaxItems)}})});if(!ses.id||!gpGoodPicker(ses.pickerUri))throw Error('Picker unavailable');
   let expires=Math.min(nxNow()+Math.max(0,Math.min(Number(tok.expires_in)||0,3600))-30,Math.floor(Date.parse(ses.expireTime||new Date(Date.now()+3600000).toISOString())/1000));
   if(expires<=nxNow())throw Error('Authorization expired');
   let wait=Math.max(10,Math.ceil(parseFloat(ses.pollingConfig?.pollInterval)||10)),timeout=Math.ceil(parseFloat(ses.pollingConfig?.timeoutIn)||3600);
   expires=Math.min(expires,nxNow()+timeout);
   let res=await run(e,"UPDATE nx_gp_jobs SET state='picking',verifier=NULL,access=?,picker_id=?,picker_url=?,expires=?,next_at=? WHERE id=? AND state='exchange' AND cancel=0",await gpSeal(e,j.id,'access',tok.access_token),ses.id,ses.pickerUri,expires,nxNow()+wait,j.id);
   if(!res.meta?.changes){await gpApi(tok.access_token,'sessions/'+encodeURIComponent(ses.id),{method:'DELETE'}).catch(()=>{});return gpBack();}
   return gpHTML('Select your media','<p>Your account is connected for this import only. Open Google Photos, select your photos and videos, then tap Done. The bot will import them after selection; you can return to Telegram.</p><a class="cta" href="'+gpAttr(ses.pickerUri)+'" rel="noreferrer">Open Google Photos Picker</a><p>Up to '+gpMaxItems+' items, 20 MiB per item. The import can take several minutes.</p>');
  }catch(err){await run(e,"UPDATE nx_gp_jobs SET state='failed',verifier=NULL,access=NULL,queue=NULL,picker_id=NULL,picker_url=NULL,notice='Google connection failed or permission was not granted.' WHERE id=? AND state='exchange'",j.id);return gpHTML('Google connection failed','<p>Permission was declined, configuration is incomplete or the session expired. Return to Telegram and try again.</p>',400);}
 }
 return gpHTML('Not found','<p>Open an import link from your bot.</p>',404);
}
async function gpDownload(token,item){
 if(!gpMediaURL(item.url)||!['PHOTO','VIDEO'].includes(item.type)||!(/^(image|video)\//.test(item.mime)))throw Error('Unsupported item');
 let u=item.url+(item.type==='VIDEO'?'=dv':'=d'),r=await fetch(u,{signal:AbortSignal.timeout(45000),headers:{authorization:'Bearer '+token},redirect:'error'});
 if(!r.ok){let err=Error('Media unavailable '+r.status);err.status=r.status;throw err;}
 let len=Number(r.headers.get('content-length')||0);if(len>gpMaxBytes){await r.body?.cancel();throw Error('File exceeds import limit');}
 let mime=(r.headers.get('content-type')||item.mime).split(';')[0];if(!/^(image|video)\//.test(mime)){await r.body?.cancel();throw Error('Unexpected media type');}
 let reader=r.body?.getReader();if(!reader)throw Error('Missing content');let chunks=[],n=0;
 try{while(true){let {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>gpMaxBytes)throw Error('File exceeds import limit');chunks.push(value);}}catch(err){await reader.cancel().catch(()=>{});throw err;}finally{reader.releaseLock();}
 if(!n)throw Error('Empty file');return new Blob(chunks,{type:mime});
}
async function gpUpload(e,id,item,blob){
 let f=new FormData();f.set('chat_id',id);f.set('document',blob,item.name);f.set('disable_content_type_detection','true');
 let r=await fetch('https://api.telegram.org/bot'+e.BOT_TOKEN+'/sendDocument',{method:'POST',signal:AbortSignal.timeout(45000),body:f,redirect:'error'}),j=await r.json();
 if(!r.ok||!j.ok||!j.result?.document?.file_id||!j.result?.document?.file_unique_id||!j.result?.message_id){let err=Error('Telegram import failed');err.status=j.error_code||r.status;err.retryAfter=j.parameters?.retry_after;throw err;}
 return j.result;
}
const gpItem=x=>({type:x.type,mime:String(x.mediaFile?.mimeType||''),url:String(x.mediaFile?.baseUrl||'').slice(0,4096),name:(String(x.mediaFile?.filename||'media').replace(/[\x00-\x1f\x7f/\\]/g,'_').slice(0,160)||'media'),ready:x.type!=='VIDEO'||x.mediaFile?.mediaFileMetadata?.videoMetadata?.processingStatus==='READY'});
async function gpFinalize(root,j,env,status,notice){
 // Preserve already imported files, but never expose their collection until finalized.
 let token=j.access?await gpOpen(root,j.id,'access',j.access).catch(()=>null):null;
 if(token&&j.picker_id)await gpApi(token,'sessions/'+encodeURIComponent(j.picker_id),{method:'DELETE'}).catch(()=>{});
 let c=env?await first(env,'SELECT count(*) n FROM files WHERE owner=? AND batch_id=? AND deleted=0',j.user,j.group_id):{n:j.saved};
 let n=c?.n||0,skipped=Math.max(j.skipped,j.total-n);
 if(env&&n>0){
  let expires=j.seconds===0?NEVER:nxNow()+j.seconds;
  await env.DB.batch([q(env,"UPDATE storage_groups SET state='done',token=?,expires=?,finished=unixepoch() WHERE id=? AND owner=? AND state='gp_import'",j.share_token,expires,j.group_id,j.user),q(env,'INSERT OR IGNORE INTO nx_policy(bot,token,recipient) VALUES(?,?,?)',j.bot,j.share_token,j.user)]);
 }
 if(env&&!n)await run(env,"UPDATE storage_groups SET state='deleted' WHERE id=? AND owner=? AND state='gp_import'",j.group_id,j.user);
 await run(root,"UPDATE nx_gp_jobs SET state=?,saved=?,skipped=?,notice=?,ticket_hash=NULL,browser_hash=NULL,state_hash=NULL,verifier=NULL,access=NULL,picker_id=NULL,picker_url=NULL,queue=NULL,inflight=0,next_at=0 WHERE id=?",status,n,skipped,notice,j.id);
 if(!env||!env.BOT_TOKEN)return;
 try{
  if(n){let g=await groupOwned(env,j.user,j.group_id),share=g?'\n\n'+await nxShareText(env,j.user,'g',g.token,g.expires):'';await rich24(env,j.user,nxTitle('GOOGLE PHOTOS IMPORT','Imported <b>'+n+'</b> · Not imported: '+skipped+'\n'+esc24(notice)+'\nYour collection is initially restricted to your Telegram account. Open it in My Vault → Sharing Tools to explicitly enable public sharing.'+share),[[NX.vault,NX.links],[MAIN]]);}
  else await rich24(env,j.user,nxTitle('GOOGLE PHOTOS IMPORT',esc24(notice)+'\nNo media was imported.'),[[NX.gpImport,NX.vault],[MAIN]]);
 }catch{}
}
async function gpPump(root){
 // One bounded import worker across all bots, avoiding memory spikes and duplicate uploads.
 let locked=await run(root,"UPDATE nx_gp_lock SET lease=unixepoch()+300 WHERE name='pump' AND lease<=unixepoch()");if(!locked.meta?.changes)return;
 try{
  let j=await first(root,"SELECT * FROM nx_gp_jobs WHERE state IN "+gpActive+" AND (cancel=1 OR expires<=unixepoch() OR state IN ('picking','listing','importing') AND next_at<=unixepoch()) ORDER BY CASE WHEN cancel=1 OR expires<=unixepoch() THEN 0 ELSE 1 END,next_at,created LIMIT 1");
  if(!j)return;
  let env=await gpBotEnv(root,j).catch(()=>null);
  if(!env){
   // Finalize partial data without a live child token when paused/cancelled/expired.
   if(j.cancel||j.expires<=nxNow()||!gpConfigured(root))await gpFinalize(root,j,await gpOfflineEnv(root,j),j.cancel?'cancelled':'failed','Import expired, cancelled or bot unavailable. Already saved files were retained.');
   else await run(root,'UPDATE nx_gp_jobs SET next_at=unixepoch()+60 WHERE id=?',j.id);
   return;
  }
  if(j.cancel||j.expires<=nxNow()||!gpAllowed(env,j.user)){await gpFinalize(root,j,env,j.cancel?'cancelled':'failed',j.cancel?'Cancelled; downloaded files were retained.':'Authorization expired or import disabled; downloaded files were retained.');return;}
  if(!['picking','listing','importing'].includes(j.state))return;
  try{
   let token=await gpOpen(root,j.id,'access',j.access);
   if(j.state==='picking'){
    let s=await gpApi(token,'sessions/'+encodeURIComponent(j.picker_id));if(!s.mediaItemsSet){if(parseFloat(s.pollingConfig?.timeoutIn)===0){await gpFinalize(root,j,env,'failed','Selection timed out.');return;}await run(root,'UPDATE nx_gp_jobs SET next_at=? WHERE id=?',nxNow()+Math.max(10,Math.ceil(parseFloat(s.pollingConfig?.pollInterval)||10)),j.id);return;}
    await run(root,"UPDATE nx_gp_jobs SET state='listing',next_at=0,picker_url=NULL WHERE id=?",j.id);return;
   }
   if(j.state==='listing'){
    let queue=j.queue?JSON.parse(await gpOpen(root,j.id,'queue',j.queue)):{items:[],next:'',pages:0};
    let p=new URLSearchParams({sessionId:j.picker_id,pageSize:String(gpMaxItems)});if(queue.next)p.set('pageToken',queue.next);
    let data=await gpApi(token,'mediaItems?'+p.toString()),items=Array.isArray(data.mediaItems)?data.mediaItems:[];
    queue.items.push(...items.slice(0,gpMaxItems-queue.items.length).map(gpItem));queue.next=String(data.nextPageToken||'');queue.pages++;
    let more=queue.next&&queue.items.length<gpMaxItems&&queue.pages<10;
    if(more){await run(root,'UPDATE nx_gp_jobs SET queue=?,total=?,next_at=0 WHERE id=?',await gpSeal(root,j.id,'queue',JSON.stringify(queue)),queue.items.length,j.id);return;}
    if(!queue.items.length){await gpFinalize(root,j,env,'failed','No selected media items.');return;}
    await env.DB.batch([q(env,"INSERT OR IGNORE INTO storage_groups(id,owner,seconds,state) VALUES(?,?,?,'gp_import')",j.group_id,j.user,j.seconds),q(env,'INSERT OR IGNORE INTO nx_titles(bot,user,group_id,title) VALUES(?,?,?,?)',j.bot,j.user,j.group_id,j.title),q(root,"UPDATE nx_gp_jobs SET state='importing',total=?,queue=?,next_at=0 WHERE id=?",queue.items.length,await gpSeal(root,j.id,'queue',JSON.stringify({items:queue.items})),j.id)]);
    return;
   }
   // If a previous invocation died between upload and commit, skip that uncertain item rather than double-send.
   if(j.inflight){await run(root,'UPDATE nx_gp_jobs SET cursor=cursor+1,skipped=skipped+1,inflight=0 WHERE id=?',j.id);j=await gpJob(root,j.id);}
   let queue=JSON.parse(await gpOpen(root,j.id,'queue',j.queue)),started=Date.now();
   for(let turn=0;turn<2&&j.cursor<j.total&&Date.now()-started<20000;turn++){
    if(j.cancel||j.expires<=nxNow())break;
    let item=queue.items[j.cursor];if(!item||!item.ready){await run(root,'UPDATE nx_gp_jobs SET cursor=cursor+1,skipped=skipped+1 WHERE id=?',j.id);j=await gpJob(root,j.id);continue;}
    let blob;try{blob=await gpDownload(token,item);}catch(err){if(err.status===401||err.status===403){await gpFinalize(root,j,env,'failed','Google access expired or was revoked.');return;}if(err.status===429||err.status>=500){await run(root,'UPDATE nx_gp_jobs SET next_at=unixepoch()+60 WHERE id=?',j.id);return;}await run(root,'UPDATE nx_gp_jobs SET cursor=cursor+1,skipped=skipped+1 WHERE id=?',j.id);j=await gpJob(root,j.id);continue;}
    j=await gpJob(root,j.id);if(j.cancel||j.expires<=nxNow())break;
    await run(root,'UPDATE nx_gp_jobs SET inflight=1 WHERE id=?',j.id);
    let msg;try{msg=await gpUpload(env,j.user,item,blob);}catch(err){if(err.status===429){await run(root,'UPDATE nx_gp_jobs SET inflight=0,next_at=? WHERE id=?',nxNow()+Math.max(10,Number(err.retryAfter)||60),j.id);return;}await run(root,'UPDATE nx_gp_jobs SET inflight=0,cursor=cursor+1,skipped=skipped+1 WHERE id=?',j.id);j=await gpJob(root,j.id);continue;}
    let d=msg.document;
    // Do not enqueue an owner-channel archive copy of imported Google media.
    await env.DB.batch([q(env,"INSERT OR IGNORE INTO files(owner,source_message,archive_message,unique_file,name,kind,bytes,folder,telegram_file_id,batch_id,note) VALUES(?,?,0,?,?,'document',?,'',?,?,?)",j.user,msg.message_id,d.file_unique_id,item.name,d.file_size||blob.size,d.file_id,j.group_id,gpTag),q(root,'UPDATE nx_gp_jobs SET saved=saved+1,cursor=cursor+1,inflight=0 WHERE id=?',j.id)]);
    j=await gpJob(root,j.id);
   }
   if(j.cancel||j.expires<=nxNow()||j.cursor>=j.total){await gpFinalize(root,j,env,j.cancel?'cancelled':j.expires<=nxNow()?'failed':'complete',j.cancel?'Cancelled.':j.expires<=nxNow()?'Authorization expired.':'Selection processed. Oversized, unavailable or unsupported items were skipped.');}
   else await run(root,'UPDATE nx_gp_jobs SET next_at=unixepoch()+5 WHERE id=?',j.id);
  }catch(err){
   if(err.status===429||err.status>=500){await run(root,'UPDATE nx_gp_jobs SET next_at=unixepoch()+60 WHERE id=?',j.id);}
   else await gpFinalize(root,await gpJob(root,j.id),env,'failed','Import could not continue. Saved files were retained.');
  }
 }finally{await run(root,"UPDATE nx_gp_lock SET lease=0 WHERE name='pump'").catch(()=>{});}
}
async function gpPurge(root){
 let jobs=await rows(root,'SELECT * FROM nx_gp_erase WHERE due<=unixepoch() ORDER BY due LIMIT 4');
 for(let j of jobs){
  let env=await gpOfflineEnv(root,j);if(!env)continue;
  // Only explicitly deleted Google imports, never ordinary files or restored media.
  await env.DB.batch([q(env,"DELETE FROM files WHERE id=? AND owner=? AND deleted=1 AND note='google-photos-import'",j.file_id,j.user),q(root,'DELETE FROM nx_trash WHERE bot=? AND user=? AND file_id=?',j.bot,j.user,j.file_id),q(root,'DELETE FROM nx_gp_erase WHERE bot=? AND user=? AND file_id=?',j.bot,j.user,j.file_id)]);
 }
}
async function gpScheduled(root){
 try{
  await gpPurge(root);
  // If credentials are disabled, erase expired OAuth material without retaining access secrets.
  if(!gpConfigured(root)){
   if(!await first(root,"SELECT id FROM nx_gp_jobs WHERE state IN "+gpActive+" LIMIT 1"))return;
   await run(root,"UPDATE nx_gp_jobs SET ticket_hash=NULL,state_hash=NULL,browser_hash=NULL,verifier=NULL,access=NULL,picker_id=NULL,picker_url=NULL,queue=NULL,cancel=1 WHERE state IN "+gpActive+" AND cancel=0");
  }
  await gpPump(root);
  await run(root,"DELETE FROM nx_gp_jobs WHERE state NOT IN "+gpActive+" AND created<unixepoch()-604800");
 }catch{ /* No provider URLs, credentials or personal filenames in runtime logs. */ }
}
