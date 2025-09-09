function showNotification(message, type) {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
}

function login() {
    const form = document.getElementById('login-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        const status = document.getElementById('login-status');

        try {
            const response = await fetch('/api/phrases', {
                headers: {
                    'Authorization': 'Basic ' + btoa(`${username}:${password}`)
                }
            });
            if (response.ok) {
                showNotification('ورود موفق!', 'success');
                localStorage.setItem('auth', btoa(`${username}:${password}`));
                document.getElementById('login-container').hidden = true;
                document.getElementById('main-container').hidden = false;
                loadPhrases();
            } else {
                const error = await response.json();
                showNotification(error.error || 'خطا در ورود', 'error');
                status.textContent = error.error || 'خطا در ورود';
            }
        } catch (error) {
            showNotification('خطا در ارتباط با سرور', 'error');
            status.textContent = 'خطا در ارتباط با سرور';
        }
    });
}

function logout() {
    const logoutBtn = document.getElementById('logout-btn');
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('auth');
        document.getElementById('main-container').hidden = true;
        document.getElementById('admin-panel').hidden = true;
        document.getElementById('login-container').hidden = false;
        document.getElementById('login-status').textContent = '';
        showNotification('خروج موفق!', 'success');
    });
}

// این تابع در main.js فراخوانی می‌شه
function checkAdmin() {
    const username = atob(localStorage.getItem('auth') || '').split(':')[0];
    if (username === 'telecomsoft') {
        document.getElementById('settings-btn').hidden = false;
    }
}
