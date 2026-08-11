import styled from "styled-components";

const Banner = styled.div`
  background: ${({ theme }) => theme.color.dangerBg};
  border: 1px solid ${({ theme }) => theme.color.danger};
  color: ${({ theme }) => theme.color.danger};
  border-radius: ${({ theme }) => theme.radius};
  padding: 12px 16px;
  margin-bottom: 16px;
  font-size: 13px;
`;

const Title = styled.div`
  font-weight: 600;
  margin-bottom: 4px;
`;

const List = styled.ul`
  margin: 4px 0 0;
  padding-left: 18px;
`;

interface Props {
  title: string;
  errors: string[];
  onDismiss: () => void;
}

export function ErrorBanner({ title, errors, onDismiss }: Props) {
  return (
    <Banner role="alert">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <Title>{title}</Title>
        <button
          onClick={onDismiss}
          style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: 14 }}
          aria-label="Dismiss"
        >
          ×
        </button>
      </div>
      {errors.length > 0 && (
        <List>
          {errors.map((err) => (
            <li key={err}>{err}</li>
          ))}
        </List>
      )}
    </Banner>
  );
}
