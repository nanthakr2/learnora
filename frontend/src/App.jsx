import React, { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, Route, Routes, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Activity as ActivityIcon, Award, Bot, CheckCircle2, ChevronRight, CircleX, Clock3, Eye, EyeOff, FileCheck2,
  Files, LayoutDashboard, Library as LibraryIcon, LogOut, Menu, Search,
  ShieldCheck, Upload as UploadIcon, UserRound, Users, X
} from 'lucide-react';
import api from './services/api';

const AuthContext = createContext(null);
const useAuth = () => useContext(AuthContext);

function App() {
  const [user,setUser] = useState(() => {
    const path = window.location.pathname;
    const role = path.startsWith('/admin') ? 'admin' : path.startsWith('/student') ? 'student' : null;
    if (role) {
      try {
        const roleUser = JSON.parse(localStorage.getItem(`studyUser_${role}`) || 'null');
        if (roleUser?.role === role) return roleUser;
        const legacyUser = JSON.parse(localStorage.getItem('studyUser') || 'null');
        if (legacyUser?.role === role) return legacyUser;
      } catch { return null; }
      return null;
    }
    try { return JSON.parse(localStorage.getItem('studyUser') || 'null'); } catch { return null; }
  });
  const login = (data) => {
    const role = data.user.role;
    localStorage.setItem(`studyToken_${role}`, data.token);
    localStorage.setItem('studyToken', data.token);
    localStorage.setItem(`studyUser_${role}`, JSON.stringify(data.user));
    localStorage.setItem('studyUser', JSON.stringify(data.user));
    setUser(data.user);
  };
  const logout = () => {
    if (user?.role) localStorage.removeItem(`studyToken_${user.role}`);
    localStorage.removeItem('studyToken');
    localStorage.removeItem('studyUser');
    setUser(null);
  };
  return <AuthContext.Provider value={{user,login,logout}}><Routes>
    <Route path="/" element={<Navigate to="/login" replace/>}/>
    <Route path="/login" element={<Login/>}/>
    <Route path="/register" element={<Register/>}/>
    <Route path="/credits" element={<Credits/>}/>
    <Route path="/admin-login" element={<AdminLogin/>}/>
    <Route path="/admin/setup" element={<AdminSetup/>}/>
    <Route path="/admin/reset" element={<AdminReset/>}/>
    <Route path="/student/*" element={<Protected role="student"><StudentApp/></Protected>}/>
    <Route path="/admin/*" element={<Protected role="admin"><AdminApp/></Protected>}/>
  </Routes></AuthContext.Provider>;
}

function Protected({role,children}) {
  const {user}=useAuth();
  if (!user) return <Navigate to={role==='admin'?'/admin-login':'/login'} replace/>;
  if (user.role!==role) return <Navigate to={role==='admin'?'/admin-login':'/login'} replace/>;
  return children;
}

function Logo({dark=false}) { return <div className={`brand ${dark?'dark':''}`}><span className="brand-emblem"><img src="/jmc-emblem.png" alt="JMC emblem"/></span><div>JMC Study Portal<small>Academic Resources</small></div></div>; }
function PasswordInput({name='password',onChange,minLength,required=true}) {
  const [visible,setVisible]=useState(false);
  return <div className="password-field">
    <input name={name} type={visible?'text':'password'} onChange={onChange} minLength={minLength} required={required}/>
    <button type="button" onClick={()=>setVisible(!visible)} aria-label={visible?'Hide password':'Show password'}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button>
  </div>;
}
function AuthPage({admin=false,setup=false,reset=false}) {
  const {login}=useAuth(), navigate=useNavigate(), [busy,setBusy]=useState(false), [error,setError]=useState('');
  const [form,setForm]=useState({});
  const change=e=>setForm({...form,[e.target.name]:e.target.value});
  const submit=async e=>{
    e.preventDefault(); setBusy(true); setError('');
    try {
      const url=reset?'/admin/reset-password':setup?'/admin/setup':admin?'/admin/login':'/auth/login';
      const {data}=await api.post(url,form);
      if (setup || reset) { navigate('/admin-login'); return; }
      login(data); navigate(admin?'/admin/dashboard':'/student/dashboard');
    } catch(err) { setError(err.response?.data?.message || 'Unable to sign in'); } finally { setBusy(false); }
  };
  return <div className="auth-shell"><section className="auth-hero"><Logo dark/><div><h1>{setup?'Secure admin setup':reset?'Reset admin password':'Access your academic workspace.'}</h1><p>Find, share and manage trusted study materials.</p></div></section>
    <main className="auth-card"><Logo/><h2>{setup?'Create initial admin':reset?'Reset admin password':admin?'Admin sign in':'Student sign in'}</h2>
      {error&&<div className="alert error">{error}</div>}
      <form onSubmit={submit}>
        {setup&&<label>Name<input name="name" onChange={change} required/></label>}
        {(setup||reset)&&<label>Setup key<PasswordInput name="setupKey" onChange={change}/></label>}
        <label>Email address<input name="email" type="email" onChange={change} required/></label>
        {(!reset&&!setup)&&<label>Password<PasswordInput onChange={change} minLength={undefined}/></label>}
        {(reset||setup)&&<label>Password<PasswordInput onChange={change} minLength={10}/></label>}
        <button className="btn primary" disabled={busy}>{busy?'Please wait…':reset?'Reset password':setup?'Create admin':'Sign in'}</button>
      </form>
      {!admin&&!setup&&<p className="auth-switch">New student? <Link to="/register">Create account</Link> · <Link to="/credits">Credits</Link></p>}
      {admin&&<p className="auth-switch"><Link to="/admin/reset">Reset with setup key</Link> · <Link to="/login">Student login</Link></p>}
      {reset&&<p className="auth-switch"><Link to="/admin-login">Back to admin sign in</Link></p>}
    </main></div>;
}
function Login(){return <AuthPage/>}
function AdminLogin(){return <AuthPage admin/>}
function AdminSetup(){return <AuthPage setup/>}
function AdminReset(){return <AuthPage reset/>}

function Credits(){
  const location=useLocation();
  const standalone=!location.pathname.startsWith('/student/');
  const content=<div className="credits-content">
    <div className="credits-heading">
      <span className="credits-kicker"><Award size={16}/>Project credits</span>
      <h1>People behind JMC Study Portal</h1>
      <p>With appreciation for the guidance and support that made this academic portal possible.</p>
    </div>
    <section className="developer-credit">
      <div className="developer-mark">SN</div>
      <div>
        <small>Developer</small>
        <h2>Mr.S.Nantha kumar</h2>
        <p>III BSc Computer Science</p>
      </div>
    </section>
    <div className="credits-grid">
      {[
        {name:'Mr.Nathar basha',role:'Database',initial:'NB'},
        {name:'Mr.Prabhu',role:'Tester',initial:'MP'}
      ].map(person=><article className="credit-card" key={person.name}>
        <div className="credit-avatar">{person.initial}</div>
        <div>
          <small>{person.role}</small>
          <h2>{person.name}</h2>
          <p>III BSc Computer Science</p>
        </div>
      </article>)}
    </div>
  </div>;
  if (!standalone) return content;
  return <div className="credits-page"><header><Logo/><Link className="btn" to="/login">Back to student login</Link></header>{content}</div>;
}

function Register(){
  const {login}=useAuth(), navigate=useNavigate(), [busy,setBusy]=useState(false), [error,setError]=useState('');
  const [form,setForm]=useState({});
  const change=e=>setForm({...form,[e.target.name]:e.target.value});
  const submit=async e=>{e.preventDefault();setBusy(true);setError('');
    try { const {data}=await api.post('/auth/register', {...form,registerNumber:form.registerNumber});login(data);navigate('/student/dashboard');}
    catch(err){setError(err.response?.data?.message||'Registration failed')}finally{setBusy(false)}};
  return <div className="auth-shell"><section className="auth-hero"><Logo dark/><h1>Join the learning community.</h1></section>
    <main className="auth-card register-card"><Logo/><h2>Create student account</h2>{error&&<div className="alert error">{error}</div>}
      <form onSubmit={submit} className="grid two">
        <label>Full name<input name="name" onChange={change} required/></label>
        <label>Email<input name="email" type="email" onChange={change} required/></label>
        <label>Register number<input name="registerNumber" onChange={change} required/></label>
        <label>Department<input name="department" onChange={change} required/></label>
        <label>Year<select name="year" onChange={change} required><option value="">Select</option><option>I</option><option>II</option><option>III</option><option>IV</option></select></label>
        <label>Semester<select name="semester" onChange={change} required><option value="">Select</option>{[1,2,3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label>
        <label className="span-two">Password<PasswordInput onChange={change} minLength={6}/></label>
        <button className="btn primary span-two" disabled={busy}>{busy?'Creating…':'Create account'}</button>
      </form><p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
    </main></div>;
}

function Shell({admin=false,children}) {
  const {logout,user}=useAuth(), navigate=useNavigate(), [open,setOpen]=useState(false);
  useEffect(()=>{
    if(!admin)return;
    const token=localStorage.getItem('studyToken_admin') || localStorage.getItem('studyToken');
    if(!token)return;
    const events=new EventSource(`/api/admin/events?token=${encodeURIComponent(token)}`);
    events.addEventListener('moderation-update',(event)=>{
      if(event.data && event.data.includes('"type":"connected"')) return;
      window.dispatchEvent(new Event('portal-moderation-update'));
    });
    return ()=>events.close();
  },[admin]);
  const base=admin?'admin':'student';
  const links=admin
    ?[['dashboard','Dashboard',LayoutDashboard],['pending','Pending Approvals',Clock3],['approved','Approved Materials',FileCheck2],['rejected','Rejected Materials',X],['students','Student Management',Users],['activity','Upload History',ActivityIcon],['moderation-history','Moderation Audit',ShieldCheck],['profile','Admin Profile',ShieldCheck]]
    :[['dashboard','Dashboard',LayoutDashboard],['upload','Upload Material',UploadIcon],['library','Material Library',LibraryIcon],['uploads','My Uploads',Files],['assistant','Study Assistant',Bot],['credits','Credits',Award],['profile','Profile',UserRound]];
  const signout=()=>{logout();navigate(admin?'/admin-login':'/login')};
  const displayedName=admin?'Mr.S.Nantha kumar':user.name;
  return <div className="app-shell"><aside className={open?'open':''}><div className="sidebar-brand"><Logo/><button className="sidebar-close" onClick={()=>setOpen(false)} aria-label="Close menu"><X size={19}/></button></div><p className="nav-label">Workspace</p><nav>{links.map(([path,label,Icon])=><Link key={path} to={`/${base}/${path}`}><Icon size={18}/><span>{label}</span><ChevronRight className="nav-arrow" size={15}/></Link>)}</nav><button className="logout" onClick={signout}><LogOut size={17}/>Logout</button></aside>
    {open&&<button className="sidebar-backdrop" onClick={()=>setOpen(false)} aria-label="Close menu"/>}
    <div className="main-area"><header><button className="menu" onClick={()=>setOpen(!open)} aria-label="Open menu"><Menu size={21}/></button><div className="header-search"><Search size={17}/><span>Search workspace</span></div><div className="header-profile"><span className="avatar">{String(displayedName||'U').charAt(0).toUpperCase()}</span><div><strong>{displayedName}</strong><small>{admin?'Administrator':'Student'}</small></div></div></header><main>{children}</main></div></div>;
}

function StudentApp(){
  return <Shell><Routes>
    <Route path="dashboard" element={<StudentDashboard/>}/><Route path="upload" element={<Upload/>}/>
    <Route path="library" element={<Library/>}/><Route path="uploads" element={<StudentUploads/>}/><Route path="assistant" element={<StudyAssistant/>}/><Route path="credits" element={<Credits/>}/><Route path="profile" element={<Profile/>}/>
    <Route path="*" element={<Navigate to="dashboard"/>}/>
  </Routes></Shell>;
}
function AdminApp(){
  return <Shell admin><Routes>
    <Route path="dashboard" element={<AdminDashboard/>}/><Route path="pending" element={<ApprovalPage status="PENDING"/>}/>
    <Route path="approved" element={<ApprovalPage status="APPROVED"/>}/><Route path="rejected" element={<ApprovalPage status="REJECTED"/>}/>
    <Route path="students" element={<Students/>}/><Route path="activity" element={<Activity/>}/><Route path="moderation-history" element={<ModerationHistory/>}/><Route path="profile" element={<Profile admin/>}/>
    <Route path="*" element={<Navigate to="dashboard"/>}/>
  </Routes></Shell>;
}

const useData=(url)=>{
  const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const load=async()=>{setLoading(true);try{const r=await api.get(url);setData(r.data)}catch(e){setError(e.response?.data?.message||'Unable to load data')}finally{setLoading(false)}};
  useEffect(()=>{load()},[url]);return {data,loading,error,reload:load};
};
function Page({title,subtitle,children}){return <><div className="page-heading"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div></div>{children}</>}
function Stat({label,value,color,icon}) {
  const Icon = icon || (color==='pending'?Clock3:color==='approved'?CheckCircle2:color==='rejected'?CircleX:color==='total'?Files:Users);
  return <div className="stat">
    <div className={`stat-icon ${color||''}`}><Icon size={22} strokeWidth={2.2}/></div>
    <div><strong>{value??0}</strong><span>{label}</span></div>
  </div>;
}

function StudentDashboard(){
  const {data,loading,error}=useData('/student/dashboard');
  const s=data?.stats||{};
  return <Page title="Student Dashboard" subtitle="Overview of your study material submissions">
    {error&&<div className="alert error">{error}</div>}
    {loading?<Loader/>:<><div className="stats">{['total','approved','pending','rejected'].map(k=><Stat key={k} label={k[0].toUpperCase()+k.slice(1)+' materials'} value={s[k]} color={k}/>)}</div>
    <section className="panel"><h3>Recently uploaded</h3><MaterialTable items={data.recent}/></section></>}
  </Page>
}
function Loader(){return <div className="loader">Loading…</div>}
function Status({value}){return <span className={`status ${value.toLowerCase()}`}>{value}</span>}
function MaterialTable({items=[]}){return <div className="table-wrap"><table><thead><tr><th>Title</th><th>Subject</th><th>Department</th><th>Status</th><th>Uploaded</th></tr></thead><tbody>{items.map(m=><tr key={m.id}><td>{m.title}</td><td>{m.subject}</td><td>{m.department}</td><td><Status value={m.status}/></td><td>{formatDate(m.uploaded_at)}</td></tr>)}</tbody></table>{!items.length&&<p className="empty">No materials found.</p>}</div>}
function formatDate(v){return v?new Date(v).toLocaleDateString():'-'}

function Upload(){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const submit=async e=>{e.preventDefault();setBusy(true);setMessage('');
    try{await api.post('/student/upload',new FormData(e.currentTarget));setMessage('Your study material has been uploaded successfully. It is waiting for admin approval.');e.target.reset();}
    catch(err){setMessage(err.response?.data?.message||'Upload failed')}finally{setBusy(false)}};
  return <Page title="Upload Material" subtitle="Submitted documents remain hidden until approved">
    {message&&<div className="alert">{message}</div>}<form className="panel form" onSubmit={submit}>
      <div className="grid two"><label>Material title<input name="title" required/></label><label>Subject<input name="subject" required/></label>
      <label>Department<input name="department" required/></label><label>Semester<select name="semester" required><option value="">Select</option>{[1,2,3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label>
      <label>Academic year<input name="academicYear" placeholder="2025-2026" required/></label><label>Document<input name="file" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx" required/></label>
      <label className="span-two">Description<textarea name="description" rows="4"/></label></div><button className="btn primary" disabled={busy}>{busy?'Uploading…':'Upload for approval'}</button>
    </form>
  </Page>
}

function Library(){
  const [filters,setFilters]=useState({}),[items,setItems]=useState([]),[loading,setLoading]=useState(true);
  const load=async()=>{setLoading(true);const r=await api.get('/materials',{params:filters});setItems(r.data);setLoading(false)};
  useEffect(()=>{load()},[]);
  const change=e=>setFilters({...filters,[e.target.name]:e.target.value});
  const download=async m=>{
    const r=await api.get(`/materials/${m.id}/download`,{responseType:'blob'});
    const url=URL.createObjectURL(r.data),a=document.createElement('a');a.href=url;a.download=m.original_filename;a.click();URL.revokeObjectURL(url);
  };
  return <Page title="Material Library" subtitle="Approved resources available to students">
    <div className="filters"><input name="search" placeholder="Search title or subject" onChange={change}/><input name="department" placeholder="Department" onChange={change}/><input name="semester" placeholder="Semester" onChange={change}/><input name="academicYear" placeholder="Academic year" onChange={change}/><select name="fileType" onChange={change}><option value="">All types</option><option>pdf</option><option>doc</option><option>docx</option><option>ppt</option><option>pptx</option></select><button className="btn" onClick={load}>Search</button></div>
    {loading?<Loader/>:<div className="cards">{items.map(m=><article className="material-card" key={m.id}><span className="file-type">{m.file_type.toUpperCase()}</span><h3>{m.title}</h3><p>{m.subject} · {m.department}</p><small>Semester {m.semester} · {m.academic_year}</small><button className="btn" onClick={()=>download(m)}>Download</button></article>)}</div>}
  </Page>
}
function StudentUploads(){
  const {data,loading}=useData('/student/materials');
  return <Page title="My Uploads" subtitle="Track approval status and feedback">{loading?<Loader/>:<><MaterialTable items={data||[]}/>{(data||[]).filter(m=>m.status==='REJECTED').map(m=><div className="reject-note" key={m.id}><strong>{m.title}</strong>: {m.rejection_reason}</div>)}</>}</Page>
}
function Profile({admin=false}){
  const {user}=useAuth(), [data,setData]=useState(admin?{...user,name:'Mr.S.Nantha kumar'}:null);
  useEffect(()=>{if(!admin)api.get('/student/profile').then(r=>setData(r.data))},[admin]);
  if(!data)return <Loader/>;
  return <Page title={admin?'Admin Profile':'Student Profile'}><div className="profile panel">{Object.entries(data).filter(([k])=>!['password','role'].includes(k)).map(([k,v])=><div key={k}><small>{k.replace('_',' ')}</small><strong>{v||'-'}</strong></div>)}</div></Page>
}

function AdminDashboard(){
  const {data,loading,reload}=useData('/admin/dashboard');
  const m=data?.materials||{};
  useEffect(()=>{
    const refresh=()=>reload();
    window.addEventListener('portal-moderation-update',refresh);
    return ()=>window.removeEventListener('portal-moderation-update',refresh);
  },[]);
  return <Page title="Admin Dashboard" subtitle="Portal overview">{loading?<Loader/>:<div className="stats">
    <Stat label="Registered students" value={data.students} icon={Users}/>
    <Stat label="Total materials" value={m.total} icon={Files}/>
    <Stat label="Pending" value={m.pending} color="pending" icon={Clock3}/>
    <Stat label="AI auto-approved" value={m.ai_safe} color="approved" icon={ShieldCheck}/>
    <Stat label="AI flagged" value={m.ai_flagged} color="pending" icon={ActivityIcon}/>
    <Stat label="AI rejected" value={m.ai_rejected} color="rejected" icon={CircleX}/>
    <Stat label="Processing" value={m.processing} color="pending" icon={Clock3}/>
    <Stat label="Approved" value={m.approved} color="approved" icon={CheckCircle2}/>
    <Stat label="Rejected" value={m.rejected} color="rejected" icon={CircleX}/>
  </div>}</Page>
}
function ApprovalPage({status}){
  const path=status.toLowerCase(),{data,loading,reload}=useData(`/admin/${path}`),[modal,setModal]=useState(null),[reason,setReason]=useState('');
  const act=async(id,type)=>{
    if(type==='reject'&&!reason.trim())return;
   try {
     await api.put(`/admin/materials/${id}/${type}`, type==='reject'?{reason}:{});
     setModal({notice:true,message:type==='approve'?'Material approved successfully.':'Material rejected successfully.'});
     setReason(''); reload();
   } catch(error) {
     setModal({notice:true,message:error.response?.data?.message || 'The action could not be completed.'});
   }
  };
  const view=async m=>{
    if(m.file_type==='pdf'){const r=await api.get(`/admin/materials/${m.id}/file`,{responseType:'blob'});setModal({preview:true,title:m.title,url:URL.createObjectURL(r.data)})}
    else window.open('about:blank','_blank')?.document.write('For this document format, use Download for inspection.');
  };
  const download=async m=>{const r=await api.get(`/admin/materials/${m.id}/file`,{responseType:'blob'});const u=URL.createObjectURL(r.data),a=document.createElement('a');a.href=u;a.download=m.original_filename;a.click();URL.revokeObjectURL(u)};
  const retryAI=async id=>{try{await api.post(`/admin/materials/${id}/retry-ai`);reload()}catch(error){setModal({notice:true,message:error.response?.data?.message||'Retry could not be started.'})}};
  const deleteMaterial=async m=>{
    if(!window.confirm(`Permanently delete "${m.title}"? This cannot be undone.`))return;
    try { await api.delete(`/admin/materials/${m.id}`); reload(); }
    catch(error) { setModal({notice:true,message:error.response?.data?.message||'Material could not be deleted.'}); }
  };
  return <Page title={`${status[0]+status.slice(1).toLowerCase()} Materials`}><div className="table-wrap">{loading?<Loader/>:<table><thead><tr><th>ID</th><th>Title</th><th>Student</th><th>Department</th><th>Subject</th><th>Date</th><th>AI result</th><th>Status</th><th>Actions</th></tr></thead><tbody>{(data||[]).map(m=><tr key={m.id}><td>{m.id}</td><td>{m.title}</td><td>{m.student_name}</td><td>{m.department}</td><td>{m.subject}</td><td>{formatDate(m.uploaded_at)}</td><td>{m.ai_status||'PROCESSING'}{m.ai_report&&<small title={m.ai_report}>ⓘ</small>}</td><td><Status value={m.status}/></td><td className="actions"><button onClick={()=>view(m)}>View</button><button onClick={()=>download(m)}>Download</button>{status==='PENDING'&&<><button onClick={()=>act(m.id,'approve')}>Approve PDF</button><button onClick={()=>setModal({reject:true,id:m.id,title:m.title})}>Reject PDF</button><button onClick={()=>retryAI(m.id)}>Retry AI</button></>}<button onClick={()=>deleteMaterial(m)}>Delete</button></td></tr>)}</tbody></table>}</div>
    {modal&&<div className="modal-backdrop">
      <div className={`modal ${modal.preview?'wide':''}`}>
        <button className="close" onClick={()=>setModal(null)}>×</button>
        {modal.preview&&<><h3>{modal.title}</h3><iframe src={modal.url} title="Document preview"/></>}
        {modal.notice&&<><h3>Update</h3><p>{modal.message}</p><button className="btn primary" onClick={()=>setModal(null)}>OK</button></>}
        {modal.reject&&<><h3>Reject {modal.title}</h3><p>Enter a rejection reason.</p><textarea value={reason} onChange={e=>setReason(e.target.value)} required/><div><button className="btn" onClick={()=>setModal(null)}>Cancel</button><button className="btn danger" onClick={()=>act(modal.id,'reject')}>Reject material</button></div></>}
      </div>
    </div>}
  </Page>
}
function Students(){const {data,loading}=useData('/admin/students');return <Page title="Student Management">{loading?<Loader/>:<div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Register no.</th><th>Department</th><th>Year</th><th>Semester</th></tr></thead><tbody>{(data||[]).map(s=><tr key={s.id}><td>{s.name}</td><td>{s.email}</td><td>{s.register_number}</td><td>{s.department}</td><td>{s.year}</td><td>{s.semester}</td></tr>)}</tbody></table></div>}</Page>}
function Activity(){const {data,loading}=useData('/admin/activity');return <Page title="Upload History">{loading?<Loader/>:<div className="table-wrap"><table><thead><tr><th>Material ID</th><th>Action</th><th>Reason</th><th>Date</th></tr></thead><tbody>{(data||[]).map(a=><tr key={a.id}><td>{a.material_id}</td><td><Status value={a.action}/></td><td>{a.rejection_reason||'-'}</td><td>{formatDate(a.created_at)}</td></tr>)}</tbody></table></div>}</Page>}

function ModerationHistory(){
  const {data,loading}=useData('/admin/moderation-history');
  return <Page title="Permanent Moderation Audit" subtitle="Human decisions and AI context">{loading?<Loader/>:<div className="table-wrap"><table><thead><tr><th>Document</th><th>Student</th><th>AI result</th><th>Human decision</th><th>Reason</th><th>Admin</th><th>Previous</th><th>Updated</th><th>Date</th></tr></thead><tbody>{(data||[]).map(h=><tr key={h.id}><td>{h.document_name}</td><td>{h.student_name}</td><td>{h.ai_result||'-'}</td><td><Status value={h.human_decision}/></td><td>{h.reason||'-'}</td><td>{h.admin_name} (ID {h.admin_id})</td><td>{h.previous_status||'-'}</td><td>{h.updated_status}</td><td>{formatDate(h.created_at)}</td></tr>)}</tbody></table></div>}</Page>;
}

function cleanAssistantText(text) {
  const textarea = document.createElement('textarea');
  textarea.innerHTML = String(text);
  let cleaned = textarea.value;
  return cleaned
    .replace(/\\n/g,'\n')
    .replace(/<br\s*\/?>/gi,'\n')
    .replace(/<\/(?:p|div|li)>/gi,'\n')
    .replace(/[ \t]+\n/g,'\n')
    .replace(/\n{3,}/g,'\n\n')
    .trim();
}

function AssistantMessage({text}) {
  const lines = cleanAssistantText(text).split('\n').map(line=>line.trim()).filter(Boolean);
  return <div className="assistant-message">
    {lines.map((line,index)=>{
      const markdownHeading = /^(#{1,6})\s+(.+)/.exec(line);
      if (markdownHeading) {
        const level = Math.min(markdownHeading[1].length,3);
        const Heading = level === 1?'h2':level === 2?'h3':'h4';
        return <Heading className="answer-heading" key={index}>{markdownHeading[2].replace(/\*\*(.*?)\*\*/g,'$1')}</Heading>;
      }
      const numbered = /^(\d+)[.)]\s*(.+)/.exec(line);
      const bullet = /^[-*•]\s+(.+)/.exec(line);
      const cleanInline = value=>value.replace(/\*\*(.*?)\*\*/g,'$1').replace(/`([^`]+)`/g,'$1');
      if (numbered) return <div className="answer-point" key={index}><span>{numbered[1]}</span><p>{cleanInline(numbered[2])}</p></div>;
      if (bullet) return <div className="answer-bullet" key={index}><span>•</span><p>{cleanInline(bullet[1])}</p></div>;
      return <p key={index}>{cleanInline(line)}</p>;
    })}
  </div>;
}

function StudyAssistant(){
  const [materials,setMaterials]=useState([]),[materialId,setMaterialId]=useState(''),[question,setQuestion]=useState('');
  const [messages,setMessages]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{api.get('/student/ai/materials').then(r=>setMaterials(r.data)).catch(e=>setError(e.response?.data?.message||'Unable to load materials'))},[]);
  const ask=async e=>{
    e.preventDefault(); if(!materialId||!question.trim()) return;
    const userQuestion=question.trim(); setQuestion(''); setBusy(true); setError('');
    setMessages(current=>[...current,{role:'user',text:userQuestion}]);
    try {
      const {data}=await api.post('/student/ai/chat',{materialId:Number(materialId),question:userQuestion});
      setMessages(current=>[...current,{role:'assistant',text:data.answer||'No answer generated.'}]);
    } catch(e) {
      if (!e.response) setError('Cannot reach the AI backend. Confirm the backend is running on port 5000.');
      else setError(e.response?.data?.message || `The AI assistant could not answer (${e.response.status})`);
    }
    finally { setBusy(false); }
  };
  return <Page title="Study Assistant" subtitle="Ask questions grounded in an approved PDF">
    {error&&<div className="alert error">{error}</div>}
    <div className="assistant panel">
      <label>Approved material<select value={materialId} onChange={e=>setMaterialId(e.target.value)}><option value="">Select a PDF</option>{materials.filter(m=>m.file_type==='pdf').map(m=><option key={m.id} value={m.id}>{m.title} — {m.subject}</option>)}</select></label>
      <div className="quick-actions">
        {[2,5,10].map(mark=><button type="button" className="btn" key={mark} onClick={()=>setQuestion(`Write a clean ${mark}-mark exam answer from this material. Use an introduction, clear headings, and concise key points.`)}>{mark}-mark answer</button>)}
        <button type="button" className="btn" onClick={()=>setQuestion('Create neat study notes from this material with headings, key concepts, and short definitions.')}>Study notes</button>
        <button type="button" className="btn" onClick={()=>setQuestion('Extract important questions and provide clear answers from this material.')}>Important Q&A</button>
        <button type="button" className="btn" onClick={()=>setQuestion('Explain the important topics from this material in simple words.')}>Explain simply</button>
      </div>
      <div className="chat-log">{messages.length?messages.map((m,i)=><div className={`chat-message ${m.role}`} key={i}>{m.role==='assistant'?<AssistantMessage text={m.text}/>:<p>{m.text}</p>}</div>):<p className="empty">Select an approved PDF and ask a question.</p>}</div>
      <form className="chat-form" onSubmit={ask}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask from this study material…" required/><button className="btn primary" disabled={busy||!materialId}>{busy?'Thinking…':'Ask'}</button></form>
    </div>
  </Page>
}

export default App;
