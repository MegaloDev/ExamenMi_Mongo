import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import './style.css';

const api = axios.create({ baseURL: 'http://localhost:5000/api' });
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
const STATUSES = ['À faire', 'En cours', 'En validation', 'Terminé'];

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('projects');
  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [comments, setComments] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('user1@example.com');
  const [password, setPassword] = useState('');
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');

  const flash = e => setMessage(e.response?.data?.message || e.message || 'Erreur');
  async function loadProjects() { const r = await api.get('/projects'); setProjects(r.data); }
  async function loadTickets(p) { const r = await api.get(`/tickets/project/${p._id}`); setTickets(r.data); }
  async function enterProject(p) { setProject(p); await loadTickets(p); setPage('kanban'); }
  useEffect(() => {
    if (token) api.get('/auth/me').then(r => { setUser(r.data); loadProjects(); }).catch(() => logout());
  }, [token]);
  function logout() { localStorage.removeItem('token'); setToken(null); setUser(null); setProject(null); setPage('projects'); }
  async function login(e) {
    e.preventDefault(); try {
      const r = await api.post('/auth/login', { email, password });
      localStorage.setItem('token', r.data.token); setToken(r.data.token); setUser(r.data.user); setMessage('Connexion réussie.');
    } catch (e) { flash(e); }
  }
  async function register(e) {
    e.preventDefault(); try {
      await api.post('/auth/register', { nom, prenom, email, password });
      setMessage('Compte créé. Connectez-vous.'); setPage('login');
    } catch (e) { flash(e); }
  }
  async function createProject(e) {
    e.preventDefault(); const form = new FormData(e.currentTarget);
    try { await api.post('/projects', { nom: form.get('nom'), description: form.get('description') }); await loadProjects(); setMessage('Projet créé.'); e.currentTarget.reset(); }
    catch (e) { flash(e); }
  }
  async function createTicket(e) {
    e.preventDefault(); const form = new FormData(e.currentTarget);
    try { await api.post('/tickets', { projectId: project._id, titre: form.get('titre'), description: form.get('description'), dateEstimation: form.get('dateEstimation'), assignees: [] }); await loadTickets(project); e.currentTarget.reset(); }
    catch (e) { flash(e); }
  }
  async function changeStatus(t, statut) {
    try { await api.put(`/tickets/${t._id}`, { statut }); await loadTickets(project); }
    catch (e) { flash(e); }
  }
  async function openTicket(t) {
    setSelectedTicket(t); try { const r = await api.get(`/comments/ticket/${t._id}`); setComments(r.data); setPage('ticket'); } catch (e) { flash(e); }
  }
  async function addComment(e) {
    e.preventDefault(); const contenu = new FormData(e.currentTarget).get('contenu');
    try { await api.post('/comments', { ticketId: selectedTicket._id, contenu }); const r = await api.get(`/comments/ticket/${selectedTicket._id}`); setComments(r.data); e.currentTarget.reset(); }
    catch (e) { flash(e); }
  }
  async function showDashboard() { try { const r = await api.get('/dashboard'); setDashboard(r.data); setPage('dashboard'); } catch (e) { flash(e); } }
  async function search(e) { e.preventDefault(); const q = new FormData(e.currentTarget).get('q'); try { const r = await api.get('/tickets/search', { params: { q } }); setTickets(r.data); setPage('search'); } catch (e) { flash(e); } }

  if (!token) return <main className="auth"><section className="panel"><h1>Gestion de tickets</h1><p>UAZ · Application collaborative</p>
    <div className="tabs"><button onClick={() => setPage('login')}>Connexion</button><button onClick={() => setPage('register')}>Inscription</button><button onClick={() => setPage('forgot')}>Mot de passe oublié</button></div>
    {page === 'register' ? <form onSubmit={register}><input placeholder="Nom" value={nom} onChange={e=>setNom(e.target.value)} required/><input placeholder="Prénom" value={prenom} onChange={e=>setPrenom(e.target.value)} required/><input type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} required/><input type="password" placeholder="Mot de passe (8 caractères min.)" value={password} onChange={e=>setPassword(e.target.value)} required minLength="8"/><button>Créer mon compte</button></form>
    : page === 'forgot' ? <Forgot />
    : <form onSubmit={login}><input type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} required/><input type="password" placeholder="Mot de passe" value={password} onChange={e=>setPassword(e.target.value)} required/><button>Se connecter</button></form>}
    {message && <p className="notice">{message}</p>}
  </section></main>;

  return <div className="layout"><header><strong>UAZ · Tickets</strong><nav><button onClick={()=>{setPage('projects');loadProjects();}}>Mes projets</button><button onClick={showDashboard}>Tableau de bord</button><button onClick={()=>setPage('mine')}>Mes tickets</button><button onClick={logout}>Déconnexion</button></nav></header>
    <main className="content"><p className="welcome">Bonjour {user?.prenom || user?.email}</p>{message && <p className="notice">{message}</p>}
      {page === 'projects' && <><h1>Mes projets</h1><form className="inline" onSubmit={createProject}><input name="nom" placeholder="Nom du projet" required/><input name="description" placeholder="Description"/><button>Créer un projet</button></form><div className="cards">{projects.map(p=><article className="card" key={p._id}><h3>{p.nom}</h3><p>{p.description}</p><span>{p.statut}</span><button onClick={()=>enterProject(p)}>Ouvrir</button></article>)}</div></>}
      {page === 'kanban' && project && <><button className="back" onClick={()=>setPage('projects')}>← Projets</button><h1>{project.nom}</h1><form className="inline" onSubmit={createTicket}><input name="titre" placeholder="Titre du ticket" required/><input name="description" placeholder="Description"/><input name="dateEstimation" type="date" required/><button>Ajouter ticket</button></form><div className="board">{STATUSES.map(s=><section className="column" key={s}><h3>{s}</h3>{tickets.filter(t=>t.statut===s).map(t=><article className="ticket" key={t._id}><strong>{t.titre}</strong><p>{t.description}</p><small>Échéance : {new Date(t.dateEstimation).toLocaleDateString()}</small><select value={t.statut} onChange={e=>changeStatus(t,e.target.value)}>{STATUSES.map(x=><option key={x}>{x}</option>)}</select><button onClick={()=>openTicket(t)}>Détails / commentaires</button></article>)}</section>)}</div></>}
      {page === 'ticket' && selectedTicket && <><button className="back" onClick={()=>enterProject(project)}>← Kanban</button><h1>{selectedTicket.titre}</h1><p>{selectedTicket.description}</p><h2>Commentaires</h2>{comments.map(c=><article className="comment" key={c._id}><p>{c.contenu}</p><small>{c.auteur} · {new Date(c.createdAt).toLocaleString()}</small></article>)}<form onSubmit={addComment}><textarea name="contenu" placeholder="Votre commentaire" required/><button>Commenter</button></form></>}
      {page === 'dashboard' && dashboard && <><h1>Tableau de bord</h1><h2>Tickets par statut / projet</h2><pre>{JSON.stringify(dashboard.byStatus,null,2)}</pre><h2>Tickets en retard</h2><pre>{JSON.stringify(dashboard.overdue,null,2)}</pre><h2>Charge de travail</h2><pre>{JSON.stringify(dashboard.workload,null,2)}</pre><h2>Top commentaires</h2><pre>{JSON.stringify(dashboard.mostCommented,null,2)}</pre><h2>Avancement</h2><pre>{JSON.stringify(dashboard.progress,null,2)}</pre></>}
      {page === 'mine' && <Mine />}
      {page === 'search' && <><h1>Résultats de recherche</h1><TicketList tickets={tickets} onOpen={openTicket}/></>}
      <form className="search" onSubmit={search}><input name="q" placeholder="Rechercher des tickets par mots"/><button>Rechercher</button></form>
    </main></div>;
}

function TicketList({tickets,onOpen}) { return <div className="cards">{tickets.map(t=><article className="card" key={t._id}><h3>{t.titre}</h3><p>{t.description}</p><button onClick={()=>onOpen(t)}>Ouvrir</button></article>)}</div>; }
function Mine() {
  const [rows,setRows]=useState([]), [err,setErr]=useState('');
  useEffect(()=>{api.get('/tickets/mine').then(r=>setRows(r.data)).catch(e=>setErr(e.response?.data?.message||e.message));},[]);
  return <><h1>Mes tickets ouverts</h1>{err&&<p>{err}</p>}{rows.map(t=><article className="card" key={t._id}><h3>{t.titre}</h3><p>{t.project?.nom} · {t.statut}</p><small>{new Date(t.dateEstimation).toLocaleDateString()}</small></article>)}</>;
}
function Forgot() {
  const [email,setEmail]=useState(''), [link,setLink]=useState(''), [msg,setMsg]=useState('');
  async function submit(e) { e.preventDefault(); try { const r=await api.post('/auth/forgot-password',{email}); setMsg(r.data.message); setLink(r.data.resetUrl||''); } catch(e) { setMsg(e.response?.data?.message||e.message); } }
  return <form onSubmit={submit}><input type="email" placeholder="Votre email" value={email} onChange={e=>setEmail(e.target.value)} required/><button>Créer un lien</button>{msg&&<p>{msg}</p>}{link&&<p><a href={link}>Ouvrir le lien de réinitialisation</a></p>}</form>;
}
createRoot(document.getElementById('root')).render(<App />);
