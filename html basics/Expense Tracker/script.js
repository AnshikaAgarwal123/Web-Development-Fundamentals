// 1. Select DOM Elements
const balanceEl = document.getElementById('balance');
const incomeEl = document.getElementById('total-income');
const expenseEl = document.getElementById('total-expense');
const form = document.getElementById('transaction-form');
const titleInput = document.getElementById('title');
const amountInput = document.getElementById('amount');
const typeInput = document.getElementById('type');
const listEl = document.getElementById('transaction-list');
const clearBtn = document.getElementById('clear-btn');

// 2. Load existing transactions from localStorage (or initialize empty array)
let transactions = JSON.parse(localStorage.getItem('transactions')) || [];

// 3. Save array to localStorage
function saveToLocalStorage() {
  localStorage.setItem('transactions', JSON.stringify(transactions));
}

// 4. Calculate and update Balance, Total Income, and Total Expense
function updateSummary() {
  const income = transactions
    .filter((item) => item.type === 'income')
    .reduce((acc, item) => acc + item.amount, 0);

  const expense = transactions
    .filter((item) => item.type === 'expense')
    .reduce((acc, item) => acc + item.amount, 0);

  const balance = income - expense;

  balanceEl.textContent = `₹${balance.toFixed(2)}`;
  incomeEl.textContent = `+₹${income.toFixed(2)}`;
  expenseEl.textContent = `-₹${expense.toFixed(2)}`;
}

// 5. Render transaction list in the DOM
function renderTransactions() {
  listEl.innerHTML = '';

  if (transactions.length === 0) {
    listEl.innerHTML = '<p style="color:#777; text-align:center; font-size:0.9rem;">No transactions yet.</p>';
    updateSummary();
    return;
  }

  transactions.forEach((transaction) => {
    const li = document.createElement('li');
    li.classList.add(transaction.type);

    const sign = transaction.type === 'income' ? '+' : '-';

    li.innerHTML = `
      <span>${transaction.title}</span>
      <div class="item-right">
        <span class="${transaction.type === 'income' ? 'plus' : 'minus'}">
          ${sign}₹${transaction.amount.toFixed(2)}
        </span>
        <button class="delete-btn" onclick="deleteTransaction(${transaction.id})">✕</button>
      </div>
    `;

    listEl.appendChild(li);
  });

  updateSummary();
}

// 6. Add a new transaction
form.addEventListener('submit', (e) => {
  e.preventDefault();

  const title = titleInput.value.trim();
  const amount = parseFloat(amountInput.value);
  const type = typeInput.value;

  if (!title || isNaN(amount) || amount <= 0) {
    alert('Please enter a valid description and positive amount.');
    return;
  }

  const newTransaction = {
    id: Date.now(), // Unique timestamp ID
    title,
    amount,
    type,
  };

  transactions.push(newTransaction);
  saveToLocalStorage();
  renderTransactions();
  form.reset();
});

// 7. Delete a single transaction by ID
function deleteTransaction(id) {
  transactions = transactions.filter((item) => item.id !== id);
  saveToLocalStorage();
  renderTransactions();
}

// 8. Clear all transactions
clearBtn.addEventListener('click', () => {
  transactions = [];
  localStorage.removeItem('transactions');
  renderTransactions();
});

// Initial app render on page load
renderTransactions();
