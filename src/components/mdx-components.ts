import Callout from './content/Callout.astro';
import CodeExercise from './exercises/CodeExercise.astro';
import Example from './content/Example.astro';
import ExerciseGroup from './exercises/ExerciseGroup.astro';
import Hint from './exercises/Hint.astro';
import PenPaper from './exercises/PenPaper.astro';
import Quiz from './exercises/Quiz.astro';
import Solution from './exercises/Solution.astro';

/**
 * Components available in lesson MDX without an import.
 * Interactive ones are Astro wrappers that render their island with `client:visible`:
 * client directives are ignored on components that arrive through this map.
 */
export const mdxComponents = { Callout, CodeExercise, Example, ExerciseGroup, Hint, PenPaper, Quiz, Solution };
