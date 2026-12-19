const WEEKDAYS = [
  ['segunda-feira', 'segunda'],
  ['terça-feira', 'terca'],
  ['quarta-feira', 'quarta'],
  ['quinta-feira', 'quinta'],
  ['sexta-feira', 'sexta'],
  ['sábado', 'sabado'],
  ['domingo', 'domingo'],
];

const normalize = (value) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .trim();

const cleanLine = (value) => value
  .replace(/\*\*/g, '')
  .replace(/^#{1,6}\s*/, '')
  .replace(/^[-•✅☑️💪🏋️‍♂️🏋️‍♀️🔥]+\s*/u, '')
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
  .trim();

const cleanTitle = (value) => value
  .replace(/^[\s([{:,-]+/, '')
  .replace(/[\s)\]}:,-]+$/, '')
  .replace(/\s+/g, ' ')
  .trim();

const generalTitle = (value) => {
  const normalized = normalize(value);
  return /^(?:ficha|treino)\s+(?:de\s+)?(?:hipertrofia|forca|emagrecimento|resistencia|condicionamento|mobilidade|geral)\b/.test(normalized)
    || /\b(?:\d+\s+)?dias?\s+(?:por|na)\s+semana\b/.test(normalized)
    || /^(?:objetivo|nivel|plano)\s*:/i.test(value);
};

const prescriptionPattern = /(?:\d+\s*(?:x|×)\s*(?:AMRAP|até\s+a\s+falha|falha|\d+(?:\s*(?:-|a)\s*\d+)*)(?:\s*(?:segundos?|s|metros?|m))?|\d+\s+s[eé]ries?(?:\s+de)?\s+(?:AMRAP|até\s+a\s+falha|falha|\d+(?:\s*(?:-|a)\s*\d+)*)(?:\s*(?:segundos?|s|metros?|m))?)/i;

const parsePrescription = (value) => {
  const cleaned = value.replace(/[×–—]/g, (character) => character === '×' ? 'x' : '-');
  const match = cleaned.match(/(\d+)\s*(?:x|s[eé]ries?)(?:\s+de)?\s*(AMRAP|até\s+a\s+falha|falha|\d+(?:\s*(?:-|a)\s*\d+)*)(?:\s*(segundos?|s|metros?|m))?/i);
  if (!match) return { sets: null, reps: null, durationSeconds: null, distanceMeters: null, method: null };
  const valueText = match[2].replace(/\s+/g, ' ').replace(/\s+a\s+/g, '-').trim();
  const unit = (match[3] || '').toLowerCase();
  const isTime = /^(?:segundos?|s)$/.test(unit);
  const isDistance = /^(?:metros?|m)$/.test(unit);
  return {
    sets: Number(match[1]),
    reps: /^(?:AMRAP|até a falha|falha)$/i.test(valueText) || isTime || isDistance ? null : valueText,
    durationSeconds: isTime ? valueText : null,
    distanceMeters: isDistance ? valueText : null,
    method: /^AMRAP$/i.test(valueText) ? 'AMRAP' : /falha/i.test(valueText) ? 'até a falha' : null,
  };
};

const parseExerciseSegment = (value) => {
  const line = value.replace(/[×–—]/g, (character) => character === '×' ? 'x' : '-').replace(/^\s*\d+\s*[.)-]\s*/, '').trim();
  const match = line.match(prescriptionPattern);
  if (!match || match.index === undefined) return null;
  const name = line.slice(0, match.index).replace(/[\s–—:,-]+$/, '').trim();
  if (!name || generalTitle(name)) return null;
  return { name, ...parsePrescription(match[0]) };
};

const parseExercises = (value) => value
  .split(/\s*,\s*(?=(?:\d+\s*[.)-]\s*)?[^,]+\s+(?:\d+\s*(?:x|×|s[eé]ries?)))/i)
  .map(parseExerciseSegment)
  .filter(Boolean);

const weekdayMatch = (value) => {
  const normalized = normalize(value).replace(/\s+/g, ' ');
  for (const [label, key] of WEEKDAYS) {
    const short = key === 'terca' ? 'terca' : key;
    const pattern = new RegExp(`^${short}(?:-feira)?\\b`, 'i');
    if (pattern.test(normalized)) return { label, key };
  }
  return null;
};

const detectMarker = (rawValue) => {
  const value = cleanLine(rawValue);
  if (!value || generalTitle(value)) return null;

  const weekday = weekdayMatch(value);
  if (weekday) {
    const rest = value.replace(new RegExp(`^${weekday.key}(?:-feira)?`, 'i'), '').replace(/^\s*[-–—:]\s*/, '').trim();
    const workout = rest.match(/^(?:treino|ficha)\s*([A-F]|\d+)\b(?:\s*[-–—:]\s*(.*))?$/i);
    if (workout) return { identifier: workout[1].toUpperCase(), weekday: weekday.label, title: cleanTitle(workout[2] || ''), remainder: '' };
    return { identifier: weekday.label, weekday: weekday.label, title: cleanTitle(rest), remainder: '' };
  }

  let match = value.match(/^(?:treino|ficha|dia|sess[aã]o|day)\s*([A-F]|\d+)\b(?:\s*[-–—:)]\s*(.*))?$/i);
  if (match) {
    const trailing = match[2] || '';
    const hasPrescription = parseExercises(trailing).length > 0;
    return { identifier: match[1].toUpperCase(), weekday: null, title: hasPrescription ? '' : cleanTitle(trailing), remainder: hasPrescription ? trailing : '' };
  }

  match = value.match(/^treino\s+de\s+(.+)$/i);
  if (match && !generalTitle(value)) return { identifier: cleanTitle(match[1]), weekday: null, title: cleanTitle(match[1]), remainder: '' };

  match = value.match(/^(full\s*body|upper|lower|push|pull|legs)(?:\s*([A-F]|\d+))?(?:\s*[-–—:)]\s*(.*))?$/i);
  if (match) return { identifier: match[2] ? match[2].toUpperCase() : cleanTitle(match[1]), weekday: null, title: cleanTitle(match[3] || (match[2] ? match[1] : '')), remainder: '' };

  match = value.match(/^([A-F]|\d+)\s*[:.)-]\s*(.+)$/i);
  if (match && !parseExercises(value).length) return { identifier: match[1].toUpperCase(), weekday: null, title: cleanTitle(match[2]), remainder: '' };

  return null;
};

const looksLikeTitle = (value) => !parseExercises(value).length
  && !/^(?:aquecimento|alongamento|cardio|observa[cç][aã]o|descanse| descanso)\b/i.test(value)
  && value.length <= 80;

const parseWorkoutText = (input) => {
  const text = String(input || '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  const days = [];
  let current = null;
  let markerCount = 0;
  for (const rawLine of lines) {
    const line = cleanLine(rawLine);
    if (!line) continue;
    const marker = detectMarker(line);
    if (marker) {
      markerCount += 1;
      current = {
        label: marker.identifier,
        identifier: marker.identifier,
        weekday: marker.weekday,
        title: marker.title,
        exercises: [],
      };
      days.push(current);
      if (marker.remainder) current.exercises.push(...parseExercises(marker.remainder));
      continue;
    }
    const exercises = parseExercises(line);
    if (exercises.length) {
      if (!current) {
        current = { label: 'A', identifier: 'A', weekday: null, title: '', exercises: [] };
        days.push(current);
      }
      current.exercises.push(...exercises);
      continue;
    }
    if (current && !current.exercises.length && !current.title && looksLikeTitle(line)) current.title = cleanTitle(line);
  }
  const populated = days.filter((day) => day.exercises.length);
  return {
    days: populated,
    markerCount,
    exerciseCount: populated.reduce((total, day) => total + day.exercises.length, 0),
    warnings: markerCount > 0 && populated.length < markerCount
      ? [`Encontrei ${markerCount} treinos no texto, mas só consegui separar ${populated.length}.`]
      : [],
  };
};

module.exports = { parseWorkoutText, parsePrescription, normalize };
