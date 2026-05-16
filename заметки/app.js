// Ключ для хранения
const STORAGE_KEY = 'my_note';

// Элементы
const textarea = document.getElementById('noteText');
const saveBtn = document.getElementById('saveBtn');
const clearBtn = document.getElementById('clearBtn');

// 1. При загрузке: восстановить заметку
const saved = localStorage.getItem(STORAGE_KEY);
if (saved) textarea.value = saved;

// 2. Кнопка «Сохранить»: записать текст
saveBtn.onclick = () => {
    localStorage.setItem(STORAGE_KEY, textarea.value);
    saveBtn.textContent = 'Сохранено';
    setTimeout(() => saveBtn.textContent = 'Сохранить', 1000);
};

// 3. Кнопка «Очистить»: удалить + очистить поле
clearBtn.onclick = () => {
    localStorage.removeItem(STORAGE_KEY);
    textarea.value = '';
    clearBtn.textContent = 'Очищено';
    setTimeout(() => clearBtn.textContent = 'Очистить', 1000);
};