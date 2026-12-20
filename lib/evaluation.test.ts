import { describe, expect, it } from 'vitest';
import { localPlan, toEvaluation, validateCompact } from './evaluation';
import type { Turn } from './types';
const turns:Turn[]=[{question:'q1',answer:'I am from Kochi and I study nursing.',duration:20},{question:'q2',answer:'Yesterday I go to college by bus.',duration:20},{question:'q3',answer:'I ask politely for help when an order is wrong.',duration:20},{question:'q4',answer:'I plan to practise English every day this year.',duration:20}];
const compact={skills:Object.fromEntries(['grammar','vocabulary','sentenceFormation','fluency','clarity','comprehension','interaction'].map(key=>[key,{rating:2.5,answerId:1,evidence:'I am from Kochi',reason:'Basic evidence shown.',advice:'Practise one complete sentence daily.'}])) as any,strengths:['Uses familiar information.'],corrections:[],summary:'Basic communication is demonstrated.'};
describe('compact evaluator contract',()=>{
 it('accepts a complete compact response and produces a local seven-day plan',()=>{expect(validateCompact(compact,turns)).toBeNull();const report=toEvaluation(compact,turns,true);expect(report.sevenDayPlan).toHaveLength(7);expect(report.scores.grammar).toBe(10);});
 it('allows missing optional corrections and strengths',()=>{const value={...compact};delete (value as any).corrections;delete (value as any).strengths;expect(validateCompact(value,turns)).toBeNull();});
 it('rejects invalid ratings, references, and invented evidence',()=>{for(const value of [{...compact,skills:{...compact.skills,grammar:{...compact.skills.grammar,rating:2.3}}},{...compact,skills:{...compact.skills,grammar:{...compact.skills.grammar,answerId:9}}},{...compact,skills:{...compact.skills,grammar:{...compact.skills.grammar,evidence:'invented words'}}}])expect(validateCompact(value,turns)?.path).toContain('skills.grammar');});
 it('builds plans locally without an AI response',()=>{const report=toEvaluation(compact,turns,true);expect(localPlan(report.categoryDetails,[]).map(x=>x.day)).toEqual([1,2,3,4,5,6,7]);});
});
