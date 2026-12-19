export type ImportedExercise = {
  name: string;
  sets: number | null;
  reps: string | null;
  durationSeconds: string | null;
  distanceMeters: string | null;
  method: string | null;
};

export type ImportedDay = {
  label: string;
  identifier: string;
  weekday: string | null;
  title: string;
  exercises: ImportedExercise[];
};

export type ImportedWorkout = {
  days: ImportedDay[];
  markerCount: number;
  exerciseCount: number;
  warnings: string[];
};

export function parseWorkoutText(input: string): ImportedWorkout;
export function parsePrescription(input: string): ImportedExercise;
export function normalize(input: string): string;
