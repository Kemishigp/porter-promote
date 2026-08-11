import styled from "styled-components";

const Tabs = styled.div`
  display: flex;
  gap: 8px;
  margin-bottom: 24px;
`;

const Tab = styled.button<{ $active: boolean }>`
  background: ${({ $active, theme }) => ($active ? theme.color.accent : theme.color.panel)};
  color: ${({ $active, theme }) => ($active ? "#0b0d12" : theme.color.text)};
  border: 1px solid ${({ $active, theme }) => ($active ? theme.color.accent : theme.color.panelBorder)};
  border-radius: 999px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
`;

interface Props {
  services: string[];
  selected: string | null;
  onSelect: (service: string) => void;
}

export function ServiceSelector({ services, selected, onSelect }: Props) {
  return (
    <Tabs>
      {services.map((service) => (
        <Tab key={service} $active={service === selected} onClick={() => onSelect(service)}>
          {service}
        </Tab>
      ))}
    </Tabs>
  );
}
