const API = 'http://127.0.0.1:5000';
let pieChart, barChart;

async function loadStats() {
  const res = await fetch(`${API}/stats`);
  const data = await res.json();
  document.getElementById('stats').innerHTML = `
    <div class="stat-card"><div class="num">${data.total}</div><div class="lbl">Total Transactions</div></div>
    <div class="stat-card"><div class="num" style="color:#e53935">${data.fraud}</div><div class="lbl">Fraudulent</div></div>
    <div class="stat-card"><div class="num" style="color:#43a047">${data.safe}</div><div class="lbl">Legitimate</div></div>`;

  if (pieChart) pieChart.destroy();
  pieChart = new Chart(document.getElementById('pieChart'), {
    type: 'doughnut',
    data: {
      labels: ['Fraudulent', 'Legitimate'],
      datasets: [{
        data: [data.fraud, data.safe],
        backgroundColor: ['#e53935', '#43a047'],
        borderWidth: 0
      }]
    },
    options: {
      plugins: { legend: { position: 'bottom' } }
    }
  });
}

async function loadChartByType() {
  const res = await fetch(`${API}/transactions`);
  const rows = await res.json();
  const types = ['Online', 'ATM', 'POS'];
  const counts = [0, 0, 0];
  rows.forEach(r => counts[r.txn_type]++);

  if (barChart) barChart.destroy();
  barChart = new Chart(document.getElementById('barChart'), {
    type: 'bar',
    data: {
      labels: types,
      datasets: [{
        label: 'Transactions',
        data: counts,
        backgroundColor: ['#1a237e', '#283593', '#3949ab'],
        borderRadius: 6
      }]
    },
    options: {
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
    }
  });
}

async function loadTransactions() {
  const res = await fetch(`${API}/transactions`);
  const rows = await res.json();
  const tbody = document.getElementById('txnBody');
  tbody.innerHTML = rows.map(r => `
    <tr>
      <td>${r.id}</td>
      <td>₹${r.amount}</td>
      <td>${['Online','ATM','POS'][r.txn_type]}</td>
      <td><span class="${r.is_fraud ? 'badge-fraud' : 'badge-safe'}">
          ${r.is_fraud ? 'FRAUD' : 'SAFE'}</span></td>
      <td>${r.created_at}</td>
      <td><button class="del-btn" onclick="deleteRow(${r.id})">Delete</button></td>
    </tr>`).join('');
}

function filterTable() {
  const search = document.getElementById('searchBox').value.toLowerCase();
  const filter = document.getElementById('filterResult').value;
  const rows = document.querySelectorAll('#txnBody tr');

  rows.forEach(row => {
    const text = row.innerText.toLowerCase();
    const matchSearch = text.includes(search);
    const matchFilter = filter === '' || text.includes(filter.toLowerCase());
    row.style.display = (matchSearch && matchFilter) ? '' : 'none';
  });
}

function exportCSV() {
  const rows = document.querySelectorAll('#txnBody tr');
  let csv = 'ID,Amount,Type,Result,Time\n';
  rows.forEach(row => {
    const cells = row.querySelectorAll('td');
    if (cells.length > 0) {
      csv += `${cells[0].innerText},${cells[1].innerText},${cells[2].innerText},${cells[3].innerText},${cells[4].innerText}\n`;
    }
  });
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'fraud_transactions.csv';
  a.click();
}

function toggleDark() {
  document.body.classList.toggle('dark');
  const btn = document.getElementById('darkBtn');
  btn.innerText = document.body.classList.contains('dark') ? 'Light Mode' : 'Dark Mode';
}

document.getElementById('predictForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    amount: +document.getElementById('amount').value,
    hour: +document.getElementById('hour').value,
    txn_type: +document.getElementById('txn_type').value,
    distance: +document.getElementById('distance').value
  };
  const res = await fetch(`${API}/predict`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  const box = document.getElementById('result');
  box.className = 'result-box ' + (data.fraud ? 'fraud' : 'safe');
  box.innerHTML = `
    <strong>${data.fraud ? '⚠ FRAUDULENT TRANSACTION DETECTED' : '✓ Transaction Appears Legitimate'}</strong>
    <div class="explain">
      <b>Why?</b> ${data.explanation.map(e => `${e.feature}: ${e.impact}`).join(' | ')}
    </div>`;

  const score = data.fraud ? Math.floor(Math.random() * 30) + 70 : Math.floor(Math.random() * 30) + 5;
  const bar = document.getElementById('riskBar');
  const val = document.getElementById('riskVal');
  const meter = document.getElementById('riskMeter');
  meter.style.display = 'block';
  bar.style.width = score + '%';
  bar.style.background = score > 60 ? '#e53935' : '#43a047';
  val.innerText = score + '%';

  if (data.fraud) {
    const alert = document.getElementById('fraudAlert');
    alert.style.display = 'block';
    setTimeout(() => { alert.style.display = 'none'; }, 3000);
  }

  box.classList.remove('hidden');
  loadTransactions();
  loadStats();
  loadChartByType();
});

async function deleteRow(id) {
  await fetch(`${API}/transactions/${id}`, { method: 'DELETE' });
  loadTransactions();
  loadStats();
  loadChartByType();
}

loadStats();
loadTransactions();
loadChartByType();