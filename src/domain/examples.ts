import { localLesson, type Language, type Lesson } from './lesson';
import type { Subject } from './subjects';

export const examples = {
  linear: { subject: 'math', title: 'Linear equation', prompt: '3x + 5 = 14' },
  graph: { subject: 'math', title: 'Parabola', prompt: 'f(x) = x² − 4x + 3' },
  loop: { subject: 'coding', title: 'Follow a loop', prompt: 'How does a for loop work?' },
  branching: { subject: 'coding', title: 'Read an if statement', prompt: 'How does an if statement choose what to do?' },
  perfect: { subject: 'english', title: 'Past simple and present perfect', prompt: 'When should I use the present perfect?' },
  agreement: { subject: 'english', title: 'Subject and verb agreement', prompt: 'Which noun does the verb agree with?' },
  imperfect: { subject: 'french', title: 'Imparfait et passé composé', prompt: 'Quand utilise-t-on l’imparfait ?' },
  adjective: { subject: 'french', title: 'Accord de l’adjectif', prompt: 'Comment accorder un adjectif ?' },
} satisfies Record<string, { subject: Subject; title: string; prompt: string }>;

export type Example = keyof typeof examples;
export const exampleIds = Object.keys(examples) as Example[];
export const isExample = (value: string | undefined): value is Example => typeof value === 'string' && Object.hasOwn(examples, value);

const guided: Record<Exclude<Example, 'linear' | 'graph'>, Pick<Lesson, 'segments' | 'practice'>> = {
  loop: {
    segments: [
      { equation: 'for (const n of [2, 4, 6])', explanation: 'Read the list from left to right. On each pass, n holds one value. Any action inside the loop happens once for each value.', diagram: { kind: 'flow', title: 'One pass through the loop', labels: ['Take the next value', 'Run the loop body', 'Repeat if values remain'] } },
      { equation: 'total += n', explanation: 'If total starts at zero, add the current n each time. Writing down both variables helps you see the difference between the current value and the running total.', diagram: { kind: 'timeline', title: 'Trace the running total', labels: ['After 2 → 2', 'After 4 → 6', 'After 6 → 12'] } },
    ],
    practice: { question: 'If total starts at 0, what is it after adding the first two numbers in [2, 4, 6]?', choices: ['4', '6', '12'], answer: 1, hint: 'Use just the first two passes. On each pass, add n to the existing total.', explanation: 'After the first pass, total is 2. The second pass adds 4, making the total 6.' },
  },
  branching: {
    segments: [
      { equation: 'if (price >= 100)', explanation: 'The expression is a decision. It evaluates to true for a price of 100 or more. The equality matters: 100 meets the condition.', diagram: { kind: 'contrast', title: 'Two paths from one condition', labels: ['True → apply the discount', 'False → keep the price'] } },
      { equation: 'price = price * 0.9', explanation: 'This is the action in the true branch. Multiplying by 0.9 keeps 90 percent of the price. If the condition is false, execution skips this assignment.' },
    ],
    practice: { question: 'What is the new price when the starting price is exactly 100?', choices: ['90', '100', '110'], answer: 0, hint: 'Does “greater than or equal to” include 100?', explanation: '100 satisfies the condition. The true branch sets the price to 100 × 0.9, which is 90.' },
  },
  perfect: {
    segments: [
      { equation: 'I sent the invoice yesterday.', explanation: '“Yesterday” names a finished past time. In standard usage, the past simple is the natural choice when you state when the event happened.', diagram: { kind: 'timeline', title: 'A finished time in the past', labels: ['Yesterday: invoice sent', 'Now: report the event'] } },
      { equation: 'I’ve sent the invoice, so we can proceed.', explanation: 'The present perfect connects an earlier action to now. Here, you are reporting the current result. The structure is have or has plus the past participle.', diagram: { kind: 'contrast', title: 'What does the sentence emphasize?', labels: ['Finished time: I sent', 'Current result: I’ve sent'] } },
    ],
    practice: { question: 'Which sentence fits standard usage with the finished time “last Friday”?', choices: ['I’ve sent the invoice last Friday.', 'I sent the invoice last Friday.'], answer: 1, hint: 'Look for the tense that fits an explicitly finished past time.', explanation: '“Last Friday” tells us when the action happened in a finished past period, so “I sent” fits.' },
  },
  agreement: {
    segments: [
      { equation: 'The list of contacts is on the desk.', explanation: 'The head of the subject is “list.” The phrase “of contacts” tells you which list. The singular head still takes the singular verb “is.”', diagram: { kind: 'flow', title: 'Find what controls the verb', labels: ['Subject head: list', 'Singular', 'Verb: is'] } },
      { equation: 'The lists of contacts are on the desk.', explanation: 'Now the head is “lists.” Changing its number changes the verb to “are.” The word “contacts” has stayed the same.' },
    ],
    practice: { question: 'Choose the verb in “The folder of invoices ___ on my desk.”', choices: ['is', 'are'], answer: 0, hint: 'Find the head of the subject. What is on the desk?', explanation: 'The head is the singular noun “folder.” “Of invoices” describes it, so “is” agrees with “folder.”' },
  },
  imperfect: {
    segments: [
      { equation: 'Il pleuvait quand je suis parti.', explanation: 'Il pleuvait décrit une situation déjà en cours. Je suis parti présente l’événement qui est survenu pendant cette situation.', diagram: { kind: 'contrast', title: 'Le décor et l’événement', labels: ['Décor : il pleuvait', 'Événement : je suis parti'] } },
      { equation: 'Tous les soirs, je lisais dans le train.', explanation: 'L’imparfait sert aussi à raconter une habitude passée. Ici, « tous les soirs » indique une répétition, et « lisais » décrit cette habitude.', diagram: null },
    ],
    practice: { question: 'Quel verbe décrit le contexte dans « Je lisais quand le téléphone a sonné » ?', choices: ['lisais', 'a sonné'], answer: 0, hint: 'Quelle action était déjà en cours au moment de la sonnerie ?', explanation: '« Lisais » est à l’imparfait. La lecture était en cours quand le téléphone a sonné.' },
  },
  adjective: {
    segments: [
      { equation: 'Une chemise neuve.', explanation: '« Chemise » est féminin singulier. L’adjectif « neuf » prend donc la forme féminine singulière « neuve ».', diagram: { kind: 'flow', title: 'Du nom à l’adjectif', labels: ['Nom : chemise', 'Féminin singulier', 'Adjectif : neuve'] } },
      { equation: 'Les chemises sont neuves.', explanation: '« Chemises » est féminin pluriel. Même après le verbe « sont », l’adjectif s’accorde avec ce nom. On écrit « neuves ».' },
    ],
    practice: { question: 'Complète la phrase « Des vestes ___ sont en vitrine. »', choices: ['neuf', 'neuve', 'neuves'], answer: 2, hint: '« Vestes » est féminin. Est-ce qu’il y a une seule veste ?', explanation: '« Vestes » est féminin pluriel, donc l’adjectif prend la forme « neuves ».' },
  },
};

const frenchCoding = {
  loop: {
    title: 'Suivre une boucle',
    prompt: 'Comment fonctionne une boucle for ?',
    segments: [
      { equation: 'for (const n of [2, 4, 6])', explanation: 'Lis la liste de gauche à droite. À chaque tour, n prend une seule valeur et le corps de la boucle s’exécute pour cette valeur.', diagram: { kind: 'flow', title: 'Un tour de boucle', labels: ['Prendre la valeur suivante', 'Exécuter le corps', 'Recommencer si nécessaire'] } },
      { equation: 'total += n', explanation: 'Le total part de zéro. À chaque tour, ajoute la valeur actuelle de n au total déjà calculé.', diagram: { kind: 'timeline', title: 'Suivre le total', labels: ['Après 2 → 2', 'Après 4 → 6', 'Après 6 → 12'] } },
    ],
    practice: { question: 'En partant de zéro, quel est le total après les deux premiers tours ?', choices: ['4', '6', '12'], answer: 1, hint: 'Additionne les deux premières valeurs de la liste.', explanation: 'Le premier tour donne 2. Le deuxième ajoute 4, ce qui donne 6.' },
  },
  branching: {
    title: 'Comprendre une condition',
    prompt: 'Comment fonctionne une condition if ?',
    segments: [
      { equation: 'if (price >= 100)', explanation: 'La condition est vraie si le prix est au moins égal à cent. Un prix de cent satisfait donc la condition.', diagram: { kind: 'contrast', title: 'Deux chemins pour une condition', labels: ['Vrai → appliquer la remise', 'Faux → garder le prix'] } },
      { equation: 'price = price * 0.9', explanation: 'Dans le cas vrai, cette ligne conserve quatre-vingt-dix pour cent du prix. Dans le cas faux, la ligne est ignorée.' },
    ],
    practice: { question: 'Quel est le nouveau prix si le prix de départ est exactement 100 ?', choices: ['90', '100', '110'], answer: 0, hint: 'La condition inclut-elle l’égalité ?', explanation: 'La condition est vraie pour 100. Le nouveau prix vaut 100 multiplié par 0,9, soit 90.' },
  },
} satisfies Record<'loop' | 'branching', Pick<Lesson, 'segments' | 'practice'> & { title: string; prompt: string }>;

export function exampleCopy(id: Example, language: Language) {
  return language === 'fr' && (id === 'loop' || id === 'branching') ? frenchCoding[id] : examples[id];
}

export function exampleLesson(id: Example, language: Language): Lesson | null {
  const { subject, title, prompt } = examples[id];
  if (id === 'linear' || id === 'graph') return localLesson(prompt, language);
  if (language === 'fr' && (id === 'loop' || id === 'branching')) {
    const translated = frenchCoding[id];
    return { subject, topic: translated.title, problem: translated.prompt, equation: null, graph: null,
      segments: translated.segments, practice: translated.practice };
  }
  return { subject, topic: title, problem: prompt, equation: null, graph: null, ...guided[id] };
}

export function offlineLesson(input: string, language: Language, subject: Subject): Lesson | null {
  if (subject === 'math') return localLesson(input, language);
  const normalize = (value: string) => value.trim().toLowerCase().replaceAll('’', "'").replace(/\s*\?$/, '');
  const example = exampleIds.find(id => examples[id].subject === subject
    && [examples[id].prompt, exampleCopy(id, language).prompt].some(prompt => normalize(prompt) === normalize(input)));
  return example ? exampleLesson(example, language) : null;
}
