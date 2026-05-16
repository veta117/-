const API_URL = 'http://localhost:3000/api';

let requests = [];
let pendingRequests = []; // Несинхронизированные заявки
let isOnline = navigator.onLine;

// Загрузка сохранённых черновиков из localStorage
function loadFromLocalStorage() {
    const saved = localStorage.getItem('pendingRequests');
    if (saved) {
        pendingRequests = JSON.parse(saved);
    }
    
    const savedRequests = localStorage.getItem('syncedRequests');
    if (savedRequests) {
        requests = JSON.parse(savedRequests);
    }
}

// Сохранение в localStorage
function saveToLocalStorage() {
    localStorage.setItem('pendingRequests', JSON.stringify(pendingRequests));
    localStorage.setItem('syncedRequests', JSON.stringify(requests));
}

// Обновление статуса онлайн/офлайн
function updateOnlineStatus() {
    const statusDiv = document.getElementById('onlineStatus');
    const indicator = statusDiv.querySelector('.status-indicator');
    const text = statusDiv.querySelector('span:last-child');
    
    if (navigator.onLine) {
        indicator.className = 'status-indicator online';
        text.textContent = 'Онлайн';
        isOnline = true;
        syncWithServer();
    } else {
        indicator.className = 'status-indicator offline';
        text.textContent = 'Офлайн';
        isOnline = false;
    }
}

// Получение заявок с сервера
async function fetchFromServer() {
    if (!navigator.onLine) return null;
    
    try {
        const response = await fetch(`${API_URL}/requests`);
        if (response.ok) {
            const serverRequests = await response.json();
            requests = serverRequests;
            saveToLocalStorage();
            return serverRequests;
        }
    } catch (error) {
        console.log('Ошибка загрузки с сервера:', error);
    }
    return null;
}

// Синхронизация с сервером
async function syncWithServer() {
    if (!navigator.onLine || pendingRequests.length === 0) return;
    
    console.log('Синхронизация...');
    updatePendingBadge();
    
    try {
        const response = await fetch(`${API_URL}/sync`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pendingRequests)
        });
        
        if (response.ok) {
            // Получаем свежие данные с сервера
            await fetchFromServer();
            pendingRequests = [];
            saveToLocalStorage();
            renderRequests();
            updatePendingBadge();
            console.log('Синхронизация завершена');
        }
    } catch (error) {
        console.log('Ошибка синхронизации:', error);
    }
}

// Создание заявки (офлайн + онлайн)
async function createRequest(requestData) {
    const newRequest = {
        id: Date.now(),
        ...requestData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        synced: false
    };
    
    if (navigator.onLine) {
        try {
            const response = await fetch(`${API_URL}/requests`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestData)
            });
            
            if (response.ok) {
                const saved = await response.json();
                await fetchFromServer();
                renderRequests();
                return saved;
            }
        } catch (error) {
            console.log('Ошибка сохранения, сохраняем локально');
        }
    }
    
    // Офлайн или ошибка — сохраняем локально
    pendingRequests.push(newRequest);
    requests.push(newRequest);
    saveToLocalStorage();
    renderRequests();
    updatePendingBadge();
    return newRequest;
}

// Обновление заявки
async function updateRequest(id, updates) {
    if (navigator.onLine) {
        try {
            const response = await fetch(`${API_URL}/requests/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates)
            });
            
            if (response.ok) {
                await fetchFromServer();
                renderRequests();
                return;
            }
        } catch (error) {
            console.log('Ошибка обновления');
        }
    }
    
    // Локальное обновление
    const index = requests.findIndex(r => r.id === id);
    if (index !== -1) {
        requests[index] = { ...requests[index], ...updates, synced: false };
        saveToLocalStorage();
        
        const pendingIndex = pendingRequests.findIndex(p => p.id === id);
        if (pendingIndex !== -1) {
            pendingRequests[pendingIndex] = { ...pendingRequests[pendingIndex], ...updates };
        } else {
            pendingRequests.push(requests[index]);
        }
        saveToLocalStorage();
        renderRequests();
        updatePendingBadge();
    }
}

// Удаление заявки
async function deleteRequest(id) {
    if (navigator.onLine) {
        try {
            await fetch(`${API_URL}/requests/${id}`, { method: 'DELETE' });
            await fetchFromServer();
            renderRequests();
            return;
        } catch (error) {
            console.log('Ошибка удаления');
        }
    }
    
    // Локальное удаление
    requests = requests.filter(r => r.id !== id);
    pendingRequests = pendingRequests.filter(p => p.id !== id);
    saveToLocalStorage();
    renderRequests();
    updatePendingBadge();
}

// Отображение заявок
function renderRequests() {
    const container = document.getElementById('requestsList');
    const statusFilter = document.getElementById('statusFilter').value;
    const priorityFilter = document.getElementById('priorityFilter').value;
    
    let filtered = [...requests];
    
    if (statusFilter !== 'all') {
        filtered = filtered.filter(r => r.status === statusFilter);
    }
    
    if (priorityFilter !== 'all') {
        filtered = filtered.filter(r => r.priority === priorityFilter);
    }
    
    filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    if (filtered.length === 0) {
        container.innerHTML = '<div class="loading">Нет заявок</div>';
        return;
    }
    
    container.innerHTML = filtered.map(request => {
        const pendingClass = !request.synced ? 'pending-sync' : '';
        return `
            <div class="request-card ${pendingClass}" data-id="${request.id}">
                <div class="request-header">
                    <div class="request-title">${escapeHtml(request.title)}</div>
                    <div class="priority priority-${request.priority}">
                        ${request.priority === 'high' ? 'Высокий' : request.priority === 'medium' ? 'Средний' : 'Низкий'}
                    </div>
                </div>
                <div class="status-badge status-${request.status}">
                    ${request.status === 'new' ? 'Новая' : request.status === 'in_progress' ? 'В работе' : 'Завершена'}
                </div>
                <div class="request-description">${escapeHtml(request.description.substring(0, 150))}${request.description.length > 150 ? '...' : ''}</div>
                ${request.clientName ? `<div class="request-meta">Автор: ${escapeHtml(request.clientName)}</div>` : ''}
                <div class="request-meta">Дата: ${new Date(request.createdAt).toLocaleString()}</div>
                ${!request.synced ? '<div class="request-meta" style="color:#f39c12;">Ожидает синхронизации</div>' : ''}
                <div class="request-actions">
                    <button class="btn btn-secondary edit-btn" data-id="${request.id}">Редактировать</button>
                    <button class="btn btn-danger delete-btn" data-id="${request.id}">Удалить</button>
                </div>
            </div>
        `;
    }).join('');
    
    // Назначаем обработчики
    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', () => openEditModal(parseInt(btn.dataset.id)));
    });
    
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (confirm('Удалить заявку?')) {
                deleteRequest(parseInt(btn.dataset.id));
            }
        });
    });
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

function updatePendingBadge() {
    const badge = document.getElementById('pendingBadge');
    const pendingCount = pendingRequests.length;
    
    if (pendingCount > 0) {
        badge.style.display = 'block';
        badge.textContent = `Есть ${pendingCount} несинхронизированн${pendingCount === 1 ? 'ая заявка' : 'ых заявок'}`;
    } else {
        badge.style.display = 'none';
    }
}

// Модальное окно
const modal = document.getElementById('modal');
const addBtn = document.getElementById('addBtn');
const cancelBtn = document.getElementById('cancelBtn');
const closeSpan = document.querySelector('.close');
const form = document.getElementById('requestForm');

function openAddModal() {
    document.getElementById('modalTitle').textContent = 'Новая заявка';
    document.getElementById('requestId').value = '';
    form.reset();
    document.getElementById('priority').value = 'medium';
    document.getElementById('status').value = 'new';
    modal.style.display = 'block';
}

function openEditModal(id) {
    const request = requests.find(r => r.id === id);
    if (!request) return;
    
    document.getElementById('modalTitle').textContent = 'Редактировать заявку';
    document.getElementById('requestId').value = request.id;
    document.getElementById('title').value = request.title;
    document.getElementById('description').value = request.description;
    document.getElementById('clientName').value = request.clientName || '';
    document.getElementById('clientPhone').value = request.clientPhone || '';
    document.getElementById('priority').value = request.priority;
    document.getElementById('status').value = request.status;
    modal.style.display = 'block';
}

function closeModal() {
    modal.style.display = 'none';
    form.reset();
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = document.getElementById('requestId').value;
    const formData = {
        title: document.getElementById('title').value,
        description: document.getElementById('description').value,
        clientName: document.getElementById('clientName').value,
        clientPhone: document.getElementById('clientPhone').value,
        priority: document.getElementById('priority').value,
        status: document.getElementById('status').value
    };
    
    if (id) {
        await updateRequest(parseInt(id), formData);
    } else {
        await createRequest(formData);
    }
    
    closeModal();
});

addBtn.onclick = openAddModal;
cancelBtn.onclick = closeModal;
closeSpan.onclick = closeModal;
window.onclick = (e) => { if (e.target === modal) closeModal(); };

// Фильтры
document.getElementById('statusFilter').addEventListener('change', renderRequests);
document.getElementById('priorityFilter').addEventListener('change', renderRequests);

// Инициализация
window.addEventListener('load', async () => {
    loadFromLocalStorage();
    updateOnlineStatus();
    
    if (navigator.onLine) {
        await fetchFromServer();
    }
    
    renderRequests();
});

window.addEventListener('online', () => {
    updateOnlineStatus();
    syncWithServer();
    fetchFromServer().then(() => renderRequests());
});

window.addEventListener('offline', updateOnlineStatus);

// Периодическая синхронизация
setInterval(() => {
    if (navigator.onLine && pendingRequests.length > 0) {
        syncWithServer();
    }
}, 30000);