import { Component, type ReactNode } from "react";

/** Une erreur d'affichage laisse une issue, jamais un écran blanc. */
export class Fallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    console.error(error);
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="shell">
        <section className="empty">
          <h1>L'affichage a planté</h1>
          <p>Ta bibliothèque et ta progression sont intactes.</p>
          <button
            className="btn primary"
            onClick={() => {
              location.hash = "#/";
              location.reload();
            }}
          >
            Recharger
          </button>
        </section>
      </div>
    );
  }
}
