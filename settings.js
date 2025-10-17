// Settings page script: manage categories and app settings
(function () {
    'use strict';

    const LS_KEY = 'categories';
    const SETTINGS_KEY = 'app_settings';

    // Safe DOM helpers
    const $ = id => document.getElementById(id);
    const q = sel => document.querySelector(sel);
    const qAll = sel => Array.from(document.querySelectorAll(sel));

    // Icon palette for categories
    const ICON_PALETTE = [
        'fa-coins', 'fa-wallet', 'fa-money-bill-wave', 'fa-piggy-bank', 'fa-university',
        'fa-hand-holding-dollar', 'fa-file-invoice-dollar', 'fa-credit-card', 'fa-shopping-cart', 'fa-gift',
        'fa-utensils', 'fa-coffee', 'fa-pizza-slice', 'fa-hamburger', 'fa-ice-cream',
        'fa-car', 'fa-bus', 'fa-taxi', 'fa-gas-pump', 'fa-plane',
        'fa-home', 'fa-bolt', 'fa-water', 'fa-wifi', 'fa-phone',
        'fa-heart', 'fa-briefcase', 'fa-graduation-cap', 'fa-book', 'fa-laptop',
        'fa-gamepad', 'fa-film', 'fa-music', 'fa-dumbbell', 'fa-football',
        'fa-shirt', 'fa-shoe-prints', 'fa-glasses', 'fa-watch', 'fa-ring',
        'fa-pills', 'fa-hospital', 'fa-stethoscope', 'fa-syringe', 'fa-tooth'
    ];

    // Default settings
    const DEFAULT_SETTINGS = {
        currency: 'د.ل',
        dateFormat: 'ar-LY',
        notifications: false,
        confirmDelete: true,
        reportPeriod: 'month',
        showCharts: true,
        darkMode: false,
        fontSize: 'medium',
        primaryColor: '#4361ee',
        showBalances: true,
        animations: true
    };

    // Current state
    let currentCategoryFilter = 'all';
    let currentTab = 'general';
    let isFormOpen = false;

    // ==================== LocalStorage Functions ====================

    function loadLocalCategories() {
        try {
            const raw = localStorage.getItem(LS_KEY);
            if (!raw) return [];
            return JSON.parse(raw);
        } catch (e) {
            console.error('Failed to parse categories from localStorage', e);
            return [];
        }
    }

    function saveLocalCategories(list) {
        localStorage.setItem(LS_KEY, JSON.stringify(list));
        updateStats();
    }

    function loadSettings() {
        try {
            const raw = localStorage.getItem(SETTINGS_KEY);
            if (!raw) return { ...DEFAULT_SETTINGS };
            return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
        } catch (e) {
            console.error('Failed to load settings', e);
            return { ...DEFAULT_SETTINGS };
        }
    }

    function saveSettings(settings) {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    }

    // ==================== Supabase Sync Functions ====================

    async function syncToSupabase(action, category) {
        if (typeof supabase === 'undefined') {
            console.warn('Supabase not available');
            return;
        }

        try {
            if (action === 'insert') {
                const payload = {
                    name: category.name,
                    color: category.color || null,
                    icon: category.icon || null,
                    type: category.type || 'expense'
                };

                const { data, error } = await supabase
                    .from('categories')
                    .insert([payload])
                    .select();

                if (error) throw error;

                // Update local ID with DB ID
                if (data && data[0] && data[0].id !== category.id) {
                    const list = loadLocalCategories();
                    const idx = list.findIndex(c => c.id === category.id);
                    if (idx !== -1) {
                        list[idx].id = data[0].id;
                        saveLocalCategories(list);
                    }
                }

                showToast('تم إضافة الفئة بنجاح', 'success');
            } else if (action === 'update') {
                const payload = {
                    name: category.name,
                    color: category.color || null,
                    icon: category.icon || null,
                    type: category.type || 'expense'
                };

                const { error } = await supabase
                    .from('categories')
                    .update(payload)
                    .eq('id', category.id);

                if (error) throw error;
                showToast('تم تحديث الفئة بنجاح', 'success');
            } else if (action === 'delete') {
                const { error } = await supabase
                    .from('categories')
                    .delete()
                    .eq('id', category.id);

                if (error) throw error;
                showToast('تم حذف الفئة بنجاح', 'success');
            }
        } catch (e) {
            console.error('Supabase sync failed', e);
            showToast('فشلت المزامنة مع قاعدة البيانات', 'error');
        }
    }

    async function loadFromSupabase() {
        if (typeof supabase === 'undefined') {
            console.warn('Supabase not available, using local data');
            return;
        }

        try {
            const { data, error } = await supabase
                .from('categories')
                .select('*')
                .order('created_at', { ascending: true });

            if (error) throw error;

            if (data && data.length > 0) {
                const mapped = data.map(r => ({
                    id: String(r.id),
                    name: r.name || '',
                    color: r.color || '#4361ee',
                    icon: r.icon || 'fa-tag',
                    type: r.type || 'expense'
                }));
                saveLocalCategories(mapped);
                console.log('Categories loaded from Supabase:', mapped.length);
            }
        } catch (e) {
            console.error('Failed to load from Supabase', e);
            showToast('فشل تحميل البيانات من السحابة', 'error');
        }
    }

    // ==================== UI Functions ====================

    function genId() {
        return String(Date.now() + Math.random());
    }

    function escapeHtml(s) {
        return String(s || '').replace(/[&<>"']/g, c => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[c]));
    }

    function showToast(message, type = 'info') {
        // Create toast element
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.style.cssText = `
            position: fixed;
            top: 80px;
            right: 20px;
            background: ${type === 'success' ? 'var(--color-success)' : type === 'error' ? 'var(--color-accent)' : 'var(--color-primary)'};
            color: white;
            padding: 16px 24px;
            border-radius: 12px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.2);
            z-index: 10000;
            animation: slideIn 0.3s ease;
            max-width: 300px;
            font-weight: 600;
        `;
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    function updateStats() {
        const categories = loadLocalCategories();
        const total = categories.length;
        const income = categories.filter(c => c.type === 'income').length;
        const expense = categories.filter(c => c.type === 'expense').length;

        const totalEl = $('stat-total-categories');
        const incomeEl = $('stat-income-categories');
        const expenseEl = $('stat-expense-categories');

        if (totalEl) totalEl.textContent = total;
        if (incomeEl) incomeEl.textContent = income;
        if (expenseEl) expenseEl.textContent = expense;
    }

    function renderCategories() {
        const list = loadLocalCategories();
        const container = $('categories-list');
        if (!container) return;

        // Filter by current tab
        const filtered = currentCategoryFilter === 'all'
            ? list
            : list.filter(cat => cat.type === currentCategoryFilter);

        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <i class="fas fa-tags"></i>
                    </div>
                    <div>لا توجد فئات ${currentCategoryFilter === 'income' ? 'إيرادات' : currentCategoryFilter === 'expense' ? 'مصروفات' : ''} بعد</div>
                    <button class="btn" style="margin-top: 16px;" onclick="document.getElementById('add-category-btn').click()">
                        <i class="fas fa-plus"></i>
                        إضافة فئة جديدة
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = filtered.map(cat => {
            const iconHtml = cat.icon
                ? (cat.icon.trim().startsWith('<')
                    ? cat.icon
                    : `<i class="fa-solid ${cat.icon}"></i>`)
                : '<i class="fa-solid fa-tag"></i>';

            return `
                <div class="category-item" data-id="${cat.id}">
                    <div class="category-info">
                        <div class="category-icon" style="background: ${cat.color || '#4361ee'};">
                            ${iconHtml}
                        </div>
                        <div class="category-details">
                            <div class="category-name">${escapeHtml(cat.name)}</div>
                            <div class="category-type">
                                <i class="fas fa-${cat.type === 'income' ? 'arrow-up' : 'arrow-down'}"></i>
                                ${cat.type === 'income' ? 'إيراد' : 'مصروف'}
                            </div>
                        </div>
                    </div>
                    <div class="category-actions">
                        <button class="btn btn-secondary" data-action="edit" data-id="${cat.id}">
                            <i class="fas fa-edit"></i>
                            تعديل
                        </button>
                        <button class="btn btn-danger" data-action="delete" data-id="${cat.id}">
                            <i class="fas fa-trash"></i>
                            حذف
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        // Wire buttons
        qAll('[data-action="edit"]').forEach(b => b.addEventListener('click', onEdit));
        qAll('[data-action="delete"]').forEach(b => b.addEventListener('click', onDelete));
    }

    function renderIconPalette() {
        const palette = $('icon-palette');
        if (!palette) return;

        palette.innerHTML = ICON_PALETTE.map(icon => `
            <button type="button" class="icon-choice" data-icon="${icon}" title="${icon}">
                <i class="fa-solid ${icon}"></i>
            </button>
        `).join('');

        qAll('.icon-choice').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const icon = e.currentTarget.dataset.icon;
                $('category-icon').value = icon;

                // Visual feedback
                qAll('.icon-choice').forEach(b => b.classList.remove('selected'));
                e.currentTarget.classList.add('selected');
            });
        });
    }

    function resetForm() {
        $('category-id').value = '';
        $('category-name').value = '';
        $('category-type').value = 'expense';
        $('category-color').value = '#4361ee';
        $('category-color-text').value = '#4361ee';
        $('category-icon').value = 'fa-tag';

        qAll('.icon-choice').forEach(b => b.classList.remove('selected'));

        const formTitle = $('form-title');
        if (formTitle) formTitle.textContent = 'إضافة فئة جديدة';
    }

    function openForm() {
        const formContainer = $('category-form-container');
        const overlay = $('form-overlay');

        if (window.innerWidth <= 767) {
            formContainer.classList.add('show');
            overlay.classList.add('show');
            isFormOpen = true;
        }

        $('category-name').focus();
    }

    function closeForm() {
        const formContainer = $('category-form-container');
        const overlay = $('form-overlay');

        formContainer.classList.remove('show');
        overlay.classList.remove('show');
        isFormOpen = false;

        resetForm();
    }

    // ==================== Event Handlers ====================

    function onEdit(e) {
        const id = e.currentTarget.dataset.id;
        const list = loadLocalCategories();
        const cat = list.find(c => c.id === id);
        if (!cat) return;

        $('category-id').value = cat.id;
        $('category-name').value = cat.name;
        $('category-type').value = cat.type || 'expense';
        $('category-color').value = cat.color || '#4361ee';
        $('category-color-text').value = cat.color || '#4361ee';
        $('category-icon').value = cat.icon || 'fa-tag';

        // Highlight selected icon
        qAll('.icon-choice').forEach(btn => {
            if (btn.dataset.icon === cat.icon) {
                btn.classList.add('selected');
            } else {
                btn.classList.remove('selected');
            }
        });

        const formTitle = $('form-title');
        if (formTitle) formTitle.textContent = 'تعديل الفئة';

        openForm();
    }

    async function onDelete(e) {
        const id = e.currentTarget.dataset.id;
        const settings = loadSettings();

        if (settings.confirmDelete) {
            if (!confirm('هل تريد حذف هذه الفئة؟\n\nملاحظة: سيبقى سجل المعاملات كما هو، لكن لا يمكن اختيار هذه الفئة لاحقاً.')) {
                return;
            }
        }

        let list = loadLocalCategories();
        const cat = list.find(c => c.id === id);
        list = list.filter(c => c.id !== id);
        saveLocalCategories(list);

        // Update existing transactions
        try {
            const txRaw = localStorage.getItem('transactions');
            if (txRaw) {
                const txs = JSON.parse(txRaw);
                txs.forEach(tx => {
                    if (tx.category_id === id) tx.category_id = null;
                });
                localStorage.setItem('transactions', JSON.stringify(txs));
            }
        } catch (err) {
            console.warn('Failed to update local transactions', err);
        }

        renderCategories();
        await syncToSupabase('delete', cat || { id });
    }

    async function onSave(e) {
        e.preventDefault();

        const id = $('category-id').value;
        const name = $('category-name').value.trim();
        const type = $('category-type').value;
        const color = $('category-color').value.trim();
        const icon = $('category-icon').value.trim();

        if (!name) {
            showToast('الرجاء إدخال اسم الفئة', 'error');
            return;
        }

        let list = loadLocalCategories();

        if (id) {
            // Update existing
            const idx = list.findIndex(c => c.id === id);
            if (idx === -1) {
                showToast('فئة غير موجودة', 'error');
                return;
            }
            list[idx] = { ...list[idx], name, type, color, icon };
            saveLocalCategories(list);
            renderCategories();
            await syncToSupabase('update', list[idx]);
        } else {
            // Create new
            const cat = { id: genId(), name, type, color, icon };
            list.push(cat);
            saveLocalCategories(list);
            renderCategories();
            await syncToSupabase('insert', cat);
        }

        closeForm();
    }

    // ==================== Settings Functions ====================

    function loadSettingsUI() {
        const settings = loadSettings();

        // General settings
        if ($('default-currency')) $('default-currency').value = settings.currency;
        if ($('date-format')) $('date-format').value = settings.dateFormat;
        if ($('default-report-period')) $('default-report-period').value = settings.reportPeriod;

        // Toggle switches
        setToggle('toggle-notifications', settings.notifications);
        setToggle('toggle-confirm-delete', settings.confirmDelete);
        setToggle('toggle-show-charts', settings.showCharts);
        setToggle('toggle-dark-mode', settings.darkMode);
        setToggle('toggle-show-balances', settings.showBalances);
        setToggle('toggle-animations', settings.animations);

        // Appearance
        if ($('font-size')) $('font-size').value = settings.fontSize;
        if ($('primary-color')) $('primary-color').value = settings.primaryColor;
    }

    function setToggle(id, active) {
        const toggle = $(id);
        if (!toggle) return;

        if (active) {
            toggle.classList.add('active');
        } else {
            toggle.classList.remove('active');
        }
    }

    function saveSettingsUI() {
        const settings = loadSettings();

        // General
        if ($('default-currency')) settings.currency = $('default-currency').value;
        if ($('date-format')) settings.dateFormat = $('date-format').value;
        if ($('default-report-period')) settings.reportPeriod = $('default-report-period').value;

        // Toggles
        settings.notifications = $('toggle-notifications')?.classList.contains('active') || false;
        settings.confirmDelete = $('toggle-confirm-delete')?.classList.contains('active') || false;
        settings.showCharts = $('toggle-show-charts')?.classList.contains('active') || false;
        settings.darkMode = $('toggle-dark-mode')?.classList.contains('active') || false;
        settings.showBalances = $('toggle-show-balances')?.classList.contains('active') || false;
        settings.animations = $('toggle-animations')?.classList.contains('active') || false;

        // Appearance
        if ($('font-size')) settings.fontSize = $('font-size').value;
        if ($('primary-color')) settings.primaryColor = $('primary-color').value;

        saveSettings(settings);
        showToast('تم حفظ الإعدادات بنجاح', 'success');
    }

    // ==================== Data Management ====================

    async function testConnection() {
        const statusEl = $('db-status');
        if (!statusEl) return;

        statusEl.textContent = 'جاري الاختبار...';
        statusEl.style.color = 'var(--color-warning)';

        try {
            if (typeof supabase === 'undefined') {
                throw new Error('Supabase not initialized');
            }

            const { data, error } = await supabase.from('categories').select('count');

            if (error) throw error;

            statusEl.textContent = '✓ متصل بنجاح';
            statusEl.style.color = 'var(--color-success)';
            showToast('الاتصال بقاعدة البيانات ناجح', 'success');
        } catch (e) {
            console.error('Connection test failed', e);
            statusEl.textContent = '✗ فشل الاتصال';
            statusEl.style.color = 'var(--color-accent)';
            showToast('فشل الاتصال بقاعدة البيانات', 'error');
        }
    }

    async function syncData() {
        showToast('جاري المزامنة...', 'info');

        try {
            await loadFromSupabase();
            renderCategories();
            showToast('تمت المزامنة بنجاح', 'success');
        } catch (e) {
            console.error('Sync failed', e);
            showToast('فشلت المزامنة', 'error');
        }
    }

    function exportData() {
        try {
            const data = {
                categories: loadLocalCategories(),
                settings: loadSettings(),
                transactions: JSON.parse(localStorage.getItem('transactions') || '[]'),
                accounts: JSON.parse(localStorage.getItem('accounts') || '[]'),
                contacts: JSON.parse(localStorage.getItem('contacts') || '[]'),
                debts: JSON.parse(localStorage.getItem('debts') || '[]'),
                exportDate: new Date().toISOString()
            };

            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `backup-${new Date().toISOString().split('T')[0]}.json`;
            a.click();
            URL.revokeObjectURL(url);

            showToast('تم تصدير البيانات بنجاح', 'success');
        } catch (e) {
            console.error('Export failed', e);
            showToast('فشل تصدير البيانات', 'error');
        }
    }

    function importData() {
        const input = $('import-file-input');
        if (!input) return;

        input.click();
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const data = JSON.parse(event.target.result);

                    if (data.categories) localStorage.setItem('categories', JSON.stringify(data.categories));
                    if (data.settings) localStorage.setItem(SETTINGS_KEY, JSON.stringify(data.settings));
                    if (data.transactions) localStorage.setItem('transactions', JSON.stringify(data.transactions));
                    if (data.accounts) localStorage.setItem('accounts', JSON.stringify(data.accounts));
                    if (data.contacts) localStorage.setItem('contacts', JSON.stringify(data.contacts));
                    if (data.debts) localStorage.setItem('debts', JSON.stringify(data.debts));

                    showToast('تم استيراد البيانات بنجاح', 'success');
                    setTimeout(() => location.reload(), 1500);
                } catch (err) {
                    console.error('Import failed', err);
                    showToast('فشل استيراد البيانات - ملف غير صالح', 'error');
                }
            };
            reader.readAsText(file);
        };
    }

    function clearAllData() {
        if (!confirm('⚠️ تحذير خطير!\n\nهل أنت متأكد من حذف جميع البيانات؟\n\nسيتم حذف:\n- جميع الفئات\n- جميع المعاملات\n- جميع الحسابات\n- جميع جهات الاتصال\n- جميع الديون\n- جميع الإعدادات\n\nهذا الإجراء لا يمكن التراجع عنه!')) {
            return;
        }

        if (!confirm('هل أنت متأكد 100%؟\n\nاكتب "نعم" للتأكيد النهائي')) {
            return;
        }

        try {
            localStorage.clear();
            showToast('تم مسح جميع البيانات', 'success');
            setTimeout(() => location.reload(), 1500);
        } catch (e) {
            console.error('Clear failed', e);
            showToast('فشل مسح البيانات', 'error');
        }
    }

    // ==================== Initialization ====================

    async function initPage() {
        // Set current date
        const nowEl = $('current-date');
        if (nowEl) {
            nowEl.textContent = new Date().toLocaleDateString('ar-LY', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        }

        // Load settings UI
        loadSettingsUI();

        // Settings tabs
        qAll('.settings-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const tabName = tab.dataset.tab;

                // Update active tab
                qAll('.settings-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                // Show corresponding section
                qAll('.settings-section').forEach(s => s.classList.remove('active'));
                const section = $(`section-${tabName}`);
                if (section) section.classList.add('active');

                currentTab = tabName;
            });
        });

        // Category filter tabs
        qAll('.category-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const filter = tab.dataset.filter;

                qAll('.category-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                currentCategoryFilter = filter;
                renderCategories();
            });
        });

        // Category form
        const form = $('category-form');
        if (form) form.addEventListener('submit', onSave);

        // Add category buttons
        const addBtn = $('add-category-btn');
        const mobileAddBtn = $('mobile-add-btn');

        if (addBtn) {
            addBtn.addEventListener('click', () => {
                resetForm();
                openForm();
            });
        }

        if (mobileAddBtn) {
            mobileAddBtn.addEventListener('click', () => {
                resetForm();
                openForm();
            });
        }

        // Close form buttons
        const cancelBtn = $('cancel-edit');
        const closeBtn = $('close-form-btn');
        const overlay = $('form-overlay');

        if (cancelBtn) cancelBtn.addEventListener('click', closeForm);
        if (closeBtn) closeBtn.addEventListener('click', closeForm);
        if (overlay) overlay.addEventListener('click', closeForm);

        // Color picker sync
        const colorInput = $('category-color');
        const colorText = $('category-color-text');

        if (colorInput && colorText) {
            colorInput.addEventListener('input', () => {
                colorText.value = colorInput.value;
            });
            colorText.addEventListener('input', () => {
                if (/^#[0-9A-Fa-f]{6}$/.test(colorText.value)) {
                    colorInput.value = colorText.value;
                }
            });
        }

        // Render icon palette
        renderIconPalette();

        // Toggle switches
        qAll('.toggle-switch').forEach(toggle => {
            toggle.addEventListener('click', () => {
                toggle.classList.toggle('active');
                saveSettingsUI();
            });
        });

        // Settings change listeners
        const settingsInputs = [
            'default-currency',
            'date-format',
            'default-report-period',
            'font-size',
            'primary-color'
        ];

        settingsInputs.forEach(id => {
            const el = $(id);
            if (el) {
                el.addEventListener('change', saveSettingsUI);
            }
        });

        // Data management buttons
        const testConnBtn = $('test-connection-btn');
        const syncBtn = $('sync-data-btn');
        const exportBtn = $('export-data-btn');
        const importBtn = $('import-data-btn');
        const clearBtn = $('clear-all-data-btn');

        if (testConnBtn) testConnBtn.addEventListener('click', testConnection);
        if (syncBtn) syncBtn.addEventListener('click', syncData);
        if (exportBtn) exportBtn.addEventListener('click', exportData);
        if (importBtn) importBtn.addEventListener('click', importData);
        if (clearBtn) clearBtn.addEventListener('click', clearAllData);

        // Load categories from Supabase
        if (typeof supabase !== 'undefined') {
            try {
                await loadFromSupabase();
            } catch (e) {
                console.warn('Failed to load from Supabase, using local data', e);
            }
        }

        // Initial render
        updateStats();
        renderCategories();

        // Test connection on load
        setTimeout(testConnection, 500);
    }

    // Initialize on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            initPage().catch(e => console.error('Init failed', e));
        });
    } else {
        initPage().catch(e => console.error('Init failed', e));
    }

})();