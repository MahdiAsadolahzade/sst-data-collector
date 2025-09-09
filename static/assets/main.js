async function loadPhrases() {
    const select = document.getElementById('text-select');
    const phraseCount = document.getElementById('phrase-count');
    const auth = localStorage.getItem('auth');

    try {
        const response = await fetch('/api/phrases', {
            headers: { 'Authorization': 'Basic ' + auth }
        });
        const data = await response.json();
        if (response.ok) {
            phrases = data; // 👈 اینجا phrases رو آپدیت می‌کنیم
            select.innerHTML = '<option value="">-- انتخاب کنید --</option>';
            phrases.forEach(phrase => {
                const option = document.createElement('option');
                option.value = phrase;
                option.textContent = phrase;
                select.appendChild(option);
            });
            phraseCount.textContent = phrases.length;
            renderPhrases(phrases); 
            checkAdmin(); 
        } else {
            showNotification(data.error || 'خطا در لود جملات', 'error');
        }
    } catch (error) {
        showNotification('خطا در ارتباط با سرور', 'error');
    }
}


document.addEventListener('DOMContentLoaded', () => {
    login();
    logout();
    loadAdmin();
    setupRecorder();

    const settingsBtn = document.getElementById('settings-btn');
    const adminModal = document.getElementById('admin-modal');
    const closeAdmin = document.getElementById('close-admin');

    settingsBtn.addEventListener('click', () => {
        adminModal.classList.remove('hidden');
    });

    closeAdmin.addEventListener('click', () => {
        adminModal.classList.add('hidden');
    });

    window.addEventListener('click', (e) => {
        if (e.target === adminModal) {
            adminModal.classList.add('hidden');
        }
    });

    if (localStorage.getItem('auth')) {
        document.getElementById('login-container').hidden = true;
        document.getElementById('main-container').hidden = false;
        loadPhrases();
    }
});
