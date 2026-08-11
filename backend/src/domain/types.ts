/**
 * Domain model for promoting a service's configuration across environments
 * -- the thing  actually lists as a sample project ("a deployment
 * pipeline builder that lets users seamlessly promote services across
 * multiple clusters and environments").
 *
 * A ServiceConfig maps directly onto the handful of fields a Kubernetes
 * Deployment actually needs to run a service: a container image, how many
 * replicas, resource requests, and environment variables. Kept
 * deliberately small -- a real -scale platform would have far more
 * (probes, volumes, ingress, secrets...), but this is the slice that
 * makes "promote dev's config to staging" a meaningful, checkable action.
 */

export type Environment = "dev" | "staging" | "prod";

export const ENVIRONMENT_CHAIN: Environment[] = ["dev", "staging", "prod"];

export interface ServiceConfig {
  image: string;
  replicas: number;
  cpuRequest: string; // Kubernetes resource quantity, e.g. "250m"
  memoryRequest: string; // e.g. "256Mi"
  env: Record<string, string>;
}

export interface EnvironmentState {
  environment: Environment;
  namespace: string;
  /** null if nothing has ever been deployed to this environment yet. */
  config: ServiceConfig | null;
  readyReplicas: number;
  updatedAt: string | null;
  lastPromotedFrom: Environment | null;
}

export interface ServicePipeline {
  serviceName: string;
  environments: EnvironmentState[];
}

export interface PromotionValidationResult {
  valid: boolean;
  errors: string[];
}

export interface PromotionResult {
  serviceName: string;
  from: Environment;
  to: Environment;
  state: EnvironmentState;
}
