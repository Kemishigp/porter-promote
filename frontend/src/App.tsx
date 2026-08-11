import { useEffect, useState } from "react";
import styled from "styled-components";
import { listServices } from "./api/client";
import { ServiceSelector } from "./components/ServiceSelector";
import { PipelineBoard } from "./components/PipelineBoard";

const Page = styled.div`
  max-width: 960px;
  margin: 0 auto;
  padding: 40px 24px;
`;

const Title = styled.h1`
  font-size: 20px;
  margin: 0 0 4px;
`;

const Subtitle = styled.p`
  color: ${({ theme }) => theme.color.textMuted};
  font-size: 13px;
  margin: 0 0 28px;
`;

export default function App() {
  const [services, setServices] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    listServices()
      .then(({ services }) => {
        setServices(services);
        setSelected((current) => current ?? services[0] ?? null);
      })
      .catch(() => setServices([]));
  }, []);

  return (
    <Page>
      <Title>-promote</Title>
      <Subtitle>dev → staging → prod, gated by guardrails, backed by the real Kubernetes API</Subtitle>

      <ServiceSelector services={services} selected={selected} onSelect={setSelected} />

      {selected && <PipelineBoard serviceName={selected} />}
    </Page>
  );
}
