const API_URL = 'http://127.0.0.1:8000';
const DASHBOARDS = {
  client: '../client_dashboard/client_dashboard.html',
  freelancer: '../freelancer_dashboard/freelancer_dashboard.html'
};

const $ = (id) => document.getElementById(id);
const form = $('login-form');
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
  if (data && Array.isArray(data.detail)) return data.detail.map((d) => d.msg).join(' | ');
  return 'Login failed.';
}

// الحسابات المحفوظة عند التسجيل (لأن /login الأصلي لا يرجع الـ role)
function savedAccount(username) {
  try {
    return JSON.parse(localStorage.getItem('accounts') || '{}')[username] || null;
  } catch (_) {
    return null;
  }
}

// يبحث عن معرّف المستخدم في استجابة الباكند بأكثر من اسم محتمل
function extractUserId(data, account) {
  const candidates = [
    data && data.user_id,
    data && data.id,
    data && data.userId,
    data && data.user && (data.user.user_id || data.user.id),
    account && (account.user_id || account.id)
  ];
  const found = candidates.find((v) => v !== undefined && v !== null && v !== '');
  return found === undefined ? null : String(found);
}

async function serverIsUp() {
  try { return (await fetch(API_URL + '/wallet')).ok; } catch (_) { return false; }
}

$('toggle-login-password').addEventListener('click', function () {
  const input = $('password');
  const hidden = input.type === 'password';
  input.type = hidden ? 'text' : 'password';
  this.querySelector('span').textContent = hidden ? 'visibility_off' : 'visibility';
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = $('username').value.trim();
  const password = $('password').value;

  if (!/^[a-zA-Z0-9_]{4,50}$/.test(username)) {
    return showMessage('error', 'Username must be 4-50 characters: letters, numbers, underscores.');
  }
  if (password.length < 8 || password.length > 128) {
    return showMessage('error', 'Password must be 8-128 characters.');
  }

  submitBtn.disabled = true;
  showMessage('info', 'Signing in…');
  try {
    const res = await fetch(API_URL + '/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.status !== 'success') {
      return showMessage('error', extractError(data));
    }

    // للتشخيص: افتح F12 > Console لترى ما يرجعه الباكند فعلًا
    console.log('login response:', data);

    const account = savedAccount(username);
    const role = data.role || (account && account.role) || 'client';
    const page = DASHBOARDS[role];
    if (!page) return showMessage('error', 'No dashboard for role: ' + role);

    const userId = extractUserId(data, account);

    localStorage.setItem('username', username);
    localStorage.setItem('role', role);
    if (userId) {
      localStorage.setItem('user_id', userId);
    } else {
      // لا نترك قيمة قديمة من حساب سابق
      localStorage.removeItem('user_id');
      console.warn('The backend /login did not return a user id. Update server.py to return it.');
    }

    showMessage('success', 'Welcome ' + username + '. Redirecting…');
    setTimeout(() => { window.location.href = page; }, 700);
  } catch (_) {
    showMessage('error', (await serverIsUp())
      ? 'Server internal error. Check the backend terminal.'
      : 'Cannot reach the server at ' + API_URL + '.');
  } finally {
    submitBtn.disabled = false;
  }
});