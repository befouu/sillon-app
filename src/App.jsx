import React, { useState, useEffect, useRef } from 'react';
import { Search, Plus, Camera, X, Pencil, Trash2, MapPin, LogIn, ChevronLeft, ScanLine, Sparkles, Image as ImageIcon, LogOut } from 'lucide-react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { supabase, configError } from './supabaseClient.js';

const C = {
  ink: '#121212',
  paper: '#FAFAF8',
  red: '#D7263D',
  grey: '#6B6B65',
  faint: '#DEDCD3',
  amber: '#C9A227',
  teal: '#1E6F66',
};

const GENRES = ['Jazz', 'Rock', 'Chanson française', 'Électronique', 'Classique', 'Autre'];
const GENRE_COLOR = {
  Jazz: C.amber,
  Rock: C.red,
  'Chanson française': C.ink,
  'Électronique': C.teal,
  Classique: C.grey,
  Autre: C.grey,
};
const FORMATS = ['LP', 'EP', 'Single', 'Coffret'];

const SEED = [
  { titre: 'Kind of Blue', artiste: 'Miles Davis', label: 'Columbia', annee: '1959', genre: 'Jazz', format: 'LP', codeBarre: '0602527350091', etat: 'Très bon (VG+)', emplacement: 'Bac 1', notes: '', pochettePhoto: '', etatPhoto: '' },
  { titre: 'Ces gens-là', artiste: 'Jacques Brel', label: 'Barclay', annee: '1966', genre: 'Chanson française', format: 'LP', codeBarre: '3149020123456', etat: 'Bon (VG)', emplacement: 'Bac 2', notes: '', pochettePhoto: '', etatPhoto: '' },
  { titre: 'The Dark Side of the Moon', artiste: 'Pink Floyd', label: 'Harvest', annee: '1973', genre: 'Rock', format: 'LP', codeBarre: '5099902988013', etat: 'Quasi neuf (NM)', emplacement: 'Bac 1', notes: '', pochettePhoto: '', etatPhoto: '' },
  { titre: 'Discovery', artiste: 'Daft Punk', label: 'Virgin', annee: '2001', genre: 'Électronique', format: 'LP', codeBarre: '0724384960916', etat: 'Très bon (VG+)', emplacement: 'Bac 3', notes: '', pochettePhoto: '', etatPhoto: '' },
];

// Classement "par ambiance" entièrement local : pas d'appel réseau, pas de coût.
// Combine genre + décennie selon une table de règles pour approcher ce qu'un LLM
// proposerait, sans génération de texte libre ni dépendance externe.
const MOOD_RULES = {
  Jazz: { default: 'Fin de soirée feutrée', 1950: 'Nuit new-yorkaise', 1960: 'Élégance tranquille', 1970: 'Improvisation libre' },
  Rock: { default: 'Énergie brute', 1960: 'Premières secousses', 1970: 'Voyage psychédélique', 1980: 'Route et grand air', 1990: 'Garage et défoulement' },
  'Chanson française': { default: 'Dimanche pluvieux', 1960: 'Rive gauche', 1970: 'Nostalgie tendre', 1980: 'Variété du dimanche' },
  'Électronique': { default: 'Before entre amis', 1990: 'Club et néons', 2000: 'Route de nuit', 2010: 'Casque sur les oreilles' },
  Classique: { default: 'Dimanche matin', 1950: 'Salon feutré' },
  Autre: { default: 'Coin curieux' },
};

function heuristicMood(record) {
  const rules = MOOD_RULES[record.genre] || MOOD_RULES.Autre;
  const decade = Math.floor(parseInt(record.annee, 10) / 10) * 10;
  return rules[decade] || rules.default;
}

function decennieLabel(annee) {
  const y = parseInt(annee, 10);
  if (!y) return 'Année inconnue';
  return `Années ${Math.floor(y / 10) * 10}`;
}

const FRIENDS = [
  { id: 'f1', nom: 'Thomas', ville: 'Liège', avatarSeed: 'T', collection: [
    { titre: 'Moon Safari', artiste: 'Air', genre: 'Électronique', annee: '1998' },
    { titre: 'Blue', artiste: 'Joni Mitchell', genre: 'Autre', annee: '1971' },
    { titre: 'A Love Supreme', artiste: 'John Coltrane', genre: 'Jazz', annee: '1965' },
  ]},
  { id: 'f2', nom: 'Camille', ville: 'Namur', avatarSeed: 'C', collection: [
    { titre: 'Histoire de Melody Nelson', artiste: 'Serge Gainsbourg', genre: 'Chanson française', annee: '1971' },
    { titre: 'Random Access Memories', artiste: 'Daft Punk', genre: 'Électronique', annee: '2013' },
  ]},
  { id: 'f3', nom: 'Nicolas', ville: 'Bruxelles', avatarSeed: 'N', collection: [
    { titre: 'The Köln Concert', artiste: 'Keith Jarrett', genre: 'Jazz', annee: '1975' },
    { titre: 'Nevermind', artiste: 'Nirvana', genre: 'Rock', annee: '1991' },
  ]},
];

const emptyForm = { id: null, titre: '', artiste: '', label: '', annee: '', genre: 'Jazz', format: 'LP', codeBarre: '', etat: '', emplacement: '', notes: '', pochettePhoto: '', etatPhoto: '' };

// Conversion entre les noms de colonnes Supabase (snake_case) et l'état React (camelCase)
function fromDb(row) {
  return {
    id: row.id, titre: row.titre, artiste: row.artiste, label: row.label, annee: row.annee,
    genre: row.genre, format: row.format, codeBarre: row.code_barre, etat: row.etat,
    emplacement: row.emplacement, notes: row.notes, pochettePhoto: row.pochette_photo, etatPhoto: row.etat_photo,
  };
}
function toDb(r) {
  return {
    titre: r.titre, artiste: r.artiste, label: r.label, annee: r.annee, genre: r.genre, format: r.format,
    code_barre: r.codeBarre, etat: r.etat, emplacement: r.emplacement, notes: r.notes,
    pochette_photo: r.pochettePhoto || null, etat_photo: r.etatPhoto || null,
  };
}

function Label({ record, size = 96 }) {
  const color = GENRE_COLOR[record.genre] || C.grey;
  return (
    <div className="relative rounded-full flex items-center justify-center shrink-0" style={{ width: size, height: size, backgroundColor: color, border: `1px solid ${C.ink}` }}>
      <div className="rounded-full flex flex-col items-center justify-center text-center px-2 overflow-hidden" style={{ width: size * 0.72, height: size * 0.72, backgroundColor: C.paper }}>
        <span className="uppercase leading-tight font-semibold" style={{ color: C.ink, fontSize: size * 0.09 }}>{record.artiste}</span>
        <span className="leading-tight mt-0.5" style={{ color: C.grey, fontSize: size * 0.075 }}>{record.annee}</span>
      </div>
      <div className="absolute rounded-full" style={{ width: size * 0.09, height: size * 0.09, backgroundColor: C.ink }} />
    </div>
  );
}

function Cover({ record, size = 96 }) {
  if (record.pochettePhoto) {
    return <img src={record.pochettePhoto} alt="" className="object-cover shrink-0" style={{ width: size, height: size, border: `1px solid ${C.ink}` }} />;
  }
  return <Label record={record} size={size} />;
}

function resizeImage(file, maxSize, cb) {
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new window.Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > height && width > maxSize) { height = Math.round(height * (maxSize / width)); width = maxSize; }
      else if (height > maxSize) { width = Math.round(width * (maxSize / height)); height = maxSize; }
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      cb(canvas.toDataURL('image/jpeg', 0.75));
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function PhotoPicker({ label, value, onChange }) {
  return (
    <div>
      <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>{label}</label>
      <div className="flex items-center gap-2 mt-1">
        <div className="flex items-center justify-center overflow-hidden shrink-0" style={{ width: 48, height: 48, backgroundColor: '#EFEEE8', border: `1px solid ${C.faint}` }}>
          {value ? <img src={value} alt="" className="w-full h-full object-cover" /> : <ImageIcon size={16} color={C.grey} />}
        </div>
        <label className="text-xs px-2 py-2 cursor-pointer text-center flex-1" style={{ border: `1px solid ${C.ink}`, color: C.ink }}>
          {value ? 'Changer' : 'Ajouter'}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files[0]; if (f) resizeImage(f, 500, onChange); e.target.value = ''; }} />
        </label>
      </div>
      {value && (
        <button type="button" onClick={() => onChange('')} className="text-xs mt-1" style={{ color: C.red }}>Retirer la photo</button>
      )}
    </div>
  );
}

function groupBy(list, keyFn, sortFn) {
  const arr = [...list].sort(sortFn);
  const g = {};
  arr.forEach((r) => { const k = keyFn(r); g[k] = g[k] || []; g[k].push(r); });
  return g;
}

export default function VinylApp() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [session, setSession] = useState(null);
  const [view, setView] = useState('login');
  const [section, setSection] = useState('collection');
  const [records, setRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup'
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [genreFilter, setGenreFilter] = useState('Tous');
  const [sortBy, setSortBy] = useState('classement');
  const [selected, setSelected] = useState(null);
  const [addTab, setAddTab] = useState('scan');
  const [form, setForm] = useState(emptyForm);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [scanNotice, setScanNotice] = useState('');
  const [visibilite, setVisibilite] = useState('amis');
  const [aiCategories, setAiCategories] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(false);
  const readerRef = useRef(null);
  const scanCancelledRef = useRef(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCheckingSession(false);
      if (data.session) { setView('collection'); loadRecords(); }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (!newSession) { setView('login'); setRecords([]); }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function loadRecords() {
    setLoadingRecords(true);
    const { data, error } = await supabase.from('vinyls').select('*').order('created_at', { ascending: true });
    if (!error && data) setRecords(data.map(fromDb));
    setLoadingRecords(false);
  }

  async function seedSampleRecords() {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData?.user?.id;
    const rows = SEED.map((r) => ({ ...toDb(r), user_id: uid }));
    await supabase.from('vinyls').insert(rows);
    loadRecords();
  }

  async function handleAuth() {
    setAuthError('');
    if (configError) { setAuthError(configError); return; }
    if (!email.trim() || !password) { setAuthError('E-mail et mot de passe requis.'); return; }
    setAuthLoading(true);
    try {
      const { data, error } = authMode === 'login'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      if (error) { setAuthError(error.message); setAuthLoading(false); return; }
      if (authMode === 'signup' && !data.session) {
        setAuthError('Compte créé. Vérifie ta boîte mail pour confirmer (ou désactive la confirmation e-mail dans Supabase pour ce prototype).');
        setAuthLoading(false);
        return;
      }
      setSession(data.session);
      setAuthLoading(false);
      setView('collection');
      loadRecords();
    } catch (e) {
      setAuthError('Erreur de connexion : ' + (e && e.message ? e.message : String(e)));
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setView('login');
    setRecords([]);
  }

  async function pickRearCameraId() {
    try {
      const devices = await BrowserMultiFormatReader.listVideoInputDevices();
      if (!devices.length) return undefined;
      const rear = devices.find((d) => /back|rear|environment/i.test(d.label));
      return (rear || devices[devices.length - 1]).deviceId;
    } catch (e) {
      return undefined;
    }
  }

  async function startCamera() {
    setCameraError(false);
    setScanNotice('');
    scanCancelledRef.current = false;
    setCameraOn(true);
    try {
      const reader = new BrowserMultiFormatReader();
      readerRef.current = reader;
      const deviceId = await pickRearCameraId();
      const result = await reader.decodeOnceFromVideoDevice(deviceId, 'barcode-video');
      if (!scanCancelledRef.current) {
        const code = result.getText();
        setCameraOn(false);
        setForm((f) => ({ ...f, codeBarre: code }));
        setAddTab('manual');
        lookupBarcode(code);
      }
    } catch (e) {
      if (!scanCancelledRef.current) {
        setCameraError(true);
        setCameraOn(false);
      }
    }
  }

  function stopCamera() {
    scanCancelledRef.current = true;
    if (readerRef.current) { try { readerRef.current.reset(); } catch (e) {} }
    setCameraOn(false);
  }

  async function lookupBarcode(code) {
    const clean = (code || '').replace(/[^0-9]/g, '');
    if (!clean) return;
    setLookupLoading(true);
    setScanNotice('');
    try {
      const res = await fetch(`/api/discogs?barcode=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (data.found) {
        setForm((f) => ({
          ...f,
          codeBarre: clean,
          titre: data.titre || f.titre,
          artiste: data.artiste || f.artiste,
          label: data.label || f.label,
          annee: data.annee || f.annee,
          format: FORMATS.includes(data.format) ? data.format : f.format,
          genre: GENRES.includes(data.genre) ? data.genre : f.genre,
          pochettePhoto: data.pochette || f.pochettePhoto,
        }));
        setScanNotice('Disque trouvé sur Discogs, vérifie les champs avant d\u2019enregistrer.');
      } else {
        setScanNotice('Disque introuvable sur Discogs, complète les champs manuellement.');
      }
    } catch (e) {
      setScanNotice('Recherche Discogs indisponible pour le moment.');
    }
    setLookupLoading(false);
  }

  function openAdd() {
    setForm(emptyForm);
    setAddTab('scan');
    setCameraOn(false);
    setCameraError(false);
    setView('add');
  }

  function openEdit(r) {
    setForm(r);
    setAddTab('manual');
    setView('add');
  }

  async function saveForm() {
    if (!form.titre.trim() || !form.artiste.trim()) return;
    if (form.id) {
      await supabase.from('vinyls').update(toDb(form)).eq('id', form.id);
    } else {
      const { data: userData } = await supabase.auth.getUser();
      await supabase.from('vinyls').insert({ ...toDb(form), user_id: userData?.user?.id });
    }
    await loadRecords();
    setView('collection');
  }

  async function removeRecord(id) {
    await supabase.from('vinyls').delete().eq('id', id);
    await loadRecords();
    setSelected(null);
    setView('collection');
  }

  async function classifyWithAI() {
    setAiLoading(true);
    setAiError(false);
    try {
      const payload = records.map((r) => ({ id: r.id, titre: r.titre, artiste: r.artiste, genre: r.genre, annee: r.annee }));
      const response = await fetch('/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: payload }),
      });
      const parsed = await response.json();
      if (parsed && Array.isArray(parsed.categories) && parsed.categories.length) {
        setAiCategories(parsed.categories);
        setSortBy('ia');
      } else {
        setAiError(true);
      }
    } catch (e) {
      setAiError(true);
    }
    setAiLoading(false);
  }

  const filtered = records
    .filter((r) => genreFilter === 'Tous' || r.genre === genreFilter)
    .filter((r) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return r.titre.toLowerCase().includes(q) || r.artiste.toLowerCase().includes(q) || (r.label || '').toLowerCase().includes(q);
    });

  let flatSorted = null;
  let groups = null;

  if (sortBy === 'artiste') {
    flatSorted = [...filtered].sort((a, b) => a.artiste.localeCompare(b.artiste));
  } else if (sortBy === 'annee') {
    flatSorted = [...filtered].sort((a, b) => (a.annee || '').localeCompare(b.annee || ''));
  } else if (sortBy === 'format') {
    flatSorted = [...filtered].sort((a, b) => a.format.localeCompare(b.format));
  } else if (sortBy === 'label') {
    groups = groupBy(filtered, (r) => r.label || 'Sans label', (a, b) => (a.label || '').localeCompare(b.label || '') || a.artiste.localeCompare(b.artiste));
  } else if (sortBy === 'decennie') {
    groups = groupBy(filtered, (r) => decennieLabel(r.annee), (a, b) => (a.annee || '').localeCompare(b.annee || ''));
  } else if (sortBy === 'humeur') {
    groups = groupBy(filtered, (r) => heuristicMood(r), (a, b) => heuristicMood(a).localeCompare(heuristicMood(b)) || a.artiste.localeCompare(b.artiste));
  } else if (sortBy === 'ia' && aiCategories) {
    groups = {};
    aiCategories.forEach((cat) => {
      const items = cat.ids.map((id) => filtered.find((r) => r.id === id)).filter(Boolean);
      if (items.length) groups[cat.nom] = items;
    });
  } else {
    groups = groupBy(filtered, (r) => r.genre, (a, b) => a.genre.localeCompare(b.genre) || a.artiste.localeCompare(b.artiste));
  }

  const aiDescByName = {};
  if (aiCategories) aiCategories.forEach((c) => { aiDescByName[c.nom] = c.description; });

  const inputClass = 'w-full border-b bg-transparent py-2 text-sm outline-none focus:border-black transition-colors';
  const inputStyle = { borderColor: C.faint, color: C.ink };

  const myKeys = new Set(records.map((r) => (r.titre + '|' + r.artiste).toLowerCase()));
  const pepites = [];
  FRIENDS.forEach((f) => {
    f.collection.forEach((rec) => {
      const k = (rec.titre + '|' + rec.artiste).toLowerCase();
      if (!myKeys.has(k)) pepites.push({ ...rec, friend: f.nom });
    });
  });

  if (checkingSession) return null;

  if (view === 'login') {
    return (
      <div className="min-h-screen w-full flex flex-col" style={{ backgroundColor: C.paper, fontFamily: 'ui-sans-serif, system-ui, Helvetica, Arial, sans-serif' }}>
        <div className="flex-1 flex flex-col justify-center px-8 py-12 max-w-sm mx-auto w-full">
          <div className="mb-10">
            <div className="h-1 w-10 mb-4" style={{ backgroundColor: C.red }} />
            <h1 className="text-4xl font-black tracking-tight" style={{ color: C.ink }}>SILLON</h1>
            <p className="text-sm mt-2" style={{ color: C.grey }}>Ta collection, disque après disque.</p>
          </div>
          {configError && (
            <div className="mb-6 px-3 py-3 text-xs leading-relaxed" style={{ backgroundColor: '#FBEAEA', color: C.red, border: `1px solid ${C.red}` }}>
              {configError}
            </div>
          )}
          <div className="flex mb-6" style={{ borderBottom: `1px solid ${C.faint}` }}>
            <button onClick={() => { setAuthMode('login'); setAuthError(''); }} className="flex-1 py-2 text-xs uppercase tracking-wide font-semibold" style={{ color: authMode === 'login' ? C.ink : C.grey, borderBottom: authMode === 'login' ? `2px solid ${C.red}` : '2px solid transparent' }}>Se connecter</button>
            <button onClick={() => { setAuthMode('signup'); setAuthError(''); }} className="flex-1 py-2 text-xs uppercase tracking-wide font-semibold" style={{ color: authMode === 'signup' ? C.ink : C.grey, borderBottom: authMode === 'signup' ? `2px solid ${C.red}` : '2px solid transparent' }}>Créer un compte</button>
          </div>
          <div className="space-y-6">
            <div>
              <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Adresse e-mail</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} style={inputStyle} placeholder="toi@exemple.be" />
            </div>
            <div>
              <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Mot de passe</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') handleAuth(); }} className={inputClass} style={inputStyle} placeholder="••••••••" />
            </div>
            {authError && <p className="text-xs" style={{ color: C.red }}>{authError}</p>}
            <button type="button" onClick={handleAuth} disabled={authLoading} className="w-full flex items-center justify-center gap-2 py-3 font-semibold text-sm uppercase tracking-wide" style={{ backgroundColor: C.ink, color: C.paper, opacity: authLoading ? 0.6 : 1 }}>
              <LogIn size={16} /> {authLoading ? 'Un instant…' : authMode === 'login' ? 'Se connecter' : 'Créer mon compte'}
            </button>
          </div>
          <p className="text-xs mt-6 leading-relaxed" style={{ color: C.grey }}>
            Connexion réelle via Supabase : ta collection est privée et liée à ton compte.
          </p>
        </div>
      </div>
    );
  }

  if (view === 'add') {
    return (
      <div className="min-h-screen w-full" style={{ backgroundColor: C.paper, fontFamily: 'ui-sans-serif, system-ui, Helvetica, Arial, sans-serif' }}>
        <div className="max-w-md mx-auto px-6 py-6">
          <button onClick={() => setView('collection')} className="flex items-center gap-1 text-sm mb-6" style={{ color: C.grey }}>
            <ChevronLeft size={16} /> Retour
          </button>
          <h2 className="text-2xl font-black mb-6" style={{ color: C.ink }}>{form.id ? 'Modifier le disque' : 'Ajouter un disque'}</h2>

          {!form.id && (
            <div className="flex mb-6" style={{ borderBottom: `1px solid ${C.faint}` }}>
              <button onClick={() => setAddTab('scan')} className="flex-1 py-2 text-xs uppercase tracking-wide font-semibold" style={{ color: addTab === 'scan' ? C.ink : C.grey, borderBottom: addTab === 'scan' ? `2px solid ${C.red}` : '2px solid transparent' }}>Scanner</button>
              <button onClick={() => { stopCamera(); setAddTab('manual'); }} className="flex-1 py-2 text-xs uppercase tracking-wide font-semibold" style={{ color: addTab === 'manual' ? C.ink : C.grey, borderBottom: addTab === 'manual' ? `2px solid ${C.red}` : '2px solid transparent' }}>Encoder manuellement</button>
            </div>
          )}

          {addTab === 'scan' && !form.id && (
            <div className="space-y-4">
              <div className="aspect-square w-full flex items-center justify-center overflow-hidden" style={{ backgroundColor: C.ink }}>
                {cameraOn ? <video id="barcode-video" autoPlay playsInline muted className="w-full h-full object-cover" /> : <Camera size={40} color={C.paper} strokeWidth={1.2} />}
              </div>
              {!cameraOn ? (
                <button onClick={startCamera} className="w-full flex items-center justify-center gap-2 py-3 font-semibold text-sm uppercase tracking-wide" style={{ backgroundColor: C.ink, color: C.paper }}>
                  <ScanLine size={16} /> Activer la caméra et scanner
                </button>
              ) : (
                <button onClick={stopCamera} className="w-full flex items-center justify-center gap-2 py-3 font-semibold text-sm uppercase tracking-wide" style={{ border: `1px solid ${C.ink}`, color: C.ink }}>
                  Annuler
                </button>
              )}
              {cameraError && <p className="text-xs" style={{ color: C.red }}>Caméra inaccessible ou aucun code-barre détecté. Réessaie, ou passe à l'encodage manuel.</p>}
              <p className="text-xs leading-relaxed" style={{ color: C.grey }}>
                Vise le code-barre EAN de la pochette. Dès qu'il est détecté, l'app cherche automatiquement le disque sur Discogs pour préremplir les champs (nécessite d'avoir configuré <code>DISCOGS_TOKEN</code>, voir le README).
              </p>
            </div>
          )}

          {addTab === 'manual' && (
            <div className="space-y-5">
              <div>
                <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Titre</label>
                <input value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} className={inputClass} style={inputStyle} />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Artiste</label>
                <input value={form.artiste} onChange={(e) => setForm({ ...form, artiste: e.target.value })} className={inputClass} style={inputStyle} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <PhotoPicker label="Pochette" value={form.pochettePhoto} onChange={(v) => setForm({ ...form, pochettePhoto: v })} />
                <PhotoPicker label="Photo de l'état" value={form.etatPhoto} onChange={(v) => setForm({ ...form, etatPhoto: v })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Label</label>
                  <input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className={inputClass} style={inputStyle} />
                </div>
                <div>
                  <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Année</label>
                  <input value={form.annee} onChange={(e) => setForm({ ...form, annee: e.target.value })} className={inputClass} style={inputStyle} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Genre</label>
                  <select value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} className={inputClass} style={inputStyle}>
                    {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Format</label>
                  <select value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })} className={inputClass} style={inputStyle}>
                    {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Code-barre</label>
                <div className="flex gap-2 items-end">
                  <input value={form.codeBarre} onChange={(e) => setForm({ ...form, codeBarre: e.target.value })} className={inputClass} style={{ ...inputStyle, fontFamily: 'ui-monospace, monospace' }} />
                  <button type="button" onClick={() => lookupBarcode(form.codeBarre)} disabled={lookupLoading || !form.codeBarre.trim()} className="text-xs px-3 py-2 shrink-0" style={{ border: `1px solid ${C.ink}`, color: C.ink, opacity: lookupLoading || !form.codeBarre.trim() ? 0.5 : 1 }}>
                    {lookupLoading ? '…' : 'Rechercher'}
                  </button>
                </div>
                {scanNotice && <p className="text-xs mt-1" style={{ color: C.grey }}>{scanNotice}</p>}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>État</label>
                  <input value={form.etat} onChange={(e) => setForm({ ...form, etat: e.target.value })} placeholder="ex. Très bon (VG+)" className={inputClass} style={inputStyle} />
                </div>
                <div>
                  <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Emplacement</label>
                  <input value={form.emplacement} onChange={(e) => setForm({ ...form, emplacement: e.target.value })} placeholder="ex. Bac 2" className={inputClass} style={inputStyle} />
                </div>
              </div>
              <div>
                <label className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Notes</label>
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className={inputClass} style={inputStyle} />
              </div>
              {(!form.titre.trim() || !form.artiste.trim()) && (
                <p className="text-xs" style={{ color: C.red }}>Titre et artiste sont nécessaires pour enregistrer.</p>
              )}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={saveForm} className="flex-1 py-3 font-semibold text-sm uppercase tracking-wide" style={{ backgroundColor: C.ink, color: C.paper }}>Enregistrer</button>
                {form.id && (
                  <button type="button" onClick={() => removeRecord(form.id)} className="px-4 py-3" style={{ border: `1px solid ${C.red}`, color: C.red }}>
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full" style={{ backgroundColor: C.paper, fontFamily: 'ui-sans-serif, system-ui, Helvetica, Arial, sans-serif' }}>
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-6">
        <div className="flex items-end justify-between mb-6">
          <div>
            <div className="h-1 w-8 mb-2" style={{ backgroundColor: C.red }} />
            <h1 className="text-2xl font-black tracking-tight" style={{ color: C.ink }}>SILLON</h1>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={handleLogout} className="flex items-center gap-1.5 text-xs uppercase tracking-wide" style={{ color: C.grey }}>
              <LogOut size={14} /> Déconnexion
            </button>
            {section === 'collection' && (
              <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2 text-xs uppercase tracking-wide font-semibold" style={{ backgroundColor: C.ink, color: C.paper }}>
                <Plus size={14} /> Ajouter
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-6 mb-6" style={{ borderBottom: `1px solid ${C.faint}` }}>
          <button onClick={() => setSection('collection')} className="pb-3 text-xs uppercase tracking-wide font-semibold" style={{ color: section === 'collection' ? C.ink : C.grey, borderBottom: section === 'collection' ? `2px solid ${C.red}` : '2px solid transparent' }}>Ma collection</button>
          <button onClick={() => setSection('communaute')} className="pb-3 text-xs uppercase tracking-wide font-semibold" style={{ color: section === 'communaute' ? C.ink : C.grey, borderBottom: section === 'communaute' ? `2px solid ${C.red}` : '2px solid transparent' }}>Communauté{pepites.length > 0 ? ` (${pepites.length})` : ''}</button>
        </div>

        {loadingRecords && <p className="text-sm py-8" style={{ color: C.grey }}>Chargement de ta collection…</p>}

        {!loadingRecords && section === 'collection' && records.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-sm mb-4" style={{ color: C.grey }}>Ta collection est vide pour l'instant.</p>
            <button onClick={seedSampleRecords} className="text-xs uppercase tracking-wide px-4 py-2" style={{ border: `1px solid ${C.ink}`, color: C.ink }}>Ajouter des disques d'exemple</button>
          </div>
        )}

        {!loadingRecords && section === 'communaute' ? (
          <div>
            <div className="mb-8 flex items-center justify-between">
              <p className="text-xs uppercase tracking-wide" style={{ color: C.grey }}>Visibilité de ma collection</p>
              <select value={visibilite} onChange={(e) => setVisibilite(e.target.value)} className="text-sm py-1 bg-transparent outline-none" style={{ borderBottom: `1px solid ${C.faint}`, color: C.ink }}>
                <option value="privee">Privée</option>
                <option value="amis">Visible par mes amis</option>
                <option value="publique">Publique</option>
              </select>
            </div>

            <div className="mb-8">
              <h2 className="text-xs uppercase tracking-widest font-semibold mb-4" style={{ color: C.ink }}>Pépites chez tes amis</h2>
              {pepites.length === 0 ? (
                <p className="text-sm" style={{ color: C.grey }}>Aucune pépite détectée pour l'instant, vos collections se recoupent déjà bien.</p>
              ) : (
                <div className="space-y-2">
                  {pepites.map((p, i) => (
                    <div key={i} className="flex items-center justify-between gap-3 p-3" style={{ border: `1px solid ${C.faint}` }}>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate" style={{ color: C.ink }}>{p.titre}</p>
                        <p className="text-xs truncate" style={{ color: C.grey }}>{p.artiste} · {p.annee}</p>
                      </div>
                      <span className="text-xs shrink-0" style={{ color: C.grey }}>chez {p.friend}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="text-xs uppercase tracking-widest font-semibold mb-4" style={{ color: C.ink }}>Collectionneurs</h2>
              <div className="space-y-2">
                {FRIENDS.map((f) => (
                  <div key={f.id} className="flex items-center gap-4 p-3" style={{ border: `1px solid ${C.faint}` }}>
                    <div className="rounded-full flex items-center justify-center shrink-0" style={{ width: 44, height: 44, backgroundColor: C.ink, color: C.paper }}>
                      <span className="text-sm font-semibold">{f.avatarSeed}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold" style={{ color: C.ink }}>{f.nom}</p>
                      <p className="text-xs" style={{ color: C.grey }}>{f.ville} · {f.collection.length} disques visibles</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs mt-4 leading-relaxed" style={{ color: C.grey }}>
                Démo : ces profils sont fictifs. Dans l'app finale, tu retrouveras ici tes amis ajoutés, une recherche de collectionneurs, et la possibilité de proposer un échange sur un disque en double.
              </p>
            </div>
          </div>
        ) : !loadingRecords && records.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3" style={{ borderBottom: `1px solid ${C.faint}`, paddingBottom: 12 }}>
              <div className="flex items-center gap-2 sm:col-span-1" style={{ borderBottom: `1px solid ${C.faint}` }}>
                <Search size={14} color={C.grey} />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Titre, artiste, label..." className="w-full py-2 text-sm bg-transparent outline-none" style={{ color: C.ink }} />
              </div>
              <select value={genreFilter} onChange={(e) => setGenreFilter(e.target.value)} className="text-sm py-2 bg-transparent outline-none" style={{ borderBottom: `1px solid ${C.faint}`, color: C.ink }}>
                <option value="Tous">Tous les genres</option>
                {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="text-sm py-2 bg-transparent outline-none" style={{ borderBottom: `1px solid ${C.faint}`, color: C.ink }}>
                <option value="classement">Classement (genre puis artiste)</option>
                <option value="artiste">Artiste, A-Z</option>
                <option value="annee">Année</option>
                <option value="format">Format</option>
                <option value="label">Par label</option>
                <option value="decennie">Par décennie</option>
                <option value="humeur">Par ambiance (gratuit, local)</option>
                {aiCategories && <option value="ia">Classement IA (Anthropic)</option>}
              </select>
            </div>

            <div className="flex items-center justify-between mb-6 pb-6" style={{ borderBottom: `1px solid ${C.faint}` }}>
              <button onClick={classifyWithAI} disabled={aiLoading} className="flex items-center gap-1.5 text-xs uppercase tracking-wide font-semibold px-3 py-2" style={{ border: `1px solid ${C.ink}`, color: C.ink, opacity: aiLoading ? 0.5 : 1 }}>
                <Sparkles size={13} /> {aiLoading ? 'Classement en cours…' : aiCategories ? 'Régénérer le classement IA' : 'Classer avec l\u2019IA (Anthropic, payant)'}
              </button>
              {aiError && <span className="text-xs" style={{ color: C.red }}>Le classement IA n'a pas abouti, réessaie.</span>}
            </div>

            {sortBy === 'ia' && !aiCategories && (
              <p className="text-sm py-4" style={{ color: C.grey }}>Clique sur "Classer avec l'IA" pour générer un classement original.</p>
            )}

            {((groups && Object.keys(groups).length === 0) || (flatSorted && flatSorted.length === 0)) && (
              <p className="text-sm py-12 text-center" style={{ color: C.grey }}>Aucun disque ne correspond à cette recherche.</p>
            )}

            {groups ? (
              (sortBy === 'ia' ? aiCategories.map((c) => c.nom).filter((n) => groups[n]) : Object.keys(groups).sort()).map((key) => (
                <div key={key} className="mb-8">
                  <div className="flex items-center gap-3 mb-1">
                    {sortBy === 'classement' && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: GENRE_COLOR[key] }} />}
                    <h2 className="text-xs uppercase tracking-widest font-semibold" style={{ color: C.ink }}>{key}</h2>
                    <div className="flex-1 h-px" style={{ backgroundColor: C.faint }} />
                    <span className="text-xs" style={{ color: C.grey }}>{groups[key].length}</span>
                  </div>
                  {sortBy === 'ia' && aiDescByName[key] && <p className="text-xs mb-4" style={{ color: C.grey }}>{aiDescByName[key]}</p>}
                  <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${sortBy === 'ia' ? 'mt-3' : 'mt-4'}`}>
                    {groups[key].map((r, i) => <RecordRow key={r.id} r={r} index={i + 1} onOpen={() => setSelected(r)} />)}
                  </div>
                </div>
              ))
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {flatSorted.map((r, i) => <RecordRow key={r.id} r={r} index={i + 1} onOpen={() => setSelected(r)} />)}
              </div>
            )}
          </>
        ) : null}
      </div>

      {selected && (
        <div className="fixed inset-0 z-10 flex items-end sm:items-center justify-center" style={{ backgroundColor: 'rgba(18,18,18,0.5)' }} onClick={() => setSelected(null)}>
          <div className="w-full sm:max-w-sm max-h-[90vh] overflow-y-auto p-6" style={{ backgroundColor: C.paper }} onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-5">
              <Cover record={selected} size={80} />
              <button onClick={() => setSelected(null)} style={{ color: C.grey }}><X size={18} /></button>
            </div>
            <p className="text-xs uppercase tracking-widest mb-1" style={{ color: GENRE_COLOR[selected.genre] }}>{selected.genre}</p>
            <h3 className="text-xl font-black mb-1" style={{ color: C.ink }}>{selected.titre}</h3>
            <p className="text-sm mb-4" style={{ color: C.grey }}>{selected.artiste}</p>
            <dl className="text-sm space-y-2 mb-6">
              <Row label="Label" value={selected.label} />
              <Row label="Année" value={selected.annee} />
              <Row label="Format" value={selected.format} />
              <Row label="État" value={selected.etat} />
              <Row label="Code-barre" value={selected.codeBarre} mono />
              {selected.emplacement && <Row label="Emplacement" value={selected.emplacement} icon />}
              {selected.notes && <Row label="Notes" value={selected.notes} />}
            </dl>
            {selected.etatPhoto && (
              <div className="mb-6">
                <p className="text-xs uppercase tracking-wide mb-2" style={{ color: C.grey }}>Photo de l'état</p>
                <img src={selected.etatPhoto} alt="État du disque" className="w-full object-cover" style={{ maxHeight: 200, border: `1px solid ${C.faint}` }} />
              </div>
            )}
            <div className="flex gap-3">
              <button onClick={() => { setSelected(null); openEdit(selected); }} className="flex-1 flex items-center justify-center gap-2 py-3 text-xs uppercase tracking-wide font-semibold" style={{ backgroundColor: C.ink, color: C.paper }}>
                <Pencil size={14} /> Modifier
              </button>
              <button onClick={() => removeRecord(selected.id)} className="px-4 py-3" style={{ border: `1px solid ${C.red}`, color: C.red }}>
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, mono, icon }) {
  return (
    <div className="flex justify-between gap-4 py-1" style={{ borderBottom: `1px solid ${C.faint}` }}>
      <dt style={{ color: C.grey }}>{label}</dt>
      <dd className="text-right flex items-center gap-1" style={{ color: C.ink, fontFamily: mono ? 'ui-monospace, monospace' : undefined }}>
        {icon && <MapPin size={12} />} {value}
      </dd>
    </div>
  );
}

function RecordRow({ r, index, onOpen }) {
  return (
    <button onClick={onOpen} className="flex items-center gap-4 text-left p-3 hover:bg-black/[0.03] transition-colors" style={{ border: `1px solid ${C.faint}` }}>
      <Cover record={r} size={56} />
      <div className="min-w-0 flex-1">
        <p className="text-xs mb-0.5" style={{ color: C.grey, fontFamily: 'ui-monospace, monospace' }}>Nº {String(index).padStart(3, '0')}</p>
        <p className="font-semibold text-sm truncate" style={{ color: C.ink }}>{r.titre}</p>
        <p className="text-sm truncate" style={{ color: C.grey }}>{r.artiste} · {r.annee}</p>
      </div>
    </button>
  );
}
