/* PULSO Web: fluxo descobrir -> escolher -> iniciar com imagens reais e persistência local. */
const STORAGE_KEY = 'pulso-web:v1';
const IMG_CDN = './images/';
const app = document.querySelector('#app');
const toast = document.querySelector('#toast');
const supabaseClient = window.PULSO_SUPABASE_CONFIG && window.supabase?.createClient
  ? window.supabase.createClient(window.PULSO_SUPABASE_CONFIG.url, window.PULSO_SUPABASE_CONFIG.key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
  : null;

const state = {
  view: 'home',
  query: '',
  group: 'Todos',
  library: [],
  gifMap: {},
  workouts: [],
  history: [],
  profile: { name: '' },
  selected: [],
  manualConfig: {},
  editingIndex: null,
  editingDays: [],
  editingName: '',
  editingDay: 0,
  chooseWorkout: null,
  chooseDay: null,
  tracking: true,
  session: null,
  active: 0,
  draftName: 'Treino novo',
  importText: '',
  importName: 'Ficha importada',
  modal: null,
  authUser: null,
  authEmail: '',
  authPassword: '',
  authMode: 'login',
  authMessage: '',
  authLoading: false,
  cloudReady: false,
  cloudSyncing: false,
  toastTimer: null
};

let cloudSyncTimer = null;

function cloudConfigured() {
  return Boolean(supabaseClient);
}

function queueCloudSync() {
  if (!supabaseClient || !state.authUser || !state.cloudReady) return;
  clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => { void syncWorkoutsToCloud(); }, 700);
}

const icons = {
  activity: '<path d="M4 12h3l2-7 4 14 2-7h5"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/><path d="M9 21v-6h6v6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M3 12h18M6.5 9h11"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  play: '<path d="m8 5 11 7-11 7Z"/>',
  pencil: '<path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10Z"/><path d="m13.5 7.5 3 3"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  flame: '<path d="M12 22c4 0 7-2.6 7-6.8 0-3.1-1.6-5.4-4.4-8.2.1 2.3-1.1 3.5-2.2 4.2.2-3.5-1.7-6.2-4.2-8.2.2 3.3-3.2 5.5-3.2 9.5C5 18.9 8.1 22 12 22Z"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',
  download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"/>'
};

const GROUP_THEMES = {
  Peitoral: { c1: '#4930a8', c2: '#181728', accent: '#9d82ff', icon: 'dumbbell', img: 'Barbell_Bench_Press_-_Medium_Grip/0.jpg' },
  Costas: { c1: '#2e3c8f', c2: '#151828', accent: '#7da2ff', icon: 'activity', img: 'Wide-Grip_Lat_Pulldown/0.jpg' },
  Ombros: { c1: '#5d2d91', c2: '#181626', accent: '#c08dff', icon: 'zap', img: 'Dumbbell_Shoulder_Press/0.jpg' },
  Bíceps: { c1: '#4834a6', c2: '#161724', accent: '#a896ff', icon: 'dumbbell', img: 'Barbell_Curl/0.jpg' },
  Antebraço: { c1: '#37367d', c2: '#151624', accent: '#9290ff', icon: 'dumbbell', img: 'Cable_Wrist_Curl/0.jpg' },
  Tríceps: { c1: '#572f8f', c2: '#181624', accent: '#b78cff', icon: 'zap', img: 'Triceps_Pushdown/0.jpg' },
  Quadríceps: { c1: '#2a507d', c2: '#141926', accent: '#5ac8fa', icon: 'flame', img: 'Barbell_Full_Squat/0.jpg' },
  'Posteriores de Coxa': { c1: '#295875', c2: '#141a24', accent: '#54d2c4', icon: 'flame', img: 'Romanian_Deadlift/0.jpg' },
  Adutores: { c1: '#2b576b', c2: '#141a22', accent: '#64d2ba', icon: 'target', img: 'Thigh_Adductor/0.jpg' },
  Glúteos: { c1: '#6c2c7a', c2: '#1a1524', accent: '#e08cff', icon: 'flame', img: 'Barbell_Hip_Thrust/0.jpg' },
  Panturrilha: { c1: '#275966', c2: '#141a20', accent: '#40d6a0', icon: 'activity', img: 'Standing_Calf_Raises/0.jpg' },
  'Tibial anterior': { c1: '#2e4f6b', c2: '#151922', accent: '#6ac4f0', icon: 'activity', img: 'Anterior_Tibialis-SMR/0.jpg' },
  'Abdômen e Core': { c1: '#54328e', c2: '#181626', accent: '#c5b8ff', icon: 'target', img: 'Plank/0.jpg' }
};

/* Mapeamento de palavras-chave em português para fotos reais verificadas (public domain free-exercise-db). */
const EXERCISE_PHOTO_RULES = [
  ['supino inclinado', 'Barbell_Incline_Bench_Press_-_Medium_Grip/0.jpg'],
  ['supino declinado', 'Decline_Dumbbell_Flyes/0.jpg'],
  ['supino fechado', 'Close-Grip_Barbell_Bench_Press/0.jpg'],
  ['supino', 'Barbell_Bench_Press_-_Medium_Grip/0.jpg'],
  ['crucifixo', 'Dumbbell_Flyes/0.jpg'],
  ['crossover', 'Cable_Crossover/0.jpg'],
  ['flexão', 'Pushups/0.jpg'],
  ['mergulho', 'Dips_-_Chest_Version/0.jpg'],
  ['puxada', 'Wide-Grip_Lat_Pulldown/0.jpg'],
  ['barra fixa', 'Pullups/0.jpg'],
  ['serrote', 'One-Arm_Dumbbell_Row/0.jpg'],
  ['remada unilateral', 'One-Arm_Dumbbell_Row/0.jpg'],
  ['remada baixa', 'Seated_Cable_Rows/0.jpg'],
  ['remada alta', 'Upright_Barbell_Row/0.jpg'],
  ['remada', 'Bent_Over_Barbell_Row/0.jpg'],
  ['encolhimento', 'Barbell_Shrug/0.jpg'],
  ['terra', 'Barbell_Deadlift/0.jpg'],
  ['arnold', 'Arnold_Dumbbell_Press/0.jpg'],
  ['desenvolvimento militar', 'Standing_Military_Press/0.jpg'],
  ['desenvolvimento', 'Dumbbell_Shoulder_Press/0.jpg'],
  ['elevação lateral', 'Seated_Side_Lateral_Raise/0.jpg'],
  ['elevação frontal', 'Front_Dumbbell_Raise/0.jpg'],
  ['face pull', 'Face_Pull/0.jpg'],
  ['martelo', 'Alternate_Hammer_Curl/0.jpg'],
  ['scott', 'Cable_Preacher_Curl/0.jpg'],
  ['concentrada', 'Concentration_Curls/0.jpg'],
  ['inclinada', 'Alternate_Incline_Dumbbell_Curl/0.jpg'],
  ['rosca inversa', 'Reverse_Barbell_Curl/0.jpg'],
  ['rosca punho', 'Cable_Wrist_Curl/0.jpg'],
  ['rosca', 'Barbell_Curl/0.jpg'],
  ['tríceps testa', 'EZ-Bar_Skullcrusher/0.jpg'],
  ['testa', 'EZ-Bar_Skullcrusher/0.jpg'],
  ['coice', 'Tricep_Dumbbell_Kickback/0.jpg'],
  ['banco', 'Bench_Dips/0.jpg'],
  ['pulley', 'Triceps_Pushdown/0.jpg'],
  ['tríceps', 'Triceps_Pushdown/0.jpg'],
  ['agachamento frontal', 'Front_Barbell_Squat/0.jpg'],
  ['agachamento', 'Barbell_Full_Squat/0.jpg'],
  ['hack', 'Barbell_Hack_Squat/0.jpg'],
  ['leg press', 'Leg_Press/0.jpg'],
  ['extensora', 'Leg_Extensions/0.jpg'],
  ['afundo', 'Dumbbell_Lunges/0.jpg'],
  ['passada', 'Dumbbell_Lunges/0.jpg'],
  ['mesa flexora', 'Lying_Leg_Curls/0.jpg'],
  ['flexora sentada', 'Seated_Leg_Curl/0.jpg'],
  ['flexora', 'Lying_Leg_Curls/0.jpg'],
  ['stiff', 'Stiff-Legged_Barbell_Deadlift/0.jpg'],
  ['romeno', 'Romanian_Deadlift/0.jpg'],
  ['adutora', 'Thigh_Adductor/0.jpg'],
  ['elevação pélvica', 'Barbell_Hip_Thrust/0.jpg'],
  ['hip thrust', 'Barbell_Hip_Thrust/0.jpg'],
  ['ponte', 'Barbell_Glute_Bridge/0.jpg'],
  ['coice', 'Glute_Kickback/0.jpg'],
  ['panturrilha sentada', 'Barbell_Seated_Calf_Raise/0.jpg'],
  ['panturrilha', 'Standing_Calf_Raises/0.jpg'],
  ['tibial', 'Anterior_Tibialis-SMR/0.jpg'],
  ['prancha', 'Plank/0.jpg'],
  ['roda abdominal', 'Ab_Roller/0.jpg'],
  ['russo', 'Cable_Russian_Twists/0.jpg'],
  ['elevação de pernas', 'Hanging_Leg_Raise/0.jpg'],
  ['abdominal', 'Crunches/0.jpg']
];

function themeForGroup(group) {
  return GROUP_THEMES[group] || {
    c1: '#4b32a8', c2: '#161724', accent: '#9d82ff', icon: 'dumbbell',
    img: 'Barbell_Bench_Press_-_Medium_Grip/0.jpg'
  };
}

function imagePathToFile(path) {
  return IMG_CDN + String(path).replace(/\/0\.jpg$/, '.jpg');
}

function imageForExercise(name, group, explicitImg = null) {
  if (explicitImg) return explicitImg;
  const match = state.library.find(item => item.nome === name && item.imagem);
  if (match?.imagem) return match.imagem;
  const lower = String(name || '').toLowerCase();
  for (const [keyword, path] of EXERCISE_PHOTO_RULES) {
    if (lower.includes(keyword)) return imagePathToFile(path);
  }
  return imagePathToFile(themeForGroup(group).img);
}

function gifForExercise(name, group, explicitImg = null) {
  const imagePath = explicitImg || imageForExercise(name, group);
  const filename = String(imagePath).split('/').pop();
  return state.gifMap[filename]?.url || '';
}

function workoutImage(workout) {
  const days = allDays(workout);
  const firstEx = days[0]?.exercises?.[0];
  if (firstEx) {
    const info = exerciseById(firstEx.exerciseId);
    return imageForExercise(firstEx.name || info?.nome, info?.grupo_muscular, info?.imagem);
  }
  return imagePathToFile(themeForGroup(workoutPrimaryGroup(workout)).img);
}

function workoutPrimaryGroup(workout) {
  const days = allDays(workout);
  const counts = {};
  for (const day of days) {
    for (const ex of day.exercises) {
      const g = exerciseById(ex.exerciseId)?.grupo_muscular;
      if (g) counts[g] = (counts[g] || 0) + 1;
    }
  }
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return top ? top[0] : 'Peitoral';
}

function photoBackdrop(imgUrl, group, alt = '') {
  const theme = themeForGroup(group);
  return `
    <div class="visual-card-art" style="background:linear-gradient(135deg, ${theme.c1}, ${theme.c2})">
      <img class="media-photo" src="${esc(imgUrl)}" alt="${esc(alt)}" loading="lazy" decoding="async" onerror="this.style.display='none'" />
    </div>
  `;
}

function exerciseGuide(gifUrl, name) {
  if (!gifUrl) return '';
  return `
    <aside class="exercise-guide" aria-label="Apoio visual do movimento">
      <div class="exercise-guide-copy">
        <span class="exercise-guide-kicker">Apoio do movimento</span>
        <strong>Veja a execução antes da próxima série</strong>
        <small>GIF demonstrativo · fonte: ExerciseGymGifsDB</small>
      </div>
      <div class="exercise-guide-media">
        <img src="${esc(gifUrl)}" alt="Demonstração animada de ${esc(name)}" loading="lazy" decoding="async" onerror="this.closest('.exercise-guide').remove()" />
      </div>
    </aside>
  `;
}

function exerciseBadge(group, name = '', explicitImg = null) {
  const theme = themeForGroup(group);
  const imgUrl = imageForExercise(name, group, explicitImg);
  return `
    <span class="exercise-thumb" style="background:linear-gradient(145deg, ${theme.c1}, ${theme.c2}); color:${theme.accent}">
      ${icon(theme.icon, 18)}
      <img src="${esc(imgUrl)}" alt="" loading="lazy" decoding="async" onerror="this.remove()" />
    </span>
  `;
}

function icon(name, size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name] || ''}</svg>`;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>'"]/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  }[char]));
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    workouts: state.workouts,
    history: state.history,
    profile: state.profile,
    session: state.session
  }));
  queueCloudSync();
}

function cloudWorkoutFromRow(row) {
  const days = (row.workout_days || []).sort((a, b) => a.sort_order - b.sort_order).map(day => {
    const exercises = (day.workout_exercises || []).sort((a, b) => a.sort_order - b.sort_order).map(item => ({
      exerciseId: String(item.exercise_id),
      name: item.exercises?.name || exerciseById(String(item.exercise_id))?.nome || 'Exercício',
      sets: Number(item.sets) || 3,
      reps: item.reps || '8-12'
    }));
    return { label: day.label, identifier: day.label, title: day.label, exercises };
  });
  return { cloudId: row.id, name: row.name, items: days.flatMap(day => day.exercises.map(item => item.exerciseId)), days };
}

async function readCloudWorkouts() {
  const { data, error } = await supabaseClient
    .from('workouts')
    .select('id,name,created_at,workout_days(id,label,sort_order,workout_exercises(id,exercise_id,sort_order,sets,reps,exercises(id,name,muscle_group,subgroup)))')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data || []).map(cloudWorkoutFromRow).filter(workout => workout.days.some(day => day.exercises.length));
}

async function syncWorkoutToCloud(workout) {
  const payload = { user_id: state.authUser.id, name: workout.name || 'Minha ficha', source: 'manual' };
  let query = workout.cloudId
    ? supabaseClient.from('workouts').upsert({ id: workout.cloudId, ...payload }, { onConflict: 'id' })
    : supabaseClient.from('workouts').insert(payload);
  const result = await query.select('id').single();
  if (result.error) throw result.error;
  const cloudId = result.data.id;
  const removed = await supabaseClient.from('workout_days').delete().eq('workout_id', cloudId);
  if (removed.error) throw removed.error;
  for (const [dayIndex, day] of allDays(workout).entries()) {
    const dayResult = await supabaseClient.from('workout_days').insert({
      workout_id: cloudId,
      label: day.label || `Treino ${dayIndex + 1}`,
      sort_order: dayIndex
    }).select('id').single();
    if (dayResult.error) throw dayResult.error;
    const rows = day.exercises.map((exercise, exerciseIndex) => ({
      workout_day_id: dayResult.data.id,
      exercise_id: Number(exercise.exerciseId),
      sort_order: exerciseIndex,
      sets: Math.max(1, Number(exercise.sets) || 3),
      reps: String(exercise.reps || '8-12')
    })).filter(row => Number.isFinite(row.exercise_id));
    if (rows.length) {
      const inserted = await supabaseClient.from('workout_exercises').insert(rows);
      if (inserted.error) throw inserted.error;
    }
  }
  return { ...workout, cloudId };
}

async function syncWorkoutsToCloud() {
  if (!supabaseClient || !state.authUser || !state.cloudReady || state.cloudSyncing) return;
  state.cloudSyncing = true;
  try {
    const snapshot = { workouts: state.workouts, history: state.history, profile: state.profile, session: state.session };
    const { error } = await supabaseClient.from('user_app_state').upsert({
      user_id: state.authUser.id,
      state: snapshot,
      updated_at: new Date().toISOString()
    }, { onConflict: 'user_id' });
    if (error) throw error;
  } catch (error) {
    notify('Não foi possível sincronizar seus dados agora.');
  } finally {
    state.cloudSyncing = false;
  }
}

async function hydrateCloudWorkouts() {
  if (!supabaseClient || !state.authUser) return;
  try {
    const { data, error } = await supabaseClient.from('user_app_state').select('state').eq('user_id', state.authUser.id).maybeSingle();
    if (error) throw error;
    const remote = data?.state && typeof data.state === 'object' ? data.state : null;
    if (remote && (Array.isArray(remote.workouts) || Array.isArray(remote.history))) {
      state.workouts = Array.isArray(remote.workouts) ? remote.workouts : [];
      state.history = Array.isArray(remote.history) ? remote.history : [];
      state.profile = remote.profile || state.profile;
      state.session = remote.session || null;
    }
    state.cloudReady = true;
    if (!remote) await syncWorkoutsToCloud();
    render();
  } catch (error) {
    state.authMessage = 'Login realizado, mas a sincronização ainda não está disponível. Execute a migração do Supabase.';
    state.cloudReady = true;
    render();
  }
}

function accountCard() {
  if (!supabaseClient) return `<div class="card"><strong>Conta</strong><p class="muted">A autenticação do site ainda não foi configurada neste deploy.</p></div>`;
  if (state.authUser) return `<div class="card"><div class="section-head"><h2>Conta conectada</h2><span class="pill">Sincronizada</span></div><p class="muted">${esc(state.authUser.email || '')}</p>${button('Sair da conta', 'auth-logout', 'secondary')}</div>`;
  return `<div class="card"><div class="section-head"><h2>Conta</h2><span class="pill">Site + app</span></div><p class="muted">Entre para acessar suas fichas nos dois dispositivos.</p>${button('Entrar ou criar conta', 'open-auth', 'primary')}</div>`;
}

function authModal() {
  const signup = state.authMode === 'signup';
  return `
    <div class="modal-backdrop" data-action="auth-close">
      <div class="modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <div class="modal-head">
          <div><h2 id="auth-title">${signup ? 'Criar conta' : 'Entrar no PULSO'}</h2><p>Suas fichas e seu histórico ficam sincronizados no site e no app.</p></div>
          <button type="button" class="icon-button" data-action="auth-close" aria-label="Fechar">${icon('close', 18)}</button>
        </div>
        <label class="field-wrap"><span class="label">E-mail</span><input class="field" type="email" data-input="auth-email" value="${esc(state.authEmail)}" autocomplete="email" /></label>
        <label class="field-wrap"><span class="label">Senha</span><input class="field" type="password" data-input="auth-password" value="${esc(state.authPassword)}" autocomplete="${signup ? 'new-password' : 'current-password'}" /></label>
        ${state.authMessage ? `<p class="auth-message" role="alert">${esc(state.authMessage)}</p>` : ''}
        <div class="stack-sm">
          ${button(state.authLoading ? 'Aguarde…' : signup ? 'Criar conta' : 'Entrar', 'auth-submit', 'primary', state.authLoading, 'full')}
          ${button('Continuar com Google', 'auth-google', 'secondary', state.authLoading, 'full')}
        </div>
        <button type="button" class="text-link auth-switch" data-action="auth-switch">${signup ? 'Já tenho uma conta' : 'Criar uma conta'}</button>
      </div>
    </div>
  `;
}

function notify(message) {
  clearTimeout(state.toastTimer);
  toast.textContent = message;
  toast.classList.add('show');
  state.toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

function formatTime(seconds) {
  return [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
    .map(n => String(n).padStart(2, '0'))
    .join(':');
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

function allDays(workout) {
  if (workout.days?.length) return workout.days;
  return [{
    label: 'Treino A',
    identifier: 'A',
    title: 'Sessão única',
    exercises: (workout.items || []).map(id => {
      const ex = state.library.find(item => item.id === id);
      return { exerciseId: id, name: ex?.nome || id, sets: null, reps: null };
    })
  }];
}

function dayLabel(day) {
  return `${day.identifier || day.label}${day.weekday ? ` · ${day.weekday}` : ''}${day.title ? ` · ${day.title}` : ''}`;
}

function exerciseById(id) {
  return state.library.find(exercise => exercise.id === id);
}

function currentSessionSets() {
  return state.session?.exercises.reduce((total, ex) => total + ex.sets.length, 0) || 0;
}

function completedSets() {
  return state.session?.exercises.reduce((total, ex) => total + ex.sets.filter(s => s.done).length, 0) || 0;
}

function sessionComplete() {
  if (!state.session) return false;
  if (!state.session.trackingEnabled) {
    return state.session.completedExercises.length === state.session.exercises.length && state.session.exercises.length > 0;
  }
  return currentSessionSets() > 0 && currentSessionSets() === completedSets() && state.session.exercises.every(ex => ex.sets.length > 0);
}

function workoutExerciseCount(workout) {
  return allDays(workout).reduce((sum, day) => sum + day.exercises.length, 0);
}

async function loadLibrary() {
  try {
    const libraryResponse = await fetch('./exercicios.json');
    state.library = await libraryResponse.json();
    try {
      const gifResponse = await fetch('./exercise-gifs.json');
      state.gifMap = await gifResponse.json();
    } catch {
      state.gifMap = {};
    }
  } catch {
    state.gifMap = {};
    state.library = [
      { id: '1', nome: 'Supino reto com barra', grupo_muscular: 'Peitoral', subgrupo: 'Médio' },
      { id: '58', nome: 'Puxada frontal aberta (pulley frente)', grupo_muscular: 'Costas', subgrupo: 'Dorsais' },
      { id: '101', nome: 'Desenvolvimento militar em pé com barra', grupo_muscular: 'Ombros', subgrupo: 'Deltoide anterior' },
      { id: '251', nome: 'Agachamento livre com barra', grupo_muscular: 'Quadríceps', subgrupo: 'Geral' }
    ];
  }
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    state.workouts = Array.isArray(saved.workouts) ? saved.workouts : [];
    state.history = Array.isArray(saved.history) ? saved.history : [];
    state.profile = saved.profile || { name: '' };
    state.session = saved.session || null;
    if (state.session) {
      state.tracking = state.session.trackingEnabled !== false;
      state.active = Math.min(state.session.activeExerciseIndex || 0, Math.max(0, state.session.exercises.length - 1));
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function navButton(view, label, iconName) {
  const active = state.view === view || (view === 'workouts' && (state.view === 'choose' || state.view === 'edit'));
  return `<button type="button" class="nav-button ${active ? 'active' : ''}" data-view="${view}" ${active ? 'aria-current="page"' : ''}>${icon(iconName, 19)}<span>${label}</span></button>`;
}

function brandLogo(compact = false) {
  return `<img class="brand-logo ${compact ? 'compact' : ''}" src="./assets/pulso-logo.png?v=2" alt="PULSO Fitness" />`;
}

function shell(content) {
  return `
    <aside class="sidebar">
      <div class="brand">
        ${brandLogo()}
      </div>
      <nav class="nav" aria-label="Navegação principal">
        ${navButton('home', 'Início', 'home')}
        ${navButton('workouts', 'Fichas', 'list')}
        ${navButton('create', 'Criar', 'plus')}
        ${navButton('exercises', 'Exercícios', 'dumbbell')}
        ${navButton('profile', 'Perfil', 'user')}
      </nav>
    </aside>
    <main class="main">
      <div class="view-animate">${content}</div>
      <nav class="bottom-nav" aria-label="Navegação principal">
        ${navButton('home', 'Início', 'home')}
        ${navButton('workouts', 'Fichas', 'list')}
        ${navButton('create', 'Criar', 'plus')}
        ${navButton('exercises', 'Exercícios', 'dumbbell')}
        ${navButton('profile', 'Perfil', 'user')}
      </nav>
    </main>
  `;
}

function topbar(title, subtitle = '', actions = '', showBrand = false) {
  return `
    <header class="topbar">
      <div class="topbar-left">
        ${showBrand ? `<div class="topbar-brand">${brandLogo(true)}</div>` : ''}
        <div class="topbar-title-group">
          <h1>${esc(title)}</h1>
          ${subtitle ? `<p class="topbar-subtitle">${esc(subtitle)}</p>` : ''}
        </div>
      </div>
      ${actions ? `<div class="topbar-actions">${actions}</div>` : ''}
    </header>
  `;
}

function button(label, action, kind = 'primary', disabled = false, extraClass = '') {
  return `<button type="button" class="button ${kind} ${extraClass}" data-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`;
}

function input(label, value, action, placeholder = '', type = 'text', extra = '') {
  return `
    <label class="field-wrap">
      <span class="label">${esc(label)}</span>
      <input class="field" data-input="${action}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${extra} />
    </label>
  `;
}

function ringSvg(percent, size = 90, stroke = 8, color = '#7549ff') {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="${stroke}"/>
      <circle class="ring-progress" cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"/>
    </svg>
  `;
}

function muscleGroups() {
  return ['Todos', ...new Set(state.library.map(item => item.grupo_muscular).filter(Boolean))];
}

function groupChips() {
  return `
    <div class="chips-scroll" role="tablist" aria-label="Filtrar por grupo muscular">
      ${muscleGroups().map(group => `
        <button type="button" role="tab" aria-selected="${group === state.group}" class="chip ${group === state.group ? 'active' : ''}" data-action="filter-group:${esc(group)}">
          ${esc(group)}
        </button>
      `).join('')}
    </div>
  `;
}

function exerciseSearch(withChips = true) {
  return `
    <div class="stack" style="margin-bottom:12px">
      <div class="search-bar">
        <span class="search-bar-icon">${icon('search', 17)}</span>
        <input class="field" data-input="query" value="${esc(state.query)}" placeholder="Buscar exercício..." aria-label="Buscar exercício" />
        <button type="button" class="search-clear" data-action="clear-query" aria-label="Limpar busca" ${state.query ? '' : 'hidden'}>${icon('close', 15)}</button>
      </div>
      ${withChips ? groupChips() : ''}
    </div>
  `;
}

function filteredExercises() {
  const q = state.query.trim().toLowerCase();
  return state.library.filter(item =>
    (state.group === 'Todos' || item.grupo_muscular === state.group) &&
    (!q || item.nome.toLowerCase().includes(q) || (item.subgrupo || '').toLowerCase().includes(q))
  );
}

function activeSessionBanner() {
  if (!state.session) return '';
  const elapsed = formatTime(Math.floor((Date.now() - state.session.start) / 1000));
  return `
    <div class="resume-banner stagger-item" style="--i:0">
      <div class="resume-banner-info">
        <strong><span class="live-dot" aria-hidden="true"></span>${esc(state.session.name)} em andamento</strong>
        <span class="tabular">${esc(state.session.dayLabel)} · ${elapsed}</span>
      </div>
      ${button(`${icon('play', 15)} Continuar`, 'go:train', 'primary')}
    </div>
  `;
}

/* HOME VIEW */
function homeView() {
  const greeting = state.profile.name ? `Olá, ${state.profile.name}` : 'Olá, atleta';
  const topActions = `
    <button type="button" class="icon-button" data-action="focus-search" aria-label="Buscar exercícios">${icon('search', 18)}</button>
    <button type="button" class="icon-button" data-action="go:create" aria-label="Criar ficha">${icon('plus', 18)}</button>
  `;

  const featuredCards = state.workouts.length
    ? state.workouts.slice(0, 4).map((workout, index) => {
        const group = workoutPrimaryGroup(workout);
        const days = allDays(workout);
        const totalEx = workoutExerciseCount(workout);
        return `
          <div class="visual-card stagger-item" style="--i:${index}" role="button" tabindex="0" data-action="start-workout:${index}">
            ${photoBackdrop(workoutImage(workout), group, workout.name)}
            <div class="visual-card-scrim"></div>
            <span class="visual-card-tag">${esc(group)}</span>
            <div class="visual-card-body">
              <div>
                <div class="visual-card-title">${esc(workout.name)}</div>
                <div class="visual-card-meta">${totalEx} exercícios · ${days.length} ${days.length === 1 ? 'sessão' : 'sessões'}</div>
              </div>
              <span class="circle-btn primary" aria-hidden="true">${icon('play', 16)}</span>
            </div>
          </div>
        `;
      }).join('')
    : `
      <div class="visual-card stagger-item" style="--i:0">
        ${photoBackdrop('./images/Barbell_Bench_Press_-_Medium_Grip.jpg', 'Peitoral', 'Supino reto com barra')}
        <div class="visual-card-scrim"></div>
        <span class="visual-card-tag">Comece agora</span>
        <div class="visual-card-body">
          <div>
            <div class="visual-card-title">Monte sua primeira ficha</div>
            <div class="visual-card-meta">Escolha exercícios, séries e repetições em segundos.</div>
          </div>
          ${button(`${icon('plus', 16)} Criar`, 'go:create', 'primary')}
        </div>
      </div>
    `;

  const exploreGroups = muscleGroups().filter(g => g !== 'Todos').slice(0, 6);
  const filteredWorkoutBanners = state.workouts.map((workout, index) => {
    const group = workoutPrimaryGroup(workout);
    if (state.group !== 'Todos' && group !== state.group) {
      const hasGroup = allDays(workout).some(d => d.exercises.some(e => exerciseById(e.exerciseId)?.grupo_muscular === state.group));
      if (!hasGroup) return '';
    }
    const days = allDays(workout);
    return `
      <div class="workout-banner stagger-item" style="--i:${Math.min(index, 8)}">
        <div class="workout-banner-bg">${photoBackdrop(workoutImage(workout), group)}</div>
        <div class="workout-banner-scrim"></div>
        <button type="button" class="workout-banner-main" data-action="start-workout:${index}">
          <h3>${esc(workout.name)}</h3>
          <div class="workout-banner-meta">${workoutExerciseCount(workout)} exercícios · ${days.length} ${days.length === 1 ? 'sessão' : 'sessões'}</div>
        </button>
        <div class="workout-banner-actions">
          <button type="button" class="circle-btn primary" data-action="start-workout:${index}" aria-label="Abrir ${esc(workout.name)}">${icon('play', 15)}</button>
        </div>
      </div>
    `;
  }).filter(Boolean).join('');

  return `
    ${topbar(greeting, 'Pronto para treinar hoje?', topActions, true)}
    <div class="stack-lg">
      ${activeSessionBanner()}

      <section>
        <div class="section-head">
          <h2>${state.workouts.length ? 'Em destaque' : 'Seu primeiro treino'}</h2>
          ${state.workouts.length
            ? `<button type="button" class="text-link" data-action="go:workouts">Ver todas ${icon('arrow', 14)}</button>`
            : `<button type="button" class="text-link" data-action="open-import">Importar texto ${icon('arrow', 14)}</button>`
          }
        </div>
        <div class="featured-rail">${featuredCards}</div>
      </section>

      ${state.workouts.length ? `
        <section>
          <div class="section-head">
            <h2>Suas fichas</h2>
            <button type="button" class="text-link" data-action="go:create">${icon('plus', 14)} Nova</button>
          </div>
          ${groupChips()}
          <div class="stack" style="margin-top:10px">
            ${filteredWorkoutBanners || '<div class="empty">Nenhuma ficha com este grupo muscular.</div>'}
          </div>
        </section>
      ` : `
        <section>
          <div class="section-head">
            <h2>Explorar catálogo</h2>
            <button type="button" class="text-link" data-action="go:exercises">${state.library.length} exercícios ${icon('arrow', 14)}</button>
          </div>
          <div class="stack">
            ${exploreGroups.map((group, idx) => {
              const count = state.library.filter(item => item.grupo_muscular === group).length;
              return `
                <div class="workout-banner stagger-item" style="--i:${idx}">
                  <div class="workout-banner-bg">${photoBackdrop(imagePathToFile(themeForGroup(group).img), group, group)}</div>
                  <div class="workout-banner-scrim"></div>
                  <button type="button" class="workout-banner-main" data-action="explore-group:${esc(group)}">
                    <h3>${esc(group)}</h3>
                    <div class="workout-banner-meta">${count} exercícios disponíveis</div>
                  </button>
                  <div class="workout-banner-actions">
                    <span class="circle-btn" aria-hidden="true">${icon('arrow', 15)}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </section>
      `}
    </div>
  `;
}

/* WORKOUTS VIEW */
function workoutsView() {
  const actions = `
    ${button('Importar', 'open-import', 'secondary')}
    ${button(`${icon('plus', 16)} Nova ficha`, 'go:create', 'primary')}
  `;

  const cards = state.workouts.map((workout, index) => {
    const group = workoutPrimaryGroup(workout);
    const days = allDays(workout);
    return `
      <div class="workout-banner stagger-item" style="--i:${Math.min(index, 8)}">
        <div class="workout-banner-bg">${photoBackdrop(workoutImage(workout), group, workout.name)}</div>
        <div class="workout-banner-scrim"></div>
        <button type="button" class="workout-banner-main" data-action="start-workout:${index}">
          <h3>${esc(workout.name)}</h3>
          <div class="workout-banner-meta">${workoutExerciseCount(workout)} exercícios · ${days.map(d => d.identifier || d.label).join(' / ')}</div>
        </button>
        <div class="workout-banner-actions">
          <button type="button" class="icon-button glass" data-action="edit-workout:${index}" aria-label="Editar ${esc(workout.name)}">${icon('pencil', 16)}</button>
          <button type="button" class="icon-button glass danger" data-action="delete-workout:${index}" aria-label="Excluir ${esc(workout.name)}">${icon('trash', 16)}</button>
          <button type="button" class="circle-btn primary" data-action="start-workout:${index}" aria-label="Iniciar ${esc(workout.name)}">${icon('play', 16)}</button>
        </div>
      </div>
    `;
  }).join('');

  return `
    ${topbar('Minhas fichas', `${state.workouts.length} ${state.workouts.length === 1 ? 'ficha salva' : 'fichas salvas'}`, actions)}
    ${state.workouts.length
      ? `<div class="stack">${cards}</div>`
      : `<div class="card"><div class="empty">Nenhuma ficha criada ainda.<br /><br />${button(`${icon('plus', 16)} Criar minha primeira ficha`, 'go:create')}</div></div>`
    }
  `;
}

/* CREATE VIEW */
function configFor(id) {
  return state.manualConfig[id] || { sets: '', reps: '' };
}

function configuredExercise(id, editing = false, dayIndex = 0, exerciseIndex = 0, exercise = null) {
  const ex = exercise || { exerciseId: id, name: exerciseById(id)?.nome || id, sets: '', reps: '' };
  const info = exerciseById(id);
  const group = info?.grupo_muscular || 'Peitoral';
  const sets = editing ? (ex.sets ?? '') : configFor(id).sets;
  const reps = editing ? (ex.reps ?? '') : configFor(id).reps;
  const prefix = editing ? `edit:${dayIndex}:${exerciseIndex}` : `manual:${id}`;
  return `
    <div class="exercise-row stagger-item" style="--i:${Math.min(exerciseIndex, 8)}">
      ${exerciseBadge(group, ex.name || info?.nome || '')}
      <div class="exercise-main">
        <span class="exercise-name">${esc(ex.name || info?.nome || id)}</span>
        <span class="exercise-meta">${esc(group)}</span>
        <div class="exercise-config">
          <input class="field tabular" data-input="${prefix}:sets" inputmode="numeric" value="${esc(sets)}" placeholder="Séries (ex: 3)" aria-label="Séries de ${esc(ex.name)}" />
          <input class="field" data-input="${prefix}:reps" value="${esc(reps)}" placeholder="Reps (ex: 8-12)" aria-label="Repetições de ${esc(ex.name)}" />
        </div>
      </div>
      ${editing
        ? `<button type="button" class="icon-button danger" data-action="remove-edit:${dayIndex}:${exerciseIndex}" aria-label="Excluir ${esc(ex.name)}">${icon('trash', 17)}</button>`
        : `<button type="button" class="icon-button danger" data-action="toggle-pick:${id}" aria-label="Remover ${esc(ex.name)}">${icon('trash', 17)}</button>`
      }
    </div>
  `;
}

function exercisePickerHtml() {
  const list = filteredExercises();
  const rows = list.slice(0, 160).map(exercise => {
    const selected = state.selected.includes(exercise.id);
    return `
      <div class="exercise-row exercise-picker-row ${selected ? 'selected' : ''}" data-action="toggle-pick:${exercise.id}" role="button" tabindex="0" aria-pressed="${selected}">
        ${exerciseBadge(exercise.grupo_muscular, exercise.nome, exercise.imagem)}
        <div class="exercise-main">
          <span class="exercise-name">${esc(exercise.nome)}</span>
          <span class="exercise-meta">${esc(exercise.grupo_muscular || '')}${exercise.subgrupo ? ` · ${esc(exercise.subgrupo)}` : ''}</span>
        </div>
        <span class="circle-btn selection-indicator ${selected ? 'done' : 'primary'}" aria-hidden="true">
          ${icon(selected ? 'check' : 'plus', 17)}
        </span>
      </div>
    `;
  }).join('');
  return rows || '<div class="empty">Nenhum exercício encontrado.</div>';
}

function createView() {
  const selectedCards = state.selected.map((id, idx) => configuredExercise(id, false, 0, idx)).join('');
  return `
    ${topbar('Criar treino', 'Monte sua ficha com séries e repetições', button('Importar', 'open-import', 'secondary'))}
    <div class="content-grid">
      <div class="card stack">
        ${input('Nome da ficha', state.draftName, 'draft-name', 'Ex.: Push / Peito e Tríceps')}
        <div class="section-head" style="margin-bottom:0">
          <h3>Exercícios (${state.selected.length})</h3>
          ${state.selected.length ? `<button type="button" class="text-link" data-action="clear-manual">Limpar</button>` : ''}
        </div>
        ${state.selected.length
          ? `<div class="stack">${selectedCards}</div>`
          : '<div class="empty">Toque no + ao lado para adicionar exercícios.</div>'
        }
        ${button(`${icon('check', 16)} Salvar ficha`, 'save-manual', 'primary', !state.selected.length, 'full')}
      </div>

      <div class="card">
        <div class="section-head">
          <h3>Catálogo</h3>
          <span class="pill">${state.library.length}</span>
        </div>
        ${exerciseSearch(true)}
        <div id="picker-list" class="exercise-list">${exercisePickerHtml()}</div>
      </div>
    </div>
  `;
}

/* EDIT VIEW */
function editView() {
  const day = state.editingDays[state.editingDay] || { label: 'Treino A', exercises: [] };
  return `
    ${topbar('Editar ficha', '', `<button type="button" class="icon-button" data-action="go:workouts" aria-label="Voltar">${icon('back', 18)}</button>`)}
    <div class="card stack" style="max-width:680px; margin:0 auto;">
      ${input('Nome da ficha', state.editingName, 'editing-name', 'Nome da ficha')}
      ${state.editingDays.length > 1 ? `
        <div class="chips-scroll">
          ${state.editingDays.map((item, index) => `
            <button type="button" class="chip ${index === state.editingDay ? 'active' : ''}" data-action="edit-day:${index}">
              ${esc(dayLabel(item))}
            </button>
          `).join('')}
        </div>
      ` : ''}
      <div class="section-head" style="margin-bottom:0">
        <h3>${esc(dayLabel(day))}</h3>
        <button type="button" class="text-link" data-action="add-to-edit">${icon('plus', 15)} Adicionar</button>
      </div>
      <div class="stack">
        ${day.exercises.length
          ? day.exercises.map((exercise, index) => configuredExercise(exercise.exerciseId, true, state.editingDay, index, exercise)).join('')
          : '<div class="empty">Nenhum exercício nesta sessão.</div>'
        }
      </div>
      <div class="button-row" style="margin-top:6px">
        ${button(`${icon('check', 16)} Salvar alterações`, 'save-edit', 'primary', false, 'full')}
      </div>
    </div>
  `;
}

/* CHOOSE / WORKOUT DETAIL VIEW */
function chooseView() {
  const chosenIndex = state.chooseWorkout ?? 0;
  const chosen = state.workouts[chosenIndex];
  if (!chosen) return workoutsView();
  const days = allDays(chosen);
  const dayIdx = state.chooseDay !== null && days[state.chooseDay] ? state.chooseDay : 0;
  const activeDay = days[dayIdx];
  const group = workoutPrimaryGroup(chosen);
  const totalSets = activeDay.exercises.reduce((sum, ex) => sum + (Number(ex.sets) || 0), 0);

  return `
    <div class="stack-lg" style="max-width:680px; margin:0 auto;">
      <div class="detail-hero">
        ${photoBackdrop(workoutImage(chosen), group, chosen.name)}
        <div class="visual-card-scrim"></div>
        <div class="detail-hero-top">
          <button type="button" class="icon-button glass" data-action="go:workouts" aria-label="Voltar">${icon('back', 18)}</button>
          <button type="button" class="icon-button glass" data-action="edit-workout:${chosenIndex}" aria-label="Editar ficha">${icon('pencil', 17)}</button>
        </div>
        <div class="detail-hero-bottom">
          <h1>${esc(chosen.name)}</h1>
          <div class="pill-row">
            <span class="pill">${esc(group)}</span>
            <span class="pill">${activeDay.exercises.length} exercícios</span>
            ${totalSets ? `<span class="pill">${totalSets} séries</span>` : ''}
          </div>
        </div>
      </div>

      ${state.workouts.length > 1 ? `
        <div class="chips-scroll" aria-label="Trocar ficha">
          ${state.workouts.map((w, idx) => `
            <button type="button" class="chip ${idx === chosenIndex ? 'active' : ''}" data-action="choose-workout:${idx}">${esc(w.name)}</button>
          `).join('')}
        </div>
      ` : ''}

      ${days.length > 1 ? `
        <div class="chips-scroll" aria-label="Escolher sessão">
          ${days.map((d, idx) => `
            <button type="button" class="chip ${idx === dayIdx ? 'active' : ''}" data-action="choose-day:${idx}">${esc(dayLabel(d))}</button>
          `).join('')}
        </div>
      ` : ''}

      <div class="toggle-line">
        <div>
          <strong>Registrar séries e cargas</strong>
          <span>${state.tracking ? 'Marque cada série com carga e repetições.' : 'Conclua apenas o exercício inteiro.'}</span>
        </div>
        <button type="button" class="toggle ${state.tracking ? 'on' : ''}" data-action="toggle-tracking" aria-label="Alternar registro de séries" aria-pressed="${state.tracking}"></button>
      </div>

      <section>
        <div class="section-head">
          <h2>Atividade do treino</h2>
          <span class="topbar-subtitle" style="margin:0">${activeDay.exercises.length} itens</span>
        </div>
        <div class="stack">
          ${activeDay.exercises.map((ex, idx) => {
            const info = exerciseById(ex.exerciseId);
            const g = info?.grupo_muscular || group;
            const presc = `${ex.sets ? `${ex.sets} séries` : 'Séries livres'}${ex.reps ? ` · ${ex.reps} reps` : ''}`;
            return `
              <div class="exercise-row stagger-item" style="--i:${Math.min(idx, 8)}">
                ${exerciseBadge(g, ex.name)}
                <div class="exercise-main">
                  <span class="exercise-name">${esc(ex.name)}</span>
                  <span class="exercise-meta">${esc(presc)}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      ${button(`${icon('play', 17)} Iniciar treino`, `begin-session:${dayIdx}`, 'primary', false, 'full')}
    </div>
  `;
}

/* TRAIN VIEW */
function trainView() {
  const session = state.session;
  if (!session) return homeView();
  const activeIndex = Math.min(state.active, Math.max(0, session.exercises.length - 1));
  const exercise = session.exercises[activeIndex];
  const info = exerciseById(exercise?.exerciseId);
  const group = info?.grupo_muscular || 'Peitoral';
  const exPhoto = imageForExercise(exercise.name, group, info?.imagem);
  const exGif = gifForExercise(exercise.name, group, info?.imagem);

  const totalUnits = state.tracking ? currentSessionSets() : session.exercises.length;
  const doneUnits = state.tracking ? completedSets() : session.completedExercises.length;
  const overallPercent = totalUnits ? Math.round((doneUnits / totalUnits) * 100) : 0;

  const exTotalSets = exercise.sets.length;
  const exDoneSets = exercise.sets.filter(s => s.done).length;
  const ringPercent = state.tracking
    ? (exTotalSets ? (exDoneSets / exTotalSets) * 100 : 0)
    : (session.completedExercises.includes(activeIndex) ? 100 : 0);
  const ringColor = ringPercent >= 100 ? '#3dd598' : '#7549ff';

  const setCards = exercise.sets.map((set, index) => `
    <div class="set-card ${set.done ? 'done' : ''} stagger-item" style="--i:${index}">
      <div class="set-head">
        <span>Série ${set.setNumber}</span>
        <small>${exercise.reps ? `Meta: ${esc(exercise.reps)}` : 'Livre'}</small>
      </div>
      <div class="set-grid">
        <input class="field tabular" data-input="session:${activeIndex}:${index}:weight" value="${esc(set.weight)}" placeholder="Carga (kg)" inputmode="decimal" aria-label="Carga da série ${set.setNumber}" />
        <input class="field tabular" data-input="session:${activeIndex}:${index}:reps" value="${esc(set.reps)}" placeholder="Reps" inputmode="numeric" aria-label="Repetições da série ${set.setNumber}" />
        <button type="button" class="check-button" data-action="toggle-set:${activeIndex}:${index}" aria-label="${set.done ? 'Desmarcar' : 'Concluir'} série ${set.setNumber}">
          ${icon('check', 19)}
        </button>
      </div>
    </div>
  `).join('');

  return `
    <div class="train-stage">
      <div class="train-topbar">
        <button type="button" class="icon-button" data-action="go:home" aria-label="Minimizar treino">${icon('back', 18)}</button>
        <div class="train-progress-wrap">
          <div class="train-progress-meta">
            <span>${esc(session.name)}</span>
            <span class="tabular">${overallPercent}%</span>
          </div>
          <div class="progress"><div style="width:${overallPercent}%"></div></div>
        </div>
        <div class="timer-pill" aria-label="Tempo de treino">
          <span class="live-dot" aria-hidden="true"></span>
          <span id="timer">${formatTime(Math.floor((Date.now() - session.start) / 1000))}</span>
        </div>
      </div>

      <div class="exercise-hero">
        ${photoBackdrop(exPhoto, group, exercise.name)}
        <div class="workout-banner-scrim"></div>
        <div class="exercise-hero-info">
          <div class="exercise-hero-kicker">Exercício ${activeIndex + 1} de ${session.exercises.length} · ${esc(group)}</div>
          <h2>${esc(exercise.name)}</h2>
          <div class="exercise-hero-meta">
            ${exercise.plannedSets ? `${exercise.plannedSets} séries` : 'Séries livres'}
            ${exercise.reps ? ` · ${esc(exercise.reps)} repetições` : ''}
          </div>
        </div>
        <div class="ring-box">
          ${ringSvg(ringPercent, 90, 8, ringColor)}
          <div class="ring-label">
            <strong class="tabular">${state.tracking ? `${exDoneSets}/${exTotalSets}` : (session.completedExercises.includes(activeIndex) ? 'OK' : `${activeIndex + 1}/${session.exercises.length}`)}</strong>
            <span>${state.tracking ? 'séries' : 'etapa'}</span>
          </div>
        </div>
      </div>

      ${exerciseGuide(exGif, exercise.name)}

      <div class="toggle-line">
        <div>
          <strong>Registrar séries</strong>
          <span>${state.tracking ? 'Avança automaticamente ao concluir a última série.' : 'Marque apenas o exercício como feito.'}</span>
        </div>
        <button type="button" class="toggle ${state.tracking ? 'on' : ''}" data-action="toggle-session-tracking" aria-label="Alternar registro de séries" aria-pressed="${state.tracking}"></button>
      </div>

      ${state.tracking
        ? `<div class="stack">${setCards || `<div class="notice">Nenhuma série prevista para este exercício. ${button('+ Adicionar série', `add-session-set:${activeIndex}`, 'secondary')}</div>`}</div>`
        : `<div class="set-card ${session.completedExercises.includes(activeIndex) ? 'done' : ''}">
            <div class="set-head">
              <span>${session.completedExercises.includes(activeIndex) ? 'Exercício concluído' : 'Pronto para concluir este exercício'}</span>
              ${session.completedExercises.includes(activeIndex) ? icon('check', 19) : ''}
            </div>
            ${!session.completedExercises.includes(activeIndex) ? `<div style="margin-top:12px">${button(`${icon('check', 16)} Concluir exercício`, `complete-exercise:${activeIndex}`, 'primary', false, 'full')}</div>` : ''}
          </div>`
      }

      ${sessionComplete() ? `<div class="notice">Treino completo. Salvando seu resultado…</div>` : ''}

      <div class="exercise-nav">
        <button type="button" class="button secondary" data-action="previous-exercise" ${activeIndex === 0 ? 'disabled' : ''}>${icon('back', 15)} Anterior</button>
        <button type="button" class="text-link" data-action="discard-session" style="color:var(--muted)">Encerrar</button>
        <button type="button" class="button secondary" data-action="next-exercise" ${activeIndex === session.exercises.length - 1 ? 'disabled' : ''}>Próximo ${icon('arrow', 15)}</button>
      </div>
    </div>
  `;
}

/* SUMMARY VIEW */
function summaryHtml(entry) {
  const totalDoneSets = entry.exercises.reduce((sum, ex) => sum + ex.sets.filter(s => s.done).length, 0);
  return `
    <div class="congrats-card">
      <div class="trophy-wrap" aria-hidden="true">
        <svg width="108" height="108" viewBox="0 0 108 108" fill="none">
          <circle cx="54" cy="54" r="44" fill="rgba(117, 73, 255, 0.14)"/>
          <path d="M36 28h36v18c0 11-8 20-18 20s-18-9-18-20V28Z" fill="#f5b841"/>
          <path d="M36 33H25c0 10 5 16 11 16M72 33h11c0 10-5 16-11 16" stroke="#f5b841" stroke-width="5" stroke-linecap="round"/>
          <path d="M54 66v14M40 80h28" stroke="#f5b841" stroke-width="6" stroke-linecap="round"/>
          <circle class="sparkle s1" cx="22" cy="24" r="3" fill="#7549ff"/>
          <circle class="sparkle s2" cx="86" cy="26" r="3" fill="#3dd598"/>
          <circle class="sparkle s3" cx="88" cy="74" r="2.5" fill="#f5b841"/>
          <circle class="sparkle s4" cx="20" cy="70" r="2.5" fill="#c5b8ff"/>
        </svg>
      </div>
      <h1>Treino concluído!</h1>
      <p class="congrats-sub">${esc(entry.name)} · ${esc(entry.dayLabel)}</p>
      <div class="congrats-stats">
        <div class="congrats-stat">
          <strong class="tabular">${formatTime(entry.durationSeconds)}</strong>
          <span>Duração</span>
        </div>
        <div class="congrats-stat">
          <strong class="tabular">${entry.exercises.length}</strong>
          <span>Exercícios</span>
        </div>
        <div class="congrats-stat">
          <strong class="tabular">${totalDoneSets}</strong>
          <span>Séries</span>
        </div>
      </div>
      <div class="stack">
        ${button('Voltar ao início', 'go:home', 'primary', false, 'full')}
        ${button('Ver histórico', 'go:profile', 'secondary', false, 'full')}
      </div>
    </div>
  `;
}

/* PROFILE / INSIGHT VIEW */
function profileView() {
  const totalWorkouts = state.history.length;
  const totalExercises = state.history.reduce((sum, entry) => sum + entry.exercises.length, 0);
  const totalSets = state.history.reduce((sum, entry) => sum + entry.exercises.reduce((s, ex) => s + ex.sets.filter(item => item.done).length, 0), 0);

  const initials = (state.profile.name || 'A').trim().charAt(0).toUpperCase();
  const today = new Date();
  const weekLabels = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  const trainedDates = new Set(state.history.map(item => new Date(item.finishedAt).toDateString()));
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());

  const weekHtml = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    const isTrained = trainedDates.has(d.toDateString());
    const isToday = d.toDateString() === today.toDateString();
    return `
      <div class="day-dot ${isTrained ? 'trained' : ''} ${isToday ? 'today' : ''}">
        <span>${weekLabels[i]}</span>
        <strong class="tabular">${d.getDate()}</strong>
      </div>
    `;
  }).join('');

  return `
    ${topbar('Perfil', 'Seu ritmo e histórico de treinos')}
    <div class="stack-lg">
      ${accountCard()}
      <div class="card stagger-item" style="--i:0">
        <div class="profile-header">
          <div class="avatar-circle" aria-hidden="true">${esc(initials)}</div>
          <div class="profile-name-row">
            <input class="field" data-input="profile-name" value="${esc(state.profile.name || '')}" placeholder="Seu nome" aria-label="Seu nome" />
            ${button('Salvar', 'save-profile', 'primary')}
          </div>
        </div>
      </div>

      <div class="card stagger-item" style="--i:1">
        <div class="section-head">
          <h2>Progresso</h2>
          <span class="pill">${totalWorkouts} ${totalWorkouts === 1 ? 'treino' : 'treinos'}</span>
        </div>
        <div class="week-strip">${weekHtml}</div>
        <div class="insight-rings">
          <div class="insight-ring-item">
            <div class="ring-box" style="width:76px;height:76px">
              ${ringSvg(Math.min(100, totalWorkouts * 20), 76, 7, '#7549ff')}
              <div class="ring-label"><strong class="tabular" style="font-size:18px">${totalWorkouts}</strong></div>
            </div>
            <span>Treinos</span>
          </div>
          <div class="insight-ring-item">
            <div class="ring-box" style="width:76px;height:76px">
              ${ringSvg(Math.min(100, totalExercises * 5), 76, 7, '#f5b841')}
              <div class="ring-label"><strong class="tabular" style="font-size:18px">${totalExercises}</strong></div>
            </div>
            <span>Exercícios</span>
          </div>
          <div class="insight-ring-item">
            <div class="ring-box" style="width:76px;height:76px">
              ${ringSvg(Math.min(100, totalSets * 2), 76, 7, '#3dd598')}
              <div class="ring-label"><strong class="tabular" style="font-size:18px">${totalSets}</strong></div>
            </div>
            <span>Séries</span>
          </div>
        </div>
      </div>

      <section class="stagger-item" style="--i:2">
        <div class="section-head">
          <h2>Histórico</h2>
        </div>
        ${state.history.length
          ? `<div class="history-list">${state.history.slice(0, 12).map(entry => `
              <div class="history-item">
                <div>
                  <strong>${esc(entry.name)}</strong>
                  <small>${formatDate(entry.finishedAt)} · ${esc(entry.dayLabel)} · ${entry.exercises.length} exercícios</small>
                </div>
                <span class="pill tabular">${formatTime(entry.durationSeconds)}</span>
              </div>
            `).join('')}</div>`
          : '<div class="empty">Conclua um treino para vê-lo aqui.</div>'
        }
      </section>
    </div>
  `;
}

/* EXERCISES VIEW */
function exercisesListHtml() {
  const list = filteredExercises();
  return list.slice(0, 220).map((exercise, idx) => `
    <div class="exercise-row ${idx < 12 ? 'stagger-item' : ''}" style="--i:${Math.min(idx, 10)}">
      ${exerciseBadge(exercise.grupo_muscular, exercise.nome, exercise.imagem)}
      <div class="exercise-main">
        <span class="exercise-name">${esc(exercise.nome)}</span>
        <span class="exercise-meta">${esc(exercise.grupo_muscular || '')}${exercise.subgrupo ? ` · ${esc(exercise.subgrupo)}` : ''}</span>
      </div>
    </div>
  `).join('') || '<div class="empty">Nenhum exercício encontrado.</div>';
}

function exercisesView() {
  return `
    ${topbar('Exercícios', `${state.library.length} movimentos disponíveis`)}
    ${exerciseSearch(true)}
    <div id="exercises-list" class="stack">${exercisesListHtml()}</div>
  `;
}

/* MODALS */
function importModal() {
  return `
    <div class="modal-backdrop" data-action="close-modal">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="import-title">
        <div class="modal-head">
          <div>
            <h2 id="import-title">Importar ficha</h2>
            <p>Aceita fichas de 1 a 7 dias, texto, CSV, JSON, YAML, Markdown e formatos com parênteses.</p>
          </div>
          <button type="button" class="icon-button" data-action="close-modal" aria-label="Fechar">${icon('close', 18)}</button>
        </div>
        ${input('Nome da ficha', state.importName, 'import-name', 'Ficha importada')}
        <label class="field-wrap">
          <span class="label">Texto da ficha</span>
          <textarea class="textarea" data-input="import-text" placeholder="Supino reto com barra — 3x8–12&#10;Crucifixo — 3x10">${esc(state.importText)}</textarea>
        </label>
        <div class="button-row">
          ${button('Cancelar', 'close-modal', 'secondary')}
          ${button(`${icon('check', 16)} Importar`, 'import-workout', 'primary')}
        </div>
      </div>
    </div>
  `;
}

function addEditListHtml() {
  return filteredExercises().slice(0, 160).map(exercise => `
    <div class="exercise-row exercise-picker-row" data-action="add-edit:${exercise.id}" role="button" tabindex="0">
      ${exerciseBadge(exercise.grupo_muscular, exercise.nome, exercise.imagem)}
      <div class="exercise-main">
        <span class="exercise-name">${esc(exercise.nome)}</span>
        <span class="exercise-meta">${esc(exercise.grupo_muscular || '')}</span>
      </div>
      <span class="circle-btn primary selection-indicator" aria-hidden="true">${icon('plus', 17)}</span>
    </div>
  `).join('') || '<div class="empty">Nenhum exercício encontrado.</div>';
}

function addEditModal() {
  return `
    <div class="modal-backdrop" data-action="close-modal">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="add-title">
        <div class="modal-head">
          <div>
            <h2 id="add-title">Adicionar exercício</h2>
            <p>Toque no + para incluir na sessão atual.</p>
          </div>
          <button type="button" class="icon-button" data-action="close-modal" aria-label="Fechar">${icon('close', 18)}</button>
        </div>
        ${exerciseSearch(true)}
        <div id="add-edit-list" class="exercise-list">${addEditListHtml()}</div>
      </div>
    </div>
  `;
}

/* RENDER & EVENTS */
function render() {
  if (state.view !== 'train') clearInterval(window.pulsoTimer);
  const content =
    state.view === 'home' ? homeView() :
    state.view === 'workouts' ? workoutsView() :
    state.view === 'create' ? createView() :
    state.view === 'edit' ? editView() :
    state.view === 'choose' ? chooseView() :
    state.view === 'train' ? trainView() :
    state.view === 'profile' ? profileView() :
    exercisesView();

  app.innerHTML = shell(content) + (
    state.modal === 'auth' ? authModal() :
    state.modal === 'import' ? importModal() :
    state.modal === 'add-edit' ? addEditModal() : ''
  );
  bindEvents();
}

function updateSearchResultsOnly() {
  const clearBtn = document.querySelector('[data-action="clear-query"]');
  if (clearBtn) clearBtn.hidden = !state.query;
  const pickerList = document.querySelector('#picker-list');
  const exercisesList = document.querySelector('#exercises-list');
  const addEditList = document.querySelector('#add-edit-list');
  if (pickerList) pickerList.innerHTML = exercisePickerHtml();
  if (exercisesList) exercisesList.innerHTML = exercisesListHtml();
  if (addEditList) addEditList.innerHTML = addEditListHtml();
  bindActionElements();
}

function go(view) {
  state.view = view;
  state.modal = null;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setInputValue(action, value) {
  if (action === 'query') state.query = value;
  else if (action === 'draft-name') state.draftName = value;
  else if (action === 'editing-name') state.editingName = value;
  else if (action === 'profile-name') state.profile.name = value;
  else if (action === 'import-name') state.importName = value;
  else if (action === 'import-text') state.importText = value;
  else if (action === 'auth-email') state.authEmail = value;
  else if (action === 'auth-password') state.authPassword = value;
  else if (action.startsWith('manual:')) {
    const [, id, field] = action.split(':');
    state.manualConfig[id] = {
      ...(state.manualConfig[id] || { sets: '', reps: '' }),
      [field]: field === 'sets' ? value.replace(/[^0-9]/g, '') : value
    };
  } else if (action.startsWith('edit:')) {
    const [, dayIndex, exerciseIndex, field] = action.split(':');
    const exercise = state.editingDays[Number(dayIndex)].exercises[Number(exerciseIndex)];
    exercise[field] = field === 'sets' ? (value ? Number(value.replace(/[^0-9]/g, '')) : null) : value;
  } else if (action.startsWith('session:')) {
    const [, exerciseIndex, setIndex, field] = action.split(':');
    state.session.exercises[Number(exerciseIndex)].sets[Number(setIndex)][field] =
      field === 'weight' ? value : value.replace(/[^0-9]/g, '');
    save();
  }
}

function togglePick(id) {
  if (state.selected.includes(id)) {
    state.selected = state.selected.filter(item => item !== id);
    delete state.manualConfig[id];
  } else {
    state.selected.push(id);
    state.manualConfig[id] ||= { sets: '', reps: '' };
  }
  render();
}

function openEdit(index) {
  const workout = state.workouts[index];
  state.editingIndex = index;
  state.editingName = workout.name;
  state.editingDays = JSON.parse(JSON.stringify(allDays(workout)));
  state.editingDay = 0;
  go('edit');
}

function deleteWorkout(index) {
  if (!confirm(`Excluir a ficha “${state.workouts[index].name}”?`)) return;
  state.workouts.splice(index, 1);
  save();
  notify('Ficha excluída.');
  render();
}

function startChoose(index) {
  const workout = state.workouts[index];
  if (!workout) return;
  state.chooseWorkout = index;
  state.chooseDay = 0;
  state.tracking = true;
  go('choose');
}

function startSession(workoutIndex, dayIndex, tracking) {
  const day = allDays(state.workouts[workoutIndex])[dayIndex];
  if (!day) return;
  state.tracking = tracking;
  state.session = {
    start: Date.now(),
    name: state.workouts[workoutIndex].name,
    dayLabel: dayLabel(day),
    trackingEnabled: tracking,
    activeExerciseIndex: 0,
    completedExercises: [],
    exercises: day.exercises.map(exercise => ({
      ...exercise,
      plannedSets: exercise.sets,
      sets: Array.from({ length: Math.max(0, Number(exercise.sets) || 0) }, (_, idx) => ({
        setNumber: idx + 1,
        weight: '',
        reps: '',
        done: false
      }))
    }))
  };
  state.active = 0;
  save();
  go('train');
}

function finalizeSession() {
  if (!state.session || !sessionComplete()) return;
  clearInterval(window.pulsoTimer);
  const finishedAt = Date.now();
  const entry = {
    id: `${finishedAt}-${Math.random().toString(36).slice(2)}`,
    ...state.session,
    finishedAt,
    durationSeconds: Math.max(0, Math.floor((finishedAt - state.session.start) / 1000))
  };
  state.history.unshift(entry);
  state.session = null;
  save();
  state.modal = null;
  state.view = 'summary';
  app.innerHTML = shell(summaryHtml(entry));
  bindEvents();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function saveManual() {
  const invalid = state.selected.find(id => !Number(configFor(id).sets) || !configFor(id).reps.trim());
  if (invalid) {
    notify(`Informe séries e repetições para ${exerciseById(invalid)?.nome || 'todos os exercícios'}.`);
    return;
  }
  const exercises = state.selected.map(id => ({
    exerciseId: id,
    name: exerciseById(id)?.nome || id,
    sets: Number(configFor(id).sets),
    reps: configFor(id).reps.trim()
  }));
  state.workouts.push({
    name: state.draftName.trim() || 'Minha ficha',
    items: state.selected.slice(),
    days: [{ label: 'Treino A', identifier: 'A', title: 'Ficha manual', exercises }]
  });
  state.selected = [];
  state.manualConfig = {};
  state.draftName = 'Treino novo';
  save();
  notify('Ficha salva.');
  go('workouts');
}

function saveEdit() {
  const days = state.editingDays
    .map(day => ({ ...day, exercises: day.exercises.filter(ex => ex.exerciseId) }))
    .filter(day => day.exercises.length);
  const invalid = days.flatMap(day => day.exercises).find(ex => !Number(ex.sets) || !String(ex.reps || '').trim());
  if (!state.editingName.trim()) {
    notify('Informe um nome para a ficha.');
    return;
  }
  if (!days.length) {
    notify('Mantenha pelo menos um exercício.');
    return;
  }
  if (invalid) {
    notify(`Complete séries e repetições de ${invalid.name}.`);
    return;
  }
  state.workouts[state.editingIndex] = {
    name: state.editingName.trim(),
    items: days.flatMap(day => day.exercises.map(ex => ex.exerciseId)),
    days
  };
  save();
  notify('Ficha atualizada.');
  go('workouts');
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findCatalogExercise(rawName) {
  const clean = rawName.trim();
  const withoutParens = clean.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const nClean = normalizeText(clean);
  const nBase = normalizeText(withoutParens);

  return (
    state.library.find(item => item.nome.toLowerCase() === clean.toLowerCase()) ||
    state.library.find(item => normalizeText(item.nome) === nClean) ||
    (nBase && state.library.find(item => normalizeText(item.nome).includes(nBase) || nBase.includes(normalizeText(item.nome)))) ||
    (() => {
      const tokens = nClean.split(' ').filter(t => t.length > 2 && !['com', 'sem', 'para', 'por', 'na', 'no', 'de', 'da', 'do'].includes(t));
      if (!tokens.length) return null;
      let best = null;
      let bestScore = 0;
      for (const item of state.library) {
        const iTokens = new Set(normalizeText(item.nome).split(' '));
        const hits = tokens.filter(t => iTokens.has(t)).length;
        const score = hits / tokens.length;
        if (hits >= 2 && score > bestScore && score >= 0.5) {
          bestScore = score;
          best = item;
        }
      }
      return best;
    })()
  );
}

function importedDay(raw) {
  const text = String(raw || '').replace(/[_]/g, ' ').trim();
  const letter = text.match(/(?:treino|ficha)\s*([a-g])\b/i)?.[1]?.toUpperCase() || text.match(/^\s*([a-g])\s*[-|]/i)?.[1]?.toUpperCase();
  const weekday = text.match(/segunda|terça|terca|quinta|sábado|sabado|quarta|sexta|domingo/i)?.[0] || '';
  const weekdayNames = { segunda: 'Segunda-feira', terça: 'Terça-feira', terca: 'Terça-feira', quarta: 'Quarta-feira', quinta: 'Quinta-feira', sexta: 'Sexta-feira', sábado: 'Sábado', sabado: 'Sábado', domingo: 'Domingo' };
  return {
    identifier: letter || '',
    weekday: weekday ? weekdayNames[weekday.toLowerCase()] : '',
    label: letter ? `Treino ${letter}` : (weekday || 'Treino A')
  };
}

function importedDayHeader(line) {
  const text = line.replace(/^[#\[\s]+|[\]{}]+$/g, '').trim();
  if (!/(treino|ficha|segunda|terça|terca|quinta|sábado|sabado|domingo|quarta|sexta)|^[a-g]\s*[-|]/i.test(text)) return null;
  if (/^(?:treino|ficha)[\s_]*[a-g]/i.test(text) || /^[a-g]\s*[-|]/i.test(text) || /^(?:segunda|terça|terca|quinta|sábado|sabado|quarta|sexta|domingo)/i.test(text) || /\b(?:treino|ficha)\s*[a-g]\b/i.test(text)) {
    return importedDay(text);
  }
  return null;
}

function importedExerciseName(raw) {
  return String(raw || '')
    .replace(/^[-*•\d.\s]+/, '')
    .replace(/^\[[^\]]+\]\s*/, '')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/\s*[=:]\s*$/, '')
    .trim();
}

function importedSetsReps(text) {
  const source = String(text || '').replace(/–/g, '-').replace(/—/g, '-');
  let match = source.match(/(\d+)(?:\s*(?:-|a)\s*(\d+))?\s*(?:s[eé]ries?\s*(?:de\s*)?)?[x×]\s*(\d+)(?:\s*(?:-|a)\s*(\d+))?\s*(?:reps?|repeti[cç][oõ]es?)?/i);
  if (match) return { sets: Number(match[1]), reps: `${match[3]}${match[4] ? `-${match[4]}` : ''}` };
  match = source.match(/(\d+)(?:\s*(?:-|a)\s*(\d+))?\s*s[eé]ries?\s*(?:\/|de)\s*(\d+)(?:\s*(?:-|a)\s*(\d+))?/i);
  if (match) return { sets: Number(match[1]), reps: `${match[3]}${match[4] ? `-${match[4]}` : ''}` };
  const brackets = [...source.matchAll(/\[(\d+\s*(?:-|–|—)\s*\d+\s*s?|\d+s?)\]/gi)].map(m => m[1].replace(/\s/g, '').replace(/[–—]/g, '-'));
  if (brackets.length) return { sets: brackets.length, reps: brackets[0] };
  return null;
}

function importedExerciseLine(line) {
  const value = line.trim();
  if (!value || /^[-+|\s:]+$/.test(value) || /^\|?\s*(treino|dia|exerc[ií]cio|equipamento|s[eé]ries)/i.test(value)) return null;
  if (value.includes('|')) {
    const cols = value.split('|').map(part => part.trim()).filter(Boolean);
    if (cols.length >= 5 && !/^[-:]+$/.test(cols[0])) {
      const parsed = importedSetsReps(`${cols[4]} ${cols[5] || ''}`) || { sets: Number(cols[4]), reps: cols[5] || '' };
      if (parsed.sets && parsed.reps) return { name: cols[2], ...parsed };
    }
  }
  if (value.includes(';')) {
    const cols = value.split(';').map(part => part.trim());
    if (cols.length >= 6 && /^\s*[abcd]\s*$/i.test(cols[0])) {
      return { name: `${cols[2]}${cols[3] && cols[3] !== '-' ? ` (${cols[3]})` : ''}`, sets: Number(cols[4]), reps: cols[5] };
    }
  }
  const parsed = importedSetsReps(value);
  if (!parsed) return null;
  const bracketPrefix = value.match(/^\[[^\]]+\]\s*/)?.[0] || '';
  let name = value
    .replace(/^\[[^\]]+\]\s*/, '')
    .replace(/(?:=|:|\||→)\s*\d+(?:\s*(?:-|a)\s*\d+)?\s*(?:s[eé]ries?\s*(?:de\s*)?)?[x×]\s*\d+(?:\s*(?:-|a)\s*\d+)?\s*(?:reps?|repeti[cç][oõ]es?)?\s*$/i, '')
    .replace(/\s*[-–—]\s*\d+\s*(?:s[eé]ries?\s*(?:de\s*)?)?[x×]\s*\d+(?:\s*[-–—]\s*\d+)?\s*(?:reps?|repeti[cç][oõ]es?)?\s*$/i, '')
    .replace(/\s+\d+(?:\s*(?:-|a)\s*\d+)?\s*(?:s[eé]ries?\s*(?:de\s*)?)?[x×]\s*\d+(?:\s*(?:-|a)\s*\d+)?\s*(?:reps?|repeti[cç][oõ]es?)?\s*$/i, '')
    .replace(/\s*\[[^\]]+\](?:\s*\(opcional:[^)]*\))?/gi, '')
    .replace(/\s*\(opcional:[^)]*\)/gi, '')
    .trim();
  if (!name || name.length < 3 || /^ficha|^treino/i.test(name)) return null;
  return { name: importedExerciseName(name), ...parsed };
}

function parseImportedWorkout(text) {
  const source = String(text || '').trim();
  const days = [];
  const getDay = info => {
    const existing = days.find(day => (info.identifier && day.identifier === info.identifier) || (!info.identifier && info.weekday && day.weekday === info.weekday));
    if (existing) return existing;
    const day = { label: info.label || `Treino ${String.fromCharCode(65 + days.length)}`, identifier: info.identifier || String.fromCharCode(65 + days.length), weekday: info.weekday || '', title: 'Importado', exercises: [] };
    days.push(day);
    return day;
  };
  const add = (info, item) => {
    if (!item?.name || !item.sets || !item.reps) return;
    const found = findCatalogExercise(item.name);
    const name = item.name.includes('(') ? item.name : (found?.nome || item.name);
    const exercise = found ? { exerciseId: found.id, name, sets: item.sets, reps: item.reps } : { exerciseId: `custom-${normalizeText(item.name).replace(/\s+/g, '-')}`, name, sets: item.sets, reps: item.reps };
    getDay(info).exercises.push(exercise);
  };

  if (/^\s*\{/.test(source)) {
    try {
      const data = JSON.parse(source);
      Object.entries(data).forEach(([key, entries]) => (Array.isArray(entries) ? entries : []).forEach(entry => {
        const item = entry || {};
        add(importedDay(key), { name: item.exercicio || item.exercise || '', sets: Number(String(item.series || item.sets || '').split('-')[0]), reps: item.reps || item.repeticoes || '' });
      }));
      return days;
    } catch (_) { /* segue para o parser textual */ }
  }

  const lines = source.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  let current = importedDay('Treino A');
  for (const line of lines) {
    if (/^Treino;Dia;Exerc/i.test(line)) continue;
    if (/^\|?\s*:?-{2,}/.test(line)) continue;
    if (/^Treino;|^\s*[a-g]\s*;[^;]+;/i.test(line)) {
      const cols = line.split(';');
      current = importedDay(`${cols[0]} ${cols[1]}`);
      const item = importedExerciseLine(line);
      if (item) add(current, item);
      continue;
    }
    const header = importedDayHeader(line);
    if (header) {
      current = header;
      const rest = line.replace(/^.*?(?:\):|\]|\})\s*/i, '').trim();
      if (rest && rest !== line) rest.split(/\s+•\s+/).forEach(part => add(current, importedExerciseLine(part)));
      else if (/:\s+/.test(line)) line.split(/:\s+/, 2)[1].split(/\s+•\s+/).forEach(part => add(current, importedExerciseLine(part)));
      continue;
    }
    if (/^\s*\|/.test(line) && line.split('|').length >= 5) {
      const cols = line.split('|').map(part => part.trim()).filter(Boolean);
      if (cols.length >= 5 && /^[a-g]$/i.test(cols[0])) current = importedDay(`${cols[0]} ${cols[1]}`);
      add(current, importedExerciseLine(line));
      continue;
    }
    if (/\s•\s/.test(line)) {
      line.split(/\s+•\s+/).forEach(part => add(current, importedExerciseLine(part)));
      continue;
    }
    add(current, importedExerciseLine(line));
  }
  return days.filter(day => day.exercises.length);
}

function importWorkout() {
  const days = parseImportedWorkout(state.importText);
  const exercises = days.flatMap(day => day.exercises);
  if (!exercises.length) {
    notify('Não encontrei linhas válidas. Use “Supino reto — 3x8–12”.');
    return;
  }
  state.workouts.push({
    name: state.importName.trim() || 'Ficha importada',
    items: exercises.map(ex => ex.exerciseId),
    days
  });
  state.importText = '';
  state.modal = null;
  save();
  notify(`Ficha importada com ${exercises.length} exercício(s).`);
  go('workouts');
}

function bindActionElements() {
  app.querySelectorAll('[data-action]').forEach(element => {
    if (element.dataset.bound) return;
    element.dataset.bound = '1';
    element.addEventListener('click', event => {
      if (element.classList.contains('modal-backdrop') && event.target !== element) return;
      event.stopPropagation();
      handleAction(element.dataset.action);
    });
    if (element.getAttribute('role') === 'button') {
      element.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleAction(element.dataset.action);
        }
      });
    }
  });
}

function bindEvents() {
  app.querySelectorAll('[data-view]').forEach(element => {
    element.addEventListener('click', () => go(element.dataset.view));
  });
  bindActionElements();
  app.querySelectorAll('[data-input]').forEach(element => {
    element.addEventListener('input', event => {
      setInputValue(element.dataset.input, event.target.value);
      if (element.dataset.input === 'query') {
        updateSearchResultsOnly();
      }
    });
  });
  if (state.session && state.view === 'train') startTimer();
}

async function submitAuth() {
  if (!supabaseClient) {
    state.authMessage = 'O login ainda não foi configurado neste deploy.';
    render();
    return;
  }
  const email = state.authEmail.trim();
  if (!email || state.authPassword.length < 8) {
    state.authMessage = 'Informe um e-mail válido e uma senha com pelo menos 8 caracteres.';
    render();
    return;
  }
  state.authLoading = true;
  state.authMessage = '';
  render();
  try {
    const result = state.authMode === 'signup'
      ? await supabaseClient.auth.signUp({ email, password: state.authPassword })
      : await supabaseClient.auth.signInWithPassword({ email, password: state.authPassword });
    if (result.error) throw result.error;
    if (result.data.session) {
      state.modal = null;
      state.authPassword = '';
      await hydrateCloudWorkouts();
    } else {
      state.authMessage = 'Conta criada. Se a confirmação de e-mail estiver ativa no Supabase, confirme o endereço antes de entrar.';
    }
  } catch (_) {
    state.authMessage = 'Não foi possível autenticar com esses dados.';
  } finally {
    state.authLoading = false;
    render();
  }
}

async function signInWithGoogle() {
  if (!supabaseClient) {
    state.authMessage = 'O login ainda não foi configurado neste deploy.';
    render();
    return;
  }
  state.authLoading = true;
  state.authMessage = '';
  render();
  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}${window.location.pathname}` }
  });
  if (error) {
    state.authLoading = false;
    state.authMessage = 'Não foi possível iniciar o login com Google.';
    render();
  }
}

function initAuth() {
  if (!supabaseClient) return;
  supabaseClient.auth.getSession().then(({ data }) => {
    const user = data.session?.user || null;
    state.authUser = user;
    if (user) void hydrateCloudWorkouts();
    else render();
  }).catch(() => render());
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    state.authUser = session?.user || null;
    state.cloudReady = false;
    if (state.authUser) void hydrateCloudWorkouts();
    else render();
  });
}

function startTimer() {
  clearInterval(window.pulsoTimer);
  window.pulsoTimer = setInterval(() => {
    const timer = document.querySelector('#timer');
    if (timer && state.session) {
      timer.textContent = formatTime(Math.floor((Date.now() - state.session.start) / 1000));
    }
  }, 1000);
}

function handleAction(action) {
  if (action.startsWith('go:')) return go(action.slice(3));
  if (action === 'focus-search') {
    go('exercises');
    requestAnimationFrame(() => document.querySelector('[data-input="query"]')?.focus());
    return;
  }
  if (action.startsWith('explore-group:')) {
    state.group = action.slice('explore-group:'.length);
    go('exercises');
    return;
  }
  if (action.startsWith('filter-group:')) {
    state.group = action.slice('filter-group:'.length);
    render();
    return;
  }
  if (action === 'clear-query') {
    state.query = '';
    render();
    document.querySelector('[data-input="query"]')?.focus();
    return;
  }
  if (action === 'toggle-tracking') { state.tracking = !state.tracking; render(); return; }
  if (action === 'toggle-session-tracking') {
    state.tracking = !state.tracking;
    if (state.session) state.session.trackingEnabled = state.tracking;
    save();
    render();
    return;
  }
  if (action === 'save-manual') return saveManual();
  if (action === 'clear-manual') { state.selected = []; state.manualConfig = {}; render(); return; }
  if (action === 'open-import') { state.modal = 'import'; render(); return; }
  if (action === 'open-auth') { state.modal = 'auth'; state.authMessage = ''; render(); return; }
  if (action === 'auth-close') { state.modal = null; render(); return; }
  if (action === 'auth-switch') { state.authMode = state.authMode === 'login' ? 'signup' : 'login'; state.authMessage = ''; render(); return; }
  if (action === 'auth-submit') { void submitAuth(); return; }
  if (action === 'auth-google') { void signInWithGoogle(); return; }
  if (action === 'auth-logout') { void supabaseClient?.auth.signOut(); state.authUser = null; state.cloudReady = false; render(); return; }
  if (action === 'import-workout') return importWorkout();
  if (action === 'close-modal') { state.modal = null; render(); return; }
  if (action === 'add-to-edit') { state.modal = 'add-edit'; render(); return; }
  if (action.startsWith('add-edit:')) {
    const id = action.split(':')[1];
    const exercise = exerciseById(id);
    if (exercise) state.editingDays[state.editingDay].exercises.push({ exerciseId: id, name: exercise.nome, sets: null, reps: '' });
    state.modal = null;
    render();
    return;
  }
  if (action.startsWith('toggle-pick:')) return togglePick(action.split(':')[1]);
  if (action.startsWith('edit-workout:')) return openEdit(Number(action.split(':')[1]));
  if (action.startsWith('delete-workout:')) return deleteWorkout(Number(action.split(':')[1]));
  if (action.startsWith('start-workout:')) return startChoose(Number(action.split(':')[1]));
  if (action.startsWith('choose-workout:')) { state.chooseWorkout = Number(action.split(':')[1]); state.chooseDay = 0; render(); return; }
  if (action.startsWith('choose-day:')) { state.chooseDay = Number(action.split(':')[1]); render(); return; }
  if (action.startsWith('begin-session:')) {
    if (state.chooseDay !== null) startSession(state.chooseWorkout, Number(action.split(':')[1]), state.tracking);
    return;
  }
  if (action.startsWith('edit-day:')) { state.editingDay = Number(action.split(':')[1]); render(); return; }
  if (action === 'save-edit') return saveEdit();
  if (action.startsWith('remove-edit:')) {
    const [, day, exercise] = action.split(':');
    state.editingDays[Number(day)].exercises.splice(Number(exercise), 1);
    render();
    return;
  }
  if (action.startsWith('add-session-set:')) {
    const idx = Number(action.split(':')[1]);
    const sets = state.session.exercises[idx].sets;
    sets.push({ setNumber: sets.length + 1, weight: '', reps: '', done: false });
    save();
    render();
    return;
  }
  if (action === 'discard-session') {
    if (!confirm('Encerrar o treino atual sem salvar no histórico?')) return;
    state.session = null;
    clearInterval(window.pulsoTimer);
    save();
    go('home');
    return;
  }
  if (action.startsWith('toggle-set:')) {
    const [, exercise, set] = action.split(':');
    const current = state.session.exercises[Number(exercise)].sets[Number(set)];
    current.done = !current.done;
    save();
    render();
    if (current.done && state.session.exercises[Number(exercise)].sets.every(item => item.done) && Number(exercise) < state.session.exercises.length - 1) {
      setTimeout(() => {
        if (!state.session) return;
        state.active = Number(exercise) + 1;
        state.session.activeExerciseIndex = state.active;
        render();
      }, 450);
    } else if (sessionComplete()) {
      setTimeout(finalizeSession, 650);
    }
    return;
  }
  if (action.startsWith('complete-exercise:')) {
    const index = Number(action.split(':')[1]);
    if (!state.session.completedExercises.includes(index)) state.session.completedExercises.push(index);
    save();
    render();
    if (index < state.session.exercises.length - 1) {
      setTimeout(() => {
        if (!state.session) return;
        state.active = index + 1;
        state.session.activeExerciseIndex = state.active;
        render();
      }, 450);
    } else if (sessionComplete()) {
      setTimeout(finalizeSession, 650);
    }
    return;
  }
  if (action === 'previous-exercise') {
    state.active = Math.max(0, state.active - 1);
    state.session.activeExerciseIndex = state.active;
    render();
    return;
  }
  if (action === 'next-exercise') {
    state.active = Math.min(state.session.exercises.length - 1, state.active + 1);
    state.session.activeExerciseIndex = state.active;
    render();
    return;
  }
  if (action === 'save-profile') {
    save();
    notify('Perfil salvo.');
    render();
  }
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && state.modal) {
    state.modal = null;
    render();
  }
});

restore();
loadLibrary().then(() => render());
initAuth();
