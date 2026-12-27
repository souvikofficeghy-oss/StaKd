import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = id => document.getElementById(id);
let user = null, chosen = null, contributions = [], loginStats = {login_days:0,current_streak:0};
const money = n => Number(n || 0).toLocaleString('en-IN');
const setMsg = (id, msg, good=false) => { $(id).textContent=msg; $(id).style.color=good?'#438052':'#a34b36'; };

function showApp(on) { $('auth').classList.toggle('hidden',on); $('app').classList.toggle('hidden',!on); $('signout').classList.toggle('hidden',!on); }
function configMessage() {
  if (!supabase) setMsg('authmsg','Setup needed: add your Supabase URL and anon key to .env. See README.');
}
async function recordLoginDay() {
  const today = new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
  const {data:existing} = await supabase.from('login_days').select('login_date').eq('user_id',user.id).eq('login_date',today).maybeSingle();
  if (!existing) await supabase.from('login_days').insert({user_id:user.id,login_date:today});
}
async function loadData() {
  const [{data:cs,error:cErr},{data:days,error:dErr}] = await Promise.all([
    supabase.from('contributions').select('*').order('created_at',{ascending:false}),
    supabase.from('login_days').select('login_date').order('login_date')
  ]);
  if(cErr) throw cErr; if(dErr) throw dErr;
  contributions=cs||[];
  const dates=(days||[]).map(x=>x.login_date);
  loginStats.login_days=dates.length;
  let streak=0, cursor=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
  const set=new Set(dates);
  while(set.has(cursor)){streak++; const d=new Date(cursor+'T12:00:00');d.setDate(d.getDate()-1);cursor=d.toLocaleDateString('en-CA');}
  loginStats.current_streak=streak;
  render();
}
function render() {
  const approved=contributions.filter(x=>x.status==='approved');
  const total=approved.reduce((s,x)=>s+Number(x.amount),0);
  const pct=Math.round(total/66795*100);
  $('total').textContent=money(total);$('percent').textContent=pct+'%';$('bar').style.width=Math.min(pct,100)+'%';
  $('done').textContent=approved.length+'/365';$('remaining').textContent='₹'+money(66795-total);
  $('logins').textContent=loginStats.login_days;$('streak').textContent=loginStats.current_streak+' days';
  const used=new Map(contributions.filter(x=>x.status!=='rejected').map(x=>[Number(x.amount),x.status]));
  $('grid').innerHTML='';
  for(let n=1;n<=365;n++){
    const status=used.get(n);const b=document.createElement('button');
    b.className='number '+(status==='approved'?'completed':status==='pending'?'pending':'')+(chosen===n?' selected-number':'');
    b.textContent=n;b.title=status?`${n}: ${status}`:`Select ₹${n}`;
    b.disabled=!!status;b.addEventListener('click',()=>{chosen=n;$('selected').textContent='₹'+n;$('submit').disabled=false;renderGridSelection();});
    $('grid').appendChild(b);
  }
  const hist=$('history');hist.innerHTML='';
  if(!contributions.length){hist.innerHTML='<p class="muted">No contributions yet.</p>';return;}
  contributions.forEach(x=>{
    const row=document.createElement('div');row.className='history-row';
    const left=document.createElement('div');left.innerHTML=`<b>₹${money(x.amount)}</b><small>${new Date(x.created_at).toLocaleString('en-IN')}</small><small>Ref: ${escapeHtml(x.transaction_ref)}</small>`;
    const right=document.createElement('span');right.className='status '+x.status;right.textContent=x.status;
    row.append(left,right);hist.appendChild(row);
  });
}
function renderGridSelection(){[...$('grid').children].forEach((b,i)=>b.classList.toggle('selected-number',i+1===chosen));}
function escapeHtml(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

$('signup').onclick=async()=>{
  if(!supabase)return configMessage();
  try{const {error}=await supabase.auth.signUp({email:$('email').value,password:$('password').value});if(error)throw error;setMsg('authmsg','Account created. Check your email to confirm your address.',true);}catch(e){setMsg('authmsg',e.message);}
};
$('signin').onclick=async()=>{
  if(!supabase)return configMessage();
  try{const {data,error}=await supabase.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)throw error;user=data.user;await recordLoginDay();showApp(true);await loadData();}catch(e){setMsg('authmsg',e.message);}
};
$('signout').onclick=async()=>{await supabase.auth.signOut();user=null;showApp(false);};
$('submit').onclick=async()=>{
  if(!chosen||!user)return;
  const ref=$('txn').value.trim(),file=$('proof').files[0];
  if(!ref||!file){setMsg('submitmsg','Transaction reference and screenshot are both required.');return;}
  if(!/^[a-zA-Z0-9-]{6,80}$/.test(ref)){setMsg('submitmsg','Please enter a valid transaction reference (6–80 letters/numbers/hyphens).');return;}
  try{
    $('submit').disabled=true;setMsg('submitmsg','Uploading proof…',true);
    const ext=file.name.split('.').pop().toLowerCase();const path=`${user.id}/${crypto.randomUUID()}.${ext}`;
    const {error:upErr}=await supabase.storage.from('payment-proofs').upload(path,file,{upsert:false,contentType:file.type});
    if(upErr)throw upErr;
    const {error:inErr}=await supabase.from('contributions').insert({user_id:user.id,amount:chosen,transaction_ref:ref,proof_path:path,status:'pending'});
    if(inErr)throw inErr;
    chosen=null;$('selected').textContent='Choose a square below';$('txn').value='';$('proof').value='';
    setMsg('submitmsg','Submitted for verification. Your number is reserved while pending.',true);
    await loadData();
  }catch(e){setMsg('submitmsg',e.message);$('submit').disabled=false;}
};
if(supabase){
  supabase.auth.getSession().then(async({data})=>{if(data.session){user=data.session.user;await recordLoginDay();showApp(true);try{await loadData();}catch(e){setMsg('submitmsg',e.message);}}});
}else configMessage();
