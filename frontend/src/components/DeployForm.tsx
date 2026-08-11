import { FormEvent, useState } from "react";
import styled from "styled-components";
import { ServiceConfig } from "../types";

const Form = styled.form`
  background: ${({ theme }) => theme.color.panel};
  border: 1px solid ${({ theme }) => theme.color.panelBorder};
  border-radius: ${({ theme }) => theme.radius};
  padding: 16px;
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const Field = styled.label`
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: ${({ theme }) => theme.color.textMuted};
`;

const inputStyle = `
  background: #0b0d12;
  border: 1px solid #232838;
  border-radius: 6px;
  padding: 8px 10px;
  color: inherit;
  font-size: 13px;
`;

const Input = styled.input`
  ${inputStyle}
`;

const TextArea = styled.textarea`
  ${inputStyle}
  font-family: monospace;
  resize: vertical;
  min-height: 60px;
`;

const Row = styled.div`
  display: flex;
  gap: 10px;

  & > label {
    flex: 1;
  }
`;

const SubmitRow = styled.div`
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 4px;
`;

const Button = styled.button`
  background: ${({ theme }) => theme.color.accent};
  color: #0b0d12;
  border: none;
  border-radius: 6px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const CancelButton = styled.button`
  background: transparent;
  color: ${({ theme }) => theme.color.textMuted};
  border: 1px solid ${({ theme }) => theme.color.panelBorder};
  border-radius: 6px;
  padding: 8px 16px;
  font-size: 13px;
  cursor: pointer;
`;

function parseEnvLines(text: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return env;
}

interface Props {
  onSubmit: (config: ServiceConfig) => void;
  onCancel: () => void;
  submitting: boolean;
}

export function DeployForm({ onSubmit, onCancel, submitting }: Props) {
  const [image, setImage] = useState("");
  const [replicas, setReplicas] = useState("1");
  const [cpuRequest, setCpuRequest] = useState("250m");
  const [memoryRequest, setMemoryRequest] = useState("256Mi");
  const [envText, setEnvText] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit({
      image,
      replicas: Number(replicas) || 0,
      cpuRequest,
      memoryRequest,
      env: parseEnvLines(envText),
    });
  }

  return (
    <Form onSubmit={handleSubmit}>
      <Field>
        Image
        <Input
          value={image}
          onChange={(e) => setImage(e.target.value)}
          placeholder="myapp:sha-abc123"
          required
        />
      </Field>
      <Row>
        <Field>
          Replicas
          <Input
            type="number"
            min={1}
            value={replicas}
            onChange={(e) => setReplicas(e.target.value)}
          />
        </Field>
        <Field>
          CPU request
          <Input value={cpuRequest} onChange={(e) => setCpuRequest(e.target.value)} placeholder="250m" />
        </Field>
        <Field>
          Memory request
          <Input
            value={memoryRequest}
            onChange={(e) => setMemoryRequest(e.target.value)}
            placeholder="256Mi"
          />
        </Field>
      </Row>
      <Field>
        Environment variables (one KEY=VALUE per line)
        <TextArea value={envText} onChange={(e) => setEnvText(e.target.value)} placeholder="NODE_ENV=production" />
      </Field>
      <SubmitRow>
        <CancelButton type="button" onClick={onCancel}>
          Cancel
        </CancelButton>
        <Button type="submit" disabled={submitting || !image}>
          {submitting ? "Deploying…" : "Deploy"}
        </Button>
      </SubmitRow>
    </Form>
  );
}
