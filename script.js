const accounts = [
  {
    id: crypto.randomUUID(),
    holder: "Demo Account",
    balance: 15000,
    loan: 2000
  }
];

const els = {
  accountForm: document.getElementById("account-form"),
  holderName: document.getElementById("holder-name"),
  startingBalance: document.getElementById("starting-balance"),
  operationForm: document.getElementById("operation-form"),
  operationType: document.getElementById("operation-type"),
  fromAccount: document.getElementById("from-account"),
  toAccount: document.getElementById("to-account"),
  toAccountWrapper: document.getElementById("to-account-wrapper"),
  operationAmount: document.getElementById("operation-amount"),
  accountsList: document.getElementById("accounts-list"),
  historyList: document.getElementById("history-list"),
  metricAccounts: document.getElementById("metric-accounts"),
  metricHoldings: document.getElementById("metric-holdings"),
  metricLoans: document.getElementById("metric-loans"),
  systemStatus: document.getElementById("system-status")
};

const history = [];

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(value);
}

function setStatus(message) {
  els.systemStatus.textContent = message;
}

function addHistory(message) {
  history.unshift({
    id: crypto.randomUUID(),
    message,
    time: new Date().toLocaleString("en-IN")
  });

  if (history.length > 12) {
    history.pop();
  }
}

function renderAccounts() {
  if (!accounts.length) {
    els.accountsList.className = "accounts-list empty-state";
    els.accountsList.textContent = "No accounts yet. Create one to begin.";
    return;
  }

  els.accountsList.className = "accounts-list";
  els.accountsList.innerHTML = accounts
    .map((account) => {
      return `
        <article class="account-card">
          <div class="account-header">
            <div>
              <strong>${account.holder}</strong>
              <div class="account-meta">
                <span>ID: ${account.id.slice(0, 8)}</span>
                <span class="pill">Loan ${formatMoney(account.loan)}</span>
              </div>
            </div>
            <strong>${formatMoney(account.balance)}</strong>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderHistory() {
  if (!history.length) {
    els.historyList.className = "history-list empty-state";
    els.historyList.textContent = "Transactions will appear here.";
    return;
  }

  els.historyList.className = "history-list";
  els.historyList.innerHTML = history
    .map(
      (entry) => `
        <article class="history-item">
          <strong>${entry.message}</strong>
          <div class="history-meta">
            <span>${entry.time}</span>
          </div>
        </article>
      `
    )
    .join("");
}

function renderMetrics() {
  const totalHoldings = accounts.reduce((sum, account) => sum + account.balance, 0);
  const totalLoans = accounts.reduce((sum, account) => sum + account.loan, 0);

  els.metricAccounts.textContent = String(accounts.length);
  els.metricHoldings.textContent = formatMoney(totalHoldings);
  els.metricLoans.textContent = formatMoney(totalLoans);
}

function renderSelects() {
  const options = accounts
    .map(
      (account) =>
        `<option value="${account.id}">${account.holder} (${formatMoney(account.balance)})</option>`
    )
    .join("");

  els.fromAccount.innerHTML = options;
  els.toAccount.innerHTML = options;
  syncOperationFields();
}

function syncOperationFields() {
  const type = els.operationType.value;
  const needsTarget = type === "transfer";
  els.toAccountWrapper.hidden = !needsTarget;
}

function findAccount(id) {
  return accounts.find((account) => account.id === id);
}

els.accountForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const holder = els.holderName.value.trim();
  const startingBalance = Number(els.startingBalance.value);

  if (!holder || startingBalance < 0) {
    setStatus("Enter a valid name and balance.");
    return;
  }

  const account = {
    id: crypto.randomUUID(),
    holder,
    balance: startingBalance,
    loan: 0
  };

  accounts.push(account);
  addHistory(`Opened account for ${holder} with ${formatMoney(startingBalance)}.`);
  setStatus(`Account created for ${holder}.`);

  els.accountForm.reset();
  renderAll();
});

els.operationType.addEventListener("change", syncOperationFields);

els.operationForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const type = els.operationType.value;
  const amount = Number(els.operationAmount.value);
  const from = findAccount(els.fromAccount.value);
  const to = findAccount(els.toAccount.value);

  if (!from || amount <= 0) {
    setStatus("Choose a valid account and amount.");
    return;
  }

  if (type === "deposit") {
    from.balance += amount;
    addHistory(`Deposited ${formatMoney(amount)} into ${from.holder}.`);
    setStatus(`Deposit completed for ${from.holder}.`);
  }

  if (type === "withdraw") {
    if (from.balance < amount) {
      setStatus("Withdrawal denied due to insufficient funds.");
      return;
    }

    from.balance -= amount;
    addHistory(`Withdrew ${formatMoney(amount)} from ${from.holder}.`);
    setStatus(`Withdrawal completed for ${from.holder}.`);
  }

  if (type === "transfer") {
    if (!to || to.id === from.id) {
      setStatus("Pick two different accounts for the transfer.");
      return;
    }

    if (from.balance < amount) {
      setStatus("Transfer denied due to insufficient funds.");
      return;
    }

    from.balance -= amount;
    to.balance += amount;
    addHistory(`Transferred ${formatMoney(amount)} from ${from.holder} to ${to.holder}.`);
    setStatus(`Transfer completed between ${from.holder} and ${to.holder}.`);
  }

  if (type === "loan") {
    const maxLoan = from.balance * 2;

    if (amount > maxLoan) {
      setStatus(`Loan denied. Maximum eligible amount is ${formatMoney(maxLoan)}.`);
      return;
    }

    from.balance += amount;
    from.loan += amount;
    addHistory(`Approved loan of ${formatMoney(amount)} for ${from.holder}.`);
    setStatus(`Loan approved for ${from.holder}.`);
  }

  els.operationForm.reset();
  renderAll();
});

function renderAll() {
  renderAccounts();
  renderHistory();
  renderMetrics();
  renderSelects();
}

addHistory("Simulator initialized with a demo account.");
renderAll();
