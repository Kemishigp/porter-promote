import { canPromote, namespaceFor, validatePromotion } from "../domain/promotion.js";
import { Environment, ENVIRONMENT_CHAIN, EnvironmentState, ServiceConfig, ServicePipeline } from "../domain/types.js";
import { KubernetesClient } from "../k8s/client.js";

export interface PromoteRequest {
  serviceName: string;
  from: Environment;
  to: Environment;
}

export type PromoteResult =
  | { ok: true; state: EnvironmentState }
  | { ok: false; errors: string[] };

/**
 * Orchestrates the domain rules (promotion.ts) against a KubernetesClient.
 * This is the layer the Express routes call -- it never touches
 * @kubernetes/client-node directly, only the KubernetesClient interface,
 * so it works identically against a real cluster or the in-memory client.
 */
export class PromotionService {
  constructor(private k8s: KubernetesClient) {}

  async getPipeline(serviceName: string): Promise<ServicePipeline> {
    const environments = await Promise.all(
      ENVIRONMENT_CHAIN.map((environment) => this.getEnvironmentState(serviceName, environment))
    );
    return { serviceName, environments };
  }

  async getEnvironmentState(serviceName: string, environment: Environment): Promise<EnvironmentState> {
    const namespace = namespaceFor(serviceName, environment);
    const snapshot = await this.k8s.getDeployment(namespace, serviceName);
    return {
      environment,
      namespace,
      config: snapshot?.config ?? null,
      readyReplicas: snapshot?.readyReplicas ?? 0,
      updatedAt: snapshot?.updatedAt ?? null,
      lastPromotedFrom: snapshot?.lastPromotedFrom ?? null,
    };
  }

  /** Deploys a config directly to an environment (e.g. the first deploy to `dev`) -- not a promotion, so it carries no `lastPromotedFrom`. */
  async deploy(serviceName: string, environment: Environment, config: ServiceConfig): Promise<PromoteResult> {
    const validation = validatePromotion(config, environment);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }
    const namespace = namespaceFor(serviceName, environment);
    const snapshot = await this.k8s.applyDeployment(namespace, serviceName, config);
    return {
      ok: true,
      state: {
        environment,
        namespace,
        config: snapshot.config,
        readyReplicas: snapshot.readyReplicas,
        updatedAt: snapshot.updatedAt,
        lastPromotedFrom: snapshot.lastPromotedFrom,
      },
    };
  }

  async promote({ serviceName, from, to }: PromoteRequest): Promise<PromoteResult> {
    if (!canPromote(from, to)) {
      return { ok: false, errors: [`Cannot promote directly from "${from}" to "${to}" -- promotions only move one stage forward.`] };
    }

    const fromNamespace = namespaceFor(serviceName, from);
    const source = await this.k8s.getDeployment(fromNamespace, serviceName);
    if (!source) {
      return { ok: false, errors: [`"${serviceName}" has no deployed config in "${from}" to promote from.`] };
    }

    const validation = validatePromotion(source.config, to);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }

    const toNamespace = namespaceFor(serviceName, to);
    const applied = await this.k8s.applyDeployment(toNamespace, serviceName, source.config, from);

    return {
      ok: true,
      state: {
        environment: to,
        namespace: toNamespace,
        config: applied.config,
        readyReplicas: applied.readyReplicas,
        updatedAt: applied.updatedAt,
        lastPromotedFrom: applied.lastPromotedFrom,
      },
    };
  }
}
