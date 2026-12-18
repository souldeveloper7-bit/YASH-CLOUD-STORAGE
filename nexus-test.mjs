import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const original=readFileSync('nexus-worker.mjs','utf8');
assert.ok(!original.includes('inline_keyboard'));
writeFileSync('nexus-testable.mjs',original.replace('const wait23=ms=>new Promise(r=>setTimeout(r,ms));','const wait23=async()=>{};')+'\nexport {nxUser,nxAdmin,nxBeginDelivery,continueDelivery,nxTransferCommand,nxBroadcastPump,nxBCDetail,mbScopedDB,mbInstance,mbEngine,nxTrashFile,nxRestore,nxAllowed,mbSecret,nxPin,nxMaintenance,uploadStatus,nxBot,home,adHome,groupDetail};');
const mod=await import('./nexus-testable.mjs');
const db=new DatabaseSync(':memory:');db.exec(readFileSync('fixture.sql','utf8'));db.exec(readFileSync('nexus.sql','utf8'));
const stmt=(s,args=[])=>({bind(...x){return stmt(s,x)},first:async()=>db.prepare(s).get(...args)||null,all:async()=>({results:db.prepare(s).all(...args)}),run:async()=>({meta:db.prepare(s).run(...args)})});
const root={PUBLIC_BASE_URL:'https://example.test',OWNER_ID:'1',BOT_TOKEN:'999:root',STORAGE_CHAT_ID:'-1001234',WEBHOOK_SECRET:'012345678901234567890123456789',DB:{prepare:s=>stmt(s),batch:async ss=>{db.exec('BEGIN');try{let out=[];for(const x of ss)out.push(await x.run());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}}};
let mid=1000,sent=[],failIds=new Set(),task=[];
globalThis.fetch=async(url,opts)=>{
 let method=url.split('/').at(-1),data=opts?.body instanceof FormData?Object.fromEntries(opts.body):JSON.parse(opts.body);sent.push({url,method,data});
 if(data?.reply_markup){assert.ok(data.reply_markup.keyboard);assert.ok(!data.reply_markup.inline_keyboard);}
 if(method==='getMe')return Response.json({ok:true,result:{id:999,username:'test_bot',can_manage_bots:true}});
 if(method==='getManagedBotToken')return Response.json({ok:true,result:data.user_id+':child'});
 if(method==='getWebhookInfo')return Response.json({ok:true,result:{url:'https://example.test/telegram/managed/1234',pending_update_count:0}});
 if(method==='getFile')return Response.json({ok:true,result:{file_path:'files/test.txt',file_size:3}});
 if(method==='sendDocument'&&failIds.has(data.document))return Response.json({ok:false,error_code:400,description:'Bad file ID'});
 if(method==='sendMediaGroup'&&data.media.some(f=>failIds.has(f.media)))return Response.json({ok:false,error_code:400,description:'Bad file ID'});
 return Response.json({ok:true,result:{message_id:++mid,document:{file_id:'cached-child-id'}}});
};
const ctx={waitUntil(p){task.push(p)}};
const m=(id,text,more={})=>({message:{chat:{type:'private',id},from:{id},text,message_id:++mid,...more}});
const exec=(s,...a)=>db.prepare(s).run(...a),get=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a);
const file=(e,id,owner,name,gid=null,kind='document')=>e.DB.prepare("INSERT INTO files(id,owner,source_message,archive_message,unique_file,name,kind,bytes,telegram_file_id,batch_id) VALUES(?,?,?,0,?,?,?,100,?,?)").bind(id,owner,id,'unique'+id,name,kind,'file'+id,gid).run();
const user=async(e,id,t,more={})=>mod.nxUser(e,m(id,t,more),ctx,root);
const admin=async(t,more={})=>mod.nxAdmin(root,m('1',t,more).message,ctx,'https://example.test');
const flush=async()=>{while(task.length){await Promise.allSettled(task.splice(0));}};
await file(root,1,'1','alpha.txt');await file(root,2,'2','beta.txt');
await mod.home(root,'1');assert.match(sent.at(-1).data.text,/1 files/);assert.ok(sent.at(-1).data.reply_markup.keyboard.flat().some(x=>x.text==='📤 Smart Upload'&&x.style==='success'));
await user(root,'1','🔎 Find Files');await user(root,'1','alpha');assert.match(sent.at(-1).data.text,/alpha/);assert.doesNotMatch(sent.at(-1).data.text,/beta/);
await user(root,'1','📄 #2 beta');assert.doesNotMatch(sent.at(-1).data.text,/beta/);
await user(root,'1','🔎 Find Files');await user(root,'1','alpha');await user(root,'1','📄 #1 alpha');await user(root,'1','⭐ Toggle Favourite');assert.equal(get('SELECT favorite FROM files WHERE id=1').favorite,1);
await user(root,'1','✏ Rename');await user(root,'1','new_name.txt');assert.equal(get('SELECT name FROM files WHERE id=1').name,'new_name.txt');
const token='a'.repeat(32);exec('INSERT INTO shares(token,file_id,owner,expires) VALUES(?,?,?,unixepoch()+1000)',token,1,'1');await user(root,'1','🔐 Restrict Link');await user(root,'1','2');assert.equal(await mod.nxAllowed(root,'2',token),true);assert.equal(await mod.nxAllowed(root,'3',token),false);
await mod.nxTrashFile(root,'1',get('SELECT * FROM files WHERE id=1'));assert.equal(get('SELECT deleted FROM files WHERE id=1').deleted,1);assert.equal(get('SELECT deleted FROM files WHERE id=2').deleted,0);assert.equal(get('SELECT count(*) n FROM shares').n,0);await mod.nxRestore(root,'2',1);assert.equal(get('SELECT deleted FROM files WHERE id=1').deleted,1);await mod.nxRestore(root,'1',1);assert.equal(get('SELECT deleted FROM files WHERE id=1').deleted,0);
const b={bot_id:'1234',owner:'5',username:'clone_bot',status:'ready',event_id:1};exec("INSERT INTO managed_storage_bots(bot_id,owner,username,status,event_id,updated) VALUES(?,?,?,?,?,unixepoch())",b.bot_id,b.owner,b.username,b.status,b.event_id);let inst=await mod.mbInstance(root,b),clone=await mod.mbEngine(root,b,inst);await file(clone,1,'1','clone-only.txt');await user(clone,'1','🔎 Find Files');await user(clone,'1','clone');assert.match(sent.at(-1).data.text,/clone-only/);assert.doesNotMatch(sent.at(-1).data.text,/new_name/);assert.equal(await mod.nxAdmin(root,m('2','📡 Broadcast').message,ctx,'x'),false);assert.equal(await mod.nxAdmin(clone,m('5','📡 Broadcast').message,ctx,'x'),false);
console.log('PASS native reply keyboard, search, ownership, favourites, rename, restricted link, trash/restore, clone isolation, admin authorization');
const gid='b'.repeat(32);exec("INSERT INTO storage_groups(id,owner,seconds,state,token,expires) VALUES(?,'1',86400,'done',?,unixepoch()+1000)",gid,'c'.repeat(32));await file(root,10,'1','pack-a',gid);await file(root,11,'1','pack-b',gid);
let g=get('SELECT * FROM storage_groups WHERE id=?',gid);await mod.nxBeginDelivery(root,'1',g);await mod.nxTransferCommand(root,'1','⏸ Pause Transfer',ctx);assert.ok(get('SELECT next_at FROM storage_delivery').next_at>2000000000);await mod.nxTransferCommand(root,'1','▶ Resume Transfer',ctx);await flush();assert.equal(get('SELECT count(*) n FROM storage_delivery').n,0);assert.equal(get("SELECT sent FROM nx_transfer WHERE state='complete'").sent,2);
await mod.nxBeginDelivery(root,'1',g);failIds.add('file11');await mod.continueDelivery(root,'1');assert.equal(get("SELECT failed FROM nx_transfer WHERE failed>0").failed,1);failIds.clear();await mod.nxTransferCommand(root,'1','🔄 Retry Failed',ctx);await flush();assert.equal(get("SELECT sent FROM nx_transfer WHERE retry_of IS NOT NULL").sent,1);
await mod.nxBeginDelivery(root,'1',g);await mod.nxTransferCommand(root,'1','✖ Stop Transfer',ctx);assert.equal(get('SELECT count(*) n FROM storage_delivery').n,0);
console.log('PASS transfer pause/resume/cancel, failed-file retry, completion history');
exec("INSERT INTO broadcast_users(bot_id,user_id) VALUES('main','1'),('main','2'),('1234','3')");await mod.nxPin(root,root,'main','1');assert.ok(get("SELECT pin_message FROM broadcast_users WHERE user_id='1'").pin_message);assert.ok(sent.some(x=>x.method==='pinChatMessage'));
await admin('📣 New Announcement');await admin('🛠 Service Notice');await admin('Maintenance notice');await admin('⚡ Send Now');await admin('✅ Confirm Send');await flush();assert.equal(get("SELECT count(*) n FROM nx_recipient WHERE state='sent'").n,3);assert.equal(get("SELECT state FROM nx_announcement").state,'done');
await admin('📣 New Announcement');await admin('📢 Optional Promotion');await admin('Optional update');await admin('⚡ Send Now');await admin('✅ Confirm Send');await flush();assert.equal(get("SELECT count(*) n FROM nx_recipient").n,3);
await user(root,'2','🔔 Promo Notifications');await admin('📣 New Announcement');await admin('📢 Optional Promotion');await admin('Optional update 2');await admin('⚡ Send Now');await admin('✅ Confirm Send');await flush();assert.equal(get("SELECT count(*) n FROM nx_recipient WHERE state='sent'").n,4);
await admin('📣 New Announcement');await admin('🛠 Service Notice');await admin('Scheduled notice');await admin('🕒 Schedule');let date=new Date(Date.now()+3600000).toISOString().replace(/\.\d+Z$/,'Z');await admin(date);await admin('✅ Confirm Send');await flush();assert.equal(get("SELECT count(*) n FROM nx_announcement WHERE state='queued'").n,1);await mod.nxBroadcastPump(root);assert.equal(get("SELECT count(*) n FROM nx_recipient WHERE state='queued'").n,3);
await mod.nxMaintenance(root);assert.equal(get("SELECT status FROM nx_health WHERE bot='1234'").status,'healthy');
console.log('PASS pinned plain link, service broadcast, promotional consent, queue scheduling, clone health');
console.log('All Nexus integration checks passed.');
// Real webhook entry-point integration, with mock Telegram/D1.
const web=mod.default;
const request=async (e,url,u,secret)=>web.fetch(new Request(url,{method:'POST',headers:{'content-type':'application/json','X-Telegram-Bot-Api-Secret-Token':secret},body:JSON.stringify(u)}),e,ctx);
const url='https://example.test/telegram/webhook';
assert.equal((await request(root,url,m('2','/start'),'wrong')).status,403);
assert.equal((await request(root,url,m('1','/start'),root.WEBHOOK_SECRET)).status,200);await flush();assert.ok(sent.some(x=>x.data?.text?.includes('CONTROL CENTER')));
assert.equal((await request(root,url,m('7','/start'),root.WEBHOOK_SECRET)).status,200);await flush();assert.ok(sent.some(x=>x.data?.text?.includes('MY CLOUD'))); // reply and pin may finish in either order
assert.equal((await request(root,url,m('7','📤 Smart Upload'),root.WEBHOOK_SECRET)).status,200);
assert.equal((await request(root,url,m('7','School Notes'),root.WEBHOOK_SECRET)).status,200);
assert.match(sent.at(-1).data.text,/School Notes/);
assert.equal((await request(root,url,m('7','24 Hours'),root.WEBHOOK_SECRET)).status,200);
let uploaded=m('7','',{document:{file_id:'upload7',file_unique_id:'unique7',file_name:'new.txt',file_size:42}});
assert.equal((await request(root,url,uploaded,root.WEBHOOK_SECRET)).status,200);await flush();
assert.equal((await request(root,url,uploaded,root.WEBHOOK_SECRET)).status,200);await flush();
assert.equal(get("SELECT count(*) n FROM files WHERE owner='7'").n,1);
assert.equal((await request(root,url,m('7','⏸ Pause Upload'),root.WEBHOOK_SECRET)).status,200);
assert.equal((await request(root,url,m('7','',{document:{file_id:'unsaved',file_unique_id:'unsaved',file_name:'no.txt',file_size:42}}),root.WEBHOOK_SECRET)).status,200);assert.equal(get("SELECT count(*) n FROM files WHERE owner='7'").n,1);
assert.equal((await request(root,url,m('7','▶ Resume Upload'),root.WEBHOOK_SECRET)).status,200);
assert.equal((await request(root,url,m('7','✅ Done'),root.WEBHOOK_SECRET)).status,200);await flush();assert.equal(get("SELECT state FROM storage_groups WHERE owner='7'").state,'done');
let cloneURL='https://example.test/telegram/managed/1234',secret=await mod.mbSecret(root,'1234');
assert.equal((await request(root,cloneURL,m('8','/start'),secret)).status,200);await flush();
assert.equal((await request(root,cloneURL,m('8','📤 Smart Upload'),secret)).status,200);
assert.equal((await request(root,cloneURL,m('8','Family Photos'),secret)).status,200);
assert.equal((await request(root,cloneURL,m('8','24 Hours'),secret)).status,200);
assert.equal((await request(root,cloneURL,m('8','',{photo:[{file_id:'clone-photo',file_unique_id:'unique-c',file_size:28}]}),secret)).status,200);await flush();
assert.equal((await request(root,cloneURL,m('8','✅ Done'),secret)).status,200);await flush();
assert.equal(get("SELECT count(*) n FROM mb_1234_5_files WHERE owner='8'").n,1);assert.equal(get("SELECT count(*) n FROM files WHERE owner='8'").n,0);assert.equal(get("SELECT count(*) n FROM mb_1234_5_storage_archive_jobs").n,0);
console.log('PASS actual webhook auth, main start/upload/dedup/pause/resume/done, clone start/upload isolation');
const mock=globalThis.fetch;let transfers=0;
globalThis.fetch=async(url,opts)=>{
 if(url.includes('/file/bot999:root/'))return new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'application/octet-stream'}});
 if(opts?.body instanceof FormData){assert.ok(opts.body.get('document') instanceof Blob);assert.equal((await opts.body.get('document').arrayBuffer()).byteLength,3);transfers++;return Response.json({ok:true,result:{message_id:++mid,document:{file_id:'cached-child'}}});}
 return mock(url,opts);
};
await admin('📣 New Announcement');await admin('🛠 Service Notice');await admin('',{document:{file_id:'sample-media',file_unique_id:'media-unique',file_name:'sample.txt',file_size:3},caption:'Test attachment'});await admin('⚡ Send Now');await admin('✅ Confirm Send');await flush();for(let i=0;i<4;i++)await mod.nxBroadcastPump(root);
assert.equal(transfers,1);assert.equal(get("SELECT count(*) n FROM nx_media_cache").n,1);
assert.equal(get("SELECT count(*) n FROM nx_recipient r JOIN nx_announcement j ON j.id=r.job WHERE j.kind='document' AND r.state='sent'").n,get('SELECT count(*) n FROM broadcast_users').n);
console.log('PASS media announcement cross-bot transfer and cached per-bot file ID');
// Privacy copy and animation: show important facts before first upload, not repeatedly at home.
await mod.home(root,'2');assert.match(sent.at(-1).data.text,/YASH CLOUD STORAGE/);assert.doesNotMatch(sent.at(-1).data.text,/end-to-end|NEXUS/i);
await user(root,'2','ℹ️ Storage Info');assert.match(sent.at(-1).data.text,/end-to-end encrypted/);
await user(root,'99','📤 Smart Upload');assert.match(sent.at(-1).data.text,/NAME YOUR COLLECTION/);await user(root,'99','First collection');assert.match(sent.at(-1).data.text,/Authorized channel members/);
await user(root,'7','📤 Smart Upload');await user(root,'7','Next collection');assert.doesNotMatch(sent.at(-1).data.text,/end-to-end encrypted/);
assert.ok(sent.some(x=>x.method==='editMessageText'&&x.data.text?.includes('SMART TRANSFER')));
assert.ok(sent.some(x=>x.method==='editMessageText'&&x.data.text?.includes('ANNOUNCEMENT #')));
assert.ok(!original.includes('YASH NEXUS'));
console.log('PASS branding, concise privacy copy, animated transfer and announcement updates');

const group7=get("SELECT * FROM storage_groups WHERE owner='7' AND state='done'");
assert.equal(get("SELECT title FROM nx_titles WHERE group_id=?",group7.id).title,'School Notes');
await user(root,'7','📋 My Stored Files');let keyboard=sent.at(-1).data.reply_markup.keyboard.flat().map(x=>x.text);
assert.ok(keyboard.includes('📁 School Notes'));assert.ok(!keyboard.some(x=>x.includes('#')));
await user(root,'7','📁 School Notes');await user(root,'7','✏ Rename');await user(root,'7','Exam Preparation');
assert.equal(get("SELECT title FROM nx_titles WHERE group_id=?",group7.id).title,'Exam Preparation');
assert.equal(get("SELECT token FROM storage_groups WHERE id=?",group7.id).token,group7.token);
await user(root,'7','🔎 Find Files');await user(root,'7','Exam Preparation');assert.ok(sent.at(-1).data.reply_markup.keyboard.flat().some(x=>x.text==='📁 Exam Preparation'));
await user(clone,'8','📋 My Stored Files');assert.ok(sent.at(-1).data.reply_markup.keyboard.flat().some(x=>x.text==='📁 Family Photos'));
assert.doesNotMatch(sent.at(-1).data.text,/Exam Preparation/);
await user(root,'2','📁 Exam Preparation');assert.equal(get("SELECT title FROM nx_titles WHERE group_id=?",group7.id).title,'Exam Preparation');
console.log('PASS title-before-expiry, persisted collection name in both bots, named buttons, collection search and rename preserving share link');
// Duplicate collection names use distinct labels and continue to resolve by underlying ID.
const dupId='e'.repeat(32);exec("INSERT INTO storage_groups(id,owner,seconds,state,token,expires) VALUES(?,'7',86400,'done',?,unixepoch()+1000)",dupId,'f'.repeat(32));await file(root,88,'7','duplicate.txt',dupId);exec("INSERT INTO nx_titles(bot,user,group_id,title) VALUES('main','7',?,'Exam Preparation')",dupId);
await user(root,'7','📋 My Stored Files');let labels=sent.at(-1).data.reply_markup.keyboard.flat().map(x=>x.text).filter(x=>x.includes('Exam Preparation'));assert.equal(new Set(labels).size,2);
await user(root,'7',labels[1]);assert.ok(sent.at(-1).data.text.includes('Exam Preparation'));
let oldG='9'.repeat(32);exec("INSERT INTO storage_groups(id,owner,seconds,state) VALUES(?,'66',86400,'active')",oldG);exec("INSERT INTO storage_archive_consent(owner) VALUES('66')");
await mod.home(root,'66');assert.match(sent.at(-1).data.text,/NAME YOUR COLLECTION/);await user(root,'66','Earlier upload');assert.equal(get("SELECT title FROM nx_titles WHERE group_id=?",oldG).title,'Earlier upload');assert.equal(get("SELECT seconds FROM storage_groups WHERE id=?",oldG).seconds,86400);
console.log('PASS duplicate-name selection and existing active session naming');

for(const [env,id] of [[root,'2'],[clone,'8']]){
 await mod.home(env,id);assert.deepEqual(sent.at(-1).data.reply_markup.keyboard.at(-1).map(x=>x.text),['👑 Owner']);
 assert.equal(await user(env,id,'👑 Owner'),true);assert.equal(sent.at(-1).data.text,'@Yash_help_robot');assert.equal(sent.at(-1).data.reply_markup,undefined);
}
await mod.adHome(root,'1');assert.deepEqual(sent.at(-1).data.reply_markup.keyboard.at(-1).map(x=>x.text),['👑 Owner']);
assert.equal(await admin('👑 Owner'),true);assert.equal(sent.at(-1).data.text,'@Yash_help_robot');
console.log('PASS bottom Owner reply keyboard and exact contact response in main, clone and admin menus');
