import { useEffect } from "react";

const VITE_DEVELOPMENT =
  String(import.meta.env.VITE_DEVELOPMENT ?? "").toLowerCase() === "true";

function BrowserSecurityGuards() {
  useEffect(() => {
    if (VITE_DEVELOPMENT) {
      return undefined;
    }

    const handleContextMenu = (event) => {
      event.preventDefault();
    };

    const handleKeyDown = (event) => {
      const key = event.key.toLowerCase();

      const blockedShortcut =
        event.key === "F12" ||
        (event.ctrlKey && event.shiftKey && ["i", "j", "c"].includes(key)) ||
        (event.ctrlKey && key === "u");

      if (blockedShortcut) {
        event.preventDefault();
      }
    };

    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);

  return null;
}

export default BrowserSecurityGuards;
