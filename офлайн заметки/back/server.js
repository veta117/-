const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

const DATA_FILE = path.join(__dirname, 'data', 'requests.json');

// Инициализация файла данных
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
}

// Чтение данных
function readData() {
    const data = fs.readFileSync(DATA_FILE);
    return JSON.parse(data);
}

// Запись данных
function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// GET /api/requests - получить все заявки
app.get('/api/requests', (req, res) => {
    try {
        const requests = readData();
        res.status(200).json(requests);
    } catch (error) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// GET /api/requests/:id - получить одну заявку
app.get('/api/requests/:id', (req, res) => {
    try {
        const requests = readData();
        const request = requests.find(r => r.id === parseInt(req.params.id));
        
        if (!request) {
            return res.status(404).json({ error: 'Заявка не найдена' });
        }
        
        res.status(200).json(request);
    } catch (error) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// POST /api/requests - создать заявку
app.post('/api/requests', (req, res) => {
    try {
        const { title, description, priority, status, clientName, clientPhone } = req.body;
        
        // Валидация
        if (!title || !title.trim()) {
            return res.status(422).json({ error: 'Заголовок обязателен' });
        }
        
        if (!description || !description.trim()) {
            return res.status(422).json({ error: 'Описание обязательно' });
        }
        
        const requests = readData();
        
        const newRequest = {
            id: Date.now(),
            title: title.trim(),
            description: description.trim(),
            priority: priority || 'medium',
            status: status || 'new',
            clientName: clientName || '',
            clientPhone: clientPhone || '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            synced: true
        };
        
        requests.push(newRequest);
        writeData(requests);
        
        res.status(201).json(newRequest);
    } catch (error) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// PATCH /api/requests/:id - обновить заявку
app.patch('/api/requests/:id', (req, res) => {
    try {
        const requests = readData();
        const index = requests.findIndex(r => r.id === parseInt(req.params.id));
        
        if (index === -1) {
            return res.status(404).json({ error: 'Заявка не найдена' });
        }
        
        const allowed = ['title', 'description', 'priority', 'status', 'clientName', 'clientPhone'];
        
        allowed.forEach(field => {
            if (req.body[field] !== undefined) {
                requests[index][field] = req.body[field];
            }
        });
        
        requests[index].updatedAt = new Date().toISOString();
        requests[index].synced = true;
        
        writeData(requests);
        
        res.status(200).json(requests[index]);
    } catch (error) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// DELETE /api/requests/:id - удалить заявку
app.delete('/api/requests/:id', (req, res) => {
    try {
        const requests = readData();
        const filtered = requests.filter(r => r.id !== parseInt(req.params.id));
        
        if (filtered.length === requests.length) {
            return res.status(404).json({ error: 'Заявка не найдена' });
        }
        
        writeData(filtered);
        
        res.status(204).send();
    } catch (error) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// POST /api/sync - синхронизация офлайн-заявок
app.post('/api/sync', (req, res) => {
    try {
        const offlineRequests = req.body;
        const serverRequests = readData();
        
        // Добавляем только новые заявки
        offlineRequests.forEach(offReq => {
            const exists = serverRequests.find(sr => sr.id === offReq.id);
            if (!exists && !offReq.synced) {
                offReq.synced = true;
                offReq.updatedAt = new Date().toISOString();
                serverRequests.push(offReq);
            }
        });
        
        writeData(serverRequests);
        
        res.status(200).json({ message: 'Синхронизация завершена', count: offlineRequests.length });
    } catch (error) {
        res.status(500).json({ error: 'Ошибка синхронизации' });
    }
});

app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});