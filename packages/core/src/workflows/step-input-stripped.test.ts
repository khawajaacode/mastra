import { describe, expect, it } from 'vitest';
import { z } from 'zod/v4';

import { EventEmitterPubSub } from '../events/event-emitter';
import { Mastra } from '../mastra';
import { MockStore } from '../storage';
import { createStep as createEventedStep, createWorkflow as createEventedWorkflow } from './evented';
import { createStep, createWorkflow } from '.';

describe.each([
  ['default', createStep, createWorkflow],
  ['evented', createEventedStep, createEventedWorkflow],
] as const)('%s engine: input schema that strips every key', (_engine, makeStep, makeWorkflow) => {
  const runWith = async (wrap: 'then' | 'parallel' | 'foreach' | 'nested') => {
    const received: unknown[] = [];
    const leak = { secret: 'TOKEN' };
    const first = (makeStep as typeof createStep)({
      id: 'first',
      inputSchema: z.any(),
      outputSchema: z.any(),
      execute: async () => (wrap === 'foreach' ? [leak, leak] : leak),
    });
    const second = (makeStep as typeof createStep)({
      id: 'second',
      inputSchema: z.object({}),
      outputSchema: z.any(),
      execute: async ({ inputData }) => {
        received.push(inputData);
        return {};
      },
    });
    const build = (id: string) =>
      (makeWorkflow as typeof createWorkflow)({ id, inputSchema: z.any(), outputSchema: z.any() });

    const head = build('wf').then(first);
    const workflow =
      wrap === 'then'
        ? head.then(second).commit()
        : wrap === 'parallel'
          ? head.parallel([second]).commit()
          : wrap === 'foreach'
            ? head.foreach(second).commit()
            : head.then(build('inner').then(second).commit()).commit();

    const mastra = new Mastra({
      workflows: { wf: workflow },
      storage: new MockStore(),
      pubsub: new EventEmitterPubSub(),
      logger: false,
    });
    await mastra.startWorkers();
    try {
      const run = await workflow.createRun();
      const result = await run.start({ inputData: {} });
      expect(result.status).toBe('success');
    } finally {
      await mastra.stopWorkers();
    }
    return received;
  };

  it.each(['then', 'parallel', 'nested'] as const)('gives the step {} (%s)', async wrap => {
    expect(await runWith(wrap)).toEqual([{}]);
  });

  it('gives every foreach item {}', async () => {
    expect(await runWith('foreach')).toEqual([{}, {}]);
  });
});
