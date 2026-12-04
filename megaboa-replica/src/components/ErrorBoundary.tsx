import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Top-level error boundary: a crashed route (or provider) renders an error
 * card with retry/reload instead of a blank page. Route-level render errors
 * bubble here because no route defines its own `errorElement`.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("UI crashed:", error, info.componentStack ?? "");
  }

  private reset = (): void => this.setState({ error: null });

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
        <div className="card" role="alert" style={{ maxWidth: 460, width: "100%" }}>
          <h1 className="card__title" style={{ marginTop: 0 }}>
            Something went wrong
          </h1>
          <p className="small muted" style={{ marginTop: 0 }}>
            The page hit an unexpected error. Your data is safe — try again, or reload if it
            keeps happening.
          </p>
          <p
            className="small"
            style={{
              margin: "0.5rem 0 0",
              padding: "0.5rem 0.6rem",
              background: "rgba(0,0,0,0.05)",
              borderRadius: 8,
              overflowWrap: "anywhere",
            }}
          >
            {error.message || "Unknown error"}
          </p>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className="btn btn--brand" onClick={this.reset}>
              Try again
            </button>
            <button className="btn btn--ghost" onClick={() => window.location.reload()}>
              Reload page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
