import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const original=readFileSync('nexus-worker.mjs','utf8');
assert.ok(!original.includes('inline_keyboard'));
writeFileSync('nexus-testable.mjs',original.replace('const wait23=ms=>new Promise(r=>setTimeout(r,ms));','const wait23=async()=>{};')+'\nexport {nxUser,nxAdmin,nxBeginDelivery,continueDelivery,nxTransferCommand,nxBroadcastPump,nxBCDetail,mbScopedDB,mbInstance,mbEngine,nxTrashFile,nxRestore,nxAllowed,mbSecret,nxPin,nxMaintenance,uploadStatus,nxBot,home,adHome,groupDetail,fileDetail,gpPump,gpConfigured,gpAllowed,gpScheduled};');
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

// V4.3: exercise real webhook routes with mocked Telegram and isolated D1.
const call=async(id,t,which='main',more={})=>{
 const res=await request(root,which==='main'?url:cloneURL,m(id,t,more),which==='main'?root.WEBHOOK_SECRET:secret);
 assert.equal(res.status,200,which+' '+t);await flush();
};
const sentTo=(start,id)=>sent.slice(start).filter(x=>String(x.data?.chat_id)===String(id));
const sawMedia=(start,id)=>sentTo(start,id).some(x=>/^(sendDocument|sendMediaGroup|sendPhoto|sendVideo|copyMessage)$/.test(x.method));
const messageTo=(start,id,pattern)=>assert.ok(sentTo(start,id).some(x=>x.method==='sendMessage'&&pattern.test(x.data.text||'')),String(pattern)+' for '+id+' after '+JSON.stringify(sentTo(start,id).map(x=>x.data.text).filter(Boolean)));
const redeemTest=async(id,t,expected,which='main')=>{let start=sent.length;await call(id,t,which);assert.equal(sawMedia(start,id),expected,'redeem '+which+' '+t);if(!expected)messageTo(start,id,/SHARE UNAVAILABLE|expired|revoked|restricted|PRIVATE LINK|TRY AGAIN LATER/i);};
let alias=get("SELECT * FROM nx_share_alias WHERE bot='main' AND kind='g' AND token=?",group7.token);
assert.match(alias.slug,/^[A-Za-z0-9_-]{16}$/);assert.match(alias.code,/^[1-9][0-9]{5}$/);assert.ok(alias.code_expires<=group7.expires&&alias.code_expires<=Date.now()/1000+86400);
await redeemTest('101','/start k_'+alias.slug,true);
await call('102','🔢 Download by Code');assert.match(sent.at(-1).data.text,/six-digit/);
await redeemTest('102',alias.code,true);
await redeemTest('103','/start g_'+group7.token,true); // canonical pre-upgrade link still works.
await mod.groupDetail(root,'7',get('SELECT * FROM storage_groups WHERE id=?',group7.id));await call('7','🔗 Sharing Tools');assert.ok(sent.at(-1).data.text.includes(alias.slug));
await call('7','♻ Regenerate Code');
let newAlias=get("SELECT * FROM nx_share_alias WHERE bot='main' AND kind='g' AND token=?",group7.token);assert.equal(newAlias.slug,alias.slug);assert.notEqual(newAlias.code,alias.code);assert.equal(get("SELECT count(*) n FROM nx_used_codes WHERE bot='main' AND code=?",alias.code).n,1);
await redeemTest('104',alias.code,false);await redeemTest('105','/code '+newAlias.code,true);
await call('7','🔐 Restrict Link');await call('7','123456');assert.equal(get('SELECT recipient FROM nx_policy WHERE bot=? AND token=?','main',group7.token).recipient,'123456'); // six-digit recipient remains a recipient.
await redeemTest('106','/start k_'+alias.slug,false);await redeemTest('107',newAlias.code,false);await redeemTest('123456',newAlias.code,true);
await call('7','🌐 Public Link');await redeemTest('108',newAlias.code,true);
exec("UPDATE nx_share_alias SET code_expires=0 WHERE bot='main' AND token=?",group7.token);
await redeemTest('109',newAlias.code,false);await redeemTest('110','/start k_'+alias.slug,true);await call('7','♻ Regenerate Code');
newAlias=get("SELECT * FROM nx_share_alias WHERE bot='main' AND token=?",group7.token);assert.ok(newAlias.code_expires>Date.now()/1000);
const originalExpiry=get('SELECT expires FROM storage_groups WHERE id=?',group7.id).expires;
exec('UPDATE storage_groups SET expires=0 WHERE id=?',group7.id);await redeemTest('111','/start k_'+alias.slug,false);await redeemTest('112',newAlias.code,false);exec('UPDATE storage_groups SET expires=? WHERE id=?',originalExpiry,group7.id);
for(let i=0;i<5;i++)await redeemTest('113','000000',false);
let start=sent.length;await call('113',newAlias.code);assert.ok(!sawMedia(start,'113'));messageTo(start,'113',/TRY AGAIN LATER/);
const preserved=get("SELECT count(*) n FROM files WHERE owner='7' AND deleted=0").n;await call('7','🔒 Revoke Link');assert.equal(get('SELECT token FROM storage_groups WHERE id=?',group7.id).token,null);await redeemTest('114',newAlias.code,false);await redeemTest('115','/start k_'+alias.slug,false);assert.equal(get("SELECT count(*) n FROM files WHERE owner='7' AND deleted=0").n,preserved);
console.log('PASS main code entry, direct code, short link, old link, regeneration, expiration, recipient restrictions, rate protection and revocation');

// Clone same functionality, scoped to the generating bot only.
const cg=await clone.DB.prepare("SELECT * FROM storage_groups WHERE owner='8' AND state='done'").first();
const ca=get("SELECT * FROM nx_share_alias WHERE bot='1234' AND token=?",cg.token);assert.ok(ca?.code);await redeemTest('201',ca.code,true,'1234');await redeemTest('202','/start k_'+ca.slug,true,'1234');await redeemTest('203','/start k_'+ca.slug,false,'main');
await mod.groupDetail(clone,'8',cg);await call('8','🔗 Sharing Tools','1234');await call('8','♻ Regenerate Code','1234');
const ca2=get("SELECT * FROM nx_share_alias WHERE bot='1234' AND token=?",cg.token);assert.equal(ca2.slug,ca.slug);assert.notEqual(ca2.code,ca.code);await redeemTest('204',ca.code,false,'1234');await redeemTest('205',ca2.code,true,'1234');
await call('8','🔒 Revoke Link','1234');await redeemTest('206',ca2.code,false,'1234');
console.log('PASS clone short links, codes, regeneration, revocation and cross-bot isolation');

// Single-file sharing, old links, expiry renewals and deletion cannot leak a file.
await mod.fileDetail(root,'2',get('SELECT * FROM files WHERE id=2'));await call('2','🔄 New Link');await call('2','24 Hours');
let ss=get("SELECT * FROM shares WHERE owner='2' AND file_id=2"),sa=get("SELECT * FROM nx_share_alias WHERE bot='main' AND kind='s' AND token=?",ss.token);
assert.ok(sa);await redeemTest('301',sa.code,true);await redeemTest('302','/start k_'+sa.slug,true);await redeemTest('303','/start s_'+ss.token,true);
await call('2','🔄 New Link');await call('2','7 Days');let ss2=get("SELECT * FROM shares WHERE owner='2' AND file_id=2"),sa2=get("SELECT * FROM nx_share_alias WHERE bot='main' AND token=?",ss2.token);
assert.notEqual(ss2.token,ss.token);await redeemTest('304',sa.code,false);await redeemTest('305','/start k_'+sa.slug,false);await redeemTest('306',sa2.code,true);await call('2','🗑️ Delete');await call('2','✅ Confirm Delete');await redeemTest('307',sa2.code,false);
assert.equal(get('SELECT deleted FROM files WHERE id=2').deleted,1);await mod.nxRestore(root,'2',2);await redeemTest('308','/start k_'+sa2.slug,false);
console.log('PASS single-file link generation, short/code/legacy retrieval, renewal, deletion and safe restoration');

// Numeric collection names and searches stay independent of code redemption.
await call('401','📤 Smart Upload');await call('401','123456');assert.equal(get("SELECT data FROM nx_sessions WHERE bot='main' AND user='401'").data,'123456');
await call('401','24 Hours');assert.ok(get("SELECT id FROM storage_groups WHERE owner='401' AND state='active'"));
await call('401','✅ Finish & Keep');await call('402','🔎 Find Files');await call('402','123456');assert.match(sent.at(-1).data.text,/SEARCH RESULTS/);
console.log('PASS numeric input contexts are preserved');

// Smoke all top-level reply keyboard actions through the actual routing, with no live Telegram traffic.
const homeButtons={'📤 Smart Upload':/NAME YOUR COLLECTION/,'📁 My Vault':/MY VAULT/,'⚡ Transfers':/TRANSFER/,'🔎 Find Files':/FIND FILES/,'🔗 My Links':/ACTIVE LINKS/,'⚙ Settings':/SETTINGS/,'🤖 Create Your Bot':/CREATE YOUR BOT/,'🔢 Download by Code':/DOWNLOAD BY CODE/,'👑 Owner':/@Yash_help_robot/};
let viewers=['501','502'],branches=['main','1234'];
let buttonCount=0;
for(let i=0;i<branches.length;i++){
 let who=viewers[i],env=i?clone:root;await mod.home(env,who);
 let kb=sent.at(-1).data.reply_markup.keyboard.flat().map(x=>x.text);
 for(let [button,pattern] of Object.entries(homeButtons)){assert.ok(kb.includes(button));await mod.home(env,who);let start=sent.length;await call(who,button,branches[i]);messageTo(start,who,pattern);buttonCount++;}
}
let adminButtons={'🤖 Bot Network':/CLONE|BOT NETWORK/i,'📡 Broadcast':/BROADCAST CENTER/,'⚡ Transfer Engine':/TRANSFER ENGINE/,'📊 Analytics':/CONTROL CENTER/,'💾 Data Recovery':/DATA RECOVERY/,'🩺 System Health':/SYSTEM HEALTH/,'🛡 Security':/SECURITY/,'⚙ Configuration':/CONFIGURATION/,'📁 Original Storage':/MY CLOUD/,'🛠 Maintenance':/CONTROL CENTER/,'👑 Owner':/@Yash_help_robot/};
for(let [button,pattern] of Object.entries(adminButtons)){await mod.adHome(root,'1');assert.ok(sent.at(-1).data.reply_markup.keyboard.flat().some(x=>x.text===button));let start=sent.length;await call('1',button);messageTo(start,'1',pattern);buttonCount++;}
await call('1','🛠 Maintenance'); // restore fixture's maintenance setting after smoke test.
for(let [button,pattern] of Object.entries({'📋 My Stored Files':/MY COLLECTIONS/,'⭐ Favourites':/FAVOURITES/,'🗑 Recycle Bin':/RECYCLE BIN/,'🕒 Activity':/RECENT FILES/,'📊 My Statistics':/MY STATISTICS/,'ℹ️ Storage Info':/STORAGE INFO/,'🔔 Promo Notifications':/SETTINGS/,'🕒 Transfer History':/TRANSFER HISTORY/})){
 let start=sent.length;await call('501',button);messageTo(start,'501',pattern);buttonCount++;
}
console.log('PASS '+buttonCount+' main/clone/admin/settings/vault reply-keyboard routes, plus tested upload, transfer, sharing, rename, archive, broadcast and ownership workflows');

// Remaining management and collection action buttons, including mocked admin changes.
let start2=sent.length;await call('5','🤖 My Storage Bots');messageTo(start2,'5',/@clone_bot/);
start2=sent.length;await call('1','👑 All Users Storage');messageTo(start2,'1',/ALL USERS STORAGE/);
start2=sent.length;await call('1','🤖 Bot Network');messageTo(start2,'1',/MANAGE CLONES/);
await call('1','🔧 @clone_bot');assert.match(sent.at(-1).data.text,/@clone_bot/);
await call('1','⏸ Pause Clone');assert.equal(get("SELECT paused FROM managed_admin_flags WHERE bot_id='1234'").paused,1);
start2=sent.length;await call('207','/start','1234');messageTo(start2,'207',/paused/);
await call('1','▶️ Resume Clone');assert.equal(get("SELECT paused FROM managed_admin_flags WHERE bot_id='1234'").paused,0);
start2=sent.length;await call('1','🔍 Check Clone');messageTo(start2,'1',/Telegram API reachable/);
await call('1','🔄 Repair Webhook');assert.ok(sent.some(x=>x.method==='setWebhook'&&x.url.includes('1234:child')));
await call('1','⚙ Configuration');await call('1','➕ Bot Creation');
start2=sent.length;await call('502','🤖 Create Your Bot','1234');messageTo(start2,'502',/creation is paused/);
await call('1','➕ Bot Creation');await call('1','🏷 Apply Admin Name');assert.ok(sent.some(x=>x.method==='setMyName'));
await call('1','📡 Broadcast');await call('1','📣 New Announcement');await call('1','✖ Discard Draft');assert.equal(get('SELECT count(*) n FROM nx_draft').n,0);
await call('1','📋 Announcement History');let scheduled=get("SELECT id FROM nx_announcement WHERE state='queued' LIMIT 1");await call('1','📣 #'+scheduled.id);await call('1','✖ Cancel Announcement');assert.equal(get('SELECT state FROM nx_announcement WHERE id=?',scheduled.id).state,'cancelled');
await call('1','📡 Broadcast Menu');assert.match(sent.at(-1).data.text,/BROADCAST CENTER/);
console.log('PASS managed-bot list, admin reporting, clone pause/resume/check/repair, creation control, brand name, broadcast history/cancel/discard');

// Existing collection actions after adding sharing tools.
await mod.groupDetail(root,'7',get('SELECT * FROM storage_groups WHERE id=?',group7.id));await call('7','🔄 New Link');await call('7','7 Days');
let renewed=get("SELECT * FROM storage_groups WHERE id=?",group7.id);assert.ok(renewed.token);assert.notEqual(renewed.token,group7.token);
await call('7','➕ Add & Back Up');await call('7','','main',{document:{file_id:'append-test',file_unique_id:'append-test',file_name:'appended.txt',file_size:42}});
await call('7','🔄 Refresh Count');await call('7','✅ Done');assert.ok(get("SELECT id FROM files WHERE owner='7' AND batch_id=? AND name='appended.txt'",group7.id));
await mod.groupDetail(root,'7',renewed);await call('7','📋 View Files');let member=sent.at(-1).data.reply_markup.keyboard.flat().find(x=>x.text.includes('appended.txt'));assert.ok(member);await call('7',member.text);
start2=sent.length;await call('7','⬇️ Download');assert.ok(sawMedia(start2,'7'));
await call('7','🗑️ Remove File');await call('7','✅ Confirm Delete');assert.equal(get("SELECT deleted FROM files WHERE owner='7' AND name='appended.txt'").deleted,1);
await mod.groupDetail(root,'7',renewed);start2=sent.length;await call('7','⬇️ Download All');assert.ok(sawMedia(start2,'7'));
await mod.groupDetail(root,'7',renewed);await call('7','🗑️ Delete');await call('7','✅ Confirm Delete');assert.equal(get('SELECT state FROM storage_groups WHERE id=?',group7.id).state,'deleted');
await call('7','🗑 Recycle Bin');assert.ok(sent.at(-1).data.reply_markup.keyboard.flat().some(x=>x.text.startsWith('♻️ ')));
console.log('PASS collection link renewal, append, refresh, done, member view/download/remove, full download, collection deletion/trash');

// V4.4: OAuth state, encrypted token, explicit personal export, same-bot delivery.
// All provider and Telegram calls below are mocked. No actual Google account is accessed.
const origin=new URL(url).origin;
Object.assign(root,{GOOGLE_PHOTOS_MODE:'owner',GOOGLE_PHOTOS_CLIENT_ID:'test-client.apps.googleusercontent.com',GOOGLE_PHOTOS_CLIENT_SECRET:'mock-client-secret',GOOGLE_PHOTOS_KEY:'ab'.repeat(32),GOOGLE_PHOTOS_ORIGIN:origin});
assert.ok(mod.gpConfigured(root));assert.equal(mod.gpAllowed(root,'701'),false);assert.equal(mod.gpAllowed(root,'1'),true);
await mod.home(root,'701');assert.ok(!sent.at(-1).data.reply_markup.keyboard.flat().some(x=>x.text==='📸 Import Google Photos'));
await call('701','📸 Import Google Photos');assert.match(sent.at(-1).data.text,/not enabled/);
root.GOOGLE_PHOTOS_MODE='public';
let picked=false,pickerCalls=0,tokenCalls=0,deletedSessions=0,providerFetched=[],uploadedGoogle=[];
const oldFetch=globalThis.fetch;
globalThis.fetch=async (uri,options={})=>{
 const u=new URL(uri);
 if(u.hostname==='oauth2.googleapis.com'){
  tokenCalls++;assert.equal(options.body.get('code_verifier').length,43);assert.equal(options.body.get('redirect_uri'),origin+'/google-photos/callback');assert.equal(options.body.get('grant_type'),'authorization_code');
  return Response.json({access_token:'google-mock-access-secret',scope:'https://www.googleapis.com/auth/photospicker.mediaitems.readonly',expires_in:3600});
 }
 if(u.hostname==='photospicker.googleapis.com'){
  assert.equal(options.headers.authorization,'Bearer google-mock-access-secret');
  if(u.pathname==='/v1/sessions'&&options.method==='POST'){pickerCalls++;assert.equal(JSON.parse(options.body).pickingConfig.maxItemCount,'50');return Response.json({id:'session-'+pickerCalls,pickerUri:'https://photos.google.com/picker/mock-'+pickerCalls,expireTime:new Date(Date.now()+7200000).toISOString(),pollingConfig:{pollInterval:'10s',timeoutIn:'3600s'}});}
  if(u.pathname.startsWith('/v1/sessions/')&&options.method==='DELETE'){deletedSessions++;return Response.json({});}
  if(u.pathname.startsWith('/v1/sessions/'))return Response.json({mediaItemsSet:picked,pollingConfig:{pollInterval:'10s',timeoutIn:'3600s'}});
  const photo=(id,base,name,type='PHOTO',mime='image/jpeg',processingStatus='READY')=>({id,type,mediaFile:{baseUrl:base,filename:name,mimeType:mime,mediaFileMetadata:{videoMetadata:{processingStatus}}}});
  if(u.pathname==='/v1/mediaItems'){
   if(u.searchParams.get('sessionId')==='session-2')return Response.json({mediaItems:[photo('clone','https://lh3.googleusercontent.com/p/clone','clone-photo.jpg')]});
   if(!u.searchParams.get('pageToken'))return Response.json({mediaItems:[photo('one','https://lh3.googleusercontent.com/p/one','personal-photo.jpg'),photo('video','https://lh3.googleusercontent.com/p/video','personal-video.mp4','VIDEO','video/mp4')],nextPageToken:'page-two'});
   return Response.json({mediaItems:[photo('large','https://lh3.googleusercontent.com/p/large','large.mp4','VIDEO','video/mp4'),photo('not-ready','https://lh3.googleusercontent.com/p/notready','processing.mp4','VIDEO','video/mp4','PROCESSING'),photo('unsafe','https://example.invalid/secret','bad.jpg')]});
  }
  throw Error('Unexpected Google API call');
 }
 if(u.hostname.endsWith('.googleusercontent.com')){
  providerFetched.push(u.pathname);assert.equal(options.headers.authorization,'Bearer google-mock-access-secret');assert.equal(options.redirect,'error');
  if(u.pathname.endsWith('/large=dv'))return new Response(new Uint8Array([1]),{headers:{'content-type':'video/mp4','content-length':String(21*1024*1024)}});
  return new Response(new Uint8Array([1,2,3,4]),{headers:{'content-type':u.pathname.endsWith('=dv')?'video/mp4':'image/jpeg','content-length':'4'}});
 }
 if(u.hostname==='api.telegram.org'&&options.body instanceof FormData&&options.body.get('disable_content_type_detection')==='true'){
  const d=options.body.get('document');assert.ok(d instanceof Blob);assert.equal(d.size,4);const chat_id=options.body.get('chat_id');
  uploadedGoogle.push({chat_id,bot:u.pathname.split('/')[1],name:d.name});return Response.json({ok:true,result:{message_id:++mid,document:{file_id:'google-file-'+mid,file_unique_id:'google-unique-'+mid,file_size:d.size}}});
 }
 return oldFetch(uri,options);
};
const gpWeb=(path,opts={})=>web.fetch(new Request(path.startsWith('https:')?path:origin+path,opts),root,ctx);
const gpGetJob=id=>get("SELECT * FROM nx_gp_jobs WHERE user=? ORDER BY created DESC,rowid DESC LIMIT 1",id);
const gpConnect=async(id,which='main',extra=false)=>{
 const start=sent.length;await call(id,'📸 Import Google Photos',which);
 const msg=sentTo(start,id).find(x=>x.method==='sendMessage'&&x.data.text.includes('/google-photos/connect?k='));
 assert.ok(msg);let connect=msg.data.text.match(/https:\/\/[^"<]+\/google-photos\/connect\?k=[A-Za-z0-9_-]+/)[0];
 let job=gpGetJob(id);assert.equal(job.state,'new');assert.ok(!connect.includes(job.ticket_hash));
 let landing=await gpWeb(connect);assert.equal(landing.status,200);assert.match(await landing.text(),/Continue with Google/);
 const ticket=new URL(connect).searchParams.get('k');
 const post=consent=>({method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({k:ticket,name:'My Google export',seconds:'86400',consent})});
 if(extra){
  assert.equal((await gpWeb('/google-photos/connect',{...post('yes'),headers:{...post('yes').headers,origin:'https://example.invalid'}})).status,403);
  assert.equal((await gpWeb('/google-photos/connect',post('no'))).status,400);
 }
 let login=await gpWeb('/google-photos/connect',post('yes'));assert.equal(login.status,303);
 const oauth=new URL(login.headers.get('location')),cookie=login.headers.get('set-cookie').split(';')[0],state=oauth.searchParams.get('state');
 assert.equal(oauth.hostname,'accounts.google.com');assert.equal(oauth.searchParams.get('scope'),'https://www.googleapis.com/auth/photospicker.mediaitems.readonly');assert.equal(oauth.searchParams.get('code_challenge_method'),'S256');assert.equal(oauth.searchParams.get('access_type'),'online');assert.match(login.headers.get('set-cookie'),/HttpOnly; SameSite=Lax/);
 if(extra){
  assert.equal((await gpWeb(connect)).status,410);assert.equal((await gpWeb('/google-photos/connect',post('yes'))).status,410);
  assert.equal((await gpWeb('/google-photos/callback?code=mock&state='+state)).status,403);
  assert.equal((await gpWeb('/google-photos/callback?code=mock&state='+'x'.repeat(43),{headers:{Cookie:cookie}})).status,403);
 }
 let cb=await gpWeb('/google-photos/callback?code=mock&state='+state,{headers:{Cookie:cookie}});assert.equal(cb.status,200);assert.match(await cb.text(),/Open Google Photos Picker/);
 assert.equal((await gpWeb('/google-photos/callback?code=mock&state='+state,{headers:{Cookie:cookie}})).status,403);
 job=gpGetJob(id);assert.equal(job.state,'picking');assert.ok(job.access&&!job.access.includes('google-mock-access-secret'));assert.equal(job.verifier,null);assert.equal(job.ticket_hash,null);assert.equal(job.browser_hash,null);assert.equal(job.state_hash,null);
 return job;
};
const gpTick=async(id)=>{let j=gpGetJob(id);exec('UPDATE nx_gp_jobs SET next_at=0 WHERE id=?',j.id);await mod.gpPump(root);return gpGetJob(id);};
let gj=await gpConnect('701','main',true);assert.equal(tokenCalls,1);
await call('701','📥 Google Photos Status');assert.match(sent.at(-1).data.text,/Waiting for your Google Photos selection/);
assert.equal((await gpTick('701')).state,'picking');picked=true;assert.equal((await gpTick('701')).state,'listing');
assert.equal((await gpTick('701')).state,'listing');assert.equal((await gpTick('701')).state,'importing');
gj=await gpTick('701');assert.equal(gj.saved,2);assert.equal(gj.state,'importing');
gj=await gpTick('701');gj=await gpTick('701');assert.equal(gj.state,'complete');assert.equal(gj.saved,2);assert.equal(gj.skipped,3);assert.equal(gj.access,null);assert.equal(gj.queue,null);assert.equal(gj.picker_id,null);assert.ok(deletedSessions>=1);assert.ok(providerFetched.includes('/p/one=d'));assert.ok(providerFetched.includes('/p/video=dv'));assert.ok(!providerFetched.some(x=>x.includes('notready')));
const gg=get("SELECT * FROM storage_groups WHERE id=?",gj.group_id);assert.equal(gg.state,'done');assert.equal(gg.owner,'701');assert.equal(await mod.nxAllowed(root,'701',gg.token),true);assert.equal(await mod.nxAllowed(root,'702',gg.token),false);
assert.equal(get("SELECT count(*) n FROM files WHERE batch_id=? AND note='google-photos-import'",gg.id).n,2);
assert.equal(get("SELECT count(*) n FROM storage_archive_jobs j JOIN files f ON j.file_id=f.id WHERE f.batch_id=?",gg.id).n,0);
const ga=get("SELECT * FROM nx_share_alias WHERE token=? AND bot='main'",gg.token);assert.ok(ga?.code);await redeemTest('702',ga.code,false);await redeemTest('701',ga.code,true);
let startGP=sent.length;await call('1','👑 All Users Storage');assert.ok(!sentTo(startGP,'1').some(x=>(x.data.text||'').includes('personal-photo.jpg')));
let gf=get("SELECT * FROM files WHERE batch_id=? ORDER BY id LIMIT 1",gg.id);await mod.nxTrashFile(root,'701',gf);await mod.nxRestore(root,'701',gf.id);assert.equal(get('SELECT count(*) n FROM storage_archive_jobs WHERE file_id=?',gf.id).n,0);
console.log('PASS Google OAuth one-time ticket, CSRF, PKCE, browser binding, replay, encrypted token, selection polling, paging, bounded download, photo/video delivery, private link, no owner archive, token cleanup and restoration privacy');
let cj=await gpConnect('703','1234');assert.equal(cj.bot,'1234');assert.equal((await gpTick('703')).state,'listing');assert.equal((await gpTick('703')).state,'importing');cj=await gpTick('703');assert.equal(cj.state,'complete');assert.equal(cj.saved,1);assert.ok(uploadedGoogle.some(x=>x.bot.includes('1234:child')&&x.chat_id==='703'));
const cgg=await clone.DB.prepare("SELECT * FROM storage_groups WHERE id=?").bind(cj.group_id).first();assert.equal(cgg.state,'done');assert.equal(get("SELECT count(*) n FROM storage_groups WHERE id=?",cj.group_id).n,0);assert.equal(get("SELECT recipient FROM nx_policy WHERE bot='1234' AND token=?",cgg.token).recipient,'703');
await call('704','📸 Import Google Photos');await call('704','✖ Cancel Google Import');assert.equal(gpGetJob('704').state,'cancelled');assert.equal(gpGetJob('704').ticket_hash,null);
await call('705','📸 Import Google Photos');exec("UPDATE nx_gp_jobs SET expires=0 WHERE user='705'");await mod.gpPump(root);assert.equal(gpGetJob('705').state,'failed');assert.equal(gpGetJob('705').ticket_hash,null);
console.log('PASS managed clone import isolation, cancellation and expiration cleanup');
// Explicitly deleted Google data is purged after the trash grace period; restored files are not removed.
const other=get("SELECT * FROM files WHERE owner='701' AND note='google-photos-import' AND batch_id=?",gg.id);
await mod.nxTrashFile(root,'701',other);assert.equal(get("SELECT count(*) n FROM nx_gp_erase WHERE bot='main' AND user='701' AND file_id=?",other.id).n,1);
exec('UPDATE nx_gp_erase SET due=0 WHERE file_id=?',other.id);await mod.gpScheduled(root);assert.equal(get('SELECT * FROM files WHERE id=?',other.id),undefined);assert.ok(get('SELECT * FROM files WHERE id=?',gf.id));
root.GOOGLE_PHOTOS_MODE='off';assert.equal(mod.gpConfigured(root),false);assert.equal((await gpWeb('/google-photos/connect')).status,503);assert.equal((await gpWeb('/google-photos/privacy')).status,200);
console.log('PASS seven-day Google deletion purge, restore protection and disabled-by-default setup');
