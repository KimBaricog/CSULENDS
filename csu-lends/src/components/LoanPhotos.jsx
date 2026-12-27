import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import useSignedUrl from "../hooks/useSignedUrl";
import { LOAN_PHOTOS_BUCKET } from "../lib/loanPhotos";
import "./style/loanphotos.css";
import Icon from "./Icon";

function Thumb({ path, index, label, onOpen }) {
  const url = useSignedUrl(path, LOAN_PHOTOS_BUCKET);
  if (!url) return <span className="loanphoto loanphoto--loading" aria-hidden="true" />;
  return (
    <button
      type="button"
      className="loanphoto"
      onClick={() => onOpen(url)}
      aria-label={`Open ${label} ${index + 1}`}
    >
      <img src={url} alt="" loading="lazy" />
    </button>
  );
}

// A row of private loan photos (condition or report photos). Tap one to enlarge.
export default function LoanPhotos({ paths = [], label = "photo" }) {
  const [openUrl, setOpenUrl] = useState("");

  useEffect(() => {
    if (!openUrl) return undefined;
    const handleKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpenUrl("");
      }
    };
    document.addEventListener("keydown", handleKey, true);
    return () => document.removeEventListener("keydown", handleKey, true);
  }, [openUrl]);

  if (!paths.length) return null;

  return (
    <>
      <div className="loanphotos">
        {paths.map((path, index) => (
          <Thumb
            key={path}
            path={path}
            index={index}
            label={label}
            onOpen={setOpenUrl}
          />
        ))}
      </div>

      {openUrl &&
        createPortal(
          <div
            className="loanphoto-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={label}
            onMouseDown={(e) => e.target === e.currentTarget && setOpenUrl("")}
          >
            <img src={openUrl} alt={label} />
            <button
              type="button"
              className="loanphoto-close"
              onClick={() => setOpenUrl("")}
              aria-label="Close photo"
            >
              <Icon name="close" />
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}

// Picker used by the agreement and report forms: choose photos, see them, remove them.
export function LoanPhotoPicker({ files, onChange, max }) {
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const add = (list) => {
    const chosen = [...list].filter((file) => file.type.startsWith("image/"));
    onChange([...files, ...chosen].slice(0, max));
  };

  return (
    <div className="loanphotos loanphotos--picker">
      {previews.map((url, index) => (
        <span key={url} className="loanphoto">
          <img src={url} alt={`Chosen photo ${index + 1}`} />
          <button
            type="button"
            className="loanphoto-remove"
            aria-label={`Remove photo ${index + 1}`}
            onClick={() => onChange(files.filter((_, i) => i !== index))}
          >
            <Icon name="close" />
          </button>
        </span>
      ))}
      {files.length < max && (
        <label className="loanphoto loanphoto--add">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(e) => {
              add(e.target.files || []);
              e.target.value = "";
            }}
          />
          <span aria-hidden="true">+</span>
          <small>Add photo</small>
        </label>
      )}
    </div>
  );
}
