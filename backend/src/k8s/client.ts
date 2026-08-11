import { Environment, ServiceConfig } from "../domain/types.js";

export interface DeploymentSnapshot {
  config: ServiceConfig;
  readyReplicas: number;
  updatedAt: string;
  lastPromotedFrom: Environment | null;
}

/**
 * Storage-agnostic Kubernetes access -- the domain and API layers never
 * import @kubernetes/client-node directly. Two implementations:
 * RealKubernetesClient (talks to an actual cluster) and
 * InMemoryKubernetesClient (used for tests and as this app's default demo
 * mode, since there's no cluster credentials expected out of the box).
 */
export interface KubernetesClient {
  getDeployment(namespace: string, name: string): Promise<DeploymentSnapshot | null>;
  applyDeployment(
    namespace: string,
    name: string,
    config: ServiceConfig,
    promotedFrom?: Environment
  ): Promise<DeploymentSnapshot>;
}
