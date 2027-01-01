import {z} from "zod/v4";
export const ANSWER_LIMIT=100;
export const answerState=z.enum(["draft","submitted","unknown"]);
export const answerContent=z.object({
 title:z.string().trim().min(1).max(500),
 // Preserve actual text, including line breaks and punctuation.
 answer:z.string().max(20000).refine(v=>!!v.trim(),"Inserisci una risposta."),
}).strict();
export const manualAnswer=answerContent.extend({state:answerState}).strict();
export const reorderAnswers=z.object({ids:z.array(z.uuid()).max(ANSWER_LIMIT)}).strict();
