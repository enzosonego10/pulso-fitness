/* PULSO Web: protótipo local-first para testar o fluxo do app sem instalar nada. */
const STORAGE_KEY = 'pulso-web:v1';
const app = document.querySelector('#app');
const toast = document.querySelector('#toast');
const state = {
  view: 'home', query: '', group: 'Todos', library: [], workouts: [], history: [], profile: { name: '' },
  selected: [], manualConfig: {}, editingIndex: null, editingDays: [], editingName: '', editingDay: 0,
  chooseWorkout: null, chooseDay: null, tracking: true, session: null, active: 0, draftName: 'Treino novo',
  importText: '', importName: 'Ficha importada', modal: null, toastTimer: null
};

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
  spark: '<path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5ZM19 16l.6 2.4L22 19l-2.4.6L19 22l-.6-2.4L16 19l2.4-.6Z"/>',
  flame: '<path d="M12 22c4 0 7-2.6 7-6.8 0-3.1-1.6-5.4-4.4-8.2.1 2.3-1.1 3.5-2.2 4.2.2-3.5-1.7-6.2-4.2-8.2.2 3.3-3.2 5.5-3.2 9.5C5 18.9 8.1 22 12 22Z"/>'
};

function icon(name, size = 18) { return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name] || ''}</svg>`; }
function esc(value) { return String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char])); }
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify({ workouts: state.workouts, history: state.history, profile: state.profile, session: state.session })); }
function notify(message) { clearTimeout(state.toastTimer); toast.textContent = message; toast.classList.add('show'); state.toastTimer = setTimeout(() => toast.classList.remove('show'), 2800); }
function formatTime(seconds) { return [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':'); }
function formatDate(timestamp) { return new Date(timestamp).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }); }
function number(value) { const parsed = Number(String(value).replace(',', '.')); return Number.isFinite(parsed) ? parsed : 0; }
function allDays(workout) {
  if (workout.days?.length) return workout.days;
  return [{ label: 'Treino A', identifier: 'A', title: 'Ficha manual', exercises: (workout.items || []).map(id => { const ex = state.library.find(item => item.id === id); return { exerciseId: id, name: ex?.nome || id, sets: null, reps: null }; }) }];
}
function dayLabel(day) { return `${day.identifier || day.label}${day.weekday ? ` · ${day.weekday}` : ''}${day.title ? ` · ${day.title}` : ''}`; }
function exerciseById(id) { return state.library.find(exercise => exercise.id === id); }
function prescription(exercise) { return `${exercise.sets ? `${exercise.sets} séries` : 'séries não informadas'}${exercise.reps ? ` · ${exercise.reps} repetições` : ''}`; }
function currentSessionSets() { return state.session?.exercises.reduce((total, exercise) => total + exercise.sets.length, 0) || 0; }
function completedSets() { return state.session?.exercises.reduce((total, exercise) => total + exercise.sets.filter(set => set.done).length, 0) || 0; }
function sessionComplete() {
  if (!state.session) return false;
  if (!state.session.trackingEnabled) return state.session.completedExercises.length === state.session.exercises.length;
  return currentSessionSets() > 0 && currentSessionSets() === completedSets() && state.session.exercises.every(exercise => exercise.sets.length > 0);
}
function workoutCount() { return state.workouts.reduce((total, workout) => total + allDays(workout).reduce((sum, day) => sum + day.exercises.length, 0), 0); }
function escapeSelector(id) { return CSS.escape(String(id)); }

async function loadLibrary() {
  try { const response = await fetch('./exercicios.json'); state.library = await response.json(); }
  catch { state.library = [
    { id: 'supino-reto', nome: 'Supino reto com barra', grupo_muscular: 'Peito', subgrupo: 'Peitoral maior' },
    { id: 'agachamento-livre', nome: 'Agachamento livre', grupo_muscular: 'Pernas', subgrupo: 'Quadríceps' },
    { id: 'remada-curvada', nome: 'Remada curvada', grupo_muscular: 'Costas', subgrupo: 'Dorsais' },
    { id: 'desenvolvimento', nome: 'Desenvolvimento com halteres', grupo_muscular: 'Ombros', subgrupo: 'Deltoides' }
  ]; }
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
  } catch { localStorage.removeItem(STORAGE_KEY); }
}

function navButton(view, label, iconName) { return `<button class="nav-button ${state.view === view ? 'active' : ''}" data-view="${view}">${icon(iconName, 19)}<span>${label}</span></button>`; }
function shell(content) {
  return `<aside class="sidebar"><div class="brand"><span class="brand-mark">${icon('activity', 20)}</span><div><div class="brand-name">PULSO</div><div class="brand-subtitle">Seu treino no seu ritmo</div></div></div><nav class="nav" aria-label="Navegação principal">${navButton('home', 'Início', 'home')}${navButton('workouts', 'Minhas fichas', 'list')}${navButton('create', 'Criar treino', 'plus')}${navButton('exercises', 'Exercícios', 'dumbbell')}${navButton('profile', 'Perfil', 'user')}</nav><div class="sidebar-note"><strong>Modo de teste</strong>Seus dados ficam salvos apenas neste navegador. Nenhuma conta é necessária.</div></aside><main class="main"><header class="mobile-topbar"><div class="brand"><span class="brand-mark">${icon('activity', 17)}</span><span class="brand-name">PULSO</span></div><span class="eyebrow">teste web</span></header>${content}<nav class="bottom-nav" aria-label="Navegação principal">${navButton('home', 'Início', 'home')}${navButton('workouts', 'Fichas', 'list')}${navButton('create', 'Criar', 'plus')}${navButton('exercises', 'Exercícios', 'dumbbell')}${navButton('profile', 'Perfil', 'user')}</nav></main>`;
}
function pageHead(title, subtitle, eyebrow = 'PULSO') { return `<div class="page-head"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1>${subtitle ? `<p class="subhead">${esc(subtitle)}</p>` : ''}</div></div>`; }
function card(content, className = '') { return `<section class="card ${className}">${content}</section>`; }
function button(label, action, kind = 'primary', disabled = false) { return `<button class="button ${kind}" data-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`; }
function input(label, value, action, placeholder = '', type = 'text', extra = '') { return `<label class="field-wrap"><span class="label">${label}</span><input class="field" data-input="${action}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${extra}></label>`; }

function homeView() {
  const first = state.workouts[0];
  const completedToday = state.history.filter(item => new Date(item.finishedAt).toDateString() === new Date().toDateString()).length;
  return `${pageHead(state.profile.name ? `Olá, ${esc(state.profile.name)}.` : 'Olá, atleta.', 'Pronto para treinar no seu ritmo?')}${card(`<div class="hero-kicker">PULSO WEB · PROTÓTIPO FUNCIONAL</div><h2>Seu treino, claro em cada série.</h2><p>Teste a criação de fichas, a personalização de séries e repetições e a execução completa do treino direto no navegador.</p><div class="button-row">${first ? button(`${icon('play', 16)} Iniciar treino`, `start-workout:${state.workouts.indexOf(first)}`) : button(`${icon('plus', 16)} Criar minha ficha`, 'go:create')} ${button('Explorar exercícios', 'go:exercises', 'secondary')}</div>`, 'hero-card')}<div class="stats" style="margin-top:14px"><div class="stat"><strong>${state.workouts.length}</strong><span>fichas salvas</span></div><div class="stat"><strong>${workoutCount()}</strong><span>exercícios montados</span></div><div class="stat"><strong>${completedToday}</strong><span>treinos hoje</span></div></div><div class="content-grid" style="margin-top:16px"><div class="stack">${card(`<div class="card-header"><div><h3>Como testar</h3><p>Um fluxo curto para conhecer a versão web.</p></div><span class="pill">sem download</span></div><div class="stack"><div><strong>1. Monte uma ficha</strong><p class="subhead">Escolha exercícios e defina séries e repetições individualmente.</p></div><div><strong>2. Inicie uma sessão</strong><p class="subhead">Selecione a ficha, o treino e ative ou deixe o registro de séries opcional.</p></div><div><strong>3. Conclua e consulte</strong><p class="subhead">Marque cada série, avance automaticamente e veja o histórico no perfil.</p></div></div>`)}</div><div class="stack">${card(`<div class="card-header"><div><h3>Último treino</h3><p>${state.history.length ? formatDate(state.history[0].finishedAt) : 'Ainda não há registro'}</p></div>${state.history.length ? `<span class="pill">${formatTime(state.history[0].durationSeconds)}</span>` : ''}</div>${state.history.length ? `<strong>${esc(state.history[0].name)}</strong><p class="subhead">${esc(state.history[0].dayLabel)} · ${state.history[0].exercises.length} exercícios</p>` : `<div class="empty">Finalize seu primeiro treino para ele aparecer aqui.</div>`}</div>`)}</div></div>`;
}

function exerciseSearch() {
  const groups = ['Todos', ...new Set(state.library.map(item => item.grupo_muscular).filter(Boolean))];
  return `<div class="form-grid"><label class="field-wrap"><span class="label">Buscar exercício</span><input class="field" data-input="query" value="${esc(state.query)}" placeholder="Ex.: supino, agachamento..." /></label><label class="field-wrap"><span class="label">Grupo muscular</span><select class="select" data-input="group">${groups.map(group => `<option ${group === state.group ? 'selected' : ''}>${esc(group)}</option>`).join('')}</select></label></div>`;
}
function filteredExercises() { return state.library.filter(item => (state.group === 'Todos' || item.grupo_muscular === state.group) && item.nome.toLowerCase().includes(state.query.toLowerCase())); }
function exercisePicker() {
  const rows = filteredExercises().slice(0, 180).map(exercise => {
    const selected = state.selected.includes(exercise.id);
    return `<div class="exercise-row"><div class="exercise-main"><span class="exercise-name">${esc(exercise.nome)}</span><span class="exercise-meta">${esc(exercise.grupo_muscular || 'Grupo não informado')}${exercise.subgrupo ? ` · ${esc(exercise.subgrupo)}` : ''}</span></div>${button(selected ? `${icon('check', 16)} Selecionado` : `${icon('plus', 16)} Adicionar`, `toggle-pick:${exercise.id}`, selected ? 'secondary' : 'primary')}</div>`;
  }).join('');
  return `${exerciseSearch()}<div class="exercise-list">${rows || '<div class="empty">Nenhum exercício encontrado.</div>'}</div>`;
}
function configFor(id) { return state.manualConfig[id] || { sets: '', reps: '' }; }
function configuredExercise(id, editing = false, dayIndex = 0, exerciseIndex = 0, exercise = null) {
  const ex = exercise || { exerciseId: id, name: exerciseById(id)?.nome || id, sets: '', reps: '' };
  const sets = editing ? (ex.sets ?? '') : configFor(id).sets;
  const reps = editing ? (ex.reps ?? '') : configFor(id).reps;
  const prefix = editing ? `edit:${dayIndex}:${exerciseIndex}` : `manual:${id}`;
  return `<div class="exercise-row"><div class="exercise-main"><span class="exercise-name">${esc(ex.name || exerciseById(id)?.nome || id)}</span><span class="exercise-meta">${esc(exerciseById(id)?.grupo_muscular || 'Grupo não informado')}</span><div class="exercise-config"><input class="field" data-input="${prefix}:sets" inputmode="numeric" value="${esc(sets)}" placeholder="Séries" aria-label="Séries de ${esc(ex.name)}" /><input class="field" data-input="${prefix}:reps" value="${esc(reps)}" placeholder="Repetições" aria-label="Repetições de ${esc(ex.name)}" /></div></div>${editing ? `<button class="icon-button danger" data-action="remove-edit:${dayIndex}:${exerciseIndex}" aria-label="Excluir ${esc(ex.name)}">${icon('trash', 18)}</button>` : `<button class="icon-button danger" data-action="toggle-pick:${id}" aria-label="Remover ${esc(ex.name)}">${icon('trash', 18)}</button>`}</div>`;
}

function createView() {
  const selectedCards = state.selected.map(id => configuredExercise(id)).join('');
  return `${pageHead('Criar treino', 'Monte uma ficha no seu ritmo. Cada exercício pode ter sua própria prescrição.')}${card(`${input('Nome da ficha', state.draftName, 'draft-name', 'Ex.: Hipertrofia A')}${state.selected.length ? `<div class="card-header"><div><h3>Personalize cada exercício</h3><p>Defina quantas séries e repetições serão feitas em cada movimento.</p></div><span class="pill">${state.selected.length} selecionado(s)</span></div><div class="stack">${selectedCards}</div>` : '<div class="empty">Escolha os exercícios abaixo para começar a personalizar a ficha.</div>'}<div class="button-row" style="margin-top:16px">${button(`${icon('check', 16)} Salvar ficha`, 'save-manual', 'primary', !state.selected.length)}${button('Limpar seleção', 'clear-manual', 'secondary', !state.selected.length)}</div>`, 'stack')}${card(`<div class="card-header"><div><h3>Escolher exercícios</h3><p>Catálogo pesquisável com os movimentos disponíveis.</p></div><span class="pill">${state.library.length} exercícios</span></div>${exercisePicker()}`)}</div>`;
}

function workoutCard(workout, index) {
  const days = allDays(workout);
  return card(`<div class="workout-card"><div class="workout-top"><div><h3>${esc(workout.name)}</h3><span class="workout-count">${days.reduce((total, day) => total + day.exercises.length, 0)} exercícios · ${days.length} ${days.length === 1 ? 'sessão' : 'sessões'}</span></div><span class="pill">salva neste navegador</span></div><div class="workout-days">${days.map(day => `<div class="day-line"><strong>${esc(dayLabel(day))}</strong><span>${day.exercises.length} exercícios</span></div>`).join('')}</div><div class="workout-actions">${button(`${icon('pencil', 16)} Editar`, `edit-workout:${index}`, 'secondary')}${button(`${icon('trash', 16)} Excluir`, `delete-workout:${index}`, 'danger')}${button(`${icon('play', 16)} Iniciar treino`, `start-workout:${index}`)}</div></div>`);
}
function workoutsView() { return `${pageHead('Minhas fichas', 'Suas fichas, organizadas e prontas para executar.')}<div class="button-row" style="margin-bottom:14px">${button(`${icon('plus', 16)} Nova ficha`, 'go:create')}${button('Importar texto', 'open-import', 'secondary')}</div>${state.workouts.length ? `<div class="stack">${state.workouts.map(workoutCard).join('')}</div>` : card('<div class="empty"><strong>Sua primeira ficha começa aqui.</strong><br />Crie uma ficha manual ou importe um texto de treino.</div>')}`; }

function editView() {
  const day = state.editingDays[state.editingDay] || { label: 'Treino A', exercises: [] };
  return `${pageHead('Editar ficha', 'Atualize o nome, os exercícios, as séries e as repetições.')}<div class="button-row" style="margin-bottom:14px">${button(`${icon('back', 16)} Voltar`, 'go:workouts', 'secondary')}</div>${card(`${input('Nome da ficha', state.editingName, 'editing-name', 'Nome da ficha')}${state.editingDays.length > 1 ? `<div class="session-options" style="margin-bottom:16px">${state.editingDays.map((item, index) => `<button class="session-option ${index === state.editingDay ? 'selected' : ''}" data-action="edit-day:${index}">${esc(dayLabel(item))}<small>${item.exercises.length} exercícios</small></button>`).join('')}</div>` : ''}<div class="card-header"><div><h3>${esc(dayLabel(day))}</h3><p>Os dados da ficha original permanecem editáveis.</p></div></div><div class="stack">${day.exercises.length ? day.exercises.map((exercise, index) => configuredExercise(exercise.exerciseId, true, state.editingDay, index, exercise)).join('') : '<div class="empty">Nenhum exercício nesta sessão.</div>'}</div><div class="button-row" style="margin-top:16px">${button(`${icon('plus', 16)} Adicionar exercício`, 'add-to-edit', 'secondary')}${button(`${icon('check', 16)} Salvar alterações`, 'save-edit')}</div>`, 'stack')}`;
}

function chooseView() {
  const chosen = state.chooseWorkout === null ? null : state.workouts[state.chooseWorkout];
  const days = chosen ? allDays(chosen) : [];
  return `${pageHead('Escolher treino', 'Selecione a ficha, a sessão e o modo de registro.')}<div class="content-grid"><div class="stack">${card(`<div class="card-header"><div><h3>Fichas disponíveis</h3><p>Escolha qual ficha deseja realizar agora.</p></div></div><div class="session-options">${state.workouts.map((workout, index) => `<button class="session-option ${index === state.chooseWorkout ? 'selected' : ''}" data-action="choose-workout:${index}">${esc(workout.name)}<small>${allDays(workout).length} ${allDays(workout).length === 1 ? 'sessão disponível' : 'sessões disponíveis'}</small></button>`).join('')}</div>`)}</div><div class="stack">${chosen ? card(`<div class="card-header"><div><h3>Escolha a sessão</h3><p>${esc(chosen.name)}</p></div></div><div class="session-options">${days.map((day, index) => `<button class="session-option ${index === state.chooseDay ? 'selected' : ''}" data-action="choose-day:${index}">${esc(dayLabel(day))}<small>${day.exercises.length} exercícios</small></button>`).join('')}</div><div class="section-rule"></div><div class="toggle-line"><div><strong>Registrar séries</strong><span>${state.tracking ? 'Ativado: carga, repetições e cartões por série.' : 'Opcional: concluir cada exercício sem registrar séries.'}</span></div><button class="toggle ${state.tracking ? 'on' : ''}" data-action="toggle-tracking" aria-label="Alternar registro de séries" aria-pressed="${state.tracking}"></button></div><div style="margin-top:14px">${button(`${icon('play', 16)} Começar treino`, `begin-session:${state.chooseDay}`, 'primary', state.chooseDay === null)}</div>`) : '<div class="empty">Selecione uma ficha para ver as sessões disponíveis.</div>'}</div></div>`;
}

function trainView() {
  const session = state.session;
  if (!session) return homeView();
  const activeIndex = Math.min(state.active, Math.max(0, session.exercises.length - 1));
  const exercise = session.exercises[activeIndex];
  const percent = state.tracking ? (currentSessionSets() ? completedSets() / currentSessionSets() * 100 : 0) : (session.exercises.length ? session.completedExercises.length / session.exercises.length * 100 : 0);
  const group = exerciseById(exercise?.exerciseId)?.grupo_muscular;
  const setCards = exercise?.sets.map((set, index) => `<div class="set-card ${set.done ? 'done' : ''}"><div class="set-head"><span>Série ${set.setNumber}</span><small>${exercise.reps ? `Previsto: ${esc(exercise.reps)}` : 'Repetições não informadas'}</small></div><div class="set-grid"><input class="field" data-input="session:${activeIndex}:${index}:weight" value="${esc(set.weight)}" placeholder="Carga (kg)" inputmode="decimal" aria-label="Carga da série ${set.setNumber}" /><input class="field" data-input="session:${activeIndex}:${index}:reps" value="${esc(set.reps)}" placeholder="Reps realizadas" inputmode="numeric" aria-label="Repetições da série ${set.setNumber}" /><button class="check-button" data-action="toggle-set:${activeIndex}:${index}" aria-label="${set.done ? 'Desmarcar' : 'Concluir'} série ${set.setNumber}">${icon('check', 20)}</button></div></div>`).join('') || '<div class="notice">Esta ficha não tem séries informadas para este exercício. Adicione uma série para registrar.</div>';
  return `${pageHead(session.name, `${esc(session.dayLabel)} · Treino em andamento`)}<div class="content-grid"><div class="stack">${card(`<div class="timer"><strong id="timer">${formatTime(Math.floor((Date.now() - session.start) / 1000))}</strong><span>TEMPO DE TREINO</span></div>`, 'compact')}${card(`<div class="toggle-line"><div><strong>Registrar séries</strong><span>${state.tracking ? 'A última série concluída avança para o próximo exercício.' : 'Marque apenas o exercício como concluído.'}</span></div><button class="toggle ${state.tracking ? 'on' : ''}" data-action="toggle-session-tracking" aria-label="Alternar registro de séries" aria-pressed="${state.tracking}"></button></div><div style="margin-top:15px"><strong>${state.tracking ? `Progresso do treino: ${completedSets()} de ${currentSessionSets()} séries concluídas` : `Progresso do treino: ${session.completedExercises.length} de ${session.exercises.length} exercícios concluídos`}</strong><div class="progress"><div style="width:${Math.round(percent)}%"></div></div></div>`)}</div><div class="stack">${card(`<div class="active-exercise"><div class="card-header"><div><div class="eyebrow">Exercício ${activeIndex + 1} de ${session.exercises.length}</div><h2 style="margin-top:7px">${esc(exercise.name).toUpperCase()}</h2><p class="subhead">${group ? `Grupo muscular: ${esc(group)}` : 'Grupo muscular não informado'}</p></div><span class="pill">${state.tracking ? 'séries' : 'opcional'}</span></div><div class="exercise-specs"><span class="spec">Séries: ${exercise.plannedSets ?? 'não informadas'}</span><span class="spec">Repetições: ${esc(exercise.reps || 'não informadas')}</span>${exercise.restSeconds ? `<span class="spec">Descanso: ${exercise.restSeconds}s</span>` : ''}</div>${state.tracking ? setCards : `<div class="set-card ${session.completedExercises.includes(activeIndex) ? 'done' : ''}"><div class="set-head"><span>${session.completedExercises.includes(activeIndex) ? 'Exercício concluído' : 'Registro de séries desligado'}</span>${session.completedExercises.includes(activeIndex) ? icon('check', 19) : ''}</div>${!session.completedExercises.includes(activeIndex) ? `<div style="margin-top:12px">${button('Concluir exercício', `complete-exercise:${activeIndex}`)}</div>` : ''}</div>`}<div class="exercise-nav"><button class="button secondary" data-action="previous-exercise" ${activeIndex === 0 ? 'disabled' : ''}>${icon('back', 15)} Anterior</button><small>Exercício ${activeIndex + 1} de ${session.exercises.length}</small><button class="button secondary" data-action="next-exercise" ${activeIndex === session.exercises.length - 1 ? 'disabled' : ''}>Próximo ${icon('arrow', 15)}</button></div>${sessionComplete() ? `<div class="notice" style="margin-top:14px">Todas as séries foram concluídas. Finalizando sua sessão…</div>` : ''}</div>`)}</div></div>`;
}

function profileView() {
  const streak = state.history.length ? 1 : 0;
  return `${pageHead('Perfil', 'Acompanhe seus registros e o histórico de treinos.')}<div class="content-grid"><div class="stack">${card(`<div class="card-header"><div><h3>Seu ritmo</h3><p>Uma visão rápida do que já foi registrado.</p></div>${icon('flame', 28)}</div><div class="stats"><div class="stat"><strong>${state.history.length}</strong><span>treinos concluídos</span></div><div class="stat"><strong>${state.history.reduce((sum, entry) => sum + entry.exercises.length, 0)}</strong><span>exercícios feitos</span></div><div class="stat"><strong>${streak}</strong><span>sequência atual</span></div></div>`)}</div><div class="stack">${card(`<div class="card-header"><div><h3>Seu nome</h3><p>Personalize a saudação da tela inicial.</p></div></div>${input('Nome', state.profile.name || '', 'profile-name', 'Como quer ser chamado?')} ${button('Salvar perfil', 'save-profile')}`)}</div></div>${card(`<div class="card-header"><div><h3>Histórico de treinos</h3><p>As sessões finalizadas nesta página.</p></div></div>${state.history.length ? `<div class="history-list">${state.history.slice(0, 12).map(entry => `<div class="history-item"><strong>${esc(entry.name)} · ${esc(entry.dayLabel)}</strong><small>${formatDate(entry.finishedAt)} · ${formatTime(entry.durationSeconds)} · ${entry.exercises.length} exercícios · ${entry.exercises.reduce((sum, exercise) => sum + exercise.sets.filter(set => set.done).length, 0)} séries</small></div>`).join('')}</div>` : '<div class="empty">Ainda não há treinos finalizados.</div>'}`, 'history-card')}`;
}

function exercisesView() { return `${pageHead('Exercícios', 'Consulte a biblioteca completa de movimentos.')} ${card(`${exerciseSearch()}<div class="exercise-list">${filteredExercises().slice(0, 220).map(exercise => `<div class="exercise-row"><div class="exercise-main"><span class="exercise-name">${esc(exercise.nome)}</span><span class="exercise-meta">${esc(exercise.grupo_muscular || 'Grupo não informado')}${exercise.subgrupo ? ` · ${esc(exercise.subgrupo)}` : ''}</span></div></div>`).join('') || '<div class="empty">Nenhum exercício encontrado.</div>'}</div>`)}`; }

function importModal() {
  return `<div class="modal-backdrop" data-action="close-modal"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="import-title" onclick="event.stopPropagation()"><div class="modal-head"><div><h2 id="import-title">Importar ficha</h2><p>Cole linhas como “Supino reto — 3x8–12”. A importação salva uma sessão A editável.</p></div><button class="icon-button" data-action="close-modal" aria-label="Fechar">×</button></div>${input('Nome da ficha', state.importName, 'import-name', 'Ficha importada') }<label class="field-wrap"><span class="label">Texto da ficha</span><textarea class="textarea" data-input="import-text" placeholder="TREINO A — Peito\nSupino reto com barra — 3x8–12\nCrucifixo — 3x10">${esc(state.importText)}</textarea></label><div class="button-row">${button('Cancelar', 'close-modal', 'secondary')}${button(`${icon('check', 16)} Importar`, 'import-workout')}</div></div></div>`;
}
function addEditModal() { return `<div class="modal-backdrop" data-action="close-modal"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="add-title" onclick="event.stopPropagation()"><div class="modal-head"><div><h2 id="add-title">Adicionar exercício</h2><p>Escolha um movimento para a sessão atual.</p></div><button class="icon-button" data-action="close-modal" aria-label="Fechar">×</button></div>${exerciseSearch()}<div class="exercise-list">${filteredExercises().slice(0, 160).map(exercise => `<div class="exercise-row"><div class="exercise-main"><span class="exercise-name">${esc(exercise.nome)}</span><span class="exercise-meta">${esc(exercise.grupo_muscular || '')}</span></div>${button(`${icon('plus', 16)} Adicionar`, `add-edit:${exercise.id}`)}</div>`).join('')}</div></div></div>`; }

function render() {
  let content = state.view === 'home' ? homeView() : state.view === 'workouts' ? workoutsView() : state.view === 'create' ? createView() : state.view === 'edit' ? editView() : state.view === 'choose' ? chooseView() : state.view === 'train' ? trainView() : state.view === 'profile' ? profileView() : exercisesView();
  app.innerHTML = shell(content) + (state.modal === 'import' ? importModal() : state.modal === 'add-edit' ? addEditModal() : '');
  bindEvents();
}

function go(view) { state.view = view; state.modal = null; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function setInputValue(action, value) {
  if (action === 'query') state.query = value;
  else if (action === 'group') state.group = value;
  else if (action === 'draft-name') state.draftName = value;
  else if (action === 'editing-name') state.editingName = value;
  else if (action === 'profile-name') state.profile.name = value;
  else if (action === 'import-name') state.importName = value;
  else if (action === 'import-text') state.importText = value;
  else if (action.startsWith('manual:')) { const [, id, field] = action.split(':'); state.manualConfig[id] = { ...(state.manualConfig[id] || { sets: '', reps: '' }), [field]: field === 'sets' ? value.replace(/[^0-9]/g, '') : value }; }
  else if (action.startsWith('edit:')) { const [, dayIndex, exerciseIndex, field] = action.split(':'); const exercise = state.editingDays[Number(dayIndex)].exercises[Number(exerciseIndex)]; exercise[field] = field === 'sets' ? (value ? Number(value.replace(/[^0-9]/g, '')) : null) : value; }
  else if (action.startsWith('session:')) { const [, exerciseIndex, setIndex, field] = action.split(':'); state.session.exercises[Number(exerciseIndex)].sets[Number(setIndex)][field] = field === 'weight' ? value : value.replace(/[^0-9]/g, ''); save(); }
}
function togglePick(id) { if (state.selected.includes(id)) { state.selected = state.selected.filter(item => item !== id); delete state.manualConfig[id]; } else { state.selected.push(id); state.manualConfig[id] ||= { sets: '', reps: '' }; } render(); }
function openEdit(index) { const workout = state.workouts[index]; state.editingIndex = index; state.editingName = workout.name; state.editingDays = JSON.parse(JSON.stringify(allDays(workout))); state.editingDay = 0; go('edit'); }
function deleteWorkout(index) { if (!confirm(`Excluir a ficha “${state.workouts[index].name}”?`)) return; state.workouts.splice(index, 1); save(); notify('Ficha excluída.'); render(); }
function startChoose(index) { const workout = state.workouts[index]; const days = allDays(workout); if (state.workouts.length === 1 && days.length === 1) { startSession(index, 0, state.tracking); return; } state.chooseWorkout = index; state.chooseDay = days.length === 1 ? 0 : null; state.tracking = true; go('choose'); }
function startSession(workoutIndex, dayIndex, tracking) { const day = allDays(state.workouts[workoutIndex])[dayIndex]; if (!day) return; state.tracking = tracking; state.session = { start: Date.now(), name: state.workouts[workoutIndex].name, dayLabel: dayLabel(day), trackingEnabled: tracking, activeExerciseIndex: 0, completedExercises: [], exercises: day.exercises.map(exercise => ({ ...exercise, plannedSets: exercise.sets, sets: Array.from({ length: Math.max(0, Number(exercise.sets) || 0) }, (_, index) => ({ setNumber: index + 1, weight: '', reps: '', done: false })) })) }; state.active = 0; save(); go('train'); }
function finalizeSession() { if (!state.session || !sessionComplete()) return; const finishedAt = Date.now(); const entry = { id: `${finishedAt}-${Math.random().toString(36).slice(2)}`, ...state.session, finishedAt, durationSeconds: Math.max(0, Math.floor((finishedAt - state.session.start) / 1000)) }; state.history.unshift(entry); state.session = null; save(); state.modal = null; state.view = 'summary'; renderSummary(entry); }
function renderSummary(entry) { app.innerHTML = shell(`${pageHead('Treino finalizado!', 'Seu registro foi salvo no histórico.')}${card(`<div class="eyebrow">${esc(entry.dayLabel)}</div><h2 style="margin-top:8px">${esc(entry.name)}</h2><p class="subhead">${formatDate(entry.finishedAt)}</p>`, 'hero-card')}${card(`<div class="stats"><div class="stat"><strong>${formatTime(entry.durationSeconds)}</strong><span>duração total</span></div><div class="stat"><strong>${entry.exercises.length}</strong><span>exercícios concluídos</span></div><div class="stat"><strong>${entry.exercises.reduce((sum, exercise) => sum + exercise.sets.filter(set => set.done).length, 0)}</strong><span>séries concluídas</span></div></div><div class="button-row" style="margin-top:18px">${button('Voltar ao início', 'go:home')}${button('Ver histórico', 'go:profile', 'secondary')}</div>`)}`); bindEvents(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function saveManual() { const invalid = state.selected.find(id => !Number(configFor(id).sets) || !configFor(id).reps.trim()); if (invalid) { notify(`Informe séries e repetições para ${exerciseById(invalid)?.nome || 'todos os exercícios'}.`); return; } const exercises = state.selected.map(id => ({ exerciseId: id, name: exerciseById(id)?.nome || id, sets: Number(configFor(id).sets), reps: configFor(id).reps.trim() })); state.workouts.push({ name: state.draftName.trim() || 'Minha ficha', items: state.selected.slice(), days: [{ label: 'Treino A', identifier: 'A', title: 'Ficha manual', exercises }] }); state.selected = []; state.manualConfig = {}; state.draftName = 'Treino novo'; save(); notify('Ficha salva com séries e repetições.'); go('workouts'); }
function saveEdit() { const days = state.editingDays.map(day => ({ ...day, exercises: day.exercises.filter(exercise => exercise.exerciseId) })).filter(day => day.exercises.length); const invalid = days.flatMap(day => day.exercises).find(exercise => !Number(exercise.sets) || !String(exercise.reps || '').trim()); if (!state.editingName.trim()) { notify('Informe um nome para a ficha.'); return; } if (!days.length) { notify('Mantenha pelo menos um exercício.'); return; } if (invalid) { notify(`Complete séries e repetições de ${invalid.name}.`); return; } state.workouts[state.editingIndex] = { name: state.editingName.trim(), items: days.flatMap(day => day.exercises.map(exercise => exercise.exerciseId)), days }; save(); notify('Ficha atualizada.'); go('workouts'); }
function importWorkout() { const lines = state.importText.split(/\r?\n/).map(line => line.trim()).filter(Boolean); const exercises = []; for (const line of lines) { const match = line.match(/(?:^|\s)(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?)/i); const name = line.replace(/^[-*•\d.\s]+/, '').replace(/\s*[–—-]?\s*\d+\s*(?:séries?\s*(?:de|x|×)?\s*)?\d+(?:\s*[-–]\s*\d+)?\s*(?:repetições?|reps?)?\s*$/i, '').trim(); if (!name || !match) continue; const found = state.library.find(item => item.nome.toLowerCase() === name.toLowerCase()) || state.library.find(item => item.nome.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(item.nome.toLowerCase())); if (found) exercises.push({ exerciseId: found.id, name: found.nome, sets: Number(match[1]), reps: match[2].replace(/\s/g, '') }); } if (!exercises.length) { notify('Não encontrei linhas válidas. Use “Supino reto — 3x8–12”.'); return; } state.workouts.push({ name: state.importName.trim() || 'Ficha importada', items: exercises.map(exercise => exercise.exerciseId), days: [{ label: 'Treino A', identifier: 'A', title: 'Importado', exercises }] }); state.importText = ''; state.modal = null; save(); notify('Ficha importada com sucesso.'); go('workouts'); }

function bindEvents() {
  app.querySelectorAll('[data-view]').forEach(element => element.addEventListener('click', () => go(element.dataset.view)));
  app.querySelectorAll('[data-action]').forEach(element => element.addEventListener('click', () => handleAction(element.dataset.action)));
  app.querySelectorAll('[data-input]').forEach(element => { element.addEventListener('input', event => { setInputValue(element.dataset.input, event.target.value); if (/^(query|group)$/.test(element.dataset.input)) render(); }); });
  if (state.session && state.view === 'train') startTimer();
}
function startTimer() { clearInterval(window.pulsoTimer); window.pulsoTimer = setInterval(() => { const timer = document.querySelector('#timer'); if (timer && state.session) timer.textContent = formatTime(Math.floor((Date.now() - state.session.start) / 1000)); }, 1000); }
function handleAction(action) {
  if (action === 'go:create' || action === 'go:home' || action === 'go:workouts' || action === 'go:profile' || action === 'go:exercises') return go(action.slice(3));
  if (action === 'toggle-tracking') { state.tracking = !state.tracking; render(); return; }
  if (action === 'toggle-session-tracking') { state.tracking = !state.tracking; if (state.session) state.session.trackingEnabled = state.tracking; save(); render(); return; }
  if (action === 'save-manual') return saveManual();
  if (action === 'clear-manual') { state.selected = []; state.manualConfig = {}; render(); return; }
  if (action === 'open-import') { state.modal = 'import'; render(); return; }
  if (action === 'import-workout') return importWorkout();
  if (action === 'close-modal') { state.modal = null; render(); return; }
  if (action === 'add-to-edit') { state.modal = 'add-edit'; render(); return; }
  if (action.startsWith('add-edit:')) { const id = action.split(':')[1]; const exercise = exerciseById(id); if (exercise) state.editingDays[state.editingDay].exercises.push({ exerciseId: id, name: exercise.nome, sets: null, reps: '' }); state.modal = null; render(); return; }
  if (action.startsWith('toggle-pick:')) return togglePick(action.split(':')[1]);
  if (action.startsWith('edit-workout:')) return openEdit(Number(action.split(':')[1]));
  if (action.startsWith('delete-workout:')) return deleteWorkout(Number(action.split(':')[1]));
  if (action.startsWith('start-workout:')) return startChoose(Number(action.split(':')[1]));
  if (action.startsWith('choose-workout:')) { state.chooseWorkout = Number(action.split(':')[1]); state.chooseDay = null; render(); return; }
  if (action.startsWith('choose-day:')) { state.chooseDay = Number(action.split(':')[1]); render(); return; }
  if (action.startsWith('begin-session:')) { if (state.chooseDay !== null) startSession(state.chooseWorkout, Number(action.split(':')[1]), state.tracking); return; }
  if (action.startsWith('edit-day:')) { state.editingDay = Number(action.split(':')[1]); render(); return; }
  if (action === 'save-edit') return saveEdit();
  if (action.startsWith('remove-edit:')) { const [, day, exercise] = action.split(':'); state.editingDays[Number(day)].exercises.splice(Number(exercise), 1); render(); return; }
  if (action.startsWith('toggle-set:')) { const [, exercise, set] = action.split(':'); const current = state.session.exercises[Number(exercise)].sets[Number(set)]; current.done = !current.done; save(); render(); if (current.done && state.session.exercises[Number(exercise)].sets.every(item => item.done) && Number(exercise) < state.session.exercises.length - 1) setTimeout(() => { state.active = Number(exercise) + 1; state.session.activeExerciseIndex = state.active; render(); }, 500); else if (sessionComplete()) setTimeout(finalizeSession, 700); return; }
  if (action.startsWith('complete-exercise:')) { const index = Number(action.split(':')[1]); if (!state.session.completedExercises.includes(index)) state.session.completedExercises.push(index); save(); render(); if (index < state.session.exercises.length - 1) setTimeout(() => { state.active = index + 1; state.session.activeExerciseIndex = state.active; render(); }, 500); else if (sessionComplete()) setTimeout(finalizeSession, 700); return; }
  if (action === 'previous-exercise') { state.active = Math.max(0, state.active - 1); state.session.activeExerciseIndex = state.active; render(); return; }
  if (action === 'next-exercise') { state.active = Math.min(state.session.exercises.length - 1, state.active + 1); state.session.activeExerciseIndex = state.active; render(); return; }
  if (action === 'save-profile') { save(); notify('Perfil salvo.'); render(); }
}

restore();
loadLibrary().then(() => render());
