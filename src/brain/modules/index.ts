import { registerBrainModule } from '../module-def';
import { avoidObstacleModule } from './avoid-obstacle';
import { behaviorArbiterModule } from './behavior-arbiter';
import { hungerDriveModule } from './hunger-drive';
import { randomWanderModule } from './random-wander';
import { restIdleModule } from './rest-idle';
import { seekGradientModule } from './seek-gradient';
import { seekMateModule } from './seek-mate';

/**
 * All shared built-in brain modules automatically registered into {@link brainModuleRegistry}.
 */
export const BUILTIN_BRAIN_MODULES = [
  hungerDriveModule,
  seekGradientModule,
  seekMateModule,
  randomWanderModule,
  avoidObstacleModule,
  restIdleModule,
  behaviorArbiterModule,
] as const;

registerBrainModule(hungerDriveModule);
registerBrainModule(seekGradientModule);
registerBrainModule(seekMateModule);
registerBrainModule(randomWanderModule);
registerBrainModule(avoidObstacleModule);
registerBrainModule(restIdleModule);
registerBrainModule(behaviorArbiterModule);

export {
  avoidObstacleModule,
  avoidObstacleParamsSchema,
  type AvoidObstacleParams,
} from './avoid-obstacle';
export {
  behaviorArbiterModule,
  behaviorArbiterParamsSchema,
  type BehaviorArbiterParams,
} from './behavior-arbiter';
export { hungerDriveModule, hungerDriveParamsSchema, type HungerDriveParams } from './hunger-drive';
export {
  randomWanderModule,
  randomWanderParamsSchema,
  type RandomWanderParams,
} from './random-wander';
export { restIdleModule, restIdleParamsSchema, type RestIdleParams } from './rest-idle';
export {
  seekGradientModule,
  seekGradientParamsSchema,
  type SeekGradientParams,
} from './seek-gradient';
export { seekMateModule, seekMateParamsSchema, type SeekMateParams } from './seek-mate';
