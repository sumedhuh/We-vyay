import type { ExerciseRow } from "@/db/schema";

const PRESET_ANIMATION_KEYS = new Set(["pulse", "wave", "orbit", "pop"]);

const BUILTIN_3D_TERMS = [
  "pushup",
  "squat",
  "climber",
  "yoga",
  "kbswing",
  "lunge",
  "plank",
  "dumbbellpress",
  "burpee",
  "romanianhinge",
  "dance",
  "calisthenics",
  "boat",
  "crow",
  "planche",
  "handstand",
  "lsit",
];

/**
 * Returns true if an exercise has a custom upload, built-in motion preset,
 * published studio animation, or built-in 3D template animation.
 */
export function hasExerciseAnimation(
  exercise: ExerciseRow,
  hasPublishedAnimation = false,
): boolean {
  if (exercise.animationId && exercise.animationKind) return true;
  if (exercise.animation && PRESET_ANIMATION_KEYS.has(exercise.animation)) return true;
  if (hasPublishedAnimation) return true;

  const normalized = exercise.name.toLowerCase().replace(/[^a-z]/g, "");
  return BUILTIN_3D_TERMS.some((term) => normalized.includes(term));
}

/** Filters an exercise list to only exercises that have animations. */
export function filterAnimatedExercises(
  exercises: ExerciseRow[] | null | undefined,
  hasPublished?: (name: string) => boolean,
): ExerciseRow[] {
  if (!Array.isArray(exercises)) return [];
  return exercises.filter((ex) =>
    hasExerciseAnimation(ex, hasPublished ? hasPublished(ex.name) : false),
  );
}
