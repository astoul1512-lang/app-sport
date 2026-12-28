import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";

export function Dialog(props: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-label={props.title}
      onClose={props.onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
    >
      <div className="dialog-body">
        <header>
          <h2>{props.title}</h2>
          <button className="icon-btn" aria-label="Fermer" onClick={() => ref.current?.close()}>
            <Icon name="close" />
          </button>
        </header>
        {props.children}
      </div>
    </dialog>
  );
}
