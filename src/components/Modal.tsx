import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import "./Modal.css";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * 공용 모달. 8.4 A1: 브라우저의 `<dialog>.showModal()` — Esc, Tab 가두기, 배경 비활성(inert)을 브라우저가 한다.
 * 열림/닫힘의 기준은 React다(닫히면 언마운트한다).
 */
export function Modal({ title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // 여는 요소 — 자식의 autoFocus가 초점을 옮기기 전인 렌더 시점에 기억한다
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const autoFocused = useRef<HTMLElement | null>(null);
  const closing = useRef(false);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    closing.current = false;
    // showModal()이 첫 버튼(✕)으로 초점을 옮긴다 — 자식 autoFocus가 먼저 준 초점을 되돌린다
    const active = document.activeElement as HTMLElement | null;
    if (dialog.contains(active)) autoFocused.current = active;
    dialog.showModal();
    autoFocused.current?.focus();
    return () => {
      closing.current = true;
      dialog.close(); // 먼저 닫아 배경의 inert를 풀고
      opener?.focus(); // 그다음 돌려준다
    };
  }, [opener]);

  return (
    <dialog
      ref={ref}
      className="modal-overlay"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      // 사용자 조작 없이 누른 Esc는 cancel 없이 바로 닫힐 수 있다 — 그때도 React 상태를 맞춘다
      onClose={(e) => {
        if (e.target === e.currentTarget && !closing.current && !e.currentTarget.open) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="modal-close tap-target" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </dialog>
  );
}
