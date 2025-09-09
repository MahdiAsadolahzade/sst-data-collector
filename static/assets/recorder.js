let mediaRecorder;
let audioChunks = [];

function showNotification(message, type) {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
}

function setupRecorder() {
    const startBtn = document.getElementById('start-record');
    const stopBtn = document.getElementById('stop-record');
    const status = document.getElementById('status');
    const progress = document.getElementById('progress');
    if (!startBtn || !stopBtn || !status || !progress) return;

    navigator.mediaDevices.getUserMedia({ audio: true })
        .then(stream => {
            mediaRecorder = new MediaRecorder(stream);
            mediaRecorder.ondataavailable = e => {
                audioChunks.push(e.data);
            };
            mediaRecorder.onstop = async () => {
                const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                audioChunks = [];
                const text = document.getElementById('text-select').value;
                if (!text) {
                    showNotification('لطفاً یک جمله انتخاب کنید', 'error');
                    status.textContent = 'لطفاً یک جمله انتخاب کنید';
                    return;
                }

                const formData = new FormData();
                formData.append('audio', audioBlob, 'recording.webm');
                formData.append('text', text);

                try {
                    progress.classList.remove('hidden');
                    const progressBar = progress.querySelector('.progress-bar');
                    progressBar.style.width = '0%';
                    const auth = localStorage.getItem('auth');
                    const response = await fetch('/api/upload', {
                        method: 'POST',
                        headers: { 'Authorization': 'Basic ' + auth },
                        body: formData
                    });
                    const result = await response.json();
                    progressBar.style.width = '100%';
                    setTimeout(() => progress.classList.add('hidden'), 500);
                    if (response.ok) {
                        showNotification(result.message || 'فایل صوتی با موفقیت ارسال شد', 'success');
                        status.textContent = result.message || 'فایل صوتی با موفقیت ارسال شد';
                    } else {
                        showNotification(result.error || 'خطا در ارسال فایل صوتی', 'error');
                        status.textContent = result.error || 'خطا در ارسال فایل صوتی';
                    }
                } catch (error) {
                    showNotification('خطا در ارتباط با سرور', 'error');
                    status.textContent = 'خطا در ارتباط با سرور';
                    progress.classList.add('hidden');
                }
            };
        })
        .catch(error => {
            showNotification('خطا در دسترسی به میکروفون', 'error');
            status.textContent = 'خطا در دسترسی به میکروفون';
        });

    startBtn.addEventListener('click', () => {
        if (mediaRecorder && mediaRecorder.state !== 'recording') {
            mediaRecorder.start();
            startBtn.disabled = true;
            stopBtn.disabled = false;
            status.textContent = 'در حال ضبط...';
            showNotification('ضبط شروع شد', 'success');
        }
    });

    stopBtn.addEventListener('click', () => {
        if (mediaRecorder && mediaRecorder.state === 'recording') {
            mediaRecorder.stop();
            startBtn.disabled = false;
            stopBtn.disabled = true;
            status.textContent = 'در حال ارسال...';
        }
    });
}