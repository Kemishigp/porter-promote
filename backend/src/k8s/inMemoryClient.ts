import { Environment, ServiceConfig } from "../domain/types.js";
import { DeploymentSnapshot, KubernetesClient } from "./client.js";

/**
 * In-memory stand-in for a cluster -- used for fast tests and as the
 * default when no kubeconfig is configured, so the app is fully usable
 * without real cluster credentials. Simulates a rollout the same simple
 * way a real cluster eventually converges: `applyDeployment` reports
 * readyReplicas equal to the requested replica count immediately, since
 * there's no real scheduler here to model a gradual rollout against.
 */
export function createInMemoryKubernetesClient(): KubernetesClient {
  const store = new Map<string, DeploymentSnapshot>();
  const key = (namespace: string, name: string) => `${namespace}/${name}`;

  return {
    async getDeployment(namespace, name) {
      return store.get(key(namespace, name)) ?? null;
    },
    async applyDeployment(namespace, name, config: ServiceConfig, promotedFrom?: Environment) {
      const snapshot: DeploymentSnapshot = {
        config,
        readyReplicas: config.replicas,
        updatedAt: new Date().toISOString(),
        lastPromotedFrom: promotedFrom ?? null,
      };
      store.set(key(namespace, name), snapshot);
      return snapshot;
    },
  };
}
