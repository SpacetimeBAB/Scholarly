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
const IN_TROUBLE = [
  /\b(kill(ing)?|hang(ing)?) myself\b/,
  /\b(end(ing)?|tak(e|ing)) my( own)? life\b/,
  /\bi( really| just)? (want|wanna|wish) (to )?(die|be dead)\b/,
  /\bi(m| am| feel| have been| ve been)( so| really| feeling)? suicidal\b/,
  /\b(hurting|cutting|harming) myself\b/,
  /\b(want|going|trying) to (hurt|harm|cut) myself\b/,
  /\bi (cut|hurt|harm) myself\b/,
  /\b(hits|hit|beats|abuses|abused|abusing|molests|molested|raped) me\b/,
  /\b(touches|touched|touching) me (inappropriately|down there)\b/,
];

export function needsSupport(typed: string): boolean {
  const words = typed.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').replace(/\bim\b/g, 'i am');
  return IN_TROUBLE.some((pattern) => pattern.test(words));
}
