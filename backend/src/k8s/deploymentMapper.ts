/**
 * Pure mapping between our simplified ServiceConfig and a real Kubernetes
 * apps/v1 Deployment object, typed against @kubernetes/client-node's own
 * V1Deployment model rather than a hand-rolled shape -- so if this
 * compiles, it compiles against the actual Kubernetes API's object
 * schema, not an approximation of it. Shared by both KubernetesClient
 * implementations (real and in-memory) and by the fake-server test, so
 * there's exactly one place that knows how a ServiceConfig becomes a
 * Deployment spec and back.
 */
import { V1Deployment } from "@kubernetes/client-node";
import { Environment, ServiceConfig } from "../domain/types.js";

const CONTAINER_NAME = "app";
const PROMOTED_FROM_ANNOTATION = "-promote/promoted-from";

export function toK8sDeployment(
  name: string,
  namespace: string,
  config: ServiceConfig,
  promotedFrom?: Environment
): V1Deployment {
  return {
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: {
      name,
      namespace,
      labels: { app: name },
      // Real provenance tracking via a Kubernetes annotation, rather than
      // a side table this app has to keep in sync -- if you inspected the
      // actual Deployment object with `kubectl get deploy -o yaml`, this
      // is right there.
      annotations: promotedFrom ? { [PROMOTED_FROM_ANNOTATION]: promotedFrom } : undefined,
    },
    spec: {
      replicas: config.replicas,
      selector: { matchLabels: { app: name } },
      template: {
        metadata: { labels: { app: name } },
        spec: {
          containers: [
            {
              name: CONTAINER_NAME,
              image: config.image,
              resources: {
                requests: {
                  cpu: config.cpuRequest,
                  memory: config.memoryRequest,
                },
              },
              env: Object.entries(config.env).map(([name, value]) => ({ name, value })),
            },
          ],
        },
      },
    },
  };
}

export interface ExtractedDeploymentState {
  config: ServiceConfig;
  readyReplicas: number;
  lastPromotedFrom: Environment | null;
}

/**
 * The inverse mapping. Deliberately defensive about missing fields --
 * a real cluster can return a Deployment where `status.readyReplicas` is
 * undefined (nothing's ready yet) or a container array that doesn't have
 * our expected container name, and this shouldn't throw when that happens.
 */
export function fromK8sDeployment(deployment: V1Deployment): ExtractedDeploymentState {
  const container = deployment.spec?.template?.spec?.containers?.find((c) => c.name === CONTAINER_NAME);
  const env: Record<string, string> = {};
  for (const e of container?.env ?? []) {
    if (e.name && e.value !== undefined) env[e.name] = e.value;
  }

  const promotedFrom = deployment.metadata?.annotations?.[PROMOTED_FROM_ANNOTATION];

  return {
    config: {
      image: container?.image ?? "",
      replicas: deployment.spec?.replicas ?? 0,
      cpuRequest: container?.resources?.requests?.["cpu"] ?? "",
      memoryRequest: container?.resources?.requests?.["memory"] ?? "",
      env,
    },
    readyReplicas: deployment.status?.readyReplicas ?? 0,
    lastPromotedFrom: (promotedFrom as Environment | undefined) ?? null,
  };
}
