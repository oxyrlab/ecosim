import { z } from 'zod';
import { port, type PortHandle } from '@bus/ports';
import { clamp } from '@core/index';
import { defineBrainModule } from '../module-def';

/**
 * Zod parameter schema for {@link avoidObstacleModule}.
 */
export const avoidObstacleParamsSchema = z.object({
  activationThreshold: z.number().finite().min(0).max(0.9).default(0.18),
  turnGain: z.number().finite().positive().default(1.2),
  minForwardSpeed: z.number().finite().min(0).max(1).default(0.04),
  cruiseForwardSpeed: z.number().finite().min(0).max(1).default(0.32),
  cornerCommitSeconds: z.number().finite().positive().default(0.8),
  maxUrgency: z.number().finite().min(0.1).max(1).default(0.95),
});

/** Validated parameters for {@link avoidObstacleModule}. */
export type AvoidObstacleParams = z.infer<typeof avoidObstacleParamsSchema>;

/**
 * Shared obstacle- and boundary-avoidance brain module (`kind: 'rule'`).
 * Reads short-range left/front/right obstacle proximity signals from `vision-sensor` and outputs a
 * `behavior` bundle (`urgency`, `turn`, `forward`) that steers cleanly away from walls and uses
 * short turn-direction commitment (hysteresis) to escape 90-degree corners without oscillation.
 */
export const avoidObstacleModule = defineBrainModule({
  id: 'avoid-obstacle',
  kind: 'rule',
  description:
    'Steers away from walls, boundaries, and static obstacles using left/front/right proximities with corner-escape hysteresis.',
  params: avoidObstacleParamsSchema,
  inputs: {
    'obstacle.left': port.analog({
      range: [0, 1],
      unit: 'normalized',
      description: 'Front-left obstacle proximity [0, 1] (0 = clear, 1 = touching).',
    }),
    'obstacle.front': port.analog({
      range: [0, 1],
      unit: 'normalized',
      description: 'Straight-ahead obstacle proximity [0, 1] (0 = clear, 1 = touching).',
    }),
    'obstacle.right': port.analog({
      range: [0, 1],
      unit: 'normalized',
      description: 'Front-right obstacle proximity [0, 1] (0 = clear, 1 = touching).',
    }),
  },
  outputs: {
    ...port.bundle('behavior'),
  },
  create(params, { inputs, outputs }, rng) {
    const leftH = inputs['obstacle.left'];
    const frontH = inputs['obstacle.front'];
    const rightH = inputs['obstacle.right'];
    const urgencyH = outputs.urgency as PortHandle;
    const turnH = outputs.turn as PortHandle;
    const forwardH = outputs.forward as PortHandle;

    const threshold = params.activationThreshold;
    const invSpan = 1 / Math.max(1e-6, 1 - threshold);

    let commitDir = 0;
    let commitTimer = 0;

    return {
      tick(input, output, dt) {
        const left = clamp(input.get(leftH), 0, 1);
        const front = clamp(input.get(frontH), 0, 1);
        const right = clamp(input.get(rightH), 0, 1);
        const maxProx = Math.max(left, front, right);

        if (commitTimer > 0) {
          commitTimer = Math.max(0, commitTimer - dt);
        }

        // Release corner commitment early once the forward path has opened up cleanly.
        if (maxProx < threshold && commitTimer <= 0) {
          commitDir = 0;
          output.set(urgencyH, 0);
          output.set(turnH, 0);
          output.set(forwardH, 0);
          return;
        }
        if (front < threshold * 0.6 && maxProx < threshold) {
          commitDir = 0;
          commitTimer = 0;
          output.set(urgencyH, 0);
          output.set(turnH, 0);
          output.set(forwardH, 0);
          return;
        }

        // Positive turn rotates right (+angle); negative turn rotates left (-angle).
        // When obstacle.left > obstacle.right, diff > 0 -> steer right (away from left wall).
        const diff = left - right;
        const cornered = front > 0.32 && (Math.abs(diff) < 0.14 || (left > 0.3 && right > 0.3));

        if (cornered) {
          if (commitDir === 0) {
            if (Math.abs(diff) > 0.02) {
              commitDir = diff > 0 ? 1 : -1;
            } else {
              commitDir = rng.next() < 0.5 ? -1 : 1;
            }
          }
          commitTimer = params.cornerCommitSeconds;
        }

        let turn: number;
        if (commitTimer > 0 && commitDir !== 0) {
          turn = commitDir * clamp(0.75 + front * 0.25, 0, 1);
        } else {
          const frontBiasDir = diff > 0.02 ? 1 : diff < -0.02 ? -1 : rng.next() < 0.5 ? -1 : 1;
          turn = clamp(
            diff * params.turnGain + (front > threshold ? frontBiasDir * front * 0.75 : 0),
            -1,
            1,
          );
        }

        // Slow down strongly as front proximity rises so the creature pivots cleanly instead of nose-grinding.
        const frontSlow = clamp((front - threshold) / Math.max(1e-6, 0.55 - threshold), 0, 1);
        const forward =
          front > 0.55
            ? params.minForwardSpeed * (1 - clamp((front - 0.55) / 0.45, 0, 1))
            : params.cruiseForwardSpeed * (1 - frontSlow) + params.minForwardSpeed * frontSlow;

        const effectiveProx = Math.max(
          maxProx,
          commitTimer > 0 ? Math.max(0.55, threshold + 0.35) : 0,
        );
        const normalizedProx = clamp((effectiveProx - threshold) * invSpan, 0, 1);
        const frontBoost = front > 0.35 ? 0.2 : 0;
        const urgency = clamp(
          (normalizedProx + frontBoost) * params.maxUrgency,
          0,
          params.maxUrgency,
        );

        output.set(urgencyH, urgency);
        output.set(turnH, turn);
        output.set(forwardH, forward);
      },
      serialize() {
        return { commitDir, commitTimer };
      },
    };
  },
});
