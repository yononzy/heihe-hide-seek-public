const MAX_PLAYERS = 4;
const DEFAULT_SECONDS = 120;
const SEEKER_SPAWN = { x: 682, y: 382 };
const HIDER_SPAWNS = [{ x: 68, y: 604 }, { x: 702, y: 624 }, { x: 1132, y: 594 }];
const buildings = [
  { id:'main', x:132,y:98,w:246,h:128, doors:[{x:246,y:215},{x:270,y:98}], partitions:[{x:190,y:118,w:22,h:76},{x:302,y:126,w:18,h:74}] },
  { id:'library', x:462,y:82,w:264,h:148, doors:[{x:584,y:222},{x:610,y:82}], partitions:[{x:520,y:118,w:24,h:88},{x:641,y:104,w:24,h:92}] },
  { id:'lab', x:820,y:105,w:230,h:126, doors:[{x:917,y:227},{x:958,y:105}], partitions:[{x:870,y:128,w:22,h:72},{x:972,y:122,w:18,h:82}] },
  { id:'gym', x:102,y:390,w:250,h:148, doors:[{x:216,y:390},{x:268,y:538}], partitions:[{x:166,y:418,w:80,h:18},{x:270,y:468,w:18,h:52}] },
  { id:'canteen', x:426,y:405,w:250,h:126, doors:[{x:532,y:405},{x:596,y:531}], partitions:[{x:462,y:442,w:90,h:18},{x:598,y:426,w:18,h:70}] },
  { id:'dorm', x:752,y:370,w:298,h:178, doors:[{x:892,y:370},{x:926,y:548}], partitions:[{x:800,y:400,w:18,h:108},{x:930,y:418,w:100,h:18},{x:862,y:480,w:18,h:54}] },
  { id:'activity', x:462,y:270,w:186,h:86, doors:[{x:528,y:270},{x:576,y:356}], partitions:[{x:500,y:292,w:70,h:14}] }
];

const cleanRoom = v => String(v || 'HEIHE1').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8) || 'HEIHE1';
const cleanName = v => String(v || '').trim().replace(/[<>|;,]/g,'').slice(0,12) || '玩家';
const newId = () => crypto.randomUUID().replace(/-/g,'').slice(0,10);
const clamp = (n,a,b) => Math.max(a, Math.min(b,n));
const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const inside = (p,r) => p.x >= r.x && p.x <= r.x+r.w && p.y >= r.y && p.y <= r.y+r.h;
const nearDoor = (p,b) => b.doors.some(d => Math.hypot(p.x-d.x,p.y-d.y)<34);
const buildingAt = p => buildings.find(b => inside(p,b)) || null;
function orient(a,b,c){const v=(b.y-a.y)*(c.x-b.x)-(b.x-a.x)*(c.y-b.y);return Math.abs(v)<.0001?0:v>0?1:2;}
function onSeg(a,b,c){return b.x<=Math.max(a.x,c.x)+.001&&b.x>=Math.min(a.x,c.x)-.001&&b.y<=Math.max(a.y,c.y)+.001&&b.y>=Math.min(a.y,c.y)-.001;}
function cross(a,b,c,d){const o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b);return o1!==o2&&o3!==o4||(o1===0&&onSeg(a,c,b))||(o2===0&&onSeg(a,d,b))||(o3===0&&onSeg(c,a,d))||(o4===0&&onSeg(c,b,d));}
function hits(a,b,r){if(inside(a,r)||inside(b,r))return true;const tl={x:r.x,y:r.y},tr={x:r.x+r.w,y:r.y},br={x:r.x+r.w,y:r.y+r.h},bl={x:r.x,y:r.y+r.h};return cross(a,b,tl,tr)||cross(a,b,tr,br)||cross(a,b,br,bl)||cross(a,b,bl,tl);}
function lineClear(a,b){const ba=buildingAt(a),bb=buildingAt(b);if(ba&&bb&&ba.id===bb.id)return !ba.partitions.some(r=>hits(a,b,r));if(ba||bb)return false;return !buildings.some(r=>hits(a,b,r));}
function canOccupy(from,to){if(to.x<34||to.x>1166||to.y<34||to.y>666)return false;for(const b of buildings){const was=inside(from,b),now=inside(to,b);if(now&&!was&&!nearDoor(to,b))return false;if(was&&!now&&!nearDoor(from,b))return false;if((was||now)&&b.partitions.some(r=>hits(from,to,r)))return false;}return true;}
function fresh(code){return {code,ownerId:null,phase:'lobby',startedAt:null,duration:DEFAULT_SECONDS,winner:null,players:[],events:[{seq:1,text:'房间已创建，等待玩家加入',tone:'info',at:Date.now()}],seq:1};}
function event(room,text,tone='info'){room.seq++;room.events.push({seq:room.seq,text,tone,at:Date.now()});if(room.events.length>30)room.events.shift();}
function pub(p){return {id:p.id,name:p.name,role:p.role,x:p.x,y:p.y,heading:p.heading,moving:p.moving,caught:p.caught,joinedAt:p.joinedAt,lastSeen:p.lastSeen};}
function finish(room){if(room.phase!=='running')return;if(room.players.length>=2&&!room.players.some(p=>p.role==='hider'&&!p.caught)){room.phase='ended';room.winner='seeker';event(room,'所有躲藏者都被发现了','good');return;}if(room.startedAt&&Date.now()-room.startedAt>=room.duration*1000){room.phase='ended';room.winner='hider';event(room,'时间到，躲藏者守住了校园','good');}}
function catchPlayer(room,seeker){if(room.phase!=='running'||seeker.role!=='seeker')return;for(const target of room.players)if(target.role==='hider'&&!target.caught&&dist(seeker,target)<52&&lineClear(seeker,target)){target.caught=true;target.moving=false;event(room,`${target.name} 被 ${seeker.name} 找到了`,'warn');}finish(room);}
function publicRoom(room){finish(room);const left=room.phase==='running'&&room.startedAt?Math.max(0,room.duration-Math.floor((Date.now()-room.startedAt)/1000)):room.phase==='lobby'?room.duration:0;return {code:room.code,ownerId:room.ownerId,phase:room.phase,winner:room.winner,left,maxPlayers:MAX_PLAYERS,duration:room.duration,serverNow:Date.now(),players:room.players.map(pub),events:room.events};}
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json;charset=UTF-8','cache-control':'no-store','access-control-allow-origin':'*','access-control-allow-headers':'content-type'}});}
function body(request){return request.json().catch(()=>({}));}

export default { async fetch(request,env){
  const url=new URL(request.url);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type'}});
  if(request.method==='GET'&&url.pathname==='/health')return json({ok:true,service:'heihe-hide-seek',backend:'cloudflare-durable-objects'});
  const code=cleanRoom(url.searchParams.get('room'));
  const stub=env.ROOMS.get(env.ROOMS.idFromName(code));
  return stub.fetch(new Request(url.toString(),request));
}};

export class Room {
  constructor(state){this.state=state;}
  async load(){return (await this.state.storage.get('room')) || fresh('HEIHE1');}
  async save(room){await this.state.storage.put('room',room);return json(publicRoom(room));}
  async fetch(request){
    const url=new URL(request.url), room=await this.load(), code=cleanRoom(url.searchParams.get('room'));
    room.code=code;
    if(request.method==='GET'&&url.pathname==='/api/state')return json(publicRoom(room));
    if(request.method!=='POST')return json({error:'not found'},404);
    const data=await body(request);
    if(url.pathname==='/api/join'){
      const clientId=String(data.clientId||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,64);
      if(clientId){const existing=room.players.find(x=>x.clientId===clientId);if(existing){existing.name=cleanName(data.name)||existing.name;existing.lastSeen=Date.now();existing.moving=false;await this.state.storage.put('room',room);return json({code,ownerId:room.ownerId,me:pub(existing),room:publicRoom(room),resumed:true});}const name=cleanName(data.name),legacy=room.players.filter(x=>!x.clientId&&x.name===name);if(legacy.length===1){legacy[0].clientId=clientId;legacy[0].lastSeen=Date.now();legacy[0].moving=false;await this.state.storage.put('room',room);return json({code,ownerId:room.ownerId,me:pub(legacy[0]),room:publicRoom(room),resumed:true});}}
      if(room.players.length>=MAX_PLAYERS)return json({error:'房间已满（最多4人）'},409);
      const n=room.players.length, role=n===0?'seeker':'hider';
      const spawn=role==='seeker'?SEEKER_SPAWN:HIDER_SPAWNS[Math.max(0,Math.min(HIDER_SPAWNS.length-1,n-1))];
      const p={id:newId(),clientId,name:cleanName(data.name),role,x:spawn.x,y:spawn.y,heading:0,moving:false,caught:false,joinedAt:Date.now(),lastSeen:Date.now()};
      room.players.push(p);if(!room.ownerId)room.ownerId=p.id;room.duration=clamp(Number(data.duration)||room.duration,30,600);event(room,`${p.name} 加入了房间`);await this.state.storage.put('room',room);return json({code,ownerId:room.ownerId,me:pub(p),room:publicRoom(room),resumed:false});
    }
    if(url.pathname==='/api/leave'){
      const clientId=String(data.clientId||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,64);
      const player=room.players.find(x=>x.id===data.id||(clientId&&x.clientId===clientId));
      if(!player)return json({ok:true});
      room.players=room.players.filter(x=>x.id!==player.id);if(room.ownerId===player.id)room.ownerId=room.players[0]?.id||null;if(!room.players.length)await this.state.storage.delete('room');else await this.state.storage.put('room',room);return json({ok:true});
    }
    const p=room.players.find(x=>x.id===data.id);if(!p)return json({error:'玩家不在房间中'},404);p.lastSeen=Date.now();
    if(url.pathname==='/api/role'){
      if(room.phase!=='lobby')return json({error:'游戏开始后不能更改身份'},409);
      const role=data.role==='seeker'||Number(data.role)===1?'seeker':data.role==='hider'||Number(data.role)===2?'hider':'';
      if(!role)return json({error:'身份无效'},400);
      if(role==='seeker'&&room.players.some(x=>x.id!==p.id&&x.role==='seeker'))return json({error:'已有玩家选择捉捕者'},409);
      p.role=role;event(room,`${p.name} 选择了${role==='seeker'?'捉捕者':'躲藏者'}`);return this.save(room);
    }
    if(url.pathname==='/api/move'){const next={x:clamp(Number(data.x)||p.x,34,1166),y:clamp(Number(data.y)||p.y,34,666)};if(!p.caught&&canOccupy(p,next)){p.x=next.x;p.y=next.y;}p.heading=Number(data.heading)||p.heading;p.moving=data.moving===true||data.moving==='true'||data.moving==='1';catchPlayer(room,p);return this.save(room);}
    if(url.pathname==='/api/tag'){catchPlayer(room,p);return this.save(room);}
    if(url.pathname==='/api/start'){if(room.ownerId!==p.id)return json({error:'只有房主可以开始游戏'},403);if(room.players.length<2)return json({error:'至少需要2名玩家'},400);const seekers=room.players.filter(x=>x.role==='seeker').length,hiders=room.players.filter(x=>x.role==='hider').length;if(seekers!==1||hiders<1)return json({error:'开局需要1名捉捕者和至少1名躲藏者'},400);room.phase='running';room.winner=null;room.startedAt=Date.now();let hiderSlot=0;room.players.forEach(x=>{const spawn=x.role==='seeker'?SEEKER_SPAWN:HIDER_SPAWNS[Math.min(hiderSlot++,HIDER_SPAWNS.length-1)];x.x=spawn.x;x.y=spawn.y;x.heading=0;x.moving=false;x.caught=false;});event(room,'游戏开始，捉捕者已出动','good');return this.save(room);}
    return json({error:'not found'},404);
  }
}
