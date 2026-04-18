function byId(id) {
  return document.getElementById(id);
}

function notify(message, type) {
  let toast = document.querySelector(".app-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "app-toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.className = "app-toast is-visible " + (type || "info");
  window.clearTimeout(notify.timer);
  notify.timer = window.setTimeout(() => {
    toast.className = "app-toast";
  }, 2600);
}

function statusClass(status) {
  if (status === "Active") {
    return "pill success";
  }
  if (status === "Frozen") {
    return "pill danger";
  }
  if (status === "Dormant") {
    return "pill warn";
  }
  return "pill";
}

function renderMetrics() {
  const metrics = window.bankApp.metrics();
  document.querySelectorAll("[data-metric='customers']").forEach((el) => {
    el.textContent = String(metrics.customers);
  });
  document.querySelectorAll("[data-metric='accounts']").forEach((el) => {
    el.textContent = String(metrics.accounts);
  });
  document.querySelectorAll("[data-metric='deposits']").forEach((el) => {
    el.textContent = window.bankApp.formatMoney(metrics.deposits);
  });
  document.querySelectorAll("[data-metric='loans']").forEach((el) => {
    el.textContent = window.bankApp.formatMoney(metrics.loans);
  });
}

function setText(id, value) {
  const el = byId(id);
  if (el) {
    el.textContent = value;
  }
}

function optionMarkup(accounts) {
  if (!accounts.length) {
    return "<option value=''>No accounts available</option>";
  }
  return accounts
    .map((account) => "<option value='" + account.id + "'>" + window.bankApp.accountLabel(account) + "</option>")
    .join("");
}

function customerOptionMarkup(customers) {
  if (!customers.length) {
    return "<option value=''>No customers available</option>";
  }
  return customers
    .map((customer) => "<option value='" + customer.id + "'>" + customer.name + " - " + customer.city + "</option>")
    .join("");
}

function renderDashboard() {
  const state = window.bankApp.state();
  const customerHost = byId("dashboard-customers");
  const activityHost = byId("dashboard-activity");

  setText("system-status", state.systemStatus);

  if (customerHost) {
    customerHost.innerHTML = state.customers.length
      ? state.customers.slice(0, 4).map((customer) => {
          const accounts = window.bankApp.customerAccounts(customer.id);
          return [
            "<article class='customer-card'>",
            "<h3>" + customer.name + "</h3>",
            "<div class='meta-row'><span>" + customer.email + "</span><span>" + customer.city + "</span></div>",
            "<div class='account-list'>",
            accounts.map((account) => [
              "<div class='account-row'>",
              "<div>",
              "<strong>" + account.type + " - " + account.accountNumber + "</strong>",
              "<div class='account-meta'><span>" + account.branch + "</span><span class='" + statusClass(account.status) + "'>" + account.status + "</span></div>",
              "</div>",
              "<span class='account-balance'>" + window.bankApp.formatMoney(account.balance) + "</span>",
              "</div>"
            ].join("")).join(""),
            "</div>",
            "</article>"
          ].join("");
        }).join("")
      : "<div class='empty-state'>No customers yet. Start in the customer desk to build the branch portfolio.</div>";
  }

  if (activityHost) {
    activityHost.innerHTML = state.logs.slice(0, 8).map((entry) => {
      return "<article class='timeline-item'><strong>" + entry.message + "</strong><div class='meta-row'><span>" + entry.createdAt + "</span></div></article>";
    }).join("");
  }
}

function renderCustomersPage() {
  const state = window.bankApp.state();
  const customerSelect = byId("account-customer");
  const directory = byId("customer-directory");

  if (customerSelect) {
    customerSelect.innerHTML = customerOptionMarkup(state.customers);
  }

  setText("customer-directory-count", state.customers.length + " records");

  if (directory) {
    directory.innerHTML = state.customers.map((customer) => {
      const accounts = window.bankApp.customerAccounts(customer.id);
      return [
        "<article class='customer-card'>",
        "<h3>" + customer.name + "</h3>",
        "<div class='meta-row'><span>" + customer.email + "</span><span>" + customer.phone + "</span><span>" + customer.city + "</span><span>Joined " + customer.joinedAt + "</span></div>",
        "<div class='account-list'>",
        accounts.length
          ? accounts.map((account) => [
              "<div class='account-row'>",
              "<div>",
              "<strong>" + account.accountNumber + " - " + account.type + "</strong>",
              "<div class='account-meta'><span>" + account.branch + "</span><span class='" + statusClass(account.status) + "'>" + account.status + "</span><span>Loan " + window.bankApp.formatMoney(account.loanBalance) + "</span></div>",
              "</div>",
              "<span class='account-balance'>" + window.bankApp.formatMoney(account.balance) + "</span>",
              "</div>"
            ].join("")).join("")
          : "<div class='empty-state'>No accounts opened for this customer yet.</div>",
        "</div>",
        "</article>"
      ].join("");
    }).join("");
  }

  const customerForm = byId("customer-form");
  if (customerForm) {
    customerForm.onsubmit = function (event) {
      event.preventDefault();
      window.bankApp.createCustomer({
        name: byId("customer-name").value.trim(),
        email: byId("customer-email").value.trim(),
        phone: byId("customer-phone").value.trim(),
        city: byId("customer-city").value.trim()
      });
      customerForm.reset();
      renderAll();
      notify("Customer profile created.", "success");
    };
  }

  const accountForm = byId("account-form");
  if (accountForm) {
    accountForm.onsubmit = function (event) {
      event.preventDefault();
      try {
        window.bankApp.openAccount({
          customerId: byId("account-customer").value,
          type: byId("account-type").value,
          balance: Number(byId("account-balance").value),
          branch: byId("account-branch").value.trim()
        });
        accountForm.reset();
        renderAll();
        notify("New account opened successfully.", "success");
      } catch (error) {
        notify(error.message, "danger");
      }
    };
  }
}

function renderPaymentsPage() {
  const accounts = window.bankApp.state().accounts;
  ["cash-account", "transfer-from", "transfer-to", "bill-account"].forEach((id) => {
    const el = byId(id);
    if (el) {
      el.innerHTML = optionMarkup(accounts);
    }
  });

  const feed = byId("payments-feed");
  if (feed) {
    feed.innerHTML = window.bankApp.state().transactions.slice(0, 12).map((entry) => {
      const account = window.bankApp.state().accounts.find((item) => item.id === entry.accountId);
      return "<article class='timeline-item'><strong>" + entry.type.toUpperCase() + " - " + window.bankApp.formatMoney(entry.amount) + "</strong><div class='meta-row'><span>" + (account ? window.bankApp.accountLabel(account) : "Account removed") + "</span><span>" + entry.note + "</span><span>" + entry.createdAt + "</span></div></article>";
    }).join("");
  }

  const cashForm = byId("cash-form");
  if (cashForm) {
    cashForm.onsubmit = function (event) {
      event.preventDefault();
      try {
        if (byId("cash-type").value === "deposit") {
          window.bankApp.deposit(byId("cash-account").value, Number(byId("cash-amount").value), byId("cash-note").value.trim());
        } else {
          window.bankApp.withdraw(byId("cash-account").value, Number(byId("cash-amount").value), byId("cash-note").value.trim());
        }
        cashForm.reset();
        renderAll();
        notify("Cash transaction posted.", "success");
      } catch (error) {
        notify(error.message, "danger");
      }
    };
  }

  const transferForm = byId("transfer-form");
  if (transferForm) {
    transferForm.onsubmit = function (event) {
      event.preventDefault();
      try {
        window.bankApp.transfer(byId("transfer-from").value, byId("transfer-to").value, Number(byId("transfer-amount").value), byId("transfer-note").value.trim());
        transferForm.reset();
        renderAll();
        notify("Transfer completed.", "success");
      } catch (error) {
        notify(error.message, "danger");
      }
    };
  }

  const billForm = byId("bill-form");
  if (billForm) {
    billForm.onsubmit = function (event) {
      event.preventDefault();
      try {
        window.bankApp.payBill(byId("bill-account").value, byId("biller-name").value.trim(), Number(byId("bill-amount").value));
        billForm.reset();
        renderAll();
        notify("Bill payment processed.", "success");
      } catch (error) {
        notify(error.message, "danger");
      }
    };
  }
}

function renderLoansPage() {
  const accounts = window.bankApp.state().accounts;
  ["loan-account", "repayment-account"].forEach((id) => {
    const el = byId(id);
    if (el) {
      el.innerHTML = optionMarkup(accounts);
    }
  });

  const loans = window.bankApp.state().loans;
  setText("loan-book-summary", loans.filter((loan) => loan.status === "Active").length + " active loans");

  const book = byId("loan-book");
  if (book) {
    book.innerHTML = loans.length
      ? [
          "<table>",
          "<thead><tr><th>Customer</th><th>Account</th><th>Type</th><th>Principal</th><th>Outstanding</th><th>Term</th><th>Status</th></tr></thead>",
          "<tbody>",
          loans.map((loan) => {
            const account = window.bankApp.state().accounts.find((item) => item.id === loan.accountId);
            const customer = window.bankApp.state().customers.find((item) => item.id === loan.customerId);
            return "<tr><td>" + customer.name + "</td><td>" + account.accountNumber + "</td><td>" + loan.type + "</td><td>" + window.bankApp.formatMoney(loan.principal) + "</td><td>" + window.bankApp.formatMoney(loan.outstanding) + "</td><td>" + loan.termMonths + " months</td><td>" + loan.status + "</td></tr>";
          }).join(""),
          "</tbody></table>"
        ].join("")
      : "<div class='empty-state'>No loans issued yet.</div>";
  }

  const loanForm = byId("loan-form");
  if (loanForm) {
    loanForm.onsubmit = function (event) {
      event.preventDefault();
      try {
        window.bankApp.approveLoan(byId("loan-account").value, byId("loan-type").value, Number(byId("loan-amount").value), Number(byId("loan-term").value));
        loanForm.reset();
        renderAll();
        notify("Loan approved and credited.", "success");
      } catch (error) {
        notify(error.message, "danger");
      }
    };
  }

  const repaymentForm = byId("repayment-form");
  if (repaymentForm) {
    repaymentForm.onsubmit = function (event) {
      event.preventDefault();
      try {
        window.bankApp.repayLoan(byId("repayment-account").value, Number(byId("repayment-amount").value));
        repaymentForm.reset();
        renderAll();
        notify("Repayment recorded.", "success");
      } catch (error) {
        notify(error.message, "danger");
      }
    };
  }
}

function renderAdminPage() {
  const accounts = window.bankApp.state().accounts;
  const statusSelect = byId("status-account");
  if (statusSelect) {
    statusSelect.innerHTML = optionMarkup(accounts);
  }

  setText("admin-system-status", window.bankApp.state().systemStatus);

  const overview = byId("admin-account-overview");
  if (overview) {
    overview.innerHTML = accounts.map((account) => {
      return "<article class='account-row'><div><strong>" + window.bankApp.accountLabel(account) + "</strong><div class='account-meta'><span>" + account.branch + "</span><span>Loan " + window.bankApp.formatMoney(account.loanBalance) + "</span></div></div><span class='" + statusClass(account.status) + "'>" + account.status + "</span></article>";
    }).join("");
  }

  const log = byId("admin-log");
  if (log) {
    log.innerHTML = window.bankApp.state().logs.map((entry) => {
      return "<article class='timeline-item'><strong>" + entry.message + "</strong><div class='meta-row'><span>" + entry.createdAt + "</span></div></article>";
    }).join("");
  }

  const statusForm = byId("status-form");
  if (statusForm) {
    statusForm.onsubmit = function (event) {
      event.preventDefault();
      try {
        window.bankApp.setAccountStatus(byId("status-account").value, byId("status-value").value);
        renderAll();
        notify("Account status updated.", "success");
      } catch (error) {
        notify(error.message, "danger");
      }
    };
  }

  const resetButton = byId("reset-demo");
  if (resetButton) {
    resetButton.onclick = function () {
      window.bankApp.reset();
      renderAll();
      notify("Demo data has been reset.", "info");
    };
  }
}

function renderAll() {
  renderMetrics();
  const page = document.body.dataset.page;
  if (page === "dashboard") {
    renderDashboard();
  }
  if (page === "customers") {
    renderCustomersPage();
  }
  if (page === "payments") {
    renderPaymentsPage();
  }
  if (page === "loans") {
    renderLoansPage();
  }
  if (page === "admin") {
    renderAdminPage();
  }
}

renderAll();
