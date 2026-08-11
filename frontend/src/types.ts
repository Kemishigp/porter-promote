// Mirrors backend/src/domain/types.ts. Kept in sync by hand since the two
// packages aren't in a shared workspace -- see the README for why.

export type Environment = "dev" | "staging" | "prod";

export const ENVIRONMENT_CHAIN: Environment[] = ["dev", "staging", "prod"];

export interface ServiceConfig {
  image: string;
  replicas: number;
  cpuRequest: string;
  memoryRequest: string;
  env: Record<string, string>;
}

export interface EnvironmentState {
  environment: Environment;
  namespace: string;
  config: ServiceConfig | null;
  readyReplicas: number;
  updatedAt: string | null;
  lastPromotedFrom: Environment | null;
}

export interface ServicePipeline {
  serviceName: string;
  environments: EnvironmentState[];
}

export interface ApiErrorBody {
  error: string;
  errors?: string[];
}
