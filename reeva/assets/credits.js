(() => {
  const balance = document.getElementById("balance");
  const first = document.getElementById("a");
  const second = document.getElementById("b");
  const result = document.getElementById("result");
  const tr = document.documentElement.lang === "tr";

  function update() {
    const available = Number(balance.value);
    if (!balance.value.trim() || !Number.isSafeInteger(available) || available < 0) {
      delete result.dataset.state;
      balance.setAttribute("aria-invalid", "true");
      result.textContent = tr
        ? "Sıfır veya daha büyük bir tam sayı gir."
        : "Enter a whole number of credits, zero or more.";
      return;
    }
    balance.removeAttribute("aria-invalid");
    const total = Number(first.value) + Number(second.value);
    const left = available - total;
    const totalLabel = tr ? total + " kredi gerekir" : total + " credits needed";
    const balanceLabel =
      left < 0
        ? tr
          ? -left + " kredi eksik"
          : -left + " more needed"
        : tr
          ? left + " kredi kalır"
          : left + " left";
    result.textContent = totalLabel + " · " + balanceLabel;
    result.dataset.state = left < 0 ? "short" : "covered";
  }

  for (const control of [balance, first, second]) control.addEventListener("input", update);
  window.addEventListener("pageshow", update);
  update();
})();
