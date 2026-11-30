import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Delete,
  Eraser,
  HelpCircle,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { CROSSWORD_PUZZLES } from "../data/zakovatData";
import type { CrosswordClue } from "../types/game";

interface CrosswordGameProps {
  onSelectSpeakText: (text: string, label: string, autoTrigger?: boolean) => void;
  onScoreEarned: (points: number) => void;
}

interface CellMeta {
  row: number;
  col: number;
  letter: string;
  number?: number;
  clueRefs: Array<{ number: number; direction: "across" | "down" }>;
}

const UZ_KEYS_ROW_1 = ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"];
const UZ_KEYS_ROW_2 = ["A", "S", "D", "F", "G", "H", "J", "K", "L"];
const UZ_KEYS_ROW_3 = ["Z", "X", "C", "V", "B", "N", "M"];

export const CrosswordGame: React.FC<CrosswordGameProps> = ({
  onSelectSpeakText,
  onScoreEarned,
}) => {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const puzzle = CROSSWORD_PUZZLES[puzzleIdx];

  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number }>({
    row: puzzle.clues[0].row,
    col: puzzle.clues[0].col,
  });
  const [direction, setDirection] = useState<"across" | "down">("across");
  const [checkedStatus, setCheckedStatus] = useState<
    Record<string, "correct" | "wrong">
  >({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [solvedPuzzles, setSolvedPuzzles] = useState<Record<string, boolean>>({});

  // Build lookup map of active cells
  const gridMap = useMemo(() => {
    const map = new Map<string, CellMeta>();
    for (const clue of puzzle.clues) {
      for (let i = 0; i < clue.answer.length; i++) {
        const r = clue.direction === "across" ? clue.row : clue.row + i;
        const c = clue.direction === "across" ? clue.col + i : clue.col;
        const key = `${r}-${c}`;
        const existing = map.get(key);
        const char = clue.answer[i].toUpperCase();
        if (existing) {
          existing.clueRefs.push({
            number: clue.number,
            direction: clue.direction,
          });
          if (i === 0 && !existing.number) {
            existing.number = clue.number;
          }
        } else {
          map.set(key, {
            row: r,
            col: c,
            letter: char,
            number: i === 0 ? clue.number : undefined,
            clueRefs: [{ number: clue.number, direction: clue.direction }],
          });
        }
      }
    }
    return map;
  }, [puzzle]);

  // Reset state when puzzle changes
  useEffect(() => {
    setInputs({});
    setCheckedStatus({});
    setStatusMessage(null);
    const first = puzzle.clues[0];
    setSelectedCell({ row: first.row, col: first.col });
    setDirection(first.direction);
    onSelectSpeakText(
      `${first.number}-savol (${first.direction === "across" ? "Gorizontal" : "Vertikal"}): ${first.clue}`,
      `Krosvord · ${puzzle.title}`,
      false
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzleIdx]);

  // Active clue based on selectedCell + direction
  const activeClue: CrosswordClue | undefined = useMemo(() => {
    const cell = gridMap.get(`${selectedCell.row}-${selectedCell.col}`);
    if (!cell) return puzzle.clues[0];
    const matchDir = cell.clueRefs.find((r) => r.direction === direction);
    const targetRef = matchDir || cell.clueRefs[0];
    return puzzle.clues.find(
      (c) =>
        c.number === targetRef.number && c.direction === targetRef.direction
    );
  }, [gridMap, selectedCell, direction, puzzle.clues]);

  // Highlighted cells belonging to activeClue
  const activeWordKeys = useMemo(() => {
    const set = new Set<string>();
    if (!activeClue) return set;
    for (let i = 0; i < activeClue.answer.length; i++) {
      const r =
        activeClue.direction === "across"
          ? activeClue.row
          : activeClue.row + i;
      const c =
        activeClue.direction === "across"
          ? activeClue.col + i
          : activeClue.col;
      set.add(`${r}-${c}`);
    }
    return set;
  }, [activeClue]);

  const handleCellClick = (row: number, col: number) => {
    const key = `${row}-${col}`;
    const meta = gridMap.get(key);
    if (!meta) return;

    let nextDir = direction;
    if (selectedCell.row === row && selectedCell.col === col) {
      if (meta.clueRefs.length > 1) {
        nextDir = direction === "across" ? "down" : "across";
        setDirection(nextDir);
      }
    } else {
      const hasCurrentDir = meta.clueRefs.some((r) => r.direction === direction);
      if (!hasCurrentDir) {
        nextDir = meta.clueRefs[0].direction;
        setDirection(nextDir);
      }
      setSelectedCell({ row, col });
    }

    const ref =
      meta.clueRefs.find((r) => r.direction === nextDir) || meta.clueRefs[0];
    const clue = puzzle.clues.find(
      (c) => c.number === ref.number && c.direction === ref.direction
    );
    if (clue) {
      onSelectSpeakText(
        `${clue.number}-savol (${clue.direction === "across" ? "Gorizontal" : "Vertikal"}): ${clue.clue}`,
        `Krosvord · ${puzzle.title}`,
        false
      );
    }
  };

  const selectClueFromList = (clue: CrosswordClue) => {
    setSelectedCell({ row: clue.row, col: clue.col });
    setDirection(clue.direction);
    onSelectSpeakText(
      `${clue.number}-savol (${clue.direction === "across" ? "Gorizontal" : "Vertikal"}): ${clue.clue}`,
      `Krosvord · ${puzzle.title}`,
      false
    );
  };

  const moveFocusStep = (step: 1 | -1, curRow: number, curCol: number) => {
    const nextR = direction === "down" ? curRow + step : curRow;
    const nextC = direction === "across" ? curCol + step : curCol;
    if (gridMap.has(`${nextR}-${nextC}`)) {
      setSelectedCell({ row: nextR, col: nextC });
    }
  };

  const typeLetter = (char: string) => {
    const upper = char.toUpperCase();
    if (!/^[A-Z]$/.test(upper)) return;
    const key = `${selectedCell.row}-${selectedCell.col}`;
    if (!gridMap.has(key)) return;

    setInputs((prev) => ({ ...prev, [key]: upper }));
    setCheckedStatus((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setStatusMessage(null);
    moveFocusStep(1, selectedCell.row, selectedCell.col);
  };

  const handleBackspace = () => {
    const key = `${selectedCell.row}-${selectedCell.col}`;
    if (!gridMap.has(key)) return;
    setCheckedStatus((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setStatusMessage(null);

    if (inputs[key]) {
      setInputs((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    } else {
      const prevR =
        direction === "down" ? selectedCell.row - 1 : selectedCell.row;
      const prevC =
        direction === "across" ? selectedCell.col - 1 : selectedCell.col;
      const prevKey = `${prevR}-${prevC}`;
      if (gridMap.has(prevKey)) {
        setSelectedCell({ row: prevR, col: prevC });
        setInputs((prev) => {
          const copy = { ...prev };
          delete copy[prevKey];
          return copy;
        });
      }
    }
  };

  // Global keyboard handler when crossword is active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (gridMap.has(`${selectedCell.row}-${selectedCell.col + 1}`)) {
          setSelectedCell({ row: selectedCell.row, col: selectedCell.col + 1 });
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (gridMap.has(`${selectedCell.row}-${selectedCell.col - 1}`)) {
          setSelectedCell({ row: selectedCell.row, col: selectedCell.col - 1 });
        }
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (gridMap.has(`${selectedCell.row + 1}-${selectedCell.col}`)) {
          setSelectedCell({ row: selectedCell.row + 1, col: selectedCell.col });
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (gridMap.has(`${selectedCell.row - 1}-${selectedCell.col}`)) {
          setSelectedCell({ row: selectedCell.row - 1, col: selectedCell.col });
        }
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        typeLetter(e.key);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleCheckAll = () => {
    const nextStatus: Record<string, "correct" | "wrong"> = {};
    let totalCells = 0;
    let correctCells = 0;
    let filledCells = 0;

    gridMap.forEach((meta, key) => {
      totalCells += 1;
      const userChar = (inputs[key] || "").trim().toUpperCase();
      if (userChar) {
        filledCells += 1;
        if (userChar === meta.letter) {
          nextStatus[key] = "correct";
          correctCells += 1;
        } else {
          nextStatus[key] = "wrong";
        }
      }
    });

    setCheckedStatus(nextStatus);

    if (correctCells === totalCells) {
      setStatusMessage(
        `Tabriklaymiz! Barcha ${totalCells} ta katak to'g'ri to'ldirildi!`
      );
      if (!solvedPuzzles[puzzle.id]) {
        setSolvedPuzzles((prev) => ({ ...prev, [puzzle.id]: true }));
        onScoreEarned(250);
      }
    } else if (filledCells === 0) {
      setStatusMessage("Avval kataklarga harflarni kiriting.");
    } else {
      setStatusMessage(
        `${totalCells} ta katakdan ${correctCells} tasi to'g'ri. Qolganlarini davom ettiring.`
      );
    }
  };

  const handleRevealCell = () => {
    const key = `${selectedCell.row}-${selectedCell.col}`;
    const meta = gridMap.get(key);
    if (!meta) return;
    setInputs((prev) => ({ ...prev, [key]: meta.letter }));
    setCheckedStatus((prev) => ({ ...prev, [key]: "correct" }));
    moveFocusStep(1, selectedCell.row, selectedCell.col);
  };

  const handleReset = () => {
    setInputs({});
    setCheckedStatus({});
    setStatusMessage(null);
  };

  const acrossClues = puzzle.clues.filter((c) => c.direction === "across");
  const downClues = puzzle.clues.filter((c) => c.direction === "down");

  return (
    <div className="space-y-6">
      {/* Puzzle switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Interaktiv krosvord · {CROSSWORD_PUZZLES.length} ta mavzu
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            {puzzle.title}
          </h2>
          <p className="text-sm text-slate-600">{puzzle.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-stone-200/70 p-1">
          {CROSSWORD_PUZZLES.map((cw, idx) => (
            <button
              key={cw.id}
              type="button"
              onClick={() => setPuzzleIdx(idx)}
              className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                idx === puzzleIdx
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {idx + 1}-krosvord
            </button>
          ))}
        </div>
      </div>

      {/* Active clue banner */}
      {activeClue && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <span>
                {activeClue.number}-savol ·{" "}
                {activeClue.direction === "across" ? "Gorizontal" : "Vertikal"} ·{" "}
                {activeClue.answer.length} harf
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-slate-900 sm:text-base">
              {activeClue.clue}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onSelectSpeakText(
                `${activeClue.number}-savol, ${activeClue.direction === "across" ? "Gorizontal" : "Vertikal"}: ${activeClue.clue}`,
                `Krosvord · ${activeClue.number}-savol`,
                true
              )
            }
            className="flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-stone-100 whitespace-nowrap"
          >
            <Volume2 className="h-4 w-4 text-blue-700" />
            <span>AI o'qib bersin</span>
          </button>
        </div>
      )}

      {/* Main grid + clues layout */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 sm:p-6">
          {/* Crossword Matrix */}
          <div className="flex justify-center overflow-x-auto py-1">
            <div
              className="grid gap-1 rounded-xl bg-slate-900 p-2 sm:p-3"
              style={{
                gridTemplateColumns: `repeat(${puzzle.cols}, minmax(28px, 42px))`,
              }}
            >
              {Array.from({ length: puzzle.rows }).map((_, r) =>
                Array.from({ length: puzzle.cols }).map((__, c) => {
                  const key = `${r}-${c}`;
                  const meta = gridMap.get(key);
                  if (!meta) {
                    return (
                      <div
                        key={key}
                        className="aspect-square rounded-[4px] bg-slate-950/60"
                        aria-hidden="true"
                      />
                    );
                  }

                  const isSelected =
                    selectedCell.row === r && selectedCell.col === c;
                  const isWordCell = activeWordKeys.has(key);
                  const status = checkedStatus[key];
                  const val = inputs[key] || "";

                  let bgClass = "bg-white text-slate-900";
                  if (status === "correct") {
                    bgClass = "bg-emerald-100 text-emerald-950 ring-1 ring-emerald-500";
                  } else if (status === "wrong") {
                    bgClass = "bg-red-100 text-red-900 ring-1 ring-red-500";
                  } else if (isSelected) {
                    bgClass = "bg-amber-300 text-slate-950 ring-2 ring-blue-600";
                  } else if (isWordCell) {
                    bgClass = "bg-blue-50 text-slate-900";
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleCellClick(r, c)}
                      aria-label={`Katak ${r + 1}-${c + 1}${meta.number ? `, ${meta.number}-savol` : ""}`}
                      className={`relative flex aspect-square items-center justify-center rounded-[5px] font-mono text-base font-bold uppercase transition-colors sm:text-lg ${bgClass}`}
                    >
                      {meta.number && (
                        <span className="absolute top-0.5 left-1 font-mono text-[9px] leading-none font-semibold text-slate-500">
                          {meta.number}
                        </span>
                      )}
                      <span>{val}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Action toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCheckAll}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Tekshirish</span>
              </button>
              <button
                type="button"
                onClick={handleRevealCell}
                className="flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-stone-100 whitespace-nowrap"
              >
                <HelpCircle className="h-4 w-4 text-amber-600" />
                <span>Harf ochish</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-200 px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-stone-50 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Tozalash</span>
            </button>
          </div>

          {statusMessage && (
            <div
              role="status"
              className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                solvedPuzzles[puzzle.id]
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              {statusMessage}
            </div>
          )}

          {/* On-screen mobile & touch keyboard */}
          <div className="space-y-1.5 rounded-xl border border-stone-200 bg-stone-100 p-2.5 sm:p-3">
            <div className="grid grid-cols-10 gap-1">
              {UZ_KEYS_ROW_1.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => typeLetter(k)}
                  className="flex min-h-[42px] items-center justify-center rounded-lg bg-white font-mono text-sm font-bold text-slate-900 shadow-xs active:bg-amber-200"
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="mx-auto grid max-w-[92%] grid-cols-9 gap-1">
              {UZ_KEYS_ROW_2.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => typeLetter(k)}
                  className="flex min-h-[42px] items-center justify-center rounded-lg bg-white font-mono text-sm font-bold text-slate-900 shadow-xs active:bg-amber-200"
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-center gap-1">
              {UZ_KEYS_ROW_3.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => typeLetter(k)}
                  className="flex min-h-[42px] min-w-[30px] flex-1 max-w-[44px] items-center justify-center rounded-lg bg-white font-mono text-sm font-bold text-slate-900 shadow-xs active:bg-amber-200"
                >
                  {k}
                </button>
              ))}
              <button
                type="button"
                onClick={handleBackspace}
                aria-label="Harfni o'chirish"
                className="flex min-h-[42px] items-center justify-center gap-1 rounded-lg bg-slate-800 px-3 text-xs font-semibold text-white active:bg-slate-700"
              >
                <Delete className="h-4 w-4" />
                <span className="hidden sm:inline">O'chirish</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const key = `${selectedCell.row}-${selectedCell.col}`;
                  setInputs((prev) => {
                    const copy = { ...prev };
                    delete copy[key];
                    return copy;
                  });
                }}
                aria-label="Katakni tozalash"
                className="flex min-h-[42px] items-center justify-center rounded-lg border border-stone-300 bg-white px-2.5 text-slate-700 active:bg-stone-200"
              >
                <Eraser className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Clues Panel */}
        <div className="space-y-5 rounded-2xl border border-stone-200 bg-white p-5">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Gorizontal (Bo'yiga)
            </h3>
            <div className="mt-2.5 space-y-1.5">
              {acrossClues.map((clue) => {
                const isActive =
                  activeClue?.number === clue.number &&
                  activeClue?.direction === clue.direction;
                return (
                  <button
                    key={`a-${clue.number}`}
                    type="button"
                    onClick={() => selectClueFromList(clue)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${
                      isActive
                        ? "border-blue-600 bg-blue-50 text-slate-900"
                        : "border-transparent bg-stone-50 text-slate-700 hover:bg-stone-100"
                    }`}
                  >
                    <span className="font-mono font-bold text-blue-700">
                      {clue.number}.
                    </span>{" "}
                    {clue.clue}{" "}
                    <span className="font-mono text-xs text-slate-400">
                      ({clue.answer.length})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-stone-100 pt-4">
            <h3 className="font-display text-base font-bold text-slate-900">
              Vertikal (Tikka)
            </h3>
            <div className="mt-2.5 space-y-1.5">
              {downClues.map((clue) => {
                const isActive =
                  activeClue?.number === clue.number &&
                  activeClue?.direction === clue.direction;
                return (
                  <button
                    key={`d-${clue.number}`}
                    type="button"
                    onClick={() => selectClueFromList(clue)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${
                      isActive
                        ? "border-blue-600 bg-blue-50 text-slate-900"
                        : "border-transparent bg-stone-50 text-slate-700 hover:bg-stone-100"
                    }`}
                  >
                    <span className="font-mono font-bold text-blue-700">
                      {clue.number}.
                    </span>{" "}
                    {clue.clue}{" "}
                    <span className="font-mono text-xs text-slate-400">
                      ({clue.answer.length})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
