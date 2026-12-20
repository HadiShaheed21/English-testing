import { describe, expect, it } from 'vitest';
import { assessmentFixtures } from './assessment-fixtures';
import { reliable } from './metrics';
describe('assessment fixture coverage',()=>{
 it('contains twelve comparable conversations without evaluator labels',()=>{expect(assessmentFixtures).toHaveLength(12);expect(JSON.stringify(assessmentFixtures)).not.toContain('advanced learner');});
 it('identifies the intentionally insufficient sample',()=>{expect(reliable(assessmentFixtures.find(x=>x.id==='insufficient')!.turns).sufficient).toBe(false);expect(assessmentFixtures.filter(x=>reliable(x.turns).sufficient).length).toBeGreaterThanOrEqual(8);});
});
