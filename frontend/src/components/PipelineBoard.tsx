import { useCallback, useEffect, useState } from "react";
import styled from "styled-components";
import { deploy, getPipeline, promote, ApiError } from "../api/client";
import { Environment, ENVIRONMENT_CHAIN, ServiceConfig, ServicePipeline } from "../types";
import { EnvironmentColumn } from "./EnvironmentColumn";
import { DeployForm } from "./DeployForm";
import { ErrorBanner } from "./ErrorBanner";

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
`;

const Status = styled.div`
  color: ${({ theme }) => theme.color.textMuted};
  font-size: 13px;
`;

interface Props {
  serviceName: string;
}

export function PipelineBoard({ serviceName }: Props) {
  const [pipeline, setPipeline] = useState<ServicePipeline | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; errors: string[] } | null>(null);
  const [busyEnv, setBusyEnv] = useState<Environment | null>(null);
  const [deployFormOpen, setDeployFormOpen] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const { pipeline: fetched } = await getPipeline(serviceName);
      setPipeline(fetched);
    } catch (err) {
      setError({
        title: err instanceof ApiError ? err.message : "Failed to load pipeline",
        errors: err instanceof ApiError ? err.errors : [],
      });
    } finally {
      setLoading(false);
    }
  }, [serviceName]);

  useEffect(() => {
    setPipeline(null);
    setDeployFormOpen(false);
    setError(null);
    refresh();
  }, [refresh]);

  async function handleDeploy(config: ServiceConfig) {
    setBusyEnv("dev");
    setError(null);
    try {
      await deploy(serviceName, "dev", config);
      setDeployFormOpen(false);
      await refresh();
    } catch (err) {
      setError({
        title: err instanceof ApiError ? err.message : "Deploy failed",
        errors: err instanceof ApiError ? err.errors : [],
      });
    } finally {
      setBusyEnv(null);
    }
  }

  async function handlePromote(from: Environment, to: Environment) {
    setBusyEnv(to);
    setError(null);
    try {
      await promote(serviceName, from, to);
      await refresh();
    } catch (err) {
      setError({
        title: err instanceof ApiError ? err.message : "Promotion failed",
        errors: err instanceof ApiError ? err.errors : [],
      });
    } finally {
      setBusyEnv(null);
    }
  }

  if (loading && !pipeline) {
    return <Status>Loading {serviceName}…</Status>;
  }

  if (!pipeline) {
    return null;
  }

  return (
    <div>
      {error && (
        <ErrorBanner title={error.title} errors={error.errors} onDismiss={() => setError(null)} />
      )}

      <Grid>
        {pipeline.environments.map((state, index) => {
          const isDev = state.environment === "dev";
          const previous = index > 0 ? pipeline.environments[index - 1] : null;

          if (isDev) {
            return (
              <EnvironmentColumn
                key={state.environment}
                state={state}
                actionLabel={deployFormOpen ? "Deploying below" : state.config ? "Redeploy" : "Deploy"}
                actionDisabled={deployFormOpen || busyEnv === "dev"}
                onAction={() => setDeployFormOpen(true)}
              >
                {deployFormOpen && (
                  <DeployForm
                    submitting={busyEnv === "dev"}
                    onSubmit={handleDeploy}
                    onCancel={() => setDeployFormOpen(false)}
                  />
                )}
              </EnvironmentColumn>
            );
          }

          const sourceHasConfig = Boolean(previous?.config);
          const chainIndex = ENVIRONMENT_CHAIN.indexOf(state.environment);
          const fromEnv = ENVIRONMENT_CHAIN[chainIndex - 1];

          return (
            <EnvironmentColumn
              key={state.environment}
              state={state}
              actionLabel={busyEnv === state.environment ? "Promoting…" : `Promote from ${fromEnv}`}
              actionDisabled={!sourceHasConfig || busyEnv !== null}
              actionTitle={sourceHasConfig ? undefined : `Deploy ${fromEnv} first`}
              onAction={() => handlePromote(fromEnv, state.environment)}
            />
          );
        })}
      </Grid>
    </div>
  );
}
