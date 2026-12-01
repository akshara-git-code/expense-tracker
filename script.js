
// GET HTML ELEMENTS

const transactionForm = document.getElementById("transaction-form");
const titleInput = document.getElementById("title");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");

const transactionList = document.getElementById("transaction-list");

const balanceElement = document.getElementById("balance");
const incomeElement = document.getElementById("income");
const expensesElement = document.getElementById("expenses");

const searchInput = document.getElementById("search");
const filterInput = document.getElementById("filter");
const dateFilterInput = document.getElementById("date-filter");
const exportButton = document.getElementById("export-btn");

let transactions =
  JSON.parse(localStorage.getItem("transactions")) || [];

let editingId = null;


// DATE FUNCTIONS

function parseTransactionDate(value) {
  if (!value) return null;

  if (typeof value === "string") {
    const match = value.match(
      /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/
    );

    if (match) {
      const first = Number(match[1]);
      const second = Number(match[2]);
      const year = Number(match[3]);

      let day;
      let month;

      if (first > 12) {
        day = first;
        month = second;
      } else if (second > 12) {
        month = first;
        day = second;
      } else {
        day = first;
        month = second;
      }

      const date = new Date(year, month - 1, day);

      if (
        date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
      ) {
        return date;
      }

      return null;
    }
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = parseTransactionDate(value);

  return date ? date.toLocaleDateString() : "Date unavailable";
}


// FIX INVALID OLD DATES

let datesWereUpdated = false;

transactions.forEach(transaction => {
  if (!parseTransactionDate(transaction.date)) {
    transaction.date = new Date().toISOString();
    datesWereUpdated = true;
  }
});

if (datesWereUpdated) {
  localStorage.setItem("transactions", JSON.stringify(transactions));
}


// CHART SETUP

const chartContext = document.getElementById("expenseChart");

let expenseChart = null;

if (chartContext && typeof Chart !== "undefined") {
  expenseChart = new Chart(chartContext, {
    type: "doughnut",
    data: {
      labels: [],
      datasets: [{
        label: "Expenses",
        data: [],
        backgroundColor: [
          "#2563eb",
          "#16a34a",
          "#f97316",
          "#9333ea",
          "#e11d48",
          "#0891b2",
          "#eab308"
        ],
        borderColor: "#ffffff",
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: "bottom"
        }
      }
    }
  });
}


// ADD OR UPDATE TRANSACTION

transactionForm.addEventListener("submit", function(event) {
  event.preventDefault();

  const title = titleInput.value.trim();
  const amount = Number(amountInput.value);
  const type = typeInput.value;
  const category = categoryInput.value;

  if (!title || !Number.isFinite(amount) || amount <= 0) {
    alert("Please enter a valid title and amount.");
    return;
  }

  if (editingId !== null) {
    const transaction = transactions.find(
      item => String(item.id) === String(editingId)
    );

    if (transaction) {
      transaction.title = title;
      transaction.amount = amount;
      transaction.type = type;
      transaction.category = category;
    }

    editingId = null;

    transactionForm.querySelector(
      "button[type='submit']"
    ).textContent = "Add Transaction";

  } else {
    transactions.push({
      id: Date.now(),
      title,
      amount,
      type,
      category,
      date: new Date().toISOString()
    });
  }

  saveTransactions();
  transactionForm.reset();

  displayTransactions();
  updateSummary();
  updateChart();
});


// DISPLAY TRANSACTIONS

function displayTransactions() {
  const searchText = searchInput.value.toLowerCase();
  const filterValue = filterInput.value;
  const dateFilter = dateFilterInput.value;

  const today = new Date();

  const startOfToday = new Date(today);
  startOfToday.setHours(0, 0, 0, 0);

  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(
    startOfWeek.getDate() - startOfWeek.getDay()
  );

  const startOfNextWeek = new Date(startOfWeek);
  startOfNextWeek.setDate(startOfNextWeek.getDate() + 7);

  const filteredTransactions = transactions.filter(transaction => {
    const title = String(transaction.title || "").toLowerCase();
    const category = String(transaction.category || "").toLowerCase();

    const matchesSearch =
      title.includes(searchText) ||
      category.includes(searchText);

    const matchesType =
      filterValue === "all" ||
      transaction.type === filterValue;

    const date = parseTransactionDate(transaction.date);

    let matchesDate = true;

    if (dateFilter !== "all") {
      if (!date) {
        matchesDate = false;
      } else if (dateFilter === "today") {
        matchesDate =
          date >= startOfToday && date < startOfTomorrow;
      } else if (dateFilter === "week") {
        matchesDate =
          date >= startOfWeek && date < startOfNextWeek;
      } else if (dateFilter === "month") {
        matchesDate =
          date.getMonth() === today.getMonth() &&
          date.getFullYear() === today.getFullYear();
      }
    }

    return matchesSearch && matchesType && matchesDate;
  });

  transactionList.innerHTML = "";

  if (filteredTransactions.length === 0) {
    transactionList.innerHTML = "<li>No transactions found.</li>";
    return;
  }

  filteredTransactions.forEach(transaction => {
    const li = document.createElement("li");

    const details = document.createElement("span");

    const sign = transaction.type === "income" ? "+" : "-";

    details.textContent =
      `${transaction.title} (${transaction.category}) - ` +
      `${sign}₹${Number(transaction.amount).toFixed(2)} | ` +
      `${formatDate(transaction.date)}`;

    const buttons = document.createElement("div");

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.className = "edit-btn";
    editButton.addEventListener("click", () => {
      editTransaction(transaction.id);
    });

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.className = "delete-btn";
    deleteButton.addEventListener("click", () => {
      deleteTransaction(transaction.id);
    });

    buttons.appendChild(editButton);
    buttons.appendChild(deleteButton);

    li.appendChild(details);
    li.appendChild(buttons);

    transactionList.appendChild(li);
  });
}


// EDIT TRANSACTION

function editTransaction(id) {
  const transaction = transactions.find(
    item => String(item.id) === String(id)
  );

  if (!transaction) return;

  titleInput.value = transaction.title;
  amountInput.value = transaction.amount;
  typeInput.value = transaction.type;
  categoryInput.value = transaction.category;

  editingId = id;

  transactionForm.querySelector(
    "button[type='submit']"
  ).textContent = "Update Transaction";

  titleInput.focus();
}


// DELETE TRANSACTION

function deleteTransaction(id) {
  const confirmed = confirm("Are you sure you want to delete this transaction?");

  if (!confirmed) return;

  transactions = transactions.filter(
    item => String(item.id) !== String(id)
  );

  if (String(editingId) === String(id)) {
    editingId = null;
    transactionForm.reset();

    transactionForm.querySelector(
      "button[type='submit']"
    ).textContent = "Add Transaction";
  }

  saveTransactions();
  displayTransactions();
  updateSummary();
  updateChart();
}


// UPDATE SUMMARY

function updateSummary() {
  const income = transactions
    .filter(item => item.type === "income")
    .reduce((total, item) => total + Number(item.amount), 0);

  const expenses = transactions
    .filter(item => item.type === "expense")
    .reduce((total, item) => total + Number(item.amount), 0);

  balanceElement.textContent = `₹${(income - expenses).toFixed(2)}`;
  incomeElement.textContent = `₹${income.toFixed(2)}`;
  expensesElement.textContent = `₹${expenses.toFixed(2)}`;
}


// UPDATE CHART

function updateChart() {
  if (!expenseChart) return;

  const categoryTotals = {};

  transactions
    .filter(item => item.type === "expense")
    .forEach(item => {
      const category = item.category || "Other";

      categoryTotals[category] =
        (categoryTotals[category] || 0) + Number(item.amount);
    });

  expenseChart.data.labels = Object.keys(categoryTotals);
  expenseChart.data.datasets[0].data = Object.values(categoryTotals);

  expenseChart.update();
}


// SAVE TRANSACTIONS

function saveTransactions() {
  localStorage.setItem("transactions", JSON.stringify(transactions));
}


// EXPORT TO CSV

function exportCSV() {
  if (transactions.length === 0) {
    alert("There are no transactions to export.");
    return;
  }

  const headers = [
    "Title",
    "Amount",
    "Type",
    "Category",
    "Date"
  ];

  function escapeCSV(value) {
    let text = String(value ?? "");

    // Prevent spreadsheet formula injection
    if (/^[=+\-@\t\r]/.test(text)) {
      text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
  }

  const rows = transactions.map(transaction => [
    transaction.title,
    Number(transaction.amount).toFixed(2),
    transaction.type,
    transaction.category,
    formatDate(transaction.date)
  ]);

  const csvContent = [
    headers.map(escapeCSV).join(","),
    ...rows.map(row => row.map(escapeCSV).join(","))
  ].join("\r\n");

  const blob = new Blob(
    ["\uFEFF" + csvContent],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "expense-transactions.csv";

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}


// EVENT LISTENERS

searchInput.addEventListener("input", displayTransactions);
filterInput.addEventListener("change", displayTransactions);
dateFilterInput.addEventListener("change", displayTransactions);

exportButton.addEventListener("click", exportCSV);


// INITIALIZE APP

transactionForm.querySelector(
  "button[type='submit']"
).textContent = "Add Transaction";

displayTransactions();
updateSummary();
updateChart();



