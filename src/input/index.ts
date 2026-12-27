export function bind(run: (value: string) => void) {
  document.addEventListener("click", (e) => {
    const el = (e.target as Element).closest<HTMLButtonElement>(
      "button[data-act]",
    );
    if (el && !el.disabled) run(el.dataset.act!);
  });
  document.addEventListener("keydown", (e) => {
    if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
    const key = e.key.toUpperCase();
    if (/^[1-5QER ]$/.test(key) || key === "F3" || key === "ESCAPE") {
      e.preventDefault();
      run(
        key === "F3"
          ? "debug"
          : key === "ESCAPE"
            ? "close"
            : key === " "
              ? "go"
              : key,
      );
    }
  });
}
