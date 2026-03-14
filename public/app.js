// --- Tab switching ---
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');

    if (btn.dataset.tab === 'history') loadHistory();
  });
});

// --- Generate resume ---
const generateBtn = document.getElementById('generate-btn');
const loading = document.getElementById('loading');
const outputPanel = document.getElementById('output-panel');
const outputTitle = document.getElementById('output-title');
const outputContent = document.getElementById('output-content');
const errorMsg = document.getElementById('error-msg');
const copyBtn = document.getElementById('copy-btn');
const clearBtn = document.getElementById('clear-btn');
const jobListingInput = document.getElementById('job-listing');
const guidanceInput = document.getElementById('guidance');

generateBtn.addEventListener('click', async () => {
  const jobListing = jobListingInput.value.trim();
  const guidance = guidanceInput.value.trim();

  if (!jobListing) {
    showError('Please paste a job listing first.');
    return;
  }

  generateBtn.disabled = true;
  loading.classList.remove('hidden');
  outputPanel.classList.add('hidden');
  errorMsg.classList.add('hidden');

  // Clear inputs immediately
  jobListingInput.value = '';
  guidanceInput.value = '';

  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobListing, guidance })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    outputTitle.textContent = `${data.jobTitle} - ${data.company}`;
    outputContent.innerHTML = marked.parse(data.generatedContent);
    outputPanel.classList.remove('hidden');
  } catch (err) {
    showError(err.message);
  } finally {
    generateBtn.disabled = false;
    loading.classList.add('hidden');
  }
});

copyBtn.addEventListener('click', () => {
  const text = outputContent.innerText;
  navigator.clipboard.writeText(text).then(() => {
    copyBtn.textContent = 'Copied!';
    setTimeout(() => copyBtn.textContent = 'Copy to Clipboard', 2000);
  });
});

clearBtn.addEventListener('click', () => {
  outputPanel.classList.add('hidden');
});

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.remove('hidden');
}

// --- History ---
const historyList = document.getElementById('history-list');
const historyDetail = document.getElementById('history-detail');
const backBtn = document.getElementById('back-btn');
const detailTitle = document.getElementById('detail-title');
const detailContent = document.getElementById('detail-content');
const detailCopyBtn = document.getElementById('detail-copy-btn');

async function loadHistory() {
  try {
    const res = await fetch('/api/history');
    const entries = await res.json();

    if (entries.length === 0) {
      historyList.innerHTML = '<p class="empty-state">No resumes generated yet.</p>';
      return;
    }

    historyList.innerHTML = '';
    historyDetail.classList.add('hidden');
    historyList.classList.remove('hidden');

    entries.forEach(entry => {
      const card = document.createElement('div');
      card.className = 'history-card';
      card.innerHTML = `
        <h3>${entry.jobTitle} - ${entry.company}</h3>
        <div class="date">${new Date(entry.date).toLocaleDateString('en-US', {
          year: 'numeric', month: 'long', day: 'numeric',
          hour: '2-digit', minute: '2-digit'
        })}</div>
      `;
      card.addEventListener('click', () => showHistoryDetail(entry.id));
      historyList.appendChild(card);
    });
  } catch (err) {
    console.error('Failed to load history:', err);
  }
}

async function showHistoryDetail(id) {
  try {
    const res = await fetch('/api/history/' + id);
    const entry = await res.json();

    detailTitle.textContent = `${entry.jobTitle} - ${entry.company}`;
    detailContent.innerHTML = marked.parse(entry.generatedContent);

    historyList.classList.add('hidden');
    historyDetail.classList.remove('hidden');
  } catch (err) {
    console.error('Failed to load entry:', err);
  }
}

backBtn.addEventListener('click', () => {
  historyDetail.classList.add('hidden');
  historyList.classList.remove('hidden');
});

detailCopyBtn.addEventListener('click', () => {
  const text = detailContent.innerText;
  navigator.clipboard.writeText(text).then(() => {
    detailCopyBtn.textContent = 'Copied!';
    setTimeout(() => detailCopyBtn.textContent = 'Copy to Clipboard', 2000);
  });
});
