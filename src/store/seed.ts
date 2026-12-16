import { newId } from '../model/id';
import type { Step, Workout } from '../model/types';

const tap = (label: string, reps?: number): Step => ({
  id: newId(),
  label,
  kind: 'tap',
  role: 'work',
  ...(reps !== undefined ? { reps } : {}),
});

function flow(name: string, steps: Step[]): Workout {
  return {
    id: newId(),
    name,
    mode: 'flow',
    prepSeconds: 30,
    steps,
    rounds: null,
    restBetweenRounds: 120,
  };
}

export const FULL_BODY_A = [
  'Flat Bench',
  'Reverse Lunge',
  'Deep Press-Ups',
  'Chin Ups',
  'Oblique Dips',
  'B Stance RDL',
  'KB Shoulder Press',
  'Goblet Squat',
  'Bicep Curls',
  'Calf Raises',
];

export const FULL_BODY_B = [
  'Offset Squats',
  'Deep Handle Push',
  '1 Arm Rows',
  'Reverse Lunges',
  'Thrusters',
  'Single RDL',
  'KB Shoulder Press',
  'High Pulls',
  'Horn Curls',
  'Weighted Crunches',
];

export const ATHENIAN_LABELS = [
  'Rows',
  'Squats',
  'Cleans',
  'Swings',
  'High Pulls',
  'Snatches',
  'Thrusters',
  'Push Presses',
  'Press Ups',
];

/** An exercise list: 40s on, 20s off through the list once. */
function exerciseList(name: string, labels: string[]): Workout {
  return {
    id: newId(),
    name,
    mode: 'interval',
    prepSeconds: 30,
    steps: labels.map((label) => ({
      id: newId(),
      label,
      kind: 'timed',
      role: 'work',
      seconds: 40,
    })),
    rounds: 1,
    restBetweenRounds: 0,
    restBetweenSteps: 20,
  };
}

/**
 * Kettlebells first (one change of bell), then dumbbells and the bench with no more changes, thrusters last.
 * All on one page, tap once per round, 2:30 rest, you pick the rounds.
 */
export function fullBodyBlast(): Workout {
  const rows: [string, number][] = [
    ['KB Clean & Press 14kg, each arm', 5],
    ['KB Swings 20kg', 20],
    ['Goblet Squats 20kg', 12],
    ['Bench Press', 10],
    ['One-Arm Rows, each arm', 10],
    ['Dumbbell RDL', 12],
    ['Bicep Curls', 12],
    ['Thrusters', 10],
  ];
  return { ...flow('Full Body Blast', rows.map(([label, reps]) => tap(label, reps))), restBetweenRounds: 150 };
}

export function seedWorkouts(): Workout[] {
  return [
    exerciseList('Full Body A', FULL_BODY_A),
    exerciseList('Full Body B', FULL_BODY_B),
    flow(
      'Kettlebell Rounds (Athenian Complex)',
      ATHENIAN_LABELS.map((label, i) => tap(label, i === 8 ? 10 : 5)),
    ),
  ];
}
