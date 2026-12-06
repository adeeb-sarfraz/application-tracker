'use strict';
const URL_BASE='https://giirtuapjjxgthekxzvh.supabase.co', KEY='sb_publishable_Q837BoX9O-dwnQ2jPrlhXA_mwAuFv_y';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={submitted:'Awaiting response',assessment_pending:'OA pending',assessment_completed:'OA completed',interview_pending:'Interview pending',interview_completed:'Interview completed',interview_group:'Interview stages',offer_group:'Offer / accepted',progressed:'Progressed',offer:'Offer',accepted:'Accepted',rejected:'Rejected',withdrawn:'Withdrawn',unknown:'Unknown',pending:'Pending',completed:'Completed',missed:'Missed',cancelled:'Cancelled',open:'Open',closed:'Closed',not_eligible:'Not eligible',application:'Application',assessment:'Assessment',interview:'Interview',follow_up:'Follow-up',other:'Other'};
const appStatuses=['submitted','assessment_pending','assessment_completed','interview_pending','interview_completed','progressed','offer','accepted','rejected','withdrawn','unknown'];
const applicationFilterStatuses=appStatuses.filter(s=>s!=='accepted');
const deadlineStatuses=['pending','completed','missed','cancelled'], opportunityStatuses=['open','closed','not_eligible','unknown'];
const pages={overview:['Overview','Track applications, deadlines and recruitment progress.'],applications:['Applications','Manage every application, from submission to outcome.'],deadlines:['Deadlines','Stay ahead of assessments, interviews and closing dates.'],opportunities:['Opportunities','Track potential roles and bookmarked openings.'],history:['Activity','Recruitment stage history across your applications.'],analytics:['Analytics','Recruitment trends, progression and historical performance.']};
const data={applications:[],deadlines:[],opportunities:[],application_history:[]}; let session=null,refreshing=null,page='overview',edit=null,search='',filter='all',selectedStatuses=[],statusMenuOpen=false,applicationSort={key:'company',direction:'asc'},opportunitySort={key:'priority',direction:'desc'},includeArchived=false,loading=false,syncGeneration=0;
function readSession(){try{return JSON.parse(sessionStorage.getItem('quanttrack.session')||'null')}catch{return null}}
function saveSession(s){session=s;try{if(s)sessionStorage.setItem('quanttrack.session',JSON.stringify(s));else sessionStorage.removeItem('quanttrack.session')}catch{}}
async function request(path,opts={},token=null){const headers={'apikey':KEY,Accept:'application/json',...(opts.body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{}),...opts.headers};const res=await fetch(URL_BASE+path,{...opts,headers,cache:'no-store',credentials:'omit'});const raw=await res.text();let body;try{body=raw?JSON.parse(raw):null}catch{body=null}if(!res.ok){const error=new Error(body?.message||body?.msg||body?.error_description||body?.error||`Request failed (${res.status})`);error.status=res.status;throw error}return body}
function storeToken(s){saveSession({access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at||Math.floor(Date.now()/1000)+(s.expires_in||3600)})}
async function refreshToken(){if(refreshing)return refreshing;if(!session?.refresh_token)throw new Error('Please sign in again.');const old=session;refreshing=(async()=>{try{const s=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:old.refresh_token})});if(session===old)storeToken(s);return session?.access_token}catch(e){if(e.status===400||e.status===401){saveSession(null);showLogin('Your session expired. Sign in again.')}throw e}finally{refreshing=null}})();return refreshing}
async function token(){if(!session)throw new Error('Please sign in again.');return session.expires_at-Date.now()/1000<60?refreshToken():session.access_token}
async function api(path,opts={}){let t=await token();try{return await request('/rest/v1/'+path,opts,t)}catch(e){if(e.status===401&&session){t=await refreshToken();return request('/rest/v1/'+path,opts,t)}throw e}}
async function allRows(table,order){let rows=[];for(let offset=0;;offset+=500){const batch=await api(`${table}?select=*&order=${encodeURIComponent(order)}&limit=500&offset=${offset}`);rows.push(...batch);if(batch.length<500)break}return rows}
function showLogin(msg=''){syncGeneration++;for(const k of Object.keys(data))data[k]=[];$('workspace').hidden=true;$('login').hidden=false;$('login-error').textContent=msg;$('content').replaceChildren();if($('editor').open)$('editor').close()}
function showWorkspace(){$('login').hidden=true;$('workspace').hidden=false;changePage('overview');sync()}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();const loginForm=e.currentTarget;const btn=loginForm.querySelector('button');btn.disabled=true;$('login-error').textContent='';const form=new FormData(loginForm);try{const s=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:form.get('email'),password:form.get('password')})});storeToken(s);loginForm.reset();showWorkspace()}catch(err){$('login-error').textContent=err.message}finally{btn.disabled=false}});
$('signout').addEventListener('click',async()=>{const t=session?.access_token;saveSession(null);showLogin();if(t)try{await request('/auth/v1/logout?scope=local',{method:'POST'},t)}catch{}});
function message(text='',error=false){const n=$('notice');n.textContent=text;n.className=error?'error':'';n.hidden=!text}
async function sync(){if(!session||loading)return;const gen=++syncGeneration;loading=true;$('refresh').disabled=true;$('connection').textContent='Syncing…';try{const [a,d,o,h]=await Promise.all([allRows('applications','updated_at.desc,id.asc'),allRows('deadlines','created_at.desc,id.asc'),allRows('opportunities','updated_at.desc,id.asc'),allRows('application_history','recorded_at.desc,id.asc')]);if(gen!==syncGeneration||!session)return;Object.assign(data,{applications:a,deadlines:d,opportunities:o,application_history:h});$('connection').textContent='Supabase connected';$('last-sync').textContent='LAST SYNC '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});render()}catch(e){if(gen===syncGeneration){$('connection').textContent='Sync failed';message('Could not load your data: '+e.message,true)}}finally{loading=false;$('refresh').disabled=false;if(gen!==syncGeneration&&session)sync()}}
$('refresh').addEventListener('click',()=>{message();sync()});window.addEventListener('focus',()=>{if(session&&!document.hidden)sync()});setInterval(()=>{if(session&&!document.hidden&&!$('editor').open)sync()},60000);
const dateFmt=v=>v?new Date(v.length===10?v+'T12:00:00':v).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'—';
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dueDate=d=>d.due_on||(d.due_at?new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(d.due_at)):'');
const deadlineSort=(a,b)=>(dueDate(a)||'9999').localeCompare(dueDate(b)||'9999');
const linkName=d=>data.applications.find(a=>a.id===d.application_id)?.company||data.opportunities.find(a=>a.id===d.opportunity_id)?.company||'Unlinked';
const pill=s=>`<span class="pill ${esc(s)}">${esc(labels[s]||s)}</span>`;
const empty=t=>`<div class="empty">${esc(t)}</div>`;
const safeUrl=v=>{try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}};
const external=v=>safeUrl(v)?`<a href="${esc(safeUrl(v))}" target="_blank" rel="noopener noreferrer">Listing ↗</a>`:'';
function changePage(p){page=p;search='';filter='all';selectedStatuses=[];statusMenuOpen=false;document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===p));$('page-label').textContent=p.toUpperCase();$('page-title').textContent=p==='overview'?dashboardGreeting():pages[p][0];$('page-subtitle').textContent=pages[p][1];$('add').hidden=p==='history'||p==='analytics';$('add').textContent=p==='deadlines'?'+ New deadline':p==='opportunities'?'+ New opportunity':'+ New application';message();render()}
$('navigation').addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b)changePage(b.dataset.page)});
$('add').addEventListener('click',()=>openEditor(page==='deadlines'?'deadlines':page==='opportunities'?'opportunities':'applications'));
function dashboardGreeting(){const h=new Date().getHours();const greeting=h<12?'Good morning':h<18?'Good afternoon':'Good evening';const meta=session?.user?.user_metadata||{};const raw=typeof meta.full_name==='string'?meta.full_name:typeof meta.name==='string'?meta.name:'';const name=raw.trim().split(/\s+/)[0];return greeting+(name?', '+name:'')+'.'}
const dashboardIcons={
  total:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>',
  active:'<path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  offer:'<circle cx="12" cy="12" r="10"/><path d="m7.5 12 3 3 6-6"/>',
  rejected:'<circle cx="12" cy="12" r="10"/><path d="m8.5 8.5 7 7m0-7-7 7"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>'
};
function dashboardIcon(name){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+dashboardIcons[name]+'</svg>'}
function metric(label,n,desc,kind){return '<div class="metric'+(kind==='active'?' is-active':'')+'"><span class="metric-icon">'+dashboardIcon(kind)+'</span><div class="metric-content"><strong>'+n+'</strong><div class="label">'+esc(label)+'</div><small>'+esc(desc)+'</small></div></div>'}
function pipelineDistribution(groups,n,active){
 const percent=c=>(n?100*c/n:0).toFixed(1)+'%';
 let offset=0;
 const segments=groups.filter(([,c])=>c>0).map(([l,c,key,colour])=>{
  const width=1000*c/n,x=offset;offset+=width;
  return '<a href="#stage-'+key+'" data-pipeline-filter="'+key+'" aria-label="'+esc(l)+': '+c+' applications, '+percent(c)+'"><title>'+esc(l)+': '+c+' ('+percent(c)+')</title><rect class="pipeline-segment pipeline-'+colour+'" x="'+x+'" y="0" width="'+width+'" height="44"/>'+(width>=120?'<text x="'+(x+width/2)+'" y="23" dominant-baseline="middle" text-anchor="middle">'+percent(c)+'</text>':'')+'</a>';
 }).join('');
 const entry=([l,c,key,colour])=>'<button type="button" data-pipeline-filter="'+key+'" aria-label="View '+esc(l)+': '+c+' applications, '+percent(c)+'"><span class="pipeline-swatch pipeline-'+colour+'" aria-hidden="true"></span><span class="pipeline-name">'+esc(l)+'</span><span class="pipeline-count">'+c+' <span class="pipeline-percent">('+percent(c)+')</span></span></button>';
 const split=3;
 return '<div class="pipeline-distribution"><div class="pipeline-totals"><div class="pipeline-total"><strong>'+n+'</strong><small>Total applications</small></div><div class="pipeline-total"><strong>'+percent(active)+'</strong><small>Active pipeline</small></div></div><svg class="pipeline-track" viewBox="0 0 1000 44" preserveAspectRatio="none" role="group" aria-label="Application status distribution">'+segments+'</svg><div class="pipeline-legend"><div class="pipeline-legend-col">'+groups.slice(0,split).map(entry).join('')+'</div><div class="pipeline-legend-col">'+groups.slice(split).map(entry).join('')+'</div></div></div>';
}
const shortDate=v=>v?new Date(v.length===10?v+'T12:00:00':v).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Europe/London'}):'Pending';
function dashboardDeadline(d){const due=dueDate(d);const days=due?Math.round((Date.parse(due+'T00:00:00Z')-Date.parse(today()+'T00:00:00Z'))/86400000):null;const cls=days!==null&&days<0?' red':days!==null&&days<=7?' soon':'';return '<div class="list-row"><span class="deadline-icon">'+dashboardIcon('calendar')+'</span><div class="deadline-copy"><h3>'+esc(linkName(d))+'</h3><p>'+esc(d.title)+'</p></div><div class="date'+cls+'">'+(due?esc(shortDate(d.due_on||d.due_at)):'Pending')+(days!==null&&days<0?'<br>Overdue':'')+'</div></div>'}
function recentApplicationTable(rows){if(!rows.length)return empty('No applications yet.');return '<div class="table-wrap"><table class="recent-table"><thead><tr><th>Company</th><th>Role</th><th>Stage</th><th>Applied</th><th>Deadline</th><th></th></tr></thead><tbody>'+rows.map(x=>{const next=data.deadlines.filter(d=>d.application_id===x.id&&d.status==='pending'&&dueDate(d)).sort(deadlineSort)[0];const monogram=String(x.company||'?').trim().charAt(0).toUpperCase()||'?';return '<tr><td><div class="firm-cell"><span class="firm-monogram" aria-hidden="true">'+esc(monogram)+'</span><span class="firm">'+esc(x.company)+'</span></div></td><td class="role-cell">'+esc(x.role_title)+'</td><td>'+pill(x.status)+'</td><td class="date-cell">'+esc(dateFmt(x.applied_on))+'</td><td class="date-cell">'+esc(next?dateFmt(next.due_on||next.due_at):'—')+'</td><td><button class="text-btn" data-edit="applications" data-id="'+esc(x.id)+'" aria-label="Edit '+esc(x.company)+'" title="Edit application">⋯</button></td></tr>'}).join('')+'</tbody></table></div>'}
function overview(){
 const a=data.applications.filter(x=>!x.archived),n=a.length;
 const count=s=>a.filter(x=>x.status===s).length;
 const active=a.filter(x=>!['rejected','withdrawn','accepted'].includes(x.status)).length;
 const pending=combinedDeadlines().filter(d=>d.status==='pending').sort(deadlineSort);
 const groups=[['Awaiting response',count('submitted'),'submitted','awaiting'],['OA pending',count('assessment_pending'),'assessment_pending','oa-pending'],['OA completed',count('assessment_completed'),'assessment_completed','oa-completed'],['Progressed',count('progressed'),'progressed','progressed'],['Interview stages',count('interview_pending')+count('interview_completed'),'interview_group','interview'],['Offer / accepted',count('offer')+count('accepted'),'offer_group','offer'],['Rejected',count('rejected'),'rejected','rejected']];
 if(count('withdrawn'))groups.push(['Withdrawn',count('withdrawn'),'withdrawn','withdrawn']);
 if(count('unknown'))groups.push(['Unknown',count('unknown'),'unknown','unknown']);
 const recent=[...a].sort((x,y)=>(y.updated_at||'').localeCompare(x.updated_at||'')||(y.applied_on||'').localeCompare(x.applied_on||'')).slice(0,5);
 return '<div class="metrics">'+metric('Total applications',n,'All non-archived applications','total')+metric('Active pipeline',active,'In progress','active')+metric('Offers / accepted',count('offer')+count('accepted'),'Offers and accepted roles','offer')+metric('Rejected',count('rejected'),'Rejected applications','rejected')+'</div><div class="overview-grid"><section class="panel"><div class="panel-title"><div><h2>Recruitment pipeline</h2><p>Current application status</p></div><button class="text-btn" data-go="applications">View all →</button></div>'+pipelineDistribution(groups,n,active)+'</section><section class="panel deadline-card"><div class="panel-title"><div><h2>Upcoming deadlines</h2><p>'+pending.length+' pending · '+pending.filter(d=>dueDate(d)&&dueDate(d)<today()).length+' overdue</p></div><button class="text-btn" data-go="deadlines">View all →</button></div>'+(pending.length?pending.slice(0,5).map(dashboardDeadline).join(''):empty('No pending deadlines.'))+'</section></div><section class="panel table-panel"><div class="panel-title"><h2>Recent applications</h2><button class="text-btn" data-go="applications">View all →</button></div>'+recentApplicationTable(recent)+'</section>';
}
function compensationBounds(value){
 const s=String(value||'').trim();
 const m=s.match(/^[~≈]?\s*£\s*(\d[\d,]*(?:\.\d+)?)(?:\s*[–—-]\s*£?\s*(\d[\d,]*(?:\.\d+)?))?/);
 if(!m)return null;
 const low=Number(m[1].replace(/,/g,'')),high=m[2]?Number(m[2].replace(/,/g,'')):low;
 return Number.isFinite(low)&&Number.isFinite(high)?{low,high,range:!!m[2]}:null;
}
function compensationFigure(value){
 const b=compensationBounds(value);if(!b)return '—';
 const gbp=v=>'£'+v.toLocaleString('en-GB',{maximumFractionDigits:2});
 return gbp(b.low)+(b.range?' – '+gbp(b.high):'');
}
const applicationSortColumns={company:'Company / Role',status:'Status',date:'Last Update',pay:'Compensation'};
function applicationOrder(a,b,sort=applicationSort,history=data.application_history,dates=null){
 const group=Number(a.status==='rejected')-Number(b.status==='rejected');
 if(group)return group;
 const cmp=(x,y)=>String(x||'').localeCompare(String(y||''),'en-GB',{sensitivity:'base'});
 const numeric=(x,y)=>x-y;
 const missing=v=>v===null||v===undefined||v==='';
 let x,y,compare=cmp;
 if(sort.key==='pay'){
  const ax=compensationBounds(a.compensation_notes),bx=compensationBounds(b.compensation_notes);
  x=ax?(ax.low+ax.high)/2:null;y=bx?(bx.low+bx.high)/2:null;compare=numeric;
 }else if(sort.key==='date'){
  x=dates?dates.get(a.id):latestRecruitmentDate(a,history);y=dates?dates.get(b.id):latestRecruitmentDate(b,history);
 }else if(sort.key==='status'){
  const index=s=>{const i=appStatuses.indexOf(s);return i<0?null:i};
  x=index(a.status);y=index(b.status);compare=numeric;
 }else{x=a.company;y=b.company}
 if(missing(x)!==missing(y))return missing(x)?1:-1;
 const primary=missing(x)?0:compare(x,y)*(sort.direction==='desc'?-1:1);
 return primary||cmp(a.company,b.company)||cmp(a.role_title,b.role_title)||cmp(a.id,b.id);
}
function nextApplicationSort(key,current=applicationSort){
 return {key,direction:current.key===key?(current.direction==='asc'?'desc':'asc'):['date','pay'].includes(key)?'desc':'asc'};
}
function registerSortHeader(group){
 return '<div class="register-column-head" role="group" aria-label="Sort '+esc(group.toLowerCase())+'">'+Object.entries(applicationSortColumns).map(([key,label])=>{
 const active=applicationSort.key===key,desc=applicationSort.direction==='desc';
 const arrow=active?(desc?'↓':'↑'):'↕';
 const next=nextApplicationSort(key).direction;
 const direction=key==='company'?(next==='asc'?'A to Z':'Z to A'):key==='date'?(next==='asc'?'oldest first':'newest first'):key==='pay'?(next==='asc'?'lowest first':'highest first'):(next==='asc'?'recruitment stage order':'reverse recruitment stage order');
 return '<button type="button" class="register-sort'+(active?' sort-active':'')+'" data-register-sort="'+key+'" data-sort-group="'+esc(group)+'" aria-pressed="'+active+'" aria-label="Sort by '+esc(label)+', '+direction+'" title="'+esc(label)+': '+direction+'"><span>'+esc(label)+'</span><span class="register-sort-arrow" aria-hidden="true">'+arrow+'</span></button>';
 }).join('')+'</div>';
}
function latestRecruitmentDate(application,history){
 const toDay=value=>{
  if(!value)return '';
  if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
  const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(p=>[p.type,p.value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
 };
 let latest=toDay(application.applied_on);
 for(const h of history){
  if(h.application_id!==application.id)continue;
  const day=toDay(h.event_on||h.event_at);
  if(day>latest)latest=day;
 }
 return latest||null;
}
function applicationTable(rows){
 if(!rows.length)return empty('No applications match your filters.');
 const dates=new Map(rows.map(x=>[x.id,latestRecruitmentDate(x,data.application_history)]));
 const a=[...rows].sort((x,y)=>applicationOrder(x,y,applicationSort,data.application_history,dates));
 const row=x=>{
  const monogram=String(x.company||'?').trim().charAt(0).toUpperCase()||'?';
  const pay=compensationFigure(x.compensation_notes);
  const lastUpdate=dates.get(x.id),date=lastUpdate?dateFmt(lastUpdate):'—';
  return '<article class="register-row'+(x.status==='rejected'?' is-rejected':'')+'" role="button" tabindex="0" data-register-edit="'+esc(x.id)+'" aria-label="Open application: '+esc(x.company)+', '+esc(x.role_title)+'" title="Open application details"><div class="register-company"><span class="register-monogram" aria-hidden="true">'+esc(monogram)+'</span><div class="register-identity"><h3>'+esc(x.company)+'</h3><p>'+esc(x.role_title)+(x.archived?' · Archived':'')+'</p></div></div><div class="register-stage"><span class="register-mobile-label">Status</span>'+pill(x.status)+'</div><div class="register-date"><span class="register-mobile-label">Last Update</span><span class="'+(date==='—'?'register-missing':'')+'">'+esc(date)+'</span></div><div class="register-pay"><span class="register-mobile-label">Compensation</span><span class="'+(pay==='—'?'register-missing':'register-pay-value')+'">'+esc(pay)+'</span></div></article>';
 };
 const section=(label,items,closed)=>items.length?'<section class="register-group'+(closed?' rejected-group':'')+'"><div class="register-group-heading"><h3>'+label+'</h3><span>'+items.length+' '+(items.length===1?'application':'applications')+'</span></div>'+registerSortHeader(label)+'<div class="register-rows">'+items.map(row).join('')+'</div></section>':'';
 return '<div class="register-groups">'+section('Current Applications',a.filter(x=>x.status!=='rejected'),false)+section('Rejected Applications',a.filter(x=>x.status==='rejected'),true)+'</div>';
}
const options=(vals,selected)=>vals.map(v=>`<option value="${esc(v)}"${v===selected?' selected':''}>${esc(labels[v]||v)}</option>`).join('');
function expandApplicationStatus(status){return status==='interview_group'?['interview_pending','interview_completed']:status==='offer_group'||status==='accepted'?['offer']:applicationFilterStatuses.includes(status)?[status]:[]}
function statusFilterLabel(selected){return selected.length===0||selected.length===applicationFilterStatuses.length?'All statuses':selected.length===1?(labels[selected[0]]||selected[0]):selected.length+' statuses selected'}
function statusDropdown(){
 return '<div class="status-dropdown" id="status-dropdown"><button type="button" id="status-toggle" aria-expanded="'+statusMenuOpen+'" aria-controls="status-options"><span>'+esc(statusFilterLabel(selectedStatuses))+'</span><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></button><div id="status-options" class="status-options" role="group" aria-label="Filter application statuses"'+(statusMenuOpen?'':' hidden')+'><div class="status-menu-heading"><span>Filter by status</span><button type="button" id="status-clear">Clear</button></div><label class="status-option status-all"><input type="checkbox" data-status-choice="all" '+(selectedStatuses.length===0||selectedStatuses.length===applicationFilterStatuses.length?'checked':'')+'><span>All statuses</span></label>'+applicationFilterStatuses.map(s=>'<label class="status-option"><input type="checkbox" data-status-choice="'+esc(s)+'" '+(selectedStatuses.includes(s)?'checked':'')+'><span>'+esc(labels[s]||s)+'</span></label>').join('')+'<div class="status-menu-footer"><button type="button" id="status-done">Done</button></div></div></div>';
}
function setStatusMenu(open,focus=false){statusMenuOpen=open;const toggle=$('status-toggle'),options=$('status-options');if(toggle&&options){toggle.setAttribute('aria-expanded',String(open));options.hidden=!open;if(focus)toggle.focus()}}
function statusMatches(status,selected){return selected.length===0||selected.includes(status==='accepted'?'offer':status)}
function toolbar(statuses,archive=false){return `<div class="toolbar"><input id="search" aria-label="Search" placeholder="Search company or role…" value="${esc(search)}">${page==='applications'?statusDropdown():page==='opportunities'?'':`<select id="filter" aria-label="Filter status"><option value="all">All statuses</option>${options(statuses,filter)}</select>`}${archive?`<label class="checkbox"><input id="archived" type="checkbox" ${includeArchived?'checked':''}> Show archived</label>`:''}</div>`}
function matches(x,fields){return (page==='opportunities'||(page==='applications'?statusMatches(x.status,selectedStatuses):(filter==='all'||x.status===filter)))&&fields.some(v=>String(v??'').toLowerCase().includes(search.toLowerCase()))}
function opportunityUrgency(closing,now=today()){
 if(!closing)return 5;
 const days=Math.round((Date.parse(closing+'T00:00:00Z')-Date.parse(now+'T00:00:00Z'))/86400000);
 if(!Number.isFinite(days))return 5;
 return days<0?0:days<=7?10:days<=14?8:days<=30?6:days<=60?4:2;
}
function opportunityPriority(x,now=today()){
 if(x.quant_relevance==null||x.prestige==null)return null;
 const r=Number(x.quant_relevance),p=Number(x.prestige);
 if(!Number.isFinite(r)||!Number.isFinite(p)||r<0||r>10||p<0||p>10)return null;
 return Math.round((.5*r+.3*p+.2*opportunityUrgency(x.closing_date,now))*10+1e-8)/10;
}
function opportunityActionable(x,now=today()){return ['open','unknown'].includes(x.status)&&(!x.closing_date||x.closing_date>=now)}
const opportunitySortColumns={priority:'Priority',company:'Company / Role',date:'Closing Date',pay:'Compensation'};
function opportunityOrder(a,b,sort=opportunitySort,now=today()){
 const group=Number(opportunityActionable(b,now))-Number(opportunityActionable(a,now));if(group)return group;
 const cmp=(x,y)=>String(x??'').localeCompare(String(y??''),'en-GB',{sensitivity:'base'});
 const missing=v=>v===null||v===undefined||v==='';
 let x,y,compare=cmp;
 if(sort.key==='priority'){x=opportunityPriority(a,now);y=opportunityPriority(b,now);compare=(x,y)=>x-y}
 else if(sort.key==='pay'){const ax=compensationBounds(a.compensation_notes),bx=compensationBounds(b.compensation_notes);x=ax?(ax.low+ax.high)/2:null;y=bx?(bx.low+bx.high)/2:null;compare=(x,y)=>x-y}
 else if(sort.key==='date'){x=a.closing_date;y=b.closing_date}
 else{x=a.company;y=b.company}
 if(missing(x)!==missing(y))return missing(x)?1:-1;
 return (missing(x)?0:compare(x,y)*(sort.direction==='desc'?-1:1))||(sort.key==='priority'?cmp(a.closing_date||'9999',b.closing_date||'9999'):0)||cmp(a.company,b.company)||cmp(a.role_title,b.role_title)||cmp(a.id,b.id);
}
function nextOpportunitySort(key,current=opportunitySort){return {key,direction:current.key===key?(current.direction==='asc'?'desc':'asc'):['priority','pay'].includes(key)?'desc':'asc'}}
function opportunitySortHeader(){
 return Object.entries(opportunitySortColumns).map(([key,label])=>{
  const active=opportunitySort.key===key,desc=opportunitySort.direction==='desc',next=nextOpportunitySort(key).direction;
  const direction=key==='company'?(next==='asc'?'A to Z':'Z to A'):key==='date'?(next==='asc'?'earliest first':'latest first'):(next==='asc'?'lowest first':'highest first');
  return '<th scope="col"'+(active?' aria-sort="'+(desc?'descending':'ascending')+'"':'')+'><button type="button" class="register-sort opportunity-sort'+(active?' sort-active':'')+'" data-opportunity-sort="'+key+'" aria-label="Sort by '+esc(label)+', '+direction+'" title="'+esc(label)+': '+direction+'"><span>'+esc(label)+'</span><span class="register-sort-arrow" aria-hidden="true">'+(active?(desc?'↓':'↑'):'↕')+'</span></button></th>';
 }).join('');
}
function combinedDeadlines(opportunities=data.opportunities,deadlines=data.deadlines){
 const generated=opportunities.filter(o=>o.closing_date&&!deadlines.some(d=>d.opportunity_id===o.id&&d.kind==='application'&&dueDate(d)===o.closing_date)).map(o=>({
  id:'opportunity-'+o.id,opportunity_id:o.id,title:o.role_title+' — application closes',kind:'application',due_on:o.closing_date,due_at:null,status:['closed','not_eligible'].includes(o.status)?'cancelled':'pending',notes:o.notes,fromOpportunity:true
 }));
 return [...deadlines,...generated];
}

const opportunityRequirements=[['requires_cv','CV','CV'],['requires_cover_letter','CL','Cover letter'],['requires_wa','WA','Written answers']];
function requirementState(v){return v===true?'yes':v===false?'no':'unknown'}
function requirementSummary(x){
 const required=opportunityRequirements.filter(([key])=>x[key]===true);
 return required.length?'<div class="sub opportunity-requirements-text" title="'+esc(required.map(r=>r[2]).join(', '))+'">'+esc(required.map(r=>r[1]).join(', '))+'</div>':'';
}
function requirementsEditor(x){
 return '<fieldset class="requirements-editor full"><legend>Application requirements</legend><div class="requirements-fields">'+opportunityRequirements.map(([key,abbr,label])=>'<label>'+esc(label)+'<select name="'+key+'"><option value=""'+(requirementState(x[key])==='unknown'?' selected':'')+'>Unknown</option><option value="true"'+(x[key]===true?' selected':'')+'>Yes</option><option value="false"'+(x[key]===false?' selected':'')+'>No</option></select></label>').join('')+'</div></fieldset>';
}
function parseRequirement(value){return value==='true'?true:value==='false'?false:null}

function opportunityList(rows){
 if(!rows.length)return empty('No opportunities match your filters.');
 return '<div class="table-wrap opportunity-wrap"><table class="opportunity-table"><thead><tr>'+opportunitySortHeader()+'</tr></thead><tbody>'+rows.map(x=>{
 const priority=opportunityPriority(x),pay=compensationFigure(x.compensation_notes),actionable=opportunityActionable(x),urgency=opportunityUrgency(x.closing_date);
 const tooltip=priority===null?'Set quant relevance and prestige in Edit to calculate priority.':'Quant relevance: '+x.quant_relevance+'/10 · Prestige: '+x.prestige+'/10 · Deadline urgency: '+urgency+'/10';
 const conditional=String(x.compensation_notes||'').includes('conditional 3–12 months');
 return '<tr tabindex="0" data-opportunity-edit="'+esc(x.id)+'" aria-label="'+esc('Edit '+x.company+' — '+x.role_title)+'"'+(actionable?'':' class="opportunity-inactive"')+'><td><span class="opportunity-score'+(priority!==null&&priority>=8.5&&actionable?' high':'')+'" title="'+esc(tooltip)+'">'+(priority===null?'—':priority.toFixed(1)+'<small>/10</small>')+'</span></td><td><div class="firm">'+esc(x.company)+'</div><div class="sub">'+esc(x.role_title)+'</div>'+(x.location?'<div class="sub">'+esc(x.location)+'</div>':'')+requirementSummary(x)+external(x.application_url)+'</td><td class="opportunity-date'+(x.closing_date&&x.closing_date<today()?' red':'')+'">'+(x.closing_date?esc(dateFmt(x.closing_date)):'Not listed')+'</td><td class="opportunity-pay"><span class="register-pay-value">'+esc(pay)+'</span>'+(conditional?'<div class="sub">3–12 months · unconfirmed</div>':'')+'</td></tr>';
 }).join('')+'</tbody></table></div>';
}

function visibleDeadlines(rows){return rows.filter(d=>d.status!=='completed')}
function deadlineToolbar(){
 return '<div class="toolbar deadline-toolbar"><input id="search" aria-label="Search deadlines" placeholder="Search company or task…" value="'+esc(search)+'"><div class="deadline-filter"><select id="filter" aria-label="Filter deadline status"><option value="all">All statuses</option>'+options(deadlineStatuses.filter(s=>s!=='completed'),filter)+'</select><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></div></div>';
}
function deadlineTable(rows){
 if(!rows.length)return empty('No deadlines match your filters.');
 return '<div class="table-wrap"><table class="deadline-table"><thead><tr><th>Company / task</th><th>Due</th><th>Status</th></tr></thead><tbody>'+rows.map(d=>{
 const table=d.fromOpportunity?'opportunities':'deadlines',id=d.fromOpportunity?d.opportunity_id:d.id,company=linkName(d);
 const overdue=d.status==='pending'&&dueDate(d)&&dueDate(d)<today();
 const due=d.due_on||d.due_at?esc(dateFmt(d.due_on||d.due_at)):'Unknown';
 const time=d.due_at?'<div class="sub">'+esc(new Date(d.due_at).toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'}))+' UK</div>':'';
 return '<tr tabindex="0" data-deadline-edit="'+esc(id)+'" data-deadline-table="'+table+'" aria-label="'+esc('Edit '+company+' — '+d.title)+'"><td><div class="firm">'+esc(company)+'</div><div class="sub">'+esc(d.title)+' · '+esc(labels[d.kind]||d.kind)+'</div></td><td class="deadline-due'+(overdue?' red':'')+'">'+due+time+'</td><td>'+pill(d.status)+'</td></tr>';
 }).join('')+'</tbody></table></div>';
}
function deadlinesPage(){
 const rows=visibleDeadlines(combinedDeadlines()).filter(d=>matches(d,[linkName(d),d.title,d.notes])).sort(deadlineSort);
 return '<section class="panel table-panel deadline-register"><div class="panel-title"><div><h2>Deadline register</h2><p>Click a row to edit · Completed tasks hidden</p></div><small>'+rows.length+' '+(rows.length===1?'record':'records')+'</small></div>'+deadlineToolbar()+'<div id="list-results">'+deadlineTable(rows)+'</div></section>';
}

function listPage(){if(page==='applications'){const rows=data.applications.filter(a=>(includeArchived||!a.archived)&&matches(a,[a.company,a.role_title,a.notes,a.location]));return `<section class="panel application-register"><div class="register-heading"><div><h2>Application Register</h2><p>Click a column to sort · Click a row to edit</p></div><div class="register-count"><strong>${rows.length}</strong><span>${rows.length===1?'Application':'Applications'}</span></div></div>${toolbar([...appStatuses,'interview_group','offer_group'],true)}<div id="list-results">${applicationTable(rows)}</div></section>`}
if(page==='deadlines')return deadlinesPage();
if(page==='opportunities'){const rows=data.opportunities.filter(x=>matches(x,[x.company,x.role_title,x.notes,x.location])).sort((a,b)=>opportunityOrder(a,b));return `<section class="panel table-panel opportunity-panel"><div class="panel-title"><div><h2>Opportunity Register</h2><p>Click a column to sort · Click a row to edit</p></div><small>${rows.length} opportunities</small></div>${toolbar(opportunityStatuses)}<div class="opportunity-method">Priority: 50% quant relevance · 30% prestige · 20% deadline urgency. Unlisted deadlines receive neutral urgency; expired or closed roles appear last.</div><div id="list-results">${opportunityList(rows)}</div></section>`}
return ''}
function history(){const a=new Map(data.applications.map(x=>[x.id,x]));const rows=[...data.application_history].sort((x,y)=>(y.event_at||y.event_on||'').localeCompare(x.event_at||x.event_on||''));return `<section class="panel table-panel"><div class="panel-title"><h2>Recruitment activity</h2><small>${rows.length} events</small></div>${rows.length?`<div class="table-wrap"><table><thead><tr><th>Company</th><th>Stage change</th><th>Event date</th><th>Notes</th></tr></thead><tbody>${rows.map(h=>`<tr><td class="firm">${esc(a.get(h.application_id)?.company||'Application')}</td><td>${h.previous_status?esc(labels[h.previous_status]||h.previous_status)+' → ':''}${pill(h.new_status)}</td><td>${esc(dateFmt(h.event_at||h.event_on))}</td><td class="sub">${esc(h.notes||'—')}</td></tr>`).join('')}</tbody></table></div>`:empty('No activity yet.')}</section>`}

/* Read-only analytics, based on dated events rather than invented historical snapshots. */
const analyticsStages=[
 ['submitted','Awaiting response','qa-submitted'],['assessment_pending','OA pending','qa-pending'],['assessment_completed','OA completed','qa-completed'],['interview','Interview','qa-interview'],['progressed','Progressed','qa-progressed'],['offer','Offer / accepted','qa-offer'],['rejected','Rejected','qa-rejected'],['withdrawn','Withdrawn','qa-withdrawn'],['unknown','Unknown','qa-unknown']
];
function analyticsStage(s){return s==='accepted'?'offer':s==='interview_pending'||s==='interview_completed'?'interview':analyticsStages.some(x=>x[0]===s)?s:'unknown'}
function analyticsLondonDate(value){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));const get=k=>parts.find(p=>p.type===k)?.value;return get('year')+'-'+get('month')+'-'+get('day')}
function analyticsDate(h){
 if(/^\d{4}-\d{2}-\d{2}$/.test(h.event_on||''))return h.event_on;
 if(h.event_at&&Number.isFinite(Date.parse(h.event_at)))return analyticsLondonDate(h.event_at);
 return null;
}
function analyticsModel(apps,events,now=analyticsLondonDate(new Date())){
 const ids=new Set(apps.map(a=>a.id)),all=events.filter(h=>ids.has(h.application_id)),dated=all.map(h=>({...h,day:analyticsDate(h)})).filter(h=>h.day&&h.day<=now).sort((a,b)=>a.day.localeCompare(b.day)||String(a.event_at||a.recorded_at||'').localeCompare(String(b.event_at||b.recorded_at||''))||String(a.id||'').localeCompare(String(b.id||'')));
 const start=dated[0]?.day||now,dates=[...new Set([start,...dated.map(h=>h.day),now])].sort(),latest=new Map(),submitted=new Set(),rejected=new Set(),series=[];let i=0;
 for(const day of dates){while(i<dated.length&&dated[i].day<=day){const h=dated[i++];latest.set(h.application_id,h.new_status);if(h.new_status==='submitted')submitted.add(h.application_id);if(h.new_status==='rejected')rejected.add(h.application_id)}const stages=Object.fromEntries(analyticsStages.map(s=>[s[0],0]));let active=0;for(const s of latest.values()){stages[analyticsStage(s)]++;if(!['rejected','withdrawn','accepted'].includes(s))active++}series.push({day,stages,submitted:submitted.size,rejected:rejected.size,active,known:latest.size})}
 const byApp=new Map(apps.map(a=>[a.id,[]]));for(const h of all)byApp.get(h.application_id).push(h);
 const reached=apps.map(a=>{const ss=new Set([a.status]);for(const h of byApp.get(a.id)){ss.add(h.new_status);if(h.previous_status)ss.add(h.previous_status)}return ss});
 const has=(ss,states)=>states.some(s=>ss.has(s)),funnel=[['Applications',apps.length],['Assessment recorded',reached.filter(s=>has(s,['assessment_pending','assessment_completed'])).length],['Assessment completed',reached.filter(s=>s.has('assessment_completed')).length],['Interview recorded',reached.filter(s=>has(s,['interview_pending','interview_completed'])).length],['Progression recorded',reached.filter(s=>s.has('progressed')).length],['Offer / accepted',reached.filter(s=>has(s,['offer','accepted'])).length]];
 const datedByApp=new Map(apps.map(a=>[a.id,[]]));for(const h of dated)datedByApp.get(h.application_id).push(h);
 const waits=[];for(const a of apps){const hs=datedByApp.get(a.id),sub=hs.find(h=>h.new_status==='submitted'),response=hs.find(h=>h.new_status!=='submitted');if(sub&&response&&response.day>=sub.day)waits.push((Date.parse(response.day)-Date.parse(sub.day))/86400000)}waits.sort((a,b)=>a-b);
 const median=waits.length?(waits[Math.floor((waits.length-1)/2)]+waits[Math.floor(waits.length/2)])/2:null;
 return {all,dated,series,byApp,datedByApp,funnel,waits,median,start,end:now,undated:all.filter(h=>!analyticsDate(h)).length};
}

function analyticsActivityPlot(model){
 if(!model.dated.length||!model.series.length)return empty('No dated activity yet.');
 const series=model.series,last=series.at(-1),keys=[['submitted','Submitted','qa-activity-submitted'],['active','Active','qa-activity-active'],['rejected','Rejected','qa-activity-rejected']];
 const W=540,H=296,L=36,R=19,T=14,B=37,Q=H-T-B,P=W-L-R,right=W-R,bottom=H-B;
 const start=Date.parse(model.start),end=Date.parse(model.end),days=Math.max(1,(end-start)/86400000);
 const x=day=>L+P*(Date.parse(day)-start)/86400000/days;
 const peak=Math.max(0,...series.map(v=>Math.max(v.submitted,v.active,v.rejected)));
 const step=Math.max(1,Math.ceil(peak/4/5)*5),max=4*step,y=n=>T+Q*(1-n/max);
 const fmt=n=>n.toFixed(2),dayLabel=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
 const summary='<div class="qa-activity-summary" aria-label="Latest dated counts">'+keys.map(([key,label,cls])=>'<div class="'+cls+'"><span>'+label+'</span><strong>'+last[key]+'</strong></div>').join('')+'</div>';
 const grid=Array.from({length:5},(_,i)=>{const n=i*step,Y=y(n);return '<line class="qa-activity-grid" x1="'+L+'" x2="'+right+'" y1="'+Y+'" y2="'+Y+'"/><text class="qa-activity-axis" x="'+(L-9)+'" y="'+(Y+4)+'" text-anchor="end">'+n+'</text>'}).join('');
 const tickCount=Math.min(5,days+1),tickDays=[...new Set(Array.from({length:tickCount},(_,i)=>new Date(start+Math.round((end-start)/86400000*i/Math.max(1,tickCount-1))*86400000).toISOString().slice(0,10)))];
 const ticks=tickDays.map((d,i)=>'<text class="qa-activity-axis" x="'+fmt(x(d))+'" y="'+(H-13)+'" text-anchor="'+(i===0?'start':i===tickDays.length-1?'end':'middle')+'">'+esc(dayLabel(d))+'</text>').join('');
 const paths=keys.map(([key,label,cls])=>{
  const d=series.map((v,i)=>(i?'L':'M')+fmt(x(v.day))+','+fmt(y(v[key]))).join(' ');
  return '<path class="qa-activity-line '+cls+'" d="'+d+'"/><circle class="qa-activity-point '+cls+'" cx="'+fmt(x(last.day))+'" cy="'+fmt(y(last[key]))+'" r="3.4"/>';
 }).join('');
 const cursor=series.map((v,i)=>{
  const X=x(v.day),left=i?(x(series[i-1].day)+X)/2:L,rightEdge=i<series.length-1?(X+x(series[i+1].day))/2:right;
  const tipW=154,tipH=94,tipX=X+tipW+12<=right?X+10:Math.max(L,X-tipW-10),tipY=T+5;
  const label=dayLabel(v.day)+': '+keys.map(([key,name])=>name+' '+v[key]).join(', ');
  return '<g class="qa-activity-hit" tabindex="0" role="group" aria-label="'+esc(label)+'"><rect class="qa-activity-hitbox" x="'+fmt(left)+'" y="'+T+'" width="'+fmt(Math.max(1,rightEdge-left))+'" height="'+Q+'" fill="transparent"/><g class="qa-activity-hover" aria-hidden="true"><line class="qa-activity-guide" x1="'+fmt(X)+'" x2="'+fmt(X)+'" y1="'+T+'" y2="'+bottom+'"/>'+keys.map(([key,name,cls])=>'<circle class="qa-activity-point '+cls+'" cx="'+fmt(X)+'" cy="'+fmt(y(v[key]))+'" r="4"/>').join('')+'<rect class="qa-activity-tooltip" x="'+fmt(tipX)+'" y="'+tipY+'" width="'+tipW+'" height="'+tipH+'" rx="6"/><text class="qa-activity-tip-date" x="'+fmt(tipX+11)+'" y="'+(tipY+18)+'">'+esc(dayLabel(v.day))+'</text>'+keys.map(([key,name,cls],j)=>'<text class="qa-activity-tip-label" x="'+fmt(tipX+11)+'" y="'+(tipY+37+j*18)+'">'+name+'</text><text class="qa-activity-tip-value '+cls+'" x="'+fmt(tipX+tipW-11)+'" y="'+(tipY+37+j*18)+'" text-anchor="end">'+v[key]+'</text>').join('')+'</g></g>';
 }).join('');
 return '<div class="qa-activity">'+summary+'<div class="qa-plot-scroll"><svg class="qa-plot qa-activity-chart" viewBox="0 0 '+W+' '+H+'" role="group" aria-label="Application activity over time. Focus a date to read its recorded counts.">'+grid+paths+ticks+cursor+'</svg></div></div>';
}

function analyticsPlot(model,mode){
 if(mode==='activity')return analyticsActivityPlot(model);
 if(!model.dated.length)return empty('No dated activity yet.');
 const W=900,H=248,L=39,R=17,T=14,B=35,P=W-L-R,Q=H-T-B,days=Math.max(1,(Date.parse(model.end)-Date.parse(model.start))/86400000),tail=Math.min(P*.16,Math.max(32,P/(days+1))),plotRight=W-R-tail,x=day=>L+(plotRight-L)*(Date.parse(day)-Date.parse(model.start))/86400000/days;
 const max=Math.max(4,Math.ceil(Math.max(...model.series.map(v=>mode==='pipeline'?v.known:Math.max(v.submitted,v.rejected,v.active)))/4)*4),y=n=>T+Q*(1-n/max);
 const steps=fn=>model.series.map((v,i)=>i?'H'+x(v.day).toFixed(2)+'V'+y(fn(v)).toFixed(2):'M'+x(v.day).toFixed(2)+','+y(fn(v)).toFixed(2)).join(' ')+' H'+(W-R);
 const grid=Array.from({length:5},(_,i)=>{const n=max*i/4,Y=y(n);return '<line class="qa-gridline" x1="'+L+'" x2="'+(W-R)+'" y1="'+Y+'" y2="'+Y+'"/><text class="qa-axis" x="'+(L-9)+'" y="'+(Y+4)+'" text-anchor="end">'+n+'</text>'}).join('');
 const ticks=Array.from(new Set(Array.from({length:Math.min(6,days+1)},(_,i)=>new Date(Date.parse(model.start)+Math.round(days*i/Math.max(1,Math.min(5,days)))*86400000).toISOString().slice(0,10)))).map((d,i,a)=>'<text class="qa-axis" x="'+x(d)+'" y="'+(H-10)+'" text-anchor="'+(i===0?'start':i===a.length-1?'end':'middle')+'">'+esc(new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}))+'</text>').join('');
 let paths='',legend='';
 if(mode==='pipeline'){
  let lower=[];for(const [key,label,cls] of analyticsStages){if(!model.series.some(v=>v.stages[key]))continue;const keys=[...lower,key],sum=(v,ks)=>ks.reduce((n,k)=>n+v.stages[k],0),upper=v=>sum(v,keys),base=v=>sum(v,lower);const reverse='L'+(W-R)+','+y(base(model.series.at(-1))).toFixed(2)+' '+[...model.series].reverse().map((v,i)=>i?'V'+y(base(v)).toFixed(2)+'H'+x(v.day).toFixed(2):'H'+x(v.day).toFixed(2)).join(' ');paths+='<path class="qa-area '+cls+'" d="'+steps(upper)+' '+reverse+' Z"><title>'+esc(label)+'</title></path>';legend+='<span class="qa-key '+cls+'"><i></i>'+esc(label)+' · '+model.series.at(-1).stages[key]+'</span>';lower=keys}
 }else{
  for(const [key,label,cls] of [['submitted','Dated submissions','qa-progressed'],['active','Active applications','qa-completed'],['rejected','Dated rejections','qa-rejected']]){paths+='<path class="qa-line '+cls+'" d="'+steps(v=>v[key])+'"/>';const last=model.series.at(-1);paths+='<circle class="qa-dot '+cls+'" cx="'+(W-R)+'" cy="'+y(last[key])+'" r="4"/>';legend+='<span class="qa-key '+cls+'"><i></i>'+label+' · '+last[key]+'</span>'}
 }
 return '<div class="qa-plot-scroll"><svg class="qa-plot" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+(mode==='pipeline'?'Last dated recruitment stage by day':'Cumulative dated submissions and rejections, and active applications by date')+'">'+grid+paths+ticks+'</svg></div><div class="qa-legend">'+legend+'</div>';
}
function analyticsTimeline(apps,m){
 const days=Math.max(1,(Date.parse(m.end)-Date.parse(m.start))/86400000),x=d=>8+284*Math.max(0,Math.min(1,(Date.parse(d)-Date.parse(m.start))/86400000/days));
 const rows=[...apps].sort((a,b)=>String(a.company).localeCompare(String(b.company),'en-GB')).map(a=>{
 const hs=m.datedByApp.get(a.id)||[],missing=(m.byApp.get(a.id)||[]).filter(h=>!analyticsDate(h)).length;
 const track=hs.length?'<svg viewBox="0 0 300 22" class="qa-timeline-track" role="img" aria-label="'+esc(hs.map(h=>dateFmt(h.day)+': '+(labels[h.new_status]||h.new_status)).join('; '))+'"><line class="qa-gridline" x1="8" x2="292" y1="11" y2="11"/><line class="qa-timeline-line" x1="'+x(hs[0].day)+'" x2="'+x(hs.at(-1).day)+'" y1="11" y2="11"/>'+hs.map(h=>'<circle class="qa-dot '+analyticsStages.find(s=>s[0]===analyticsStage(h.new_status))[2]+'" cx="'+x(h.day)+'" cy="11" r="4"><title>'+esc(dateFmt(h.day)+' · '+(labels[h.new_status]||h.new_status))+'</title></circle>').join('')+'</svg>':'<span class="sub">No dated events</span>';
 return '<tr><td><div class="firm">'+esc(a.company)+'</div><div class="sub">'+esc(a.role_title)+'</div></td><td>'+track+'<div class="qa-date-range">'+(hs.length?esc(dateFmt(hs[0].day)+(hs.length>1?' – '+dateFmt(hs.at(-1).day):'')):'—')+'</div></td><td>'+pill(a.status)+'</td><td>'+missing+'</td></tr>';
 }).join('');
 return '<div class="table-wrap"><table class="qa-timeline-table"><thead><tr><th>Company / role</th><th>Recorded timeline</th><th>Current stage</th><th>Undated events</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}

function analyticsRecent(apps,m){
 const companies=new Map(apps.map(a=>[a.id,a.company]));
 const recent=m.dated.filter(h=>h.new_status==='assessment_completed').slice(-5).reverse();
 if(!recent.length)return '';
 return '<div class="qa-recent"><div class="qa-eyebrow">Latest assessment completions</div>'+recent.map(h=>'<div class="qa-recent-row"><span>'+esc(companies.get(h.application_id)||'Application')+'</span><span>'+esc(dateFmt(h.day))+(h.event_at?' · '+esc(new Date(h.event_at).toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'})):'')+'</span></div>').join('')+'</div>';
}


function analyticsDayDifference(start,end){return (Date.parse(end)-Date.parse(start))/86400000}
function analyticsValidDay(day,now){return /^\d{4}-\d{2}-\d{2}$/.test(day||'')&&Number.isFinite(Date.parse(day))&&day<=now}
function analyticsTiming(apps,m){
 const employerStages=new Set(['assessment_pending','interview_pending','progressed','offer','rejected']);
 const waits=[],ages=[];let responseExcluded=0,activeCount=0;
 for(const a of apps){
  const hs=m.datedByApp.get(a.id)||[],all=m.byApp.get(a.id)||[];
  const submitted=hs.find(h=>h.new_status==='submitted')?.day||(analyticsValidDay(a.applied_on,m.end)?a.applied_on:null);
  const response=hs.find(h=>employerStages.has(h.new_status));
  const undatedResponse=all.some(h=>employerStages.has(h.new_status)&&!analyticsDate(h));
  const earlierCompletion=response&&hs.some(h=>['assessment_completed','interview_completed','accepted'].includes(h.new_status)&&h.day<response.day);
  const undatedCompletion=all.some(h=>['assessment_completed','interview_completed'].includes(h.new_status)&&!analyticsDate(h));
  if(submitted&&response&&response.day>=submitted&&!undatedResponse&&!earlierCompletion&&!undatedCompletion)waits.push({company:a.company,role:a.role_title,days:analyticsDayDifference(submitted,response.day)});
  else if(a.status!=='submitted'||all.some(h=>h.new_status!=='submitted'))responseExcluded++;
  if(a.archived||['rejected','withdrawn','accepted'].includes(a.status))continue;
  activeCount++;
  const current=hs.filter(h=>h.new_status===a.status).at(-1);
  const stageStart=current?.day||(a.status==='submitted'?submitted:null);
  const latestDay=hs.at(-1)?.day;
  const undatedCurrentAfter=current&&all.some(h=>h.new_status===a.status&&!analyticsDate(h)&&String(h.recorded_at||'')>String(current.recorded_at||current.event_at||''));
  if(a.status!=='unknown'&&stageStart&&(!latestDay||stageStart>=latestDay)&&!undatedCurrentAfter)ages.push({id:a.id,company:a.company,role:a.role_title,status:a.status,days:analyticsDayDifference(stageStart,m.end),start:stageStart});
 }
 waits.sort((a,b)=>a.days-b.days);
 ages.sort((a,b)=>b.days-a.days||String(a.company).localeCompare(String(b.company),'en-GB')||String(a.role).localeCompare(String(b.role),'en-GB'));
 const median=waits.length?(waits[Math.floor((waits.length-1)/2)].days+waits[Math.floor(waits.length/2)].days)/2:null;
 return {waits,ages,median,responseExcluded,activeCount,ageExcluded:activeCount-ages.length};
}
function analyticsResponseHistogram(t){
 if(!t.waits.length)return empty('No applications with a dated submission and identifiable first employer response.');
 const buckets=[['0–2',0,2],['3–7',3,7],['8–14',8,14],['15–21',15,21],['22–30',22,30],['31+',31,Infinity]].map(([label,min,max])=>({label,count:t.waits.filter(v=>v.days>=min&&v.days<=max).length}));
 const W=480,H=215,L=32,R=12,T=21,B=40,Q=H-T-B,P=W-L-R,step=Math.max(1,Math.ceil(Math.max(...buckets.map(b=>b.count))/4)),max=step*4,y=n=>T+Q*(1-n/max),bw=P/buckets.length;
 const grid=Array.from({length:5},(_,i)=>'<line class="qa-gridline" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(i*step)+'" y2="'+y(i*step)+'"/><text class="qa-axis" x="'+(L-7)+'" y="'+(y(i*step)+4)+'" text-anchor="end">'+i*step+'</text>').join('');
 const bars=buckets.map((b,i)=>{const x=L+i*bw+bw/2,h=Q*b.count/max;return '<g><rect class="qa-histogram-bar" x="'+(x-bw*.32)+'" y="'+y(b.count)+'" width="'+bw*.64+'" height="'+h+'" rx="2"><title>'+b.label+' days: '+b.count+' applications</title></rect><text class="qa-histogram-count" x="'+x+'" y="'+(y(b.count)-6)+'" text-anchor="middle">'+b.count+'</text><text class="qa-axis" x="'+x+'" y="'+(H-B+17)+'" text-anchor="middle">'+b.label+'</text></g>'}).join('');
 return '<div class="qa-timing-summary"><strong>'+t.median+'<small> days</small></strong><span>Median first recorded response<br>'+t.waits.length+' applications with usable dates</span></div><div class="qa-plot-scroll"><svg class="qa-plot qa-histogram" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc('First employer response distribution. '+buckets.map(b=>b.label+' days: '+b.count).join('; '))+'">'+grid+bars+'<text class="qa-axis" x="'+(L+P/2)+'" y="'+(H-3)+'" text-anchor="middle">Days since application</text></svg></div><p class="qa-note">First recorded employer response (assessment or interview invite, progression, offer or rejection). Excludes pending responses and '+t.responseExcluded+' other applications with incomplete or ambiguous response dates. Automated invitations count as responses. This stricter measure can differ from the first dated outcome KPI.</p>';
}
function analyticsAgeing(t){
 if(!t.ages.length)return empty('No active applications with a known current-stage start date.')+'<p class="qa-note">'+t.ageExcluded+' active applications have insufficient dated history.</p>';
 const max=Math.max(1,...t.ages.map(a=>a.days));
 const rows=t.ages.map(a=>{const cls=analyticsStages.find(s=>s[0]===analyticsStage(a.status))?.[2]||'qa-unknown';return '<div class="qa-age-row" title="'+esc(a.company+' — '+a.role+' · '+(labels[a.status]||a.status)+' since '+dateFmt(a.start))+'"><div class="qa-age-name"><strong>'+esc(a.company)+'</strong><span>'+esc(a.role)+'</span><small>'+esc(labels[a.status]||a.status)+'</small></div><svg viewBox="0 0 100 7" preserveAspectRatio="none" role="img" aria-label="'+a.days+' days at current stage"><rect class="qa-funnel-bg" width="100" height="7" rx="1"/><rect class="qa-age-bar '+cls+'" width="'+100*a.days/max+'" height="7" rx="1"/></svg><strong class="qa-age-value">'+a.days+'d</strong></div>'}).join('');
 return '<div class="qa-timing-summary"><strong>'+t.ages[0].days+'<small> days</small></strong><span>Longest recorded stage age<br>'+t.ages.length+' of '+t.activeCount+' active applications plotted</span></div><div class="qa-age-scroll" tabindex="0" aria-label="Active applications ordered by days in current stage">'+rows+'</div><p class="qa-note">Days since the latest dated entry into the current stage, not total time since applying. '+t.ageExcluded+' active applications omitted because their current-stage start is unknown. Archived and terminal applications excluded. Scroll to see all ranked applications.</p>';
}

function analytics(){
 const apps=data.applications,m=analyticsModel(apps,data.application_history),n=apps.length,rate=n?Math.round(100*m.funnel[1][1]/n):0;const timing=analyticsTiming(apps,m);
 const kpi=(name,val,note)=>'<div class="panel qa-kpi"><div class="qa-eyebrow">'+esc(name)+'</div><strong>'+esc(val)+'</strong><p>'+esc(note)+'</p></div>';
 const panel=(name,sub,body)=>'<section class="panel qa-panel"><div class="panel-title"><div><h2>'+esc(name)+'</h2><p>'+esc(sub)+'</p></div></div>'+body+'</section>';
 const funnel=m.funnel.map(([label,count])=>'<div class="qa-funnel-row"><span>'+esc(label)+'</span><svg viewBox="0 0 100 7" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="7" rx="1" class="qa-funnel-bg"/><rect width="'+(n?100*count/n:0)+'" height="7" rx="1" class="qa-funnel-fill"/></svg><strong>'+count+'</strong><small>'+(n?Math.round(count/n*100):0)+'%</small></div>').join('');
 const groups=new Map();for(const a of apps){const key=a.role_category||'Uncategorised',g=groups.get(key)||{n:0,rejected:0};g.n++;if(a.status==='rejected')g.rejected++;groups.set(key,g)}
 const categories=[...groups].sort((a,b)=>b[1].n-a[1].n||a[0].localeCompare(b[0])).map(([k,g])=>'<tr><td>'+esc(k)+'</td><td>'+g.n+'</td><td>'+g.rejected+'</td><td>'+Math.round(100*g.rejected/g.n)+'%</td></tr>').join('');
 return '<div class="qa-page"><div class="qa-kpis">'+kpi('Applications',n,'All recorded applications')+kpi('Assessment reach',rate+'%',m.funnel[1][1]+' with recorded assessment stages')+kpi('Median first dated outcome',m.median===null?'—':m.median+'d',m.waits.length+' applications with paired dates')+kpi('Dated history',m.dated.length+' / '+m.all.length,m.undated+' undated events')+'</div>'+panel('Pipeline evolution','Last dated stage of each application',analyticsPlot(m,'pipeline')+'<p class="qa-note">Reconstructed from dated events only. Applications enter this chart at their first known date; unknown event dates are not estimated. Historical stages may therefore differ from the true pipeline. Counts in the legend show the latest dated stage; same-day changes are represented by the final stage of that day.</p>'+analyticsRecent(apps,m))+'<div class="qa-split">'+panel('Application activity','Recorded counts over time',analyticsPlot(m,'activity')+'<p class="qa-note">Active applications are those whose last dated stage is not rejected, withdrawn or accepted. Counts use dated history only and include archived records; they may differ from the current Overview totals when dates are missing.</p>')+panel('Stage reach','Share of all recorded applications',funnel+'<p class="qa-note">Counts reflect recorded stages, not sequential conversion probabilities. Applications may skip stages or have missing records.</p>')+'</div><div class="qa-split">'+panel('Response time distribution','Days from application to first recorded employer response',analyticsResponseHistogram(timing))+panel('Active pipeline ageing','Days at current recruitment stage',analyticsAgeing(timing))+'</div>'+panel('Recruitment by role','Current outcomes by recorded role category',categories?'<div class="table-wrap"><table class="qa-category-table"><thead><tr><th>Role category</th><th>Applications</th><th>Rejected</th><th>Rejection share</th></tr></thead><tbody>'+categories+'</tbody></table></div>':empty('No applications yet.'))+panel('Application timelines','Dated milestones · current stage · missing dates',n?analyticsTimeline(apps,m):empty('No applications yet.'))+'<p class="qa-note">Includes archived records. Median uses days from a dated submission to the first dated non-submission event; it is not necessarily the actual first response. Live history only; no daily snapshot series has been added.</p></div>';
}

function render(){const el=$('content');const focused=document.activeElement;const opportunitySortFocus=focused?.dataset?.opportunitySort;const opportunityRowFocus=focused?.dataset?.opportunityEdit;const sortFocus=focused?.dataset?.registerSort;const sortGroup=focused?.dataset?.sortGroup;const rowFocus=focused?.dataset?.registerEdit;const deadlineFocus=focused?.dataset?.deadlineEdit;const deadlineTableFocus=focused?.dataset?.deadlineTable;const filterFocus=focused?.id==='filter'&&page==='deadlines';const statusFocus=focused?.dataset?.statusChoice;const buttonFocus=['status-toggle','status-clear','status-done'].includes(focused?.id)?focused.id:null;const restore=focused?.id==='search'?{start:focused.selectionStart,end:focused.selectionEnd}:null;el.innerHTML=page==='overview'?overview():page==='history'?history():page==='analytics'?analytics():listPage();if(restore&&$('search')){$('search').focus();$('search').setSelectionRange(restore.start,restore.end)}if($('filter'))$('filter').value=filter;if(statusMenuOpen&&statusFocus)el.querySelector('[data-status-choice="'+statusFocus+'"]')?.focus();else if(buttonFocus)$(buttonFocus)?.focus();else if(opportunitySortFocus)Array.from(el.querySelectorAll('[data-opportunity-sort]')).find(b=>b.dataset.opportunitySort===opportunitySortFocus)?.focus({preventScroll:true});else if(sortFocus)Array.from(el.querySelectorAll('[data-register-sort]')).find(b=>b.dataset.registerSort===sortFocus&&b.dataset.sortGroup===sortGroup)?.focus({preventScroll:true});else if(opportunityRowFocus)Array.from(el.querySelectorAll('[data-opportunity-edit]')).find(r=>r.dataset.opportunityEdit===opportunityRowFocus)?.focus({preventScroll:true});else if(deadlineFocus)Array.from(el.querySelectorAll('[data-deadline-edit]')).find(r=>r.dataset.deadlineEdit===deadlineFocus&&r.dataset.deadlineTable===deadlineTableFocus)?.focus({preventScroll:true});else if(filterFocus)$('filter')?.focus({preventScroll:true});else if(rowFocus)Array.from(el.querySelectorAll('[data-register-edit]')).find(r=>r.dataset.registerEdit===rowFocus)?.focus({preventScroll:true})}
$('content').addEventListener('input',e=>{if(e.target.id==='search'){search=e.target.value;render()}});$('content').addEventListener('change',e=>{if(e.target.dataset.statusChoice&&page==='applications'){const value=e.target.dataset.statusChoice;if(value==='all'){selectedStatuses=[]}else if(applicationFilterStatuses.includes(value)){selectedStatuses=e.target.checked?[...new Set([...selectedStatuses,value])]:selectedStatuses.filter(s=>s!==value)}render();return}if(e.target.id==='filter'){filter=e.target.value;render()}if(e.target.id==='archived'){includeArchived=e.target.checked;render()}});
$('content').addEventListener('click',async e=>{const stage=e.target.closest('[data-pipeline-filter]');if(stage){e.preventDefault();const target=stage.dataset.pipelineFilter;if([...appStatuses,'interview_group','offer_group'].includes(target)){includeArchived=false;changePage('applications');selectedStatuses=expandApplicationStatus(target);render();}return;}const opportunityRow=e.target.closest('[data-opportunity-edit]');if(opportunityRow&&!e.target.closest('a,button,input,select,textarea')){openEditor('opportunities',opportunityRow.dataset.opportunityEdit);return}const deadlineRow=e.target.closest('[data-deadline-edit]');if(deadlineRow){openEditor(deadlineRow.dataset.deadlineTable,deadlineRow.dataset.deadlineEdit);return}const row=e.target.closest('[data-register-edit]');if(row){openEditor('applications',row.dataset.registerEdit);return}const b=e.target.closest('button');if(!b)return;if(b.dataset.opportunitySort&&Object.hasOwn(opportunitySortColumns,b.dataset.opportunitySort)){opportunitySort=nextOpportunitySort(b.dataset.opportunitySort);render();return}if(b.dataset.registerSort&&Object.hasOwn(applicationSortColumns,b.dataset.registerSort)){applicationSort=nextApplicationSort(b.dataset.registerSort);render();return}if(b.id==='status-toggle'){setStatusMenu(!statusMenuOpen);return}if(b.id==='status-clear'){selectedStatuses=[];render();return}if(b.id==='status-done'){setStatusMenu(false,true);return}if(b.dataset.go)changePage(b.dataset.go);if(b.dataset.edit)openEditor(b.dataset.edit,b.dataset.id);if(b.dataset.bookmark){const x=data.opportunities.find(o=>o.id===b.dataset.bookmark);if(x){b.disabled=true;try{await api(`opportunities?id=eq.${encodeURIComponent(x.id)}`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({bookmarked:!x.bookmarked})});await sync()}catch(err){message(err.message,true)}finally{b.disabled=false}}}});
function input(name,label,value='',type='text',required=false,full=false){return `<label${full?' class="full"':''}>${esc(label)}<input name="${esc(name)}" type="${type}" value="${esc(value)}" ${required?'required':''}></label>`}
function select(name,label,vals,value,custom=null,full=false){return `<label${full?' class="full"':''}>${esc(label)}<select name="${esc(name)}">${custom?custom:options(vals,value)}</select></label>`}
function area(name,label,value=''){return `<label class="full">${esc(label)}<textarea name="${esc(name)}">${esc(value)}</textarea></label>`}
function check(name,label,value){return `<label class="checkbox full"><input name="${name}" type="checkbox" ${value?'checked':''}>${esc(label)}</label>`}
function scoreInput(name,label,value){return '<label>'+esc(label)+'<input type="number" min="0" max="10" step="0.1" name="'+esc(name)+'" value="'+esc(value??'')+'"></label>'}
function openEditor(table,id){const row=id?data[table].find(x=>x.id===id):null;if(id&&!row)return;edit={table,id};const x=row||{};const name={applications:'application',deadlines:'deadline',opportunities:'opportunity'}[table];$('editor-title').textContent=(id?'Edit ':'New ')+name;$('delete').hidden=!id;$('editor-error').textContent='';let html='';if(table==='applications'){html=input('company','Company',x.company,'text',true)+input('role_title','Role',x.role_title,'text',true)+select('status','Recruitment status',appStatuses,x.status||'submitted')+input('applied_on','Applied date',x.applied_on,'date')+input('location','Location',x.location)+input('programme_year','Programme year',x.programme_year||2027,'number')+input('role_category','Role category',x.role_category)+input('stage_detail','Stage detail',x.stage_detail)+input('application_url','Application URL',x.application_url,'url',false,true)+area('compensation_notes','Compensation notes',x.compensation_notes)+area('notes','Notes',x.notes)+check('archived','Archive application',x.archived)}else if(table==='opportunities'){html=input('company','Company',x.company,'text',true)+input('role_title','Role',x.role_title,'text',true)+select('status','Opportunity status',opportunityStatuses,x.status||'open')+input('closing_date','Closing date',x.closing_date,'date')+input('location','Location',x.location)+input('programme_year','Programme year',x.programme_year||2027,'number')+input('role_category','Role category',x.role_category)+input('discovered_on','Discovered date',x.discovered_on||today(),'date')+input('application_url','Application URL',x.application_url,'url',false,true)+area('compensation_notes','Compensation estimate (total GBP) and sources',x.compensation_notes)+scoreInput('quant_relevance','Quant relevance (0–10)',x.quant_relevance)+scoreInput('prestige','Prestige (0–10)',x.prestige)+requirementsEditor(x)+area('notes','Notes',x.notes)+check('bookmarked','Bookmark this opportunity',x.bookmarked)}else{const refs=[...data.applications.map(a=>({val:'a:'+a.id,label:a.company+' — '+a.role_title})),...data.opportunities.map(a=>({val:'o:'+a.id,label:a.company+' — '+a.role_title+' (opportunity)'}))];const current=x.application_id?'a:'+x.application_id:x.opportunity_id?'o:'+x.opportunity_id:'';const opts='<option value="">Select a record</option>'+refs.map(r=>`<option value="${esc(r.val)}" ${r.val===current?'selected':''}>${esc(r.label)}</option>`).join('');html=select('reference','Linked application or opportunity',[],null,opts,true)+input('title','Deadline title',x.title,'text',true,true)+select('kind','Deadline type',['application','assessment','interview','follow_up','other'],x.kind||'assessment')+select('status','Deadline status',deadlineStatuses,x.status||'pending')+input('due_on','Due date (no exact time)',x.due_on,'date')+input('due_at','Exact date/time (your device timezone)',x.due_at?localDateTime(x.due_at):'','datetime-local')+area('notes','Notes',x.notes)}$('fields').innerHTML=html;$('editor').showModal()}
function localDateTime(v){const d=new Date(v);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
$('close-editor').onclick=$('cancel').onclick=()=>$('editor').close();
$('editor-form').addEventListener('submit',async e=>{e.preventDefault();const {table,id}=edit;const form=new FormData(e.currentTarget);const body={};for(const [k,v] of form.entries())body[k]=String(v).trim()||null;if(table==='opportunities')for(const [key] of opportunityRequirements)if(Object.hasOwn(body,key))body[key]=parseRequirement(body[key]);for(const key of ['archived','bookmarked'])if(e.currentTarget.elements[key])body[key]=form.has(key);if('programme_year' in body&&body.programme_year!==null)body.programme_year=Number(body.programme_year);for(const key of ['quant_relevance','prestige'])if(key in body&&body[key]!==null){body[key]=Number(body[key]);if(!Number.isFinite(body[key])||body[key]<0||body[key]>10){$('editor-error').textContent='Priority inputs must be between 0 and 10.';return}}if(table==='deadlines'){const ref=body.reference;if(!ref){$('editor-error').textContent='Select a linked record.';return}body.application_id=ref.startsWith('a:')?ref.slice(2):null;body.opportunity_id=ref.startsWith('o:')?ref.slice(2):null;delete body.reference;if(body.due_at&&body.due_on){$('editor-error').textContent='Enter either a due date or an exact time, not both.';return}if(body.due_at)body.due_at=new Date(body.due_at).toISOString()}if(body.application_url&&!safeUrl(body.application_url)){$('editor-error').textContent='Use an http or https URL.';return}const btn=e.currentTarget.querySelector('[type=submit]');btn.disabled=true;$('editor-error').textContent='';try{const rows=await api(table+(id?'?id=eq.'+encodeURIComponent(id):''),{method:id?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(body)});if(!rows?.length)throw new Error('No row saved. Check your access permissions.');if(!id&&table==='applications'){try{await api('application_history',{method:'POST',body:JSON.stringify({application_id:rows[0].id,new_status:rows[0].status,event_on:rows[0].applied_on,notes:'Application added through QuantTrack.'})})}catch(err){message('Saved application, but activity logging failed: '+err.message,true)}}$('editor').close();await sync()}catch(err){$('editor-error').textContent=err.message}finally{btn.disabled=false}});
$('delete').addEventListener('click',async()=>{const {table,id}=edit;if(!id||!confirm(table==='applications'?'Permanently delete this application and its linked deadlines and history? Consider archiving instead.':'Permanently delete this record?'))return;$('delete').disabled=true;try{const rows=await api(table+'?id=eq.'+encodeURIComponent(id),{method:'DELETE',headers:{Prefer:'return=representation'}});if(!rows?.length)throw new Error('No row deleted.');$('editor').close();await sync()}catch(err){$('editor-error').textContent=err.message}finally{$('delete').disabled=false}});
session=readSession();if(session?.access_token&&session?.refresh_token)showWorkspace();else showLogin();

 document.addEventListener('click',e=>{if(statusMenuOpen&&!e.target.closest('#status-dropdown'))setStatusMenu(false)});
 document.addEventListener('keydown',e=>{if(statusMenuOpen&&e.key==='Escape'){e.preventDefault();setStatusMenu(false,true)}});

$('content').addEventListener('keydown',e=>{const opportunityRow=e.target.closest('[data-opportunity-edit]');if(opportunityRow&&e.target===opportunityRow&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openEditor('opportunities',opportunityRow.dataset.opportunityEdit);return}const deadlineRow=e.target.closest('[data-deadline-edit]');if(deadlineRow&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openEditor(deadlineRow.dataset.deadlineTable,deadlineRow.dataset.deadlineEdit);return}const row=e.target.closest('[data-register-edit]');if(row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openEditor('applications',row.dataset.registerEdit)}});
