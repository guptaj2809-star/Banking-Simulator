(function () {
  const STORAGE_KEY = "fincore-bank-state-v1";

  function uid(prefix) {
    return prefix + "-" + Math.random().toString(36).slice(2, 10);
  }

  function now() {
    return new Date().toLocaleString("en-IN");
  }

  function formatMoney(value) {
    return "Rs " + Number(value).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function seedState() {
    const customerA = {
      id: uid("CUS"),
      name: "Ava Patel",
      email: "ava.patel@example.com",
      phone: "+91 98765 43210",
      city: "Pune",
      joinedAt: now()
    };
    const customerB = {
      id: uid("CUS"),
      name: "Rohan Mehta",
      email: "rohan.mehta@example.com",
      phone: "+91 98111 22334",
      city: "Mumbai",
      joinedAt: now()
    };
    const accountA = {
      id: uid("ACC"),
      customerId: customerA.id,
      accountNumber: "1100112201",
      type: "Savings",
      branch: "Pune Central",
      balance: 85000,
      status: "Active",
      loanBalance: 15000,
      openedAt: now()
    };
    const accountB = {
      id: uid("ACC"),
      customerId: customerB.id,
      accountNumber: "1100112202",
      type: "Current",
      branch: "Mumbai Main",
      balance: 146000,
      status: "Active",
      loanBalance: 0,
      openedAt: now()
    };
    return {
      customers: [customerA, customerB],
      accounts: [accountA, accountB],
      transactions: [
        { id: uid("TXN"), type: "deposit", accountId: accountA.id, amount: 85000, note: "Initial deposit", createdAt: now() },
        { id: uid("TXN"), type: "deposit", accountId: accountB.id, amount: 146000, note: "Initial deposit", createdAt: now() }
      ],
      loans: [
        { id: uid("LOAN"), accountId: accountA.id, customerId: customerA.id, type: "Personal", principal: 15000, outstanding: 15000, termMonths: 12, status: "Active", createdAt: now() }
      ],
      logs: [
        { id: uid("LOG"), message: "Demo branch initialized with two customers and two accounts.", createdAt: now() }
      ],
      systemStatus: "Branch operating normally"
    };
  }

  function loadState() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = seedState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return JSON.parse(raw);
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  let state = loadState();

  function commit(message) {
    state.logs.unshift({ id: uid("LOG"), message, createdAt: now() });
    state.logs = state.logs.slice(0, 40);
    saveState(state);
  }

  function getCustomer(customerId) {
    return state.customers.find((customer) => customer.id === customerId);
  }

  function getAccount(accountId) {
    return state.accounts.find((account) => account.id === accountId);
  }

  function accountLabel(account) {
    const customer = getCustomer(account.customerId);
    return customer.name + " - " + account.accountNumber + " (" + account.type + ")";
  }

  function ensureActiveAccount(account) {
    if (!account) {
      throw new Error("Account not found.");
    }
    if (account.status !== "Active") {
      throw new Error("Only active accounts can process this transaction.");
    }
  }

  const api = {
    state() {
      return state;
    },
    reset() {
      state = seedState();
      saveState(state);
      commit("Demo data reset.");
    },
    metrics() {
      return {
        customers: state.customers.length,
        accounts: state.accounts.length,
        deposits: state.accounts.reduce((sum, account) => sum + account.balance, 0),
        loans: state.accounts.reduce((sum, account) => sum + account.loanBalance, 0)
      };
    },
    createCustomer(payload) {
      const customer = { id: uid("CUS"), name: payload.name, email: payload.email, phone: payload.phone, city: payload.city, joinedAt: now() };
      state.customers.push(customer);
      commit("Customer created: " + customer.name + ".");
      return customer;
    },
    openAccount(payload) {
      const customer = getCustomer(payload.customerId);
      if (!customer) {
        throw new Error("Select a valid customer before opening an account.");
      }
      const account = {
        id: uid("ACC"),
        customerId: payload.customerId,
        accountNumber: String(1100112200 + state.accounts.length + 1),
        type: payload.type,
        branch: payload.branch,
        balance: Number(payload.balance),
        status: "Active",
        loanBalance: 0,
        openedAt: now()
      };
      state.accounts.push(account);
      state.transactions.unshift({ id: uid("TXN"), type: "deposit", accountId: account.id, amount: account.balance, note: "Initial deposit", createdAt: now() });
      commit("Account opened for " + customer.name + " with account number " + account.accountNumber + ".");
      saveState(state);
      return account;
    },
    deposit(accountId, amount, note) {
      const account = getAccount(accountId);
      ensureActiveAccount(account);
      account.balance += Number(amount);
      state.transactions.unshift({ id: uid("TXN"), type: "deposit", accountId, amount: Number(amount), note: note || "Cash deposit", createdAt: now() });
      commit("Deposit posted to " + accountLabel(account) + " for " + formatMoney(amount) + ".");
      saveState(state);
    },
    withdraw(accountId, amount, note) {
      const account = getAccount(accountId);
      ensureActiveAccount(account);
      if (account.balance < Number(amount)) {
        throw new Error("Insufficient balance for withdrawal.");
      }
      account.balance -= Number(amount);
      state.transactions.unshift({ id: uid("TXN"), type: "withdraw", accountId, amount: Number(amount), note: note || "Cash withdrawal", createdAt: now() });
      commit("Withdrawal posted from " + accountLabel(account) + " for " + formatMoney(amount) + ".");
      saveState(state);
    },
    transfer(fromId, toId, amount, note) {
      const from = getAccount(fromId);
      const to = getAccount(toId);
      ensureActiveAccount(from);
      ensureActiveAccount(to);
      if (fromId === toId) {
        throw new Error("Choose two different accounts.");
      }
      if (from.balance < Number(amount)) {
        throw new Error("Insufficient balance for transfer.");
      }
      from.balance -= Number(amount);
      to.balance += Number(amount);
      state.transactions.unshift({ id: uid("TXN"), type: "transfer", accountId: fromId, toAccountId: toId, amount: Number(amount), note: note || "Account transfer", createdAt: now() });
      commit("Transfer completed from " + accountLabel(from) + " to " + accountLabel(to) + " for " + formatMoney(amount) + ".");
      saveState(state);
    },
    payBill(accountId, biller, amount) {
      const account = getAccount(accountId);
      ensureActiveAccount(account);
      if (account.balance < Number(amount)) {
        throw new Error("Insufficient balance for bill payment.");
      }
      account.balance -= Number(amount);
      state.transactions.unshift({ id: uid("TXN"), type: "bill", accountId, amount: Number(amount), note: "Bill payment to " + biller, createdAt: now() });
      commit("Bill payment processed from " + accountLabel(account) + " to " + biller + " for " + formatMoney(amount) + ".");
      saveState(state);
    },
    approveLoan(accountId, type, amount, termMonths) {
      const account = getAccount(accountId);
      ensureActiveAccount(account);
      const limit = account.balance * 2.5;
      if (Number(amount) > limit) {
        throw new Error("Loan exceeds eligibility limit of " + formatMoney(limit) + ".");
      }
      const loan = { id: uid("LOAN"), accountId: account.id, customerId: account.customerId, type, principal: Number(amount), outstanding: Number(amount), termMonths: Number(termMonths), status: "Active", createdAt: now() };
      state.loans.unshift(loan);
      account.loanBalance += Number(amount);
      account.balance += Number(amount);
      state.transactions.unshift({ id: uid("TXN"), type: "loan-credit", accountId, amount: Number(amount), note: type + " loan disbursed", createdAt: now() });
      commit("Loan approved for " + accountLabel(account) + " with amount " + formatMoney(amount) + ".");
      saveState(state);
    },
    repayLoan(accountId, amount) {
      const account = getAccount(accountId);
      ensureActiveAccount(account);
      if (account.balance < Number(amount)) {
        throw new Error("Insufficient balance for repayment.");
      }
      const loan = state.loans.find((item) => item.accountId === accountId && item.status === "Active");
      if (!loan) {
        throw new Error("No active loan found for this account.");
      }
      const repayment = Math.min(Number(amount), loan.outstanding);
      account.balance -= repayment;
      account.loanBalance -= repayment;
      loan.outstanding -= repayment;
      if (loan.outstanding === 0) {
        loan.status = "Closed";
      }
      state.transactions.unshift({ id: uid("TXN"), type: "loan-repayment", accountId, amount: repayment, note: "Loan repayment", createdAt: now() });
      commit("Loan repayment recorded for " + accountLabel(account) + " amount " + formatMoney(repayment) + ".");
      saveState(state);
    },
    setAccountStatus(accountId, status) {
      const account = getAccount(accountId);
      if (!account) {
        throw new Error("Account not found.");
      }
      account.status = status;
      commit("Account " + account.accountNumber + " status changed to " + status + ".");
      saveState(state);
    },
    customerAccounts(customerId) {
      return state.accounts.filter((account) => account.customerId === customerId);
    },
    accountLabel,
    formatMoney
  };

  window.bankApp = api;
})();
