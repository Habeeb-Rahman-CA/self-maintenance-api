import {
  retryFailedJobAction,
  RetryFailedJobHandler,
} from './retry-failed-job.action';
import {
  reconnectRedisAction,
  ReconnectRedisHandler,
} from './reconnect-redis.action';
import {
  restartWorkerAction,
  RestartWorkerHandler,
} from './restart-worker.action';
import {
  activateCircuitBreakerAction,
  ActivateCircuitBreakerHandler,
} from './activate-circuit-breaker.action';
import {
  scaleWorkerReplicasAction,
  ScaleWorkerReplicasHandler,
} from './scale-worker-replicas.action';

export {
  retryFailedJobAction,
  RetryFailedJobHandler,
  reconnectRedisAction,
  ReconnectRedisHandler,
  restartWorkerAction,
  RestartWorkerHandler,
  activateCircuitBreakerAction,
  ActivateCircuitBreakerHandler,
  scaleWorkerReplicasAction,
  ScaleWorkerReplicasHandler,
};

export const DEFAULT_RECOVERY_ACTIONS: Array<{
  action: import('../types').RecoveryAction;
  handler: import('../types').RecoveryActionHandler;
}> = [
  { action: retryFailedJobAction, handler: new RetryFailedJobHandler() },
  { action: reconnectRedisAction, handler: new ReconnectRedisHandler() },
  { action: restartWorkerAction, handler: new RestartWorkerHandler() },
  { action: activateCircuitBreakerAction, handler: new ActivateCircuitBreakerHandler() },
  { action: scaleWorkerReplicasAction, handler: new ScaleWorkerReplicasHandler() },
];
