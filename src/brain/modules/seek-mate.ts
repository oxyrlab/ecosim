import { z } from 'zod';
import { port, type PortHandle } from '@bus/ports';
import { clamp } from '@core/index';
import { defineBrainModule } from '../module-def';

/**
 * Zod parameter schema for {@link seekMateModule}.
 */
export const seekMateParamsSchema = z.object({
  baseUrgency: z.number().finite().min(0).max(1).default(0.45),
  approachSpeed: z.number().finite().min(0.05).max(1).default(0.55),
  contactSpeed: z.number().finite().min(0).max(1).default(0.15),
  turnGain: z.number().finite().positive().default(1.4),
  maxAdrenaline: z.number().finite().min(0).max(1).default(0.05),
  minMateProximity: z.number().finite().min(0).max(1).default(0.01),
});

/** Validated parameters for {@link seekMateModule}. */
export type SeekMateParams = z.infer<typeof seekMateParamsSchema>;

/**
 * Shared mate-seeking brain module (`kind: 'rule'`).
 * Consumes `reproductive-sensor` outputs (`ready`, `mate.near`, `mate.dir`, `contact`) and
 * subscribes to `hormone.adrenaline` so a mature, well-fed, receptive animal approaches a nearby
 * receptive complementary conspecific and slows down on organ contact for sexual reproduction,
 * yielding immediately when danger appears.
 */
export const seekMateModule = defineBrainModule({
  id: 'seek-mate',
  kind: 'rule',
  description:
    'Steers a ready, receptive animal toward a nearby complementary conspecific mate while yielding to danger.',
  params: seekMateParamsSchema,
  inputs: {
    ready: port.analog({
      range: [0, 1],
      unit: 'normalized',
      description: 'Biological reproductive readiness [0, 1] from reproductive-sensor.',
    }),
    'mate.near': port.analog({
      range: [0, 1],
      unit: 'normalized',
      description: 'Proximity [0, 1] of nearest receptive complementary conspecific.',
    }),
    'mate.dir': port.analog({
      range: [-1, 1],
      unit: 'normalized',
      description: 'Relative bearing [-1 left, +1 right] toward nearest receptive mate.',
    }),
    contact: port.analog({
      range: [0, 1],
      unit: 'normalized',
      description: '1 when complementary reproductive organs are overlapping.',
    }),
  },
  outputs: {
    ...port.bundle('behavior'),
  },
  subscribe: ['hormone.adrenaline'],
  create(params, { inputs, outputs, subscribe }) {
    const readyH = inputs.ready as PortHandle;
    const nearH = inputs['mate.near'] as PortHandle;
    const dirH = inputs['mate.dir'] as PortHandle;
    const contactH = inputs.contact as PortHandle;
    const urgencyH = outputs.urgency as PortHandle;
    const turnH = outputs.turn as PortHandle;
    const forwardH = outputs.forward as PortHandle;
    const adrenalineH = subscribe['hormone.adrenaline'];

    let active = false;

    return {
      tick(input, output) {
        const ready = input.get(readyH);
        const mateNear = input.get(nearH);
        const mateDir = input.get(dirH);
        const contact = input.get(contactH);
        const adrenaline = adrenalineH !== undefined ? clamp(input.get(adrenalineH), 0, 1) : 0;

        if (
          ready < 0.5 ||
          adrenaline > params.maxAdrenaline ||
          mateNear < params.minMateProximity
        ) {
          active = false;
          output.set(urgencyH, 0);
          output.set(turnH, 0);
          output.set(forwardH, 0);
          return;
        }

        active = true;
        const deadzonedDir = Math.abs(mateDir) < 0.04 ? 0 : mateDir;
        const turn = clamp(deadzonedDir * params.turnGain, -1, 1);
        const alignment = clamp(1 - 1.5 * Math.abs(mateDir), 0.1, 1);
        const forward = contact >= 0.5 ? params.contactSpeed : params.approachSpeed * alignment;
        const urgency = clamp(params.baseUrgency + mateNear * (1 - params.baseUrgency) * 0.5, 0, 1);

        output.set(urgencyH, urgency);
        output.set(turnH, turn);
        output.set(forwardH, forward);
      },
      serialize() {
        return { active };
      },
    };
  },
});
