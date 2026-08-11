import { ApiException, AppsV1Api, KubeConfig } from "@kubernetes/client-node";
import { Environment, ServiceConfig } from "../domain/types.js";
import { DeploymentSnapshot, KubernetesClient } from "./client.js";
import { fromK8sDeployment, toK8sDeployment } from "./deploymentMapper.js";

function isNotFound(err: unknown): boolean {
  return err instanceof ApiException && err.code === 404;
}

/**
 * Talks to a real Kubernetes API server via @kubernetes/client-node's
 * generated AppsV1Api client. Constructed from an already-built KubeConfig
 * rather than loading one itself, so the same class can be pointed at a
 * real cluster (`KubeConfig.loadFromDefault()`) or, for testing, at a
 * local fake API server (`KubeConfig.loadFromOptions(...)`) -- see
 * test/realKubernetesClient.faketest.ts.
 */
export function createRealKubernetesClient(kubeConfig: KubeConfig): KubernetesClient {
  const api = kubeConfig.makeApiClient(AppsV1Api);

  return {
    async getDeployment(namespace: string, name: string): Promise<DeploymentSnapshot | null> {
      try {
        const deployment = await api.readNamespacedDeployment({ name, namespace });
        const { config, readyReplicas, lastPromotedFrom } = fromK8sDeployment(deployment);
        return { config, readyReplicas, lastPromotedFrom, updatedAt: new Date().toISOString() };
      } catch (err) {
        if (isNotFound(err)) return null;
        throw err;
      }
    },

    async applyDeployment(
      namespace: string,
      name: string,
      config: ServiceConfig,
      promotedFrom?: Environment
    ): Promise<DeploymentSnapshot> {
      const desired = toK8sDeployment(name, namespace, config, promotedFrom);
      let result;
      try {
        await api.readNamespacedDeployment({ name, namespace });
        result = await api.replaceNamespacedDeployment({ name, namespace, body: desired });
      } catch (err) {
        if (!isNotFound(err)) throw err;
        result = await api.createNamespacedDeployment({ namespace, body: desired });
      }
      const { config: appliedConfig, readyReplicas, lastPromotedFrom } = fromK8sDeployment(result);
      return { config: appliedConfig, readyReplicas, lastPromotedFrom, updatedAt: new Date().toISOString() };
    },
  };
}
