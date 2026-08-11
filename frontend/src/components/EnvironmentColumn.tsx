import { ReactNode } from "react";
import styled from "styled-components";
import { EnvironmentState } from "../types";

const Column = styled.div`
  background: ${({ theme }) => theme.color.panel};
  border: 1px solid ${({ theme }) => theme.color.panelBorder};
  border-radius: ${({ theme }) => theme.radius};
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 220px;
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const EnvBadge = styled.span<{ $env: EnvironmentState["environment"] }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;

  &::before {
    content: "";
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: ${({ theme, $env }) => theme.env[$env]};
  }
`;

const Namespace = styled.span`
  font-size: 11px;
  color: ${({ theme }) => theme.color.textMuted};
  font-family: monospace;
`;

const Empty = styled.div`
  color: ${({ theme }) => theme.color.textMuted};
  font-size: 13px;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
`;

const Field = styled.div`
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  gap: 12px;
`;

const FieldLabel = styled.span`
  color: ${({ theme }) => theme.color.textMuted};
`;

const FieldValue = styled.span`
  font-family: monospace;
  text-align: right;
  word-break: break-all;
`;

const ReadyBadge = styled.span<{ $ready: boolean }>`
  color: ${({ theme, $ready }) => ($ready ? theme.color.success : theme.color.warn)};
`;

const Provenance = styled.div`
  font-size: 11px;
  color: ${({ theme }) => theme.color.textMuted};
  border-top: 1px solid ${({ theme }) => theme.color.panelBorder};
  padding-top: 8px;
`;

const Actions = styled.div`
  margin-top: auto;
`;

const ActionButton = styled.button`
  width: 100%;
  background: ${({ theme }) => theme.color.accent};
  color: #0b0d12;
  border: none;
  border-radius: 6px;
  padding: 9px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;

interface Props {
  state: EnvironmentState;
  actionLabel: string;
  actionDisabled: boolean;
  actionTitle?: string;
  onAction: () => void;
  children?: ReactNode;
}

export function EnvironmentColumn({ state, actionLabel, actionDisabled, actionTitle, onAction, children }: Props) {
  return (
    <Column>
      <Header>
        <EnvBadge $env={state.environment}>{state.environment}</EnvBadge>
        <Namespace>{state.namespace}</Namespace>
      </Header>

      {!state.config ? (
        <Empty>Nothing deployed yet</Empty>
      ) : (
        <>
          <Field>
            <FieldLabel>Image</FieldLabel>
            <FieldValue>{state.config.image}</FieldValue>
          </Field>
          <Field>
            <FieldLabel>Replicas</FieldLabel>
            <FieldValue>
              <ReadyBadge $ready={state.readyReplicas === state.config.replicas}>
                {state.readyReplicas} / {state.config.replicas} ready
              </ReadyBadge>
            </FieldValue>
          </Field>
          <Field>
            <FieldLabel>CPU / Memory</FieldLabel>
            <FieldValue>
              {state.config.cpuRequest || "—"} / {state.config.memoryRequest || "—"}
            </FieldValue>
          </Field>
          <Field>
            <FieldLabel>Env vars</FieldLabel>
            <FieldValue>{Object.keys(state.config.env).length}</FieldValue>
          </Field>
          <Provenance>
            {state.lastPromotedFrom ? `Promoted from ${state.lastPromotedFrom}` : "Deployed directly"}
            {state.updatedAt ? ` · ${new Date(state.updatedAt).toLocaleString()}` : ""}
          </Provenance>
        </>
      )}

      {children}

      <Actions>
        <ActionButton onClick={onAction} disabled={actionDisabled} title={actionTitle}>
          {actionLabel}
        </ActionButton>
      </Actions>
    </Column>
  );
}
