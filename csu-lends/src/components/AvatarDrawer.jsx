import { useEffect, useRef, useState } from "react";
import "./style/avatardrawer.css";

const COLORS = [
  "#12202e",
  "#e5484d",
  "#f5a524",
  "#d8f05a",
  "#2f9e5b",
  "#2557e8",
  "#8e4ec6",
  "#ffffff",
];
const BACKGROUNDS = [
  "#d8f05a",
  "#ffd8a8",
  "#bfe3ff",
  "#e3d4ff",
  "#ffc9d6",
  "#ffffff",
];
const SIZE = 512; // drawing resolution
const OUT = 256; // saved image size
const MAX_UNDO = 20;

export default function AvatarDrawer({ onSave, onCancel, saving }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const last = useRef(null);
  const history = useRef([]);

  const [color, setColor] = useState(COLORS[0]);
  const [bg, setBg] = useState(BACKGROUNDS[0]);
  const [size, setSize] = useState(16);
  const [tool, setTool] = useState("brush");
  const [canUndo, setCanUndo] = useState(false);

  const ctx = () =>
    canvasRef.current.getContext("2d", { willReadFrequently: true });

  // The canvas stays transparent, so the background color can change at any time.
  useEffect(() => {
    const c = ctx();
    c.lineCap = "round";
    c.lineJoin = "round";
  }, []);

  const point = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const snapshot = () => {
    history.current.push(ctx().getImageData(0, 0, SIZE, SIZE));
    if (history.current.length > MAX_UNDO) history.current.shift();
    setCanUndo(true);
  };

  const stroke = (from, to) => {
    const c = ctx();
    c.globalCompositeOperation =
      tool === "eraser" ? "destination-out" : "source-over";
    c.strokeStyle = color;
    c.lineWidth = size;
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(to.x, to.y);
    c.stroke();
  };

  const handleDown = (e) => {
    e.preventDefault();
    canvasRef.current.setPointerCapture(e.pointerId);
    snapshot();
    drawing.current = true;
    last.current = point(e);
    stroke(last.current, last.current); // a tap makes a dot
  };

  const handleMove = (e) => {
    if (!drawing.current) return;
    const next = point(e);
    stroke(last.current, next);
    last.current = next;
  };

  const handleUp = () => {
    drawing.current = false;
  };

  const undo = () => {
    const previous = history.current.pop();
    if (previous) ctx().putImageData(previous, 0, 0);
    setCanUndo(history.current.length > 0);
  };

  const clear = () => {
    snapshot();
    ctx().clearRect(0, 0, SIZE, SIZE);
  };

  const save = () => {
    const out = document.createElement("canvas");
    out.width = OUT;
    out.height = OUT;
    const o = out.getContext("2d");
    o.fillStyle = bg;
    o.fillRect(0, 0, OUT, OUT);
    o.drawImage(canvasRef.current, 0, 0, OUT, OUT);
    out.toBlob((blob) => blob && onSave(blob), "image/png");
  };

  return (
    <div className="drawer">
      <div className="drawer-stage" style={{ background: bg }}>
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          aria-label="Drawing area"
        />
      </div>

      <div className="drawer-tools">
        <div className="drawer-row" role="group" aria-label="Tool">
          <button
            type="button"
            className={tool === "brush" ? "is-on" : ""}
            onClick={() => setTool("brush")}
          >
            Brush
          </button>
          <button
            type="button"
            className={tool === "eraser" ? "is-on" : ""}
            onClick={() => setTool("eraser")}
          >
            Eraser
          </button>
          <button type="button" onClick={undo} disabled={!canUndo}>
            Undo
          </button>
          <button type="button" onClick={clear}>
            Clear
          </button>
        </div>

        <div className="drawer-row" role="group" aria-label="Brush color">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`drawer-swatch ${color === c && tool === "brush" ? "is-on" : ""}`}
              style={{ background: c }}
              aria-label={`Color ${c}`}
              onClick={() => {
                setColor(c);
                setTool("brush");
              }}
            />
          ))}
        </div>

        <label className="drawer-size">
          <span>Brush size</span>
          <input
            type="range"
            min="4"
            max="60"
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
          />
        </label>

        <div className="drawer-row" role="group" aria-label="Background color">
          <span className="drawer-label">Background</span>
          {BACKGROUNDS.map((c) => (
            <button
              key={c}
              type="button"
              className={`drawer-swatch ${bg === c ? "is-on" : ""}`}
              style={{ background: c }}
              aria-label={`Background ${c}`}
              onClick={() => setBg(c)}
            />
          ))}
        </div>
      </div>

      <div className="drawer-actions">
        <button
          type="button"
          className="drawer-btn"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </button>
        <button
          type="button"
          className="drawer-btn drawer-btn--primary"
          onClick={save}
          disabled={saving}
        >
          {saving ? "Saving..." : "Save avatar"}
        </button>
      </div>
    </div>
  );
}
