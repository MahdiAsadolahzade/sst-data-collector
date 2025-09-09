function showNotification(message, type) {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
}

function loadAdmin() {
    const form = document.getElementById('add-phrase-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newPhrase = document.getElementById('new-phrase').value;
        const status = document.getElementById('admin-status');
        const auth = localStorage.getItem('auth');

        try {
            const response = await fetch('/api/phrases', {
                method: 'POST',
                headers: {
                    'Authorization': 'Basic ' + auth,
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: new URLSearchParams({ 'new_phrase': newPhrase })
            });
            const result = await response.json();
            if (response.ok) {
                showNotification('جمله با موفقیت اضافه شد', 'success');
                status.textContent = 'جمله با موفقیت اضافه شد';
                document.getElementById('new-phrase').value = '';
                loadPhrases();
            } else {
                showNotification(result.error || 'خطا در افزودن جمله', 'error');
                status.textContent = result.error || 'خطا در افزودن جمله';
            }
        } catch (error) {
            showNotification('خطا در ارتباط با سرور', 'error');
            status.textContent = 'خطا در ارتباط با سرور';
        }
    });
}

function renderPhrases(phrases) {
    const tbody = document.querySelector('#phrases-table tbody');
    tbody.innerHTML = '';
    phrases.forEach((phrase, index) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${index + 1}</td>
            <td>${phrase}</td>
            <td>
                <button onclick="editPhrase(${index})" class="btn btn-primary">ویرایش</button>
                <button onclick="deletePhrase(${index})" class="btn btn-danger">حذف</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

async function editPhrase(index) {
    const newPhrase = prompt('جمله جدید را وارد کنید:', phrases[index]);
    if (!newPhrase || newPhrase.trim().length < 5 || newPhrase.trim().length > 200) {
        showNotification('جمله باید بین ۵ تا ۲۰۰ کاراکتر باشد', 'error');
        return;
    }
    const auth = localStorage.getItem('auth');
    try {
        const response = await fetch(`/api/phrases/${index}`, {
            method: 'PUT',
            headers: {
                'Authorization': 'Basic ' + auth,
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({ 'new_phrase': newPhrase.trim() })
        });
        const result = await response.json();
        if (response.ok) {
            showNotification('جمله با موفقیت ویرایش شد', 'success');
            loadPhrases();
        } else {
            showNotification(result.error || 'خطا در ویرایش جمله', 'error');
        }
    } catch (error) {
        showNotification('خطا در ارتباط با سرور', 'error');
    }
}


async function deletePhrase(index) {
    if (!confirm('آیا مطمئن هستید که می‌خواهید این جمله را حذف کنید؟')) return;
    const auth = localStorage.getItem('auth');
    try {
        const response = await fetch(`/api/phrases/${index}`, {
            method: 'DELETE',
            headers: { 'Authorization': 'Basic ' + auth }
        });
        const result = await response.json();
        if (response.ok) {
            showNotification('جمله با موفقیت حذف شد', 'success');
            loadPhrases();
        } else {
            showNotification(result.error || 'خطا در حذف جمله', 'error');
        }
    } catch (error) {
        showNotification('خطا در ارتباط با سرور', 'error');
    }
}