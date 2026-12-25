import { useState } from "react";
import { Modal } from "./Modal";
import { eulReul } from "../lib/josa";
import { duplicateSpecies } from "../lib/dexOrder";
import type { Party } from "../types/party";
import "./PresetListModal.css";

interface PartyPresetsModalProps {
  presets: Party[];
  onClose: () => void;
  onLoad: (preset: Party) => void;
  /** 불러오기만 노출한다(배틀타워 셋업 §3-2). 저장/이름변경/삭제 UI를 숨기고 콜백도 안 받는다. */
  loadOnly?: boolean;
  /** loadOnly면 불러오기 확인 문구에 붙일 대상 설명(예: "이 진영 빌드"). 기본 "현재 편성 중인 파티". */
  loadTargetLabel?: string;
  /** false를 돌려주면 저장하지 않은 것 — 입력한 이름을 지우지 않는다 */
  onSaveCurrent?: (name: string) => boolean | void;
  onRename?: (id: string, name: string) => void;
  onDelete?: (id: string) => void;
}

export function PartyPresetsModal({
  presets,
  onClose,
  onLoad,
  loadOnly = false,
  loadTargetLabel = "현재 편성 중인 파티",
  onSaveCurrent,
  onRename,
  onDelete,
}: PartyPresetsModalProps) {
  const [newName, setNewName] = useState("");
  const [query, setQuery] = useState("");

  function handleSaveCurrent() {
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (onSaveCurrent?.(trimmed) === false) return;
    setNewName("");
  }

  function handleLoad(preset: Party) {
    // 종 중복 제한이 생기기 전·좁았을 때 저장한 파티에는 같은 종(도감 번호)이 겹칠 수 있다 — 불러오지 않는다. 저장본은 그대로 둔다.
    const dup = duplicateSpecies(preset.slots);
    if (dup.length) {
      window.alert(`"${preset.name}"${eulReul(preset.name)} 불러올 수 없습니다. 같은 종은 한 마리만 넣을 수 있는데 ${dup.join("·")}이(가) 겹칩니다.`);
      return;
    }
    if (window.confirm(`"${preset.name}"${eulReul(preset.name)} 불러올까요? ${loadTargetLabel}는 덮어써집니다.`)) {
      onLoad(preset);
      onClose();
    }
  }

  function handleRename(preset: Party) {
    const next = window.prompt("새 이름을 입력하세요.", preset.name);
    if (next === null) return;
    onRename?.(preset.id, next);
  }

  function handleDelete(preset: Party) {
    if (window.confirm(`"${preset.name}"${eulReul(preset.name)} 삭제할까요?`)) {
      onDelete?.(preset.id);
    }
  }

  const q = query.trim().toLowerCase();
  const sorted = [...presets]
    .sort((a, b) => b.savedAt - a.savedAt)
    .filter((preset) => !q || preset.name.toLowerCase().includes(q));

  return (
    <Modal title="저장된 파티" onClose={onClose}>
      {!loadOnly && (
        <div className="preset-save-row">
          <input
            type="text"
            className="preset-save-input"
            aria-label="현재 파티를 이 이름으로 저장" placeholder="현재 파티를 이 이름으로 저장"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSaveCurrent();
            }}
            autoFocus
          />
          <button
            type="button"
            className="preset-save-button"
            onClick={handleSaveCurrent}
            disabled={!newName.trim()}
          >
            저장
          </button>
        </div>
      )}

      <ul className="preset-list">
        {sorted.map((preset) => {
          const filledCount = preset.slots.filter((s) => s !== null).length;
          return (
            <li key={preset.id} className="preset-item">
              <div className="preset-item-info">
                <span className="preset-item-name">{preset.name}</span>
                <span className="preset-item-meta">
                  {filledCount} / 6마리 · {new Date(preset.savedAt).toLocaleDateString()}
                </span>
              </div>
              <div className="preset-item-actions tap-targets">
                <button type="button" onClick={() => handleLoad(preset)}>
                  불러오기
                </button>
                {!loadOnly && (
                  <>
                    <button type="button" onClick={() => handleRename(preset)}>
                      이름변경
                    </button>
                    <button type="button" className="is-danger" onClick={() => handleDelete(preset)}>
                      삭제
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
        {sorted.length === 0 && (
          <li className="preset-list-empty">
            {q ? "검색 결과가 없습니다." : "저장된 파티가 없습니다."}
          </li>
        )}
      </ul>

      <input
        type="text"
        className="preset-search-input"
        aria-label="파티 이름으로 검색" placeholder="파티 이름으로 검색"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
    </Modal>
  );
}
