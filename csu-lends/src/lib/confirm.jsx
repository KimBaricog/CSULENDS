import { createRoot } from "react-dom/client";
import ConfirmDialog from "../components/ConfirmDialog";

// A friendlier window.confirm that matches the app. Resolves true or false.
// cancelText: "" shows only the main button.
//   if (!(await askConfirm({ title: "Decline this request?", confirmText: "Decline", danger: true }))) return;
export function askConfirm({
  title,
  message = "",
  confirmText = "Confirm",
  cancelText = "Cancel",
  danger = false,
}) {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const before = document.activeElement;

    const onDone = (answer) => {
      root.unmount();
      host.remove();
      if (before && typeof before.focus === "function") before.focus();
      resolve(answer);
    };

    root.render(
      <ConfirmDialog
        title={title}
        message={message}
        confirmText={confirmText}
        cancelText={cancelText}
        danger={danger}
        onDone={onDone}
      />,
    );
  });
}
