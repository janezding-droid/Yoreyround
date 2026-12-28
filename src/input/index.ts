const shortcuts: Record<string, string> = {
  KeyA: "keyA",
  KeyQ: "keyQ",
  KeyE: "keyE",
  KeyR: "keyR",
  Space: "go",
  Enter: "go",
  NumpadEnter: "go",
  Escape: "close",
  F3: "debug",
  KeyT: "tactics",
  KeyH: "help",
  ArrowLeft: "prev",
  ArrowUp: "prev",
  ArrowRight: "next",
  ArrowDown: "next",
};
export function shortcut(code: string, shift = false) {
  const digit = /^(?:Digit|Numpad)([1-5])$/.exec(code)?.[1];
  if (digit) return shift ? "ult" + (+digit - 1) : digit;
  return shift ? undefined : shortcuts[code];
}
export function bind(run: (value: string) => void) {
  document.addEventListener("click", (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>(
      "button[data-act]",
    );
    if (button && !button.disabled) run(button.dataset.act!);
  });
  let tabbing = false;
  document.addEventListener("pointerdown", () => (tabbing = false));
  document.addEventListener("keydown", (e) => {
    if (e.code === "Tab") tabbing = true;
    if (
      e.isComposing ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target instanceof HTMLInputElement
    )
      return;
    const action = shortcut(e.code, e.shiftKey);
    if (!action) return;
    if (action === "go" && tabbing && e.target instanceof HTMLButtonElement)
      return;
    if (!document.querySelector("aside")?.hidden && action !== "close") return;
    if (
      document.body.classList.contains("draft") &&
      !["close", "help"].includes(action)
    )
      return;
    e.preventDefault();
    if (!e.repeat) run(action);
  });
}
