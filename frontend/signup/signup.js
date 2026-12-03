const API_URL = 'http://127.0.0.1:8000';
const DASHBOARDS = {
  client: '../client_dashboard/client_dashboard.html',
  freelancer: '../freelancer_dashboard/freelancer_dashboard.html'
};

const $ = (id) => document.getElementById(id);
const form = $('signup-form');
const submitBtn = form.querySelector('button[type="submit"]');

function showMessage(type, text) {
  const styles = {
    error:   ['bg-error-container border-error text-on-error-container', 'text-error', 'error'],
    success: ['bg-success-container border-success text-on-success-container', 'text-success', 'check_circle'],
    info:    ['bg-surface-container-high border-outline-variant text-on-surface', 'text-primary', 'info']
  }[type];
  const box = $('message');
  box.className = 'items-start gap-gutter-sm p-gutter-md rounded-md border ' + styles[0];
  box.style.display = 'flex';
  $('message-icon').className = 'material-symbols-outlined text-title-md shrink-0 ' + styles[1];
  $('message-icon').textContent = styles[2];
  $('message-text').textContent = text;
}

function extractError(data) {
  if (data && typeof data.detail === 'string') return data.detail;
  if (data && Array.isArray(data.detail)) {
    return data.detail.map((d) => d.msg.replace(/^Value error, /, '')).join(' | ');
  }
  return 'Could not create the account.';
}

function saveAccount(username, role, userId) {
  let accounts = {};
  try { accounts = JSON.parse(localStorage.getItem('accounts') || '{}'); } catch (_) {}
  accounts[username] = { role, user_id: userId };
  localStorage.setItem('accounts', JSON.stringify(accounts));
}

// نفس شروط schemas.py
function validate(username, email, password) {
  if (!/^[a-zA-Z0-9_]{4,50}$/.test(username)) return 'Username must be 4-50 characters: letters, numbers, underscores.';
  if (!email || !$('email').checkValidity()) return 'Please enter a valid email address.';
  if (password.length < 8 || password.length > 128) return 'Password must be 8-128 characters.';
  if (!/[A-Z]/.test(password)) return 'Password must contain an uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must contain a lowercase letter.';
  if (!/\d/.test(password)) return 'Password must contain a number.';
  return null;
}

$('toggle-signup-password').addEventListener('click', function () {
  const input = $('password');
  const hidden = input.type === 'password';
  input.type = hidden ? 'text' : 'password';
  this.querySelector('span').textContent = hidden ? 'visibility_off' : 'visibility';
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = $('username').value.trim();
  const email = $('email').value.trim();
  const password = $('password').value;
  const role = $('role').value;

  const error = validate(username, email, password);
  if (error) return showMessage('error', error);

  submitBtn.disabled = true;
  showMessage('info', 'Creating your account…');
  try {
    const res = await fetch(API_URL + '/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password, role })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showMessage('error', extractError(data));
      submitBtn.disabled = false;
      return;
    }

    // دخول تلقائي بعد التسجيل
    saveAccount(username, role, data.user_id);
    localStorage.setItem('username', username);
    localStorage.setItem('role', role);

    showMessage('success', 'Account created. Welcome ' + username + '…');
    setTimeout(() => { window.location.href = DASHBOARDS[role]; }, 700);
  } catch (_) {
    showMessage('error', 'Request failed. Make sure the backend is running and check its terminal.');
    submitBtn.disabled = false;
  }
});