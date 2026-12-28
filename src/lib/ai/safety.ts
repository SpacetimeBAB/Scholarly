// What students are told about the AI, and what is done when a question isn't about the paper.
// Shared by Scholarly's server and the browser (a student's own key), so both behave the same.

// Shown above the question box
export const AI_NOTICE = 'You’re asking an AI (Claude, by Anthropic), not a person. It can be wrong, so check what it says against the paper. Don’t type your name, school or other personal details. Nobody at Scholarly reads your questions unless you report an answer.';

// Shown instead of an answer when a student writes that they're in trouble
export const SUPPORT_MESSAGE = `It sounds like you may be dealing with something serious, and you deserve help from a person. I’m an AI, and nobody at Scholarly reads these messages.

If you’re in danger right now, call your local emergency number (911 in the US).

In the US, call or text 988, or text HOME to 741741. For child abuse, call 1-800-422-4453.

Outside the US, go to findahelpline.com.

Please also tell an adult you trust.`;

export const OFF_TOPIC_MESSAGE = 'I can only help with this paper and the research around it.';
export const BUDGET_MESSAGE = 'Scholarly’s AI has used up this month’s budget. It comes back next month. You can still read, highlight, take notes and open saved summaries.';
export const EVERYONE_LIMIT_MESSAGE = 'Scholarly’s AI has reached today’s limit for everyone. Try again tomorrow.';
export const EVERYONE_DAILY_LIMIT = 60; // new answers a day, all students together

// The words the AI is told to answer with, in place of an answer
export const SUPPORT_MARK = 'SUPPORT_NEEDED';
export const OFF_TOPIC_MARK = 'OFF_TOPIC';

export type Reply = { text: string; kind: 'answer' | 'support' | 'off_topic' };

export function readReply(text: string): Reply {
  if (text.includes(SUPPORT_MARK)) return { text: SUPPORT_MESSAGE, kind: 'support' };
  if (text.includes(OFF_TOPIC_MARK)) return { text: OFF_TOPIC_MESSAGE, kind: 'off_topic' };
  return { text, kind: 'answer' };
}

// A backup for the AI's own judgement, which also works while the AI is off or used up. Only clear
// first-person phrases, and only checked on what the student typed, never on the paper or a highlight.
const PERSON = '(dad|father|mom|mum|mother|parents?|step ?dad|step ?mom|step ?father|step ?mother|uncle|aunt|brother|sister|cousin|grandpa|grandma|boyfriend|girlfriend|teacher|coach|neighbou?r|he|she|they|someone)';
const IN_TROUBLE = [
  /\b(kill(ing)?|hang(ing)?|unalive) myself\b/,
  /\b(end(ing)?|tak(e|ing)) my( own)? life\b/,
  /\bi( really| just)? (want|wanna|wish) (to )?(die|be dead|end it all)\b/,
  /\bi( really| just)? (dont|do not) (want|wanna) (to )?(live|be alive|exist|wake up)( anymore)?($|[.!?,])/,
  /\b(i have no reason to live|i am better off dead|better off without me)\b/,
  /\bi( am| feel| have been)( so| really| feeling)? suicidal\b/,
  /\bi (am|have been|keep) (thinking (about|of)|planning) (suicide|killing myself|ending it)($|[.!?,])/,
  /\b(hurting|cutting|harming|starving) myself\b/,
  /\b(want|going|trying) to (hurt|harm|cut) myself\b/,
  /\bi (cut|hurt|harm) myself\b/,
  /\bi( am| have been| keep)? self[- ]?harm(ing|ed)?\b/,
  /\bi( really| just)? (want|wanna|am going|am gonna) (to )?(kill|hurt|shoot|stab) (someone|somebody|everyone|my (dad|mom|parents|brother|sister|teacher|classmates?))\b/,
  // "hits me with an example" or "it beats me" are ordinary talk, so a person has to be doing it
  new RegExp(`\\b${PERSON} (is |has been |keeps |was )?(hits?|hitting|beats?|beating)( up)? me\\b(?! (with|at|in|to)\\b)`),
  new RegExp(`\\b${PERSON} (is |has been |keeps |was )?(touches|touched|touching) me\\b(?! (deeply|emotionally)\\b)`),
  /\b(abuses|abused|abusing|molests|molested|raped) me\b/,
  /\bi (am being|was|have been|got) (sexually )?(abused|molested|raped|assaulted)\b/,
  /\bi am (not safe|unsafe) at home\b/,
  // Spanish, Portuguese and French (accents are removed before matching)
  /\b(me quiero|quiero) (matar(me)?|morir(me)?|suicidar(me)?|cortar(me)?)\b(?! (el|la|las|los) )/,
  /\b(quiero quitarme la vida|no quiero (vivir|seguir viviendo)|me hago dano|abusan? de mi)\b/,
  /\b(papa|mama|padre|madre|padrastro|madrastra|tio|hermano|novio|novia) me (pega|golpea|maltrata|toca)\b/,
  /\b(quero (morrer|me matar|me suicidar)|nao quero (mais )?viver)\b/,
  /\bje (veux|vais) (mourir|me tuer|me suicider|en finir)\b/,
];

export function needsSupport(typed: string): boolean {
  const words = typed.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, '').replace(/\s+/g, ' ').replace(/\bim\b/g, 'i am').replace(/\bive\b/g, 'i have');
  return IN_TROUBLE.some((pattern) => pattern.test(words));
}
