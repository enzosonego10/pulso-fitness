import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { parseWorkoutText } = require('../lib/workoutImporter.js');

const realWorkout = `SEGUNDA-FEIRA – TREINO A
Peito e costas
1. Supino reto com barra – 3x8–12
2. Puxada frontal – 3x8–12
3. Supino inclinado com halteres – 3x10–12
4. Remada baixa – 3x10–12
5. Crucifixo na máquina (peck deck) – 2x12–15
6. Remada unilateral – 2x10–12
QUARTA-FEIRA – TREINO B
Ombros, bíceps e tríceps
1. Desenvolvimento com halteres – 3x8–12
2. Elevação lateral – 3x12–15
3. Crucifixo inverso na máquina – 2x12–15
4. Rosca direta – 3x10–12
5. Rosca martelo – 2x10–12
6. Tríceps na polia – 3x10–12
7. Tríceps francês – 2x10–12
SEXTA-FEIRA – TREINO C
Pernas e abdômen
1. Agachamento no Smith – 3x10–12
2. Leg press – 3x10–12
3. Cadeira extensora – 2x12–15
4. Mesa flexora – 3x10–12
5. Elevação pélvica – 2x10–12
6. Panturrilha em pé – 3x12–15
7. Prancha abdominal – 3x20–40 segundos
8. Abdominal na máquina – 2x12–15`;

test('separa a ficha real em A, B e C, preservando títulos e contagens', () => {
  const result = parseWorkoutText(realWorkout);
  assert.equal(result.days.length, 3);
  assert.deepEqual(result.days.map((day) => day.identifier), ['A', 'B', 'C']);
  assert.deepEqual(result.days.map((day) => day.weekday), ['segunda-feira', 'quarta-feira', 'sexta-feira']);
  assert.deepEqual(result.days.map((day) => day.title), ['Peito e costas', 'Ombros, bíceps e tríceps', 'Pernas e abdômen']);
  assert.deepEqual(result.days.map((day) => day.exercises.length), [6, 7, 8]);
  assert.equal(result.exerciseCount, 21);
  assert.equal(result.days[2].exercises[6].reps, null);
  assert.equal(result.days[2].exercises[6].durationSeconds, '20-40');
});

test('reconhece divisões por letra, número, semana e estilos comuns', () => {
  const result = parseWorkoutText(`Treino A - Peito
Supino reto 4x10
Treino B - Costas
Remada curvada 4x10
Dia 1: Agachamento 4x8
Dia 2: Leg press 3x12
Push
Supino 3x10
Pull
Remada 3x10`);
  assert.deepEqual(result.days.map((day) => day.identifier), ['A', 'B', '1', '2', 'Push', 'Pull']);
});

test('não transforma títulos gerais ou dia de descanso em novos treinos', () => {
  const result = parseWorkoutText(`FICHA DE HIPERTROFIA – 3 DIAS POR SEMANA
Treino A
Supino reto 4x10
Dia de descanso: domingo.
Observação: o treino A deve durar 60 minutos.`);
  assert.equal(result.days.length, 1);
  assert.equal(result.days[0].identifier, 'A');
  assert.equal(result.days[0].exercises.length, 1);
});

test('sem marcador cria somente o dia A', () => {
  const result = parseWorkoutText(`Supino reto 4x10
Agachamento 4x8
Remada curvada 3x12`);
  assert.equal(result.days.length, 1);
  assert.equal(result.days[0].identifier, 'A');
  assert.equal(result.days[0].exercises.length, 3);
});

test('mantém uma quantidade ilimitada de exercícios no mesmo dia', () => {
  const exercises = Array.from({ length: 15 }, (_, index) => `Exercício ${index + 1} 3x10`).join('\n');
  const result = parseWorkoutText(`Treino A\n${exercises}`);
  assert.equal(result.days.length, 1);
  assert.equal(result.days[0].exercises.length, 15);
  assert.equal(result.exerciseCount, 15);
});
