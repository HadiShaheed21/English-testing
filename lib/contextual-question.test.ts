import { describe, expect, it } from 'vitest';
import { assistanceQuestion, contextualQuestion } from './contextual-question';
describe('contextual question fallback',()=>{
 it('uses learner details instead of a generic question',()=>{expect(contextualQuestion('I am a final-year engineering student from Calicut.')).toContain('engineering');expect(contextualQuestion('I am running a clothing shop.')).toContain('clothing');});
 it('provides English-only help for Manglish requests',()=>expect(assistanceQuestion('Enikku question manasilayilla.')).toContain('Please try in English'));
});
