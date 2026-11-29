import { z } from 'zod';
import { port, type PortHandle } from '@bus/ports';
import { clamp } from '@core/index';
import { defineBrainModule } from '../module-def';

/**
 * Zod parameter schema for {@link restIdleModule}.
 */
export const restIdleParamsSchema = z.object({
  restUrgency: z.number().finite().min(0).max(1).default(0.28),
  minSatietyToRest: z.number().finite().min(0).max(1).default(0.55),
  maxAdrenalineToRest: z.number().finite().min(0).max(1).default(0.05),
  minRestSeconds: z.number().finite().positive().default(3.0),
  maxRestSeconds: z.number().finite().positive().default(7.0),
  minActiveSeconds: z.number().finite().positive().default(4.0),
  maxActiveSeconds: z.number().finite().positive().default(9.0),
  initialRestProbability: z.number().finite().min(0).max(1).default(0.35),
});

/** Validated parameters for {@link restIdleModule}. */
export type RestIdleParams = z.infer<typeof restIdleParamsSchema>;

type RestPhase = 'awake' | 'resting';

/**
 * Shared resting/stillness brain module (`kind: 'rule'`).
 * Subscribes to `hormone.satiety` and `hormone.adrenaline` so a well-fed, unthreatened animal
 * periodically enters calm complete stillness (`forward = 0, turn = 0`) to conserve actuator
 * energy, and immediately wakes up when hunger grows or danger appears.
 */
export const restIdleModule = defineBrainModule({
  id: 'rest-idle',
  kind: 'rule',
  description:
    'Alternates between active windows and calm stationary resting bouts when satiated and unthreatened.',
  params: restIdleParamsSchema,
  inputs: {},
  outputs: {
    ...port.bundle('behavior'),
  },
  subscribe: ['hormone.satiety', 'hormone.adrenaline'],
  create(params, { outputs, subscribe }, rng) {
    const urgencyH = outputs.urgency as PortHandle;
    const turnH = outputs.turn as PortHandle;
    const forwardH = outputs.forward as PortHandle;
    const satietyH = subscribe['hormone.satiety'];
    const adrenalineH = subscribe['hormone.adrenaline'];

    const minRest = Math.min(params.minRestSeconds, params.maxRestSeconds);
    const maxRest = Math.max(params.minRestSeconds, params.maxRestSeconds);
    const minActive = Math.min(params.minActiveSeconds, params.maxActiveSeconds);
    const maxActive = Math.max(params.minActiveSeconds, params.maxActiveSeconds);

    const drawDuration = (lo: number, hi: number): number => lo + rng.next() * (hi - lo);

    let phase: RestPhase = rng.next() < params.initialRestProbability ? 'resting' : 'awake';
    let remainingSeconds =
      phase === 'resting' ? drawDuration(minRest, maxRest) : drawDuration(minActive, maxActive);

    return {
      tick(input, output, dt) {
        const satiety = satietyH !== undefined ? clamp(input.get(satietyH), 0, 1) : 1;
        const adrenaline = adrenalineH !== undefined ? clamp(input.get(adrenalineH), 0, 1) : 0;
        const canRest =
          satiety >= params.minSatietyToRest && adrenaline <= params.maxAdrenalineToRest;

        if (!canRest) {
          if (phase === 'resting') {
            phase = 'awake';
            remainingSeconds = drawDuration(minActive, maxActive);
          }
          output.set(urgencyH, 0);
          output.set(turnH, 0);
          output.set(forwardH, 0);
          return;
        }

        remainingSeconds -= dt;
        if (remainingSeconds <= 0) {
          if (phase === 'awake') {
            phase = 'resting';
            remainingSeconds = drawDuration(minRest, maxRest);
          } else {
            phase = 'awake';
            remainingSeconds = drawDuration(minActive, maxActive);
          }
        }

        output.set(urgencyH, phase === 'resting' ? params.restUrgency : 0);
        output.set(turnH, 0);
        output.set(forwardH, 0);
      },
      serialize() {
        return { phase, remainingSeconds };
      },
    };
  },
});
