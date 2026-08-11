import { ApiErrorBody, Environment, ServiceConfig, ServicePipeline } from "../types";

const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4200";

export class ApiError extends Error {
  errors: string[];
  constructor(message: string, errors: string[] = []) {
    super(message);
    this.errors = errors;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({ error: res.statusText }))) as ApiErrorBody;
    throw new ApiError(body.error, body.errors ?? []);
  }

  return res.json() as Promise<T>;
}

export function listServices(): Promise<{ services: string[] }> {
  return request("/api/services");
}

export function getPipeline(serviceName: string): Promise<{ pipeline: ServicePipeline }> {
  return request(`/api/services/${encodeURIComponent(serviceName)}/pipeline`);
}

export function deploy(
  serviceName: string,
  environment: Environment,
  config: ServiceConfig
): Promise<{ state: ServicePipeline["environments"][number] }> {
  return request(
    `/api/services/${encodeURIComponent(serviceName)}/environments/${environment}/deploy`,
    { method: "POST", body: JSON.stringify(config) }
  );
}

export function promote(
  serviceName: string,
  from: Environment,
  to: Environment
): Promise<{ state: ServicePipeline["environments"][number] }> {
  return request(`/api/services/${encodeURIComponent(serviceName)}/promote`, {
    method: "POST",
    body: JSON.stringify({ from, to }),
  });
}
