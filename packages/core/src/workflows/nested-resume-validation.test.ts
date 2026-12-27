import { describe, expect, it } from 'vitest';
import { z } from 'zod/v4';
import { Mastra } from '../mastra';
import { MockStore } from '../storage';
import { createStep, createWorkflow } from './index';

describe('resume validation in nested workflows', () => {
  it.each([[['child', 'ask']], [['child']], [undefined]])(
    'rejects invalid resumeData and stays resumable (step: %j)',
    async step => {
      const ask = createStep({
        id: 'ask',
        inputSchema: z.object({}),
        outputSchema: z.object({ who: z.string() }),
        suspendSchema: z.object({}),
        resumeSchema: z.object({ who: z.string() }),
        execute: async ({ resumeData, suspend }) => {
          if (!resumeData) return suspend({});
          return { who: resumeData.who };
        },
      });
      const io = { inputSchema: z.object({}), outputSchema: z.object({ who: z.string() }) };
      const child = createWorkflow({ id: 'child', ...io })
        .then(ask)
        .commit();
      const parent = createWorkflow({ id: 'parent', ...io })
        .then(child)
        .commit();
      new Mastra({ workflows: { parent }, storage: new MockStore(), logger: false });

      const run = await parent.createRun();
      expect((await run.start({ inputData: {} })).status).toBe('suspended');

      await expect(run.resume({ step, resumeData: { who: 12345 } } as any)).rejects.toThrow('Invalid resume data');

      const result = await run.resume({ step, resumeData: { who: 'me' } } as any);
      expect(result.status).toBe('success');
    },
  );
});
