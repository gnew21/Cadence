/* ============================================================
 * CADENCE — community
 * Groups you join, a feed of posts, and a chat per group.
 * ============================================================ */

const CM = {view:'feed', groupId:null, draft:'', commentOn:null, commentDraft:'', chatDraft:''};

/* ---------- seed ---------- */
function seedCommunity(){
  const t = (h) => { const d = new Date(Date.now() - h*36e5);
    return d.toLocaleTimeString([], {hour:'numeric', minute:'2-digit'}).toLowerCase(); };
  DB.community = {
    joined: ['g_hybrid', 'g_5k'],
    joinedChallenges: ['ch_aug'],
    posts: [
      {id:'p1', group:'g_5k', author:'Nadia', avatar:'#FF6BA8', time:'2h ago',
       text:'Just did my first non-stop 5k. Eight weeks ago I couldn’t run to the end of my street. If you’re on week one — it does click, I promise.',
       stat:{label:'5k', value:'34:12'}, likes:214, liked:false,
       comments:[{author:'Priya', text:'This is so good!! congratulations 🎉', time:'1h ago'},
                 {author:'Coach Ash', text:'Brilliant, Nadia. Now we build the engine.', time:'1h ago', coach:true}]},
      {id:'p2', group:'g_strength', author:'Bea', avatar:'#38DCD6', time:'5h ago',
       text:'40kg back squat for 5. Started at 20kg in June. Slow and boring progression genuinely works.',
       stat:{label:'Back Squat', value:'40kg × 5'}, likes:167, liked:true,
       comments:[{author:'Tess', text:'what rep scheme are you running?', time:'4h ago'}]},
      {id:'p3', group:'g_hybrid', author:'Amara', avatar:'#60A5FA', time:'8h ago',
       text:'Hybrid week done: 3 lifts, 4 runs, one very long nap. The trick is genuinely keeping the easy runs easy.',
       stat:{label:'This week', value:'7 sessions'}, likes:98, liked:false, comments:[]},
      {id:'p4', group:'g_morning', author:'Jess', avatar:'#38DCD6', time:'Yesterday',
       text:'5:12am. Nobody on the road but me and one very confused fox.',
       stat:{label:'Easy run', value:'6.4 km'}, likes:143, liked:false,
       comments:[{author:'Nadia', text:'the fox is a regular', time:'22h ago'}]},
    ],
    chats: {
      g_hybrid: [
        {author:'Coach Ash', coach:true, text:'Weekly thread: what’s one session you’re proud of?', time:t(6)},
        {author:'Bea', text:'Tempo run. Held pace the whole way for once.', time:t(5)},
        {author:'Amara', text:'Deadlifts. Finally stopped rounding at the bottom.', time:t(3)},
      ],
      g_5k: [
        {author:'Nadia', text:'Anyone else doing the parkrun on Saturday?', time:t(4)},
        {author:'Tess', text:'me! first one, terrified', time:t(2)},
        {author:'Nadia', text:'You’ll love it. Everyone claps at the end 😭', time:t(1)},
      ],
      g_strength: [{author:'Bea', text:'Form check thread — post your videos.', time:t(9)}],
      g_morning: [{author:'Jess', text:'4:50 alarm gang assemble', time:t(12)}],
      g_students:[{author:'Tess', text:'Campus gym is empty at 2pm on a Friday, pass it on.', time:t(20)}],
    },
  };
}

/* ---------- screens ---------- */
function renderCommunity(u){
  if(CM.view === 'group') return renderGroup(u);
  const C = DB.community;
  const feed = C.posts.filter(p => CM.view === 'feed' ? C.joined.includes(p.group) : true);

  return `<div class="apphead spread">
      <div><h1>Community</h1><div class="small muted">${C.joined.length} groups · train alongside people doing the same thing</div></div>
    </div>

    <div class="pill-toggle" style="margin-bottom:14px">
      <button class="${CM.view==='feed'?'on':''}" onclick="CM.view='feed';renderClient()">Your feed</button>
      <button class="${CM.view==='discover'?'on':''}" onclick="CM.view='discover';renderClient()">Discover</button>
    </div>

    ${CM.view === 'discover' ? `
      <div class="stack">${COMMUNITY_GROUPS.map(g => {
        const joined = C.joined.includes(g.id);
        return `<div class="card">
          <div class="sess">
            <div class="icn icn-gym">${icon(g.icon,21)}</div>
            <div style="flex:1"><div class="b">${esc(g.name)}</div>
              <div class="small muted">${g.members.toLocaleString()} members</div></div>
            <button class="btn btn-sm ${joined?'btn-line':'btn-primary'}" style="width:auto"
              onclick="toggleGroup('${g.id}')">${joined?'Joined':'Join'}</button>
          </div>
          <p class="small" style="color:var(--ink2);margin-top:10px">${esc(g.blurb)}</p>
          <div class="row" style="gap:6px;margin-top:9px">${g.tags.map(t=>`<span class="chip tag-line">${t}</span>`).join('')}</div>
        </div>`; }).join('')}</div>

      <div class="spread" style="margin:22px 2px 10px"><span class="b">Challenges</span></div>
      <div class="stack">${COMMUNITY_CHALLENGES.map(ch => {
        const inIt = C.joinedChallenges.includes(ch.id);
        return `<div class="card">
          <div class="spread"><div><div class="b">${esc(ch.title)}</div>
            <div class="small muted">${esc(ch.desc)}</div></div>
            <button class="btn btn-sm ${inIt?'btn-line':'btn-primary'}" style="width:auto" onclick="toggleChallenge('${ch.id}')">${inIt?'Joined':'Join'}</button></div>
          <div style="height:8px;border-radius:99px;background:var(--sunken);margin-top:12px;overflow:hidden">
            <i style="display:block;height:100%;width:${ch.progress*100}%;background:var(--grad)"></i></div>
          <div class="spread small muted" style="margin-top:6px"><span>${ch.joined.toLocaleString()} taking part</span><span>${ch.days} days</span></div>
        </div>`; }).join('')}</div>`

    : `<div class="filterscroll" style="margin-bottom:14px">
        ${C.joined.map(id => { const g = COMMUNITY_GROUPS.find(x => x.id === id);
          return `<button class="chip tag-brand" style="padding:8px 14px;cursor:pointer" onclick="openGroup('${g.id}')">${icon(g.icon,14)} ${esc(g.name)}</button>`; }).join('')}
        <button class="chip tag-line" style="padding:8px 14px;cursor:pointer" onclick="CM.view='discover';renderClient()">${icon('plus',14)} Find more</button>
      </div>

      <div class="card" style="margin-bottom:12px">
        <div class="row" style="align-items:flex-start">
          <div class="avatar" style="width:38px;height:38px;font-size:14px;background:${avatarColor(u.id)}">${esc(u.profile.name[0])}</div>
          <textarea class="ob-input" style="min-height:46px;resize:none;padding:11px 14px"
            placeholder="Share a session, a win or a question…" oninput="CM.draft=this.value">${esc(CM.draft)}</textarea>
        </div>
        <div class="spread" style="margin-top:10px">
          <span class="small muted">Posting to ${esc((COMMUNITY_GROUPS.find(g=>g.id===C.joined[0])||{name:'your groups'}).name)}</span>
          <button class="btn btn-sm btn-primary" style="width:auto" onclick="submitPost()">Post</button></div>
      </div>

      ${feed.length ? feed.map(p => postCard(p)).join('')
        : `<div class="card"><p class="small muted">Join a group to see posts here.</p></div>`}`}`;
}

function postCard(p){
  const g = COMMUNITY_GROUPS.find(x => x.id === p.group) || {name:'Cadence'};
  return `<div class="card" style="margin-bottom:12px">
    <div class="row">
      <div class="avatar" style="width:40px;height:40px;font-size:15px;background:${p.avatar}">${esc(p.author[0])}</div>
      <div style="flex:1"><div class="b small">${esc(p.author)}</div>
        <div class="small muted">${esc(g.name)} · ${esc(p.time)}</div></div>
    </div>
    <p style="font-size:14.5px;color:var(--ink);margin-top:11px;line-height:1.5">${esc(p.text)}</p>
    ${p.stat ? `<div class="card card-solid" style="margin-top:11px;padding:12px 14px">
      <div class="spread"><span class="small muted b">${esc(p.stat.label)}</span>
        <span class="b" style="font-size:17px;letter-spacing:-.03em">${esc(p.stat.value)}</span></div></div>` : ''}
    <div class="row" style="margin-top:12px;gap:16px">
      <button class="row small b" style="gap:6px;color:${p.liked?'var(--pink)':'var(--muted)'}" onclick="likePost('${p.id}')">
        ${p.liked ? iconFill('heart',16) : icon('heart',16)} ${p.likes}</button>
      <button class="row small b" style="gap:6px;color:var(--muted)" onclick="CM.commentOn=CM.commentOn==='${p.id}'?null:'${p.id}';renderClient()">
        ${icon('chat',16)} ${p.comments.length}</button>
    </div>
    ${p.comments.length ? `<div class="stack" style="margin-top:12px;gap:9px">
      ${p.comments.map(c => `<div class="row" style="align-items:flex-start;gap:9px">
        <div class="avatar" style="width:28px;height:28px;font-size:11px;background:${c.coach?'#8E6BFF':'rgba(255,255,255,.16)'};color:${c.coach?'#14103A':'var(--ink)'}">${esc(c.author[0])}</div>
        <div style="flex:1"><span class="small b">${esc(c.author)}</span>
          ${c.coach?'<span class="chip tag-brand" style="margin-left:6px;padding:1px 7px">coach</span>':''}
          <div class="small" style="color:var(--ink2)">${esc(c.text)}</div></div></div>`).join('')}</div>` : ''}
    ${CM.commentOn === p.id ? `<div class="chatbox">
      <input id="cmt" placeholder="Add a comment…" onkeydown="if(event.key==='Enter')submitComment('${p.id}')">
      <button class="send" onclick="submitComment('${p.id}')">${icon('send',18)}</button></div>` : ''}
  </div>`;
}

function renderGroup(u){
  const g = COMMUNITY_GROUPS.find(x => x.id === CM.groupId);
  const C = DB.community;
  const msgs = C.chats[g.id] || [];
  const posts = C.posts.filter(p => p.group === g.id);
  return `<div class="spread" style="padding:6px 0 12px">
      <button class="btn-sm btn btn-line" onclick="CM.view='feed';CM.groupId=null;renderClient()">${icon('back',15)} Community</button>
      <button class="btn-sm btn btn-line" style="width:auto" onclick="toggleGroup('${g.id}')">${C.joined.includes(g.id)?'Leave':'Join'}</button></div>
    <div class="card">
      <div class="sess"><div class="icn icn-gym">${icon(g.icon,22)}</div>
        <div style="flex:1"><div class="b" style="font-size:17px">${esc(g.name)}</div>
          <div class="small muted">${g.members.toLocaleString()} members</div></div></div>
      <p class="small" style="color:var(--ink2);margin-top:10px">${esc(g.blurb)}</p></div>

    <div class="card" style="margin-top:12px">
      <div class="spread" style="margin-bottom:10px"><span class="b">Group chat</span>
        <span class="small muted">${msgs.length} messages</span></div>
      <div class="msgs" style="max-height:300px;overflow-y:auto" id="grpchat">
        ${msgs.map(m => `<div class="msg ${m.author === u.profile.name ? 'client' : 'coach'}" style="max-width:84%">
          ${m.author !== u.profile.name ? `<div class="small b" style="opacity:.75;margin-bottom:2px">${esc(m.author)}${m.coach?' · coach':''}</div>`:''}
          ${esc(m.text)}<div class="mt">${esc(m.time)}</div></div>`).join('')}
      </div>
      <div class="chatbox"><input id="grpin" placeholder="Message ${esc(g.name)}…" onkeydown="if(event.key==='Enter')sendGroupMsg()">
        <button class="send" onclick="sendGroupMsg()">${icon('send',18)}</button></div>
    </div>

    <div class="spread" style="margin:20px 2px 10px"><span class="b">Posts</span></div>
    ${posts.length ? posts.map(p => postCard(p)).join('') : '<div class="card"><p class="small muted">No posts in this group yet — be first.</p></div>'}`;
}

/* ---------- actions ---------- */
function openGroup(id){ CM.groupId = id; CM.view = 'group'; renderClient(); }
function toggleGroup(id){
  const C = DB.community, g = COMMUNITY_GROUPS.find(x => x.id === id);
  const i = C.joined.indexOf(id);
  if(i >= 0){ C.joined.splice(i, 1); toast(`Left ${g.name}`); }
  else { C.joined.push(id); toast(`Joined ${g.name}`); }
  API.setGroupMembership(activeUser(), id, i < 0);
  renderClient();
}
function toggleChallenge(id){
  const C = DB.community, ch = COMMUNITY_CHALLENGES.find(x => x.id === id);
  const i = C.joinedChallenges.indexOf(id);
  i >= 0 ? C.joinedChallenges.splice(i, 1) : C.joinedChallenges.push(id);
  renderClient(); toast(i >= 0 ? `Left ${ch.title}` : `You're in — ${ch.title}`);
}
function likePost(id){
  const p = DB.community.posts.find(x => x.id === id);
  p.liked = !p.liked; p.likes += p.liked ? 1 : -1;
  renderClient();
}
function submitPost(){
  const u = activeUser(), C = DB.community;
  const text = CM.draft.trim();
  if(!text) return toast('Write something first');
  const last = u.logs[u.logs.length - 1];
  C.posts.unshift({
    id:'p' + Date.now(), group:C.joined[0] || 'g_hybrid', author:u.profile.name,
    avatar:avatarColor(u.id), time:'just now', text,
    stat: last ? {label:last.title, value: last.kind === 'run' ? `${last.distKm} km` : `RPE ${last.rpe}`} : null,
    likes:0, liked:false, comments:[],
  });
  CM.draft = ''; renderClient(); toast('Posted');
}
function submitComment(id){
  const el = document.getElementById('cmt'); if(!el) return;
  const t = el.value.trim(); if(!t) return;
  const u = activeUser();
  DB.community.posts.find(p => p.id === id).comments.push({author:u.profile.name, text:t, time:'now'});
  CM.commentOn = null; renderClient(); toast('Comment added');
}
function sendGroupMsg(){
  const el = document.getElementById('grpin'); if(!el) return;
  const t = el.value.trim(); if(!t) return;
  const u = activeUser();
  (DB.community.chats[CM.groupId] = DB.community.chats[CM.groupId] || [])
    .push({author:u.profile.name, text:t, time:'now'});
  el.value = ''; renderClient();
  setTimeout(() => { const c = document.getElementById('grpchat'); if(c) c.scrollTop = c.scrollHeight; }, 30);
}
