// Supabase Configuration
const SUPABASE_CONFIG = {
    url: 'https://vgosloxhrahixrduuzkt.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZnb3Nsb3hocmFoaXhyZHV1emt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAzMzk2MjEsImV4cCI6MjA3NTkxNTYyMX0.XXx2Us_u3O4HxFAd8HsAHqC8WHRjwM-zzU0Nb2dX5RU'
};

// Initialize Supabase client
const supabase = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.key);

class FinancialManager {
    constructor() {
        this.accounts = [];
        this.categories = [];
        this.contacts = [];
        this.transactions = [];
        this.transactionsAll = [];
        this.txPage = 0;
        this.txPageSize = 20;
        this.debts = [];
        this.currentView = 'overview';
        this.init();
    }

    // Safe DOM helpers
    el(id) { return document.getElementById(id); }
    q(selector) { return document.querySelector(selector); }
    qAll(selector) { return document.querySelectorAll(selector); }
    // Safe setters
    setText(id, text) { const el = this.el(id); if (el) el.textContent = text; }
    setValue(id, value) { const el = this.el(id); if (el) el.value = value; }
    setDisplay(id, disp) { const el = this.el(id); if (el) el.style && (el.style.display = disp); }

    async init() {
        this.setCurrentDate();
        this.setupEventListeners();
        this.setupFAB();
        this.setupQuickTransactionForms();
        await this.loadInitialData();
        this.setupRealtimeSubscriptions();
    }

    // Set current date in Arabic
    setCurrentDate() {
        const now = new Date();
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        const currentDateEl = this.el('current-date');
        if (currentDateEl) currentDateEl.textContent = now.toLocaleDateString('ar-LY', options);
    }

    // Setup all event listeners
    setupEventListeners() {
        // Navigation tabs
        const navTabs = this.qAll('.nav-tab');
        if (navTabs && navTabs.length) navTabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                const tabId = e.currentTarget.getAttribute('data-tab');
                if (tabId) {
                    this.switchTab(tabId);
                    e.currentTarget.blur();
                }
            });
        });

        // Bottom navigation
        const navItems = this.qAll('.nav-item');
        if (navItems && navItems.length) navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const tabId = e.currentTarget.getAttribute('data-tab');
                if (tabId) {
                    this.switchTab(tabId);
                    e.currentTarget.blur();
                }
            });
        });

        // Quick action buttons (modal triggers) — buttons in cards were removed, modals still accessible via other UI
        const addIncomeBtn = this.el('add-income');
        const addExpenseBtn = this.el('add-expense');
        const addDebtBtn = this.el('add-debt');
        const addContactBtn = this.el('add-contact');

        if (addIncomeBtn) addIncomeBtn.addEventListener('click', () => { this.openTransactionModal('income'); });
        if (addExpenseBtn) addExpenseBtn.addEventListener('click', () => { this.openTransactionModal('expense'); });
        if (addDebtBtn) addDebtBtn.addEventListener('click', () => { this.openDebtModal(); });
        if (addContactBtn) addContactBtn.addEventListener('click', () => { this.openContactModal(); });

        // Sidebar toggle
        const sidebarToggle = this.el('sidebar-toggle');
        const sidebarClose = this.el('sidebar-close');
        const sidebar = this.el('app-sidebar');
        if (sidebarToggle && sidebar) sidebarToggle.addEventListener('click', () => { sidebar.classList.add('open'); sidebar.setAttribute('aria-hidden', 'false'); });
        if (sidebarClose && sidebar) sidebarClose.addEventListener('click', () => { sidebar.classList.remove('open'); sidebar.setAttribute('aria-hidden', 'true'); });

        // Page overlay click closes sidebar / quick actions
        const pageOverlay = this.el('page-overlay');
        if (pageOverlay) {
            pageOverlay.addEventListener('click', () => {
                if (sidebar) {
                    sidebar.classList.remove('open');
                    sidebar.setAttribute('aria-hidden', 'true');
                }
                // quick actions removed; just hide overlay
                pageOverlay.classList.remove('show');
                pageOverlay.setAttribute('aria-hidden', 'true');
            });
        }

        // Sidebar nav links
        const sidebarLinks = this.qAll('.sidebar-link');
        if (sidebarLinks && sidebarLinks.length) sidebarLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                const tabId = e.currentTarget.getAttribute('data-tab');
                if (tabId) this.switchTab(tabId);
                if (sidebar) { sidebar.classList.remove('open'); sidebar.setAttribute('aria-hidden', 'true'); }
            });
        });

        // Settings navigation (opens standalone settings page)
        const settingsBtn = this.el('settings-btn');
        if (settingsBtn) settingsBtn.addEventListener('click', (e) => {
            e.preventDefault();
            window.location.href = 'settings.html';
        });

        const sidebarSettings = this.el('sidebar-settings');
        if (sidebarSettings) sidebarSettings.addEventListener('click', (e) => {
            e.preventDefault();
            if (sidebar) { sidebar.classList.remove('open'); sidebar.setAttribute('aria-hidden', 'true'); }
            window.location.href = 'settings.html';
        });

        // Modal close buttons
        const modalCloseButtons = this.qAll('.modal-close');
        if (modalCloseButtons && modalCloseButtons.length) modalCloseButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal');
                if (modal) modal.style.display = 'none';
                // clear transaction-id if closing transaction modal
                if (modal && modal.id === 'transaction-modal') {
                    const tid = this.el('transaction-id');
                    if (tid) tid.value = '';
                }
            });
        });

        // Close modal when clicking outside
        window.addEventListener('click', (e) => {
            if (e.target.classList && e.target.classList.contains('modal')) {
                e.target.style.display = 'none';
            }
        });

        // Form submissions
        const txForm = this.el('transaction-form'); if (txForm) txForm.addEventListener('submit', (e) => this.saveTransaction(e));
        const debtForm = this.el('debt-form'); if (debtForm) debtForm.addEventListener('submit', (e) => this.saveDebt(e));
        const contactForm = this.el('contact-form'); if (contactForm) contactForm.addEventListener('submit', (e) => this.saveContact(e));

        // Debt type tabs
        document.querySelectorAll('.tab[data-debt-type]').forEach(tab => {
            tab.addEventListener('click', (e) => {
                const debtType = e.target.getAttribute('data-debt-type');
                this.filterDebts(debtType);
            });
        });

        // View all buttons
        const viewAllTx = document.getElementById('view-all-transactions');
        if (viewAllTx) viewAllTx.addEventListener('click', () => { this.switchTab('transactions'); });

        const viewAllDebts = document.getElementById('view-all-debts');
        if (viewAllDebts) viewAllDebts.addEventListener('click', () => { this.switchTab('debts'); });

        // Refresh transactions button
        const refreshBtn = document.getElementById('refresh-transactions');
        if (refreshBtn) refreshBtn.addEventListener('click', () => { this.refreshTransactions(); });

        // Transaction card click (delegation)
        const allTxContainer = document.getElementById('all-transactions');
        if (allTxContainer) {
            allTxContainer.addEventListener('click', (e) => {
                const card = e.target.closest('.transaction-item[data-id]');
                if (card) {
                    const id = card.getAttribute('data-id');
                    this.openTransactionForEdit(id);
                }
            });
        }

        // Wire confirm/cancel delete UI
        this.wireTransactionModalDeleteControls();

        // Setup FAB (Floating Action Button)
        this.setupFAB();
    }

    // Setup Floating Action Button
    setupFAB() {
        const fabButton = document.getElementById('fab-button');
        const quickActionsMenu = document.getElementById('quick-actions-menu');
        const fabBackdrop = document.getElementById('fab-backdrop');
        const quickActionItems = document.querySelectorAll('.quick-action-item');

        console.log('setupFAB called');
        console.log('fabButton:', fabButton);
        console.log('quickActionsMenu:', quickActionsMenu);
        console.log('fabBackdrop:', fabBackdrop);
        console.log('quickActionItems:', quickActionItems);

        let fabOpen = false;

        // Toggle FAB menu
        if (fabButton && quickActionsMenu && fabBackdrop) {
            console.log('All FAB elements found, adding event listeners');
            fabButton.addEventListener('click', () => {
                fabOpen = !fabOpen;
                console.log('FAB button clicked, fabOpen:', fabOpen);

                if (fabOpen) {
                    // Open menu
                    fabButton.classList.add('active');
                    quickActionsMenu.classList.add('active');
                    fabBackdrop.classList.add('active');
                    console.log('Menu opened');
                } else {
                    // Close menu
                    fabButton.classList.remove('active');
                    quickActionsMenu.classList.remove('active');
                    fabBackdrop.classList.remove('active');
                    console.log('Menu closed');
                }
            });

            // Close menu when clicking backdrop
            fabBackdrop.addEventListener('click', () => {
                if (fabOpen) {
                    fabButton.classList.remove('active');
                    quickActionsMenu.classList.remove('active');
                    fabBackdrop.classList.remove('active');
                    fabOpen = false;
                    console.log('Menu closed via backdrop');
                }
            });
        } else {
            console.error('FAB elements not found!');
        }

        // Handle quick action clicks
        if (quickActionItems && quickActionItems.length) {
            quickActionItems.forEach(item => {
                item.addEventListener('click', () => {
                    const action = item.getAttribute('data-action');

                    // Close menu
                    if (fabButton) fabButton.classList.remove('active');
                    if (quickActionsMenu) quickActionsMenu.classList.remove('active');
                    if (fabBackdrop) fabBackdrop.classList.remove('active');
                    fabOpen = false;

                    // Handle action
                    switch (action) {
                        case 'add-expense':
                            this.openTransactionModal('expense');
                            break;
                        case 'add-income':
                            this.openTransactionModal('income');
                            break;
                        case 'add-transfer':
                            this.openTransferModal();
                            break;
                        case 'add-debt':
                            this.openDebtModal();
                            break;
                        case 'pay-debt':
                            this.openPayDebtModal();
                            break;
                        default:
                            console.log('Unknown action:', action);
                    }
                });
            });
        }
    }

    // Delete transaction by id
    async deleteTransaction(id) {
        if (!id) return;
        this.showLoading();
        try {
            const { data, error } = await supabase.from('transactions').delete().eq('id', id);
            if (error) throw error;

            // Close modal and clear id
            const txModal = this.el('transaction-modal'); if (txModal) txModal.style.display = 'none';
            const tid = this.el('transaction-id'); if (tid) tid.value = '';

            this.showNotification('تم حذف المعاملة', 'success');

            // Refresh lists
            this.txPage = 0; this.transactionsAll = []; await this.loadAllTransactions(true);
            await this.updateRecentTransactions();
            this.updateSummary();
        } catch (error) {
            console.error('Error deleting transaction', error);
            this.showNotification('حدث خطأ أثناء حذف المعاملة', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // Quick actions removed — quick modal triggers remain

    // Setup realtime subscriptions
    setupRealtimeSubscriptions() {
        // Subscribe to transactions changes
        supabase
            .channel('transactions')
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'transactions' },
                () => {
                    this.loadTransactions().then(() => {
                        this.updateSummary();
                        this.updateRecentTransactions();
                        if (this.currentView === 'transactions') {
                            this.loadAllTransactions();
                        }
                    });
                }
            )
            .subscribe();

        // Subscribe to debts changes
        supabase
            .channel('debts')
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'debts' },
                () => {
                    this.loadDebts().then(() => {
                        this.updateUpcomingDebts();
                        if (this.currentView === 'debts') {
                            this.loadAllDebts();
                        }
                    });
                }
            )
            .subscribe();
    }

    // Switch between tabs
    switchTab(tabId) {
        this.currentView = tabId;

        // Update navigation tabs
        const navTabs = this.qAll('.nav-tab'); if (navTabs && navTabs.length) navTabs.forEach(tab => tab.classList.remove('active'));
        const activeNavTab = this.q(`.nav-tab[data-tab="${tabId}"]`); if (activeNavTab) activeNavTab.classList.add('active');

        // Update bottom navigation
        const navItems = this.qAll('.nav-item'); if (navItems && navItems.length) navItems.forEach(item => item.classList.remove('active'));
        const activeNavItem = this.q(`.nav-item[data-tab="${tabId}"]`); if (activeNavItem) activeNavItem.classList.add('active');

        // Show/hide tab content
        const tabContents = this.qAll('.tab-content'); if (tabContents && tabContents.length) tabContents.forEach(content => content.classList.remove('active'));
        const activeTabContent = this.el(`${tabId}-tab`); if (activeTabContent) activeTabContent.classList.add('active');

        // Load data for the tab if needed
        if (tabId === 'transactions') {
            this.loadAllTransactions();
        } else if (tabId === 'debts') {
            this.loadAllDebts();
        } else if (tabId === 'overview') {
            this.updateCharts();
        }
    }

    // Load initial data from Supabase
    async loadInitialData() {
        this.showLoading();

        const overviewSkeleton = document.getElementById('overview-skeleton');
        const overviewCards = document.querySelectorAll('#overview-tab > section.card');
        const recentContainer = document.getElementById('recent-transactions');
        const debtsContainer = document.getElementById('upcoming-debts');

        const overviewSkeletonEl = this.el('overview-skeleton'); if (overviewSkeletonEl) overviewSkeletonEl.classList.remove('hidden');
        if (overviewCards && overviewCards.length) overviewCards.forEach(card => card.classList.add('hidden'));
        if (recentContainer) recentContainer.setAttribute('aria-busy', 'true');
        if (debtsContainer) debtsContainer.setAttribute('aria-busy', 'true');

        try {
            await Promise.all([
                this.loadAccounts(),
                this.loadCategories(),
                this.loadContacts()
            ]);

            // Fetch all transactions for the current year for accurate summary and charts
            const currentYear = new Date().getFullYear();
            const yearStart = `${currentYear}-01-01`;
            const yearEnd = `${currentYear}-12-31`;

            const { data: yearTransactions, error: txError } = await supabase
                .from('transactions')
                .select(`*, account:accounts!transactions_account_id_fkey(name), category:categories!transactions_category_id_fkey(name, color, icon)`)
                .gte('date', yearStart)
                .lte('date', yearEnd)
                .order('date', { ascending: false });

            if (txError) {
                console.error('Error loading year transactions:', txError);
                this.transactions = [];
            } else {
                this.transactions = yearTransactions || [];
            }

            // Fetch all unpaid debts
            const { data: allDebts, error: debtError } = await supabase
                .from('debts')
                .select(`*, contact:contacts!debts_contact_id_fkey(name, phone)`)
                .eq('paid', false)
                .order('due_date', { ascending: true });

            if (debtError) {
                console.error('Error loading debts:', debtError);
                this.debts = [];
            } else {
                this.debts = allDebts || [];
            }

            this.updateSummary();
            await this.updateRecentTransactions();
            await this.updateUpcomingDebts();
            this.updateCharts();
        } catch (error) {
            console.error('Error loading initial data:', error);
            this.showNotification('حدث خطأ أثناء تحميل البيانات', 'error');
        } finally {
            if (overviewSkeletonEl) overviewSkeletonEl.classList.add('hidden');
            if (overviewCards && overviewCards.length) overviewCards.forEach(card => card.classList.remove('hidden'));
            if (recentContainer) recentContainer.removeAttribute('aria-busy');
            if (debtsContainer) debtsContainer.removeAttribute('aria-busy');
            this.hideLoading();
        }
    }

    // Load accounts from Supabase
    async loadAccounts() {
        const { data, error } = await supabase
            .from('accounts')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error loading accounts:', error);
            throw error;
        }

        this.accounts = data || [];
        return this.accounts;
    }

    // Load categories from Supabase
    async loadCategories() {
        const { data, error } = await supabase
            .from('categories')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error loading categories:', error);
            throw error;
        }

        this.categories = data || [];
        return this.categories;
    }

    // Load contacts from Supabase
    async loadContacts() {
        const { data, error } = await supabase
            .from('contacts')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error loading contacts:', error);
            throw error;
        }

        this.contacts = data || [];
        return this.contacts;
    }

    // Load transactions from Supabase
    async loadTransactions() {
        const { data, error } = await supabase
            .from('transactions')
            .select(`*, account:accounts!transactions_account_id_fkey(name), category:categories(name, color, icon), to_account:accounts!transactions_to_account_id_fkey(name)`)
            .order('date', { ascending: false })
            .limit(100);

        if (error) {
            console.error('Error loading transactions:', error);
            throw error;
        }

        this.transactions = data || [];
        return this.transactions;
    }

    // Load debts from Supabase
    async loadDebts() {
        const { data, error } = await supabase
            .from('debts')
            .select(`
                *,
                contact:contacts(name, phone)
            `)
            .order('due_date', { ascending: true })
            .limit(100);

        if (error) {
            console.error('Error loading debts:', error);
            throw error;
        }

        this.debts = data || [];
        return this.debts;
    }

    // Update summary section with totals
    updateSummary() {
        // Calculate total balance from accounts
        const totalBalance = this.accounts.reduce((sum, acc) => sum + parseFloat(acc.balance || 0), 0);

        // Calculate income and expenses from transactions
        const totalIncome = this.transactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + parseFloat(t.amount), 0);

        const totalExpense = this.transactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + parseFloat(t.amount), 0);

        // Update UI
        const balanceEl = this.el('total-balance');
        const incomeEl = this.el('total-income');
        const expenseEl = this.el('total-expense');

        if (balanceEl) balanceEl.textContent = `${totalBalance.toFixed(2)} د.ل`;
        if (incomeEl) incomeEl.textContent = `${totalIncome.toFixed(2)} د.ل`;
        if (expenseEl) expenseEl.textContent = `${totalExpense.toFixed(2)} د.ل`;

        // Update debts summary
        this.updateDebtsSummary();
    }

    // Update debts summary section
    updateDebtsSummary() {
        console.log('Updating debts summary, total debts:', this.debts.length);

        // Calculate debts for me (I lent money to others) - type should be 'for_you' not 'for_me'
        const debtsForMe = this.debts
            .filter(d => d.type === 'for_you' && !d.paid)
            .reduce((sum, d) => sum + parseFloat(d.amount || 0), 0);

        const debtsForMeCount = this.debts.filter(d => d.type === 'for_you' && !d.paid).length;

        // Calculate debts on me (I borrowed money from others) - type should be 'on_you' not 'on_me'
        const debtsOnMe = this.debts
            .filter(d => d.type === 'on_you' && !d.paid)
            .reduce((sum, d) => sum + parseFloat(d.amount || 0), 0);

        const debtsOnMeCount = this.debts.filter(d => d.type === 'on_you' && !d.paid).length;

        // Calculate net (positive means people owe me more, negative means I owe more)
        const debtsNet = debtsForMe - debtsOnMe;

        console.log('Debts for me:', debtsForMe, 'count:', debtsForMeCount);
        console.log('Debts on me:', debtsOnMe, 'count:', debtsOnMeCount);
        console.log('Net:', debtsNet);

        // Update UI
        const debtsForMeEl = this.el('debts-for-me');
        const debtsForMeCountEl = this.el('debts-for-me-count');
        const debtsOnMeEl = this.el('debts-on-me');
        const debtsOnMeCountEl = this.el('debts-on-me-count');
        const debtsNetEl = this.el('debts-net');

        if (debtsForMeEl) debtsForMeEl.textContent = `${debtsForMe.toFixed(2)} د.ل`;
        if (debtsForMeCountEl) debtsForMeCountEl.textContent = `${debtsForMeCount} ${debtsForMeCount === 1 ? 'دين' : debtsForMeCount === 2 ? 'دينان' : 'ديون'}`;
        if (debtsOnMeEl) debtsOnMeEl.textContent = `${debtsOnMe.toFixed(2)} د.ل`;
        if (debtsOnMeCountEl) debtsOnMeCountEl.textContent = `${debtsOnMeCount} ${debtsOnMeCount === 1 ? 'دين' : debtsOnMeCount === 2 ? 'دينان' : 'ديون'}`;
        if (debtsNetEl) {
            debtsNetEl.textContent = `${debtsNet >= 0 ? '+' : ''}${debtsNet.toFixed(2)} د.ل`;
            // Change color based on net value with new colors
            if (debtsNet > 0) {
                debtsNetEl.style.color = '#059669'; // Green for positive
            } else if (debtsNet < 0) {
                debtsNetEl.style.color = '#dc2626'; // Red for negative
            } else {
                debtsNetEl.style.color = 'var(--color-text)'; // Default text color for zero
            }
        }
    }

    // Update recent transactions list
    async updateRecentTransactions() {
        try {
            const latest = await this.fetchLatestTransactions(10);
            const container = this.el('recent-transactions');
            if (!container) return;

            if (!latest || latest.length === 0) {
                container.innerHTML = this.createEmptyState('لا توجد معاملات حديثة', '<i class="fas fa-exchange-alt"></i>');
                return;
            }

            // Show only first 5 in overview, but keep 10 for better data
            const displayTransactions = latest.slice(0, 5);
            container.innerHTML = displayTransactions.map(transaction => this.createTransactionHTML(transaction, false, true)).join('');

            // Add click handlers for transactions
            const items = container.querySelectorAll('.transaction-item[data-id]');
            if (items && items.length) items.forEach(item => {
                item.addEventListener('click', () => {
                    const id = item.getAttribute('data-id');
                    if (id) this.openTransactionForEdit(id);
                });
            });
        } catch (error) {
            console.error('Error updating recent transactions:', error);
            const container = this.el('recent-transactions');
            if (container) container.innerHTML = this.createEmptyState('خطأ في جلب المعاملات', '<i class="fas fa-exclamation-triangle"></i>');
        }
    }

    // Update upcoming debts list
    async updateUpcomingDebts() {
        try {
            const due = await this.fetchDueDebts(10);
            const container = this.el('upcoming-debts');
            if (!container) return;

            if (!due || due.length === 0) {
                container.innerHTML = this.createEmptyState('لا توجد ديون قادمة', '<i class="fas fa-file-invoice-dollar"></i>');
                return;
            }

            // Show only first 5 in overview
            const displayDebts = due.slice(0, 5);
            container.innerHTML = displayDebts.map(debt => this.createDebtHTML(debt, false, true)).join('');

            // Add click handlers for debts
            const items = container.querySelectorAll('.transaction-item[data-id]');
            if (items && items.length) items.forEach(item => {
                item.addEventListener('click', () => {
                    const id = item.getAttribute('data-id');
                    if (id) this.openDebtForEdit(id);
                });
            });
        } catch (error) {
            console.error('Error updating upcoming debts:', error);
            const container = this.el('upcoming-debts');
            if (container) container.innerHTML = this.createEmptyState('خطأ في جلب الديون', '<i class="fas fa-exclamation-triangle"></i>');
        }
    }

    // Fetch latest transactions directly from Supabase with joins
    async fetchLatestTransactions(limit = 5) {
        const { data, error } = await supabase
            .from('transactions')
            .select(`*, account:accounts!transactions_account_id_fkey(name), category:categories!transactions_category_id_fkey(name, color, icon)`)
            .order('date', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('Supabase fetchLatestTransactions error:', error);
            throw error;
        }

        return data || [];
    }

    // Fetch due debts (unpaid, due today or before, or upcoming within next 30 days)
    async fetchDueDebts(limit = 5) {
        const today = new Date().toISOString().split('T')[0];
        const nextMonthDate = new Date();
        nextMonthDate.setDate(nextMonthDate.getDate() + 30);
        const nextMonth = nextMonthDate.toISOString().split('T')[0];

        // Select debts where paid = false and due_date <= nextMonth, ordered by due_date asc
        const { data, error } = await supabase
            .from('debts')
            .select(`*, contact:contacts!debts_contact_id_fkey(name, phone)`)
            .eq('paid', false)
            .lte('due_date', nextMonth)
            .order('due_date', { ascending: true })
            .limit(limit);

        if (error) {
            console.error('Supabase fetchDueDebts error:', error);
            throw error;
        }

        // Return all unpaid debts within the next 30 days
        return data || [];
    }

    // Load all transactions for transactions tab
    async loadAllTransactions(reset = true) {
        this.showLoading();

        try {
            if (reset) {
                this.txPage = 0;
                this.transactionsAll = [];
                const sentinel = document.getElementById('load-more-transactions');
                if (sentinel) sentinel.textContent = 'تحميل المزيد';
            }

            const from = this.txPage * this.txPageSize;
            const to = from + this.txPageSize - 1;

            const { data, error } = await supabase
                .from('transactions')
                .select(`*, account:accounts!transactions_account_id_fkey(name), category:categories(name, color, icon), to_account:accounts!transactions_to_account_id_fkey(name)`)
                .order('date', { ascending: false })
                .range(from, to);

            if (error) {
                throw error;
            }

            const container = this.el('all-transactions');

            const rows = data || [];
            this.transactionsAll = this.transactionsAll.concat(rows);

            if (container) {
                if (this.transactionsAll.length === 0) {
                    container.innerHTML = this.createEmptyState('لا توجد معاملات', '<i class="fas fa-exchange-alt"></i>');
                } else {
                    container.innerHTML = this.transactionsAll.map(tx => this.createTransactionHTML(tx, true, true)).join('');
                }
            }

            // update pagination
            if (rows.length === this.txPageSize) {
                this.txPage++;
                const sentinel = this.el('load-more-transactions'); if (sentinel) sentinel.textContent = 'تحميل المزيد';
            } else {
                const sentinel = this.el('load-more-transactions'); if (sentinel) sentinel.textContent = 'لا مزيد من النتائج';
            }

            // ensure lazy observer if present
            this.setupTxLazyLoader();
        } catch (error) {
            console.error('Error loading all transactions:', error);
            this.showNotification('حدث خطأ أثناء تحميل المعاملات', 'error');
            const txLoading = this.el('transactions-loading'); if (txLoading && this.toggleElement) this.toggleElement(txLoading, false);
        } finally {
            this.hideLoading();
        }
    }

    // Refresh transactions (reset and reload)
    async refreshTransactions() {
        await this.loadAllTransactions(true);
    }

    // Lazy load: observe sentinel and auto-load next page
    setupTxLazyLoader() {
        const sentinel = document.getElementById('load-more-transactions');
        if (!sentinel) return;
        if (this._txObserver) return;

        this._txObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    // load next page
                    this.loadAllTransactions(false);
                }
            });
        }, { root: null, rootMargin: '200px', threshold: 0.1 });

        this._txObserver.observe(sentinel);
    }

    // Load all debts for debts tab
    async loadAllDebts() {
        this.showLoading();

        try {
            await this.loadDebts();
            this.filterDebts('all');
        } catch (error) {
            console.error('Error loading all debts:', error);
            this.showNotification('حدث خطأ أثناء تحميل الديون', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // Filter debts by type
    filterDebts(type) {
        // Update active tab
        document.querySelectorAll('.tab[data-debt-type]').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelector(`.tab[data-debt-type="${type}"]`).classList.add('active');

        let filteredDebts = this.debts;

        if (type !== 'all') {
            filteredDebts = this.debts.filter(debt => debt.type === type);
        }

        const container = document.getElementById('all-debts');

        if (filteredDebts.length === 0) {
            container.innerHTML = this.createEmptyState('لا توجد ديون', '<i class="fas fa-file-invoice-dollar"></i>');
            return;
        }

        container.innerHTML = filteredDebts.map(debt =>
            this.createDebtHTML(debt, true)
        ).join('');
    }

    // Create transaction HTML
    createTransactionHTML(transaction, showNotes = false, clickable = false) {
        const isIncome = transaction.type === 'income';
        const amountClass = isIncome ? 'income-amount' : 'expense-amount';
        const sign = isIncome ? '+' : '-';
        const category = transaction.category ? transaction.category.name : 'غير مصنف';
        const account = transaction.account ? transaction.account.name : 'غير محدد';
        const color = transaction.category?.color || '#4361ee';
        const icon = transaction.category?.icon || '<i class="fa-solid fa-circle-dollar-to-slot"></i>';
        return `
            <div class="transaction-item" ${transaction.id ? `data-id="${transaction.id}"` : ''} style="cursor: ${clickable ? 'pointer' : 'default'};">
                <div class="transaction-info">
                    <div class="transaction-icon" style="background-color: ${color}">
                        ${icon}
                    </div>
                    <div class="transaction-details">
                        <div class="transaction-title">${category}</div>
                        <div class="transaction-meta">${account} • ${this.formatDate(transaction.date)}</div>
                        ${showNotes && transaction.notes ? `<div class="transaction-meta">${transaction.notes}</div>` : ''}
                    </div>
                </div>
                <div class="transaction-amount ${amountClass}">
                    ${sign} ${parseFloat(transaction.amount).toFixed(2)} د.ل
                </div>
                ${clickable ? `<div style="margin-left:8px;color:var(--gray);font-size:0.9rem;"><i class="fas fa-chevron-left"></i></div>` : ''}
            </div>
        `;
    }

    // Create debt HTML
    createDebtHTML(debt, showDescription = false, clickable = false) {
        const contactName = debt.contact ? debt.contact.name : debt.contact;
        const isForYou = debt.type === 'for_you';
        const debtTypeText = isForYou ? 'مدينون لك' : 'أنت مدين';
        const dueDate = debt.due_date ? this.formatDate(debt.due_date) : '—';
        const isOverdue = debt.due_date && (new Date(debt.due_date) < new Date()) && !debt.paid;
        const statusText = debt.paid ? 'مسدد' : (isOverdue ? 'متأخر' : 'قيد الانتظار');
        const statusClass = debt.paid ? 'income-amount' : (isOverdue ? 'expense-amount' : '');

        // Badge for due date proximity
        const dueBadge = debt.due_date ? `<span class="due-badge ${isOverdue ? 'overdue' : ''}">${dueDate}</span>` : '';

        return `
            <div class="transaction-item" ${debt.id ? `data-id="${debt.id}"` : ''} style="cursor: ${clickable ? 'pointer' : 'default'};">
                <div class="transaction-info">
                    <div class="transaction-icon" style="background-color: ${isForYou ? '#4cc9f0' : '#f72585'}">
                        ${isForYou ? '<i class="fa-solid fa-user"></i>' : '<i class="fa-solid fa-wallet"></i>'}
                    </div>
                    <div class="transaction-details">
                        <div class="transaction-title">${contactName}</div>
                        <div class="transaction-meta">${debtTypeText} • ${dueBadge}</div>
                        ${showDescription && debt.description ? `<div class="transaction-meta">${debt.description}</div>` : ''}
                    </div>
                </div>
                <div>
                    <div class="transaction-amount ${statusClass}">
                        ${parseFloat(debt.amount).toFixed(2)} د.ل
                    </div>
                    <div class="transaction-meta ${statusClass}">
                        ${statusText}
                    </div>
                </div>
                ${clickable ? `<div style="margin-left:8px;color:var(--color-text-light);font-size:0.9rem;"><i class="fas fa-chevron-left"></i></div>` : ''}
            </div>
        `;
    }

    // Create empty state HTML
    createEmptyState(message, icon = '<i class="fas fa-chart-bar"></i>') {
        return `
            <div class="empty-state">
                <div class="empty-icon">${icon}</div>
                <div>${message}</div>
            </div>
        `;
    }

    // Open transaction modal
    async openTransactionModal(type) {
        // Load accounts and categories if not already loaded
        if (this.accounts.length === 0) await this.loadAccounts();
        if (this.categories.length === 0) await this.loadCategories();

        // Set modal title based on type
        const modalTitle = document.getElementById('transaction-modal-title');
        modalTitle.textContent = type === 'income' ? 'إضافة إيراد' : 'إضافة مصروف';

        // Set transaction type
        document.getElementById('transaction-type').value = type;

        // Populate category dropdown
        const categorySelect = document.getElementById('transaction-category');
        const filteredCategories = this.categories.filter(cat =>
            cat.type === type || cat.type === null
        );

        categorySelect.innerHTML = filteredCategories.map(cat =>
            `<option value="${cat.id}">${cat.name}</option>`
        ).join('');

        // Populate account dropdown
        const accountSelect = document.getElementById('transaction-account');
        accountSelect.innerHTML = this.accounts.map(acc =>
            `<option value="${acc.id}">${acc.name}</option>`
        ).join('');

        // Set current date
        document.getElementById('transaction-date').valueAsDate = new Date();

        // Clear form
        document.getElementById('transaction-amount').value = '';
        document.getElementById('transaction-notes').value = '';

        // Show modal
        // Clear header for new transaction
        const iconEl = document.getElementById('transaction-modal-icon'); if (iconEl) { iconEl.style.background = '#ccc'; iconEl.innerHTML = ''; }
        const catEl = document.getElementById('transaction-modal-category'); if (catEl) catEl.textContent = '';
        const accEl = document.getElementById('transaction-modal-account'); if (accEl) accEl.textContent = '';
        document.getElementById('transaction-modal').style.display = 'flex';
    }

    // Open transfer modal (placeholder - opens transaction modal for now)
    async openTransferModal() {
        // For now, we'll show a notification that this feature is coming soon
        // In a full implementation, you would create a dedicated transfer modal
        this.showNotification('ميزة التحويل قيد التطوير - استخدم المعاملات مؤقتاً', 'info');
        // Alternatively, you could open the transaction modal:
        // await this.openTransactionModal('expense');
    }

    // Open debt modal (placeholder - switches to debts tab)
    async openDebtModal() {
        // Switch to debts tab where user can add debts
        this.switchTab('debts');
        this.showNotification('انتقل إلى تبويب الديون لإضافة دين جديد', 'info');
    }

    // Open pay debt modal (placeholder - switches to debts tab)
    async openPayDebtModal() {
        // Switch to debts tab where user can pay debts
        this.switchTab('debts');
        this.showNotification('انتقل إلى تبويب الديون لتسديد دين', 'info');
    }

    // Open existing transaction for edit
    async openTransactionForEdit(id) {
        if (!id) return;
        this.showLoading();
        try {
            const { data, error } = await supabase.from('transactions').select(`*`).eq('id', id).limit(1).single();
            if (error) throw error;

            const tx = data;
            // Ensure accounts/categories loaded
            if (this.accounts.length === 0) await this.loadAccounts();
            if (this.categories.length === 0) await this.loadCategories();

            // Prefill modal fields
            document.getElementById('transaction-id').value = tx.id;
            document.getElementById('transaction-type').value = tx.type;
            document.getElementById('transaction-amount').value = tx.amount;
            // Populate selects
            const categorySelect = document.getElementById('transaction-category');
            categorySelect.innerHTML = this.categories.map(cat => `<option value="${cat.id}" ${cat.id === tx.category_id ? 'selected' : ''}>${cat.name}</option>`).join('');
            const accountSelect = document.getElementById('transaction-account');
            accountSelect.innerHTML = this.accounts.map(acc => `<option value="${acc.id}" ${acc.id === tx.account_id ? 'selected' : ''}>${acc.name}</option>`).join('');

            document.getElementById('transaction-date').value = tx.date ? new Date(tx.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
            document.getElementById('transaction-notes').value = tx.notes || '';

            document.getElementById('transaction-modal').style.display = 'flex';
            // populate modal header
            const iconEl = document.getElementById('transaction-modal-icon');
            const catEl = document.getElementById('transaction-modal-category');
            const accEl = document.getElementById('transaction-modal-account');
            if (catEl) catEl.textContent = this.categories.find(c => c.id === tx.category_id)?.name || 'غير مصنف';
            if (accEl) accEl.textContent = this.accounts.find(a => a.id === tx.account_id)?.name || 'غير محدد';
            if (iconEl) {
                const color = this.categories.find(c => c.id === tx.category_id)?.color || '#4361ee';
                iconEl.style.background = color;
                const iconHtml = this.categories.find(c => c.id === tx.category_id)?.icon || '<i class="fa-solid fa-circle-dollar-to-slot"></i>';
                iconEl.innerHTML = iconHtml;
            }

            // hide inline delete confirm initially
            const delConfirm = document.getElementById('transaction-delete-confirm'); if (delConfirm) delConfirm.style.display = 'none';
        } catch (error) {
            console.error('Error opening transaction for edit', error);
            this.showNotification('تعذّر جلب تفاصيل المعاملة', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // Delete transaction
    async deleteTransaction(id) {
        if (!id) return;
        this.showLoading();
        try {
            const { error } = await supabase.from('transactions').delete().eq('id', id);
            if (error) throw error;

            // Close modal
            document.getElementById('transaction-modal').style.display = 'none';
            document.getElementById('transaction-id').value = '';
            const delConfirm = document.getElementById('transaction-delete-confirm');
            if (delConfirm) delConfirm.style.display = 'none';

            // Reload data
            await this.loadInitialData();

            this.showNotification('تم حذف المعاملة بنجاح!', 'success');
        } catch (error) {
            console.error('Error deleting transaction:', error);
            this.showNotification('حدث خطأ أثناء حذف المعاملة', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // Wire confirm/cancel delete buttons (call during setup)
    wireTransactionModalDeleteControls() {
        const confirmBtn = document.getElementById('confirm-delete-transaction');
        const cancelBtn = document.getElementById('cancel-delete-transaction');
        const delConfirm = document.getElementById('transaction-delete-confirm');
        const deleteBtn = document.getElementById('delete-transaction');

        if (deleteBtn) deleteBtn.addEventListener('click', () => {
            if (delConfirm) delConfirm.style.display = 'block';
        });

        if (cancelBtn) cancelBtn.addEventListener('click', () => {
            if (delConfirm) delConfirm.style.display = 'none';
        });

        if (confirmBtn) confirmBtn.addEventListener('click', async () => {
            const tid = document.getElementById('transaction-id').value;
            if (!tid) return this.showNotification('لم يتم اختيار معاملة للحذف', 'error');
            await this.deleteTransaction(tid);
        });
    }

    // Open debt modal
    async openDebtModal() {
        // Load contacts if not already loaded
        if (this.contacts.length === 0) await this.loadContacts();

        // Clear debt ID (for new debt)
        const debtIdField = document.getElementById('debt-id');
        if (debtIdField) debtIdField.value = '';

        // Populate contact dropdown
        const contactSelect = document.getElementById('debt-contact');
        contactSelect.innerHTML = this.contacts.map(contact =>
            `<option value="${contact.id}">${contact.name}</option>`
        ).join('');

        // Set current date as minimum for due date
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('debt-due-date').min = today;
        document.getElementById('debt-due-date').value = today;

        // Clear form
        document.getElementById('debt-type').value = 'for_you';
        document.getElementById('debt-amount').value = '';
        document.getElementById('debt-description').value = '';

        // Show modal
        document.getElementById('debt-modal').style.display = 'flex';
    }

    // Open existing debt for edit
    async openDebtForEdit(id) {
        if (!id) return;
        this.showLoading();
        try {
            const { data, error } = await supabase.from('debts').select(`*`).eq('id', id).limit(1).single();
            if (error) throw error;

            const debt = data;
            // Ensure contacts loaded
            if (this.contacts.length === 0) await this.loadContacts();

            // Prefill modal fields
            const debtIdField = document.getElementById('debt-id');
            if (debtIdField) debtIdField.value = debt.id;

            document.getElementById('debt-type').value = debt.type;
            document.getElementById('debt-amount').value = debt.amount;
            document.getElementById('debt-description').value = debt.description || '';

            // Populate contact select
            const contactSelect = document.getElementById('debt-contact');
            contactSelect.innerHTML = this.contacts.map(contact =>
                `<option value="${contact.id}" ${contact.id === debt.contact_id ? 'selected' : ''}>${contact.name}</option>`
            ).join('');

            document.getElementById('debt-due-date').value = debt.due_date ? new Date(debt.due_date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];

            document.getElementById('debt-modal').style.display = 'flex';
        } catch (error) {
            console.error('Error opening debt for edit', error);
            this.showNotification('تعذّر جلب تفاصيل الدين', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // Open contact modal
    openContactModal() {
        // Clear form
        document.getElementById('contact-name').value = '';
        document.getElementById('contact-phone').value = '';
        document.getElementById('contact-address').value = '';

        // Show modal
        document.getElementById('contact-modal').style.display = 'flex';
    }

    // Save transaction to Supabase
    async saveTransaction(e) {
        e.preventDefault();
        this.showLoading();
        try {
            const txId = document.getElementById('transaction-id').value;
            const formData = {
                type: document.getElementById('transaction-type').value,
                amount: parseFloat(document.getElementById('transaction-amount').value),
                category_id: document.getElementById('transaction-category').value,
                account_id: document.getElementById('transaction-account').value,
                date: document.getElementById('transaction-date').value,
                notes: document.getElementById('transaction-notes').value
            };

            let res;
            if (txId) {
                // Update existing transaction
                res = await supabase.from('transactions').update(formData).eq('id', txId);
            } else {
                // Insert new
                res = await supabase.from('transactions').insert([formData]);
            }

            if (res.error) throw res.error;

            // Close modal
            document.getElementById('transaction-modal').style.display = 'none';
            document.getElementById('transaction-id').value = '';

            // Reload data to reflect changes
            await this.loadInitialData();

            // Show success message
            this.showNotification(txId ? 'تم تحديث المعاملة بنجاح!' : 'تم حفظ المعاملة بنجاح!', 'success');
        } catch (error) {
            console.error('Error saving transaction:', error);
            this.showNotification('حدث خطأ أثناء حفظ المعاملة', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // Save debt to Supabase
    async saveDebt(e) {
        e.preventDefault();
        this.showLoading();

        try {
            const debtIdField = document.getElementById('debt-id');
            const debtId = debtIdField ? debtIdField.value : null;

            const formData = {
                type: document.getElementById('debt-type').value,
                contact_id: document.getElementById('debt-contact').value,
                amount: parseFloat(document.getElementById('debt-amount').value),
                due_date: document.getElementById('debt-due-date').value,
                description: document.getElementById('debt-description').value
            };

            // Only set paid to false for new debts
            if (!debtId) {
                formData.paid = false;
            }

            let res;
            if (debtId) {
                // Update existing debt
                res = await supabase.from('debts').update(formData).eq('id', debtId);
            } else {
                // Insert new debt
                res = await supabase.from('debts').insert([formData]);
            }

            if (res.error) throw res.error;

            // Close modal
            document.getElementById('debt-modal').style.display = 'none';
            if (debtIdField) debtIdField.value = '';

            // Reload data to reflect changes
            await this.loadInitialData();

            // Show success message
            this.showNotification(debtId ? 'تم تحديث الدين بنجاح!' : 'تم حفظ الدين بنجاح!', 'success');
        } catch (error) {
            console.error('Error saving debt:', error);
            this.showNotification('حدث خطأ أثناء حفظ الدين', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // Save contact to Supabase
    async saveContact(e) {
        e.preventDefault();
        this.showLoading();

        try {
            const formData = {
                name: document.getElementById('contact-name').value,
                phone: document.getElementById('contact-phone').value,
                address: document.getElementById('contact-address').value
            };

            const { data, error } = await supabase
                .from('contacts')
                .insert([formData]);

            if (error) {
                throw error;
            }

            // Close modal
            document.getElementById('contact-modal').style.display = 'none';

            // Show success message
            this.showNotification('تم حفظ جهة الاتصال بنجاح!', 'success');
        } catch (error) {
            console.error('Error saving contact:', error);
            this.showNotification('حدث خطأ أثناء حفظ جهة الاتصال', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // Update charts (placeholder for future implementation)
    updateCharts() {
        try {
            const ctx = document.getElementById('yearly-chart');
            if (!ctx) return;

            // Prepare monthly labels
            const labels = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

            // Initialize arrays for income and expense
            const incomeData = new Array(12).fill(0);
            const expenseData = new Array(12).fill(0);

            this.transactions.forEach(t => {
                const date = new Date(t.date);
                const month = date.getMonth();
                const amount = parseFloat(t.amount) || 0;
                if (t.type === 'income') incomeData[month] += amount;
                if (t.type === 'expense') expenseData[month] += amount;
            });

            // If chart instance exists, update data; otherwise create
            if (!this._yearlyChart) {
                this._yearlyChart = new Chart(ctx.getContext('2d'), {
                    type: 'line',
                    data: {
                        labels,
                        datasets: [
                            { label: 'الإيرادات', data: incomeData, borderColor: '#4cc9f0', backgroundColor: 'rgba(76,201,240,0.12)', tension: 0.3, fill: true },
                            { label: 'المصروفات', data: expenseData, borderColor: '#f72585', backgroundColor: 'rgba(247,37,133,0.08)', tension: 0.3, fill: true }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { position: 'bottom' } },
                        scales: {
                            y: { beginAtZero: true }
                        }
                    }
                });
            } else {
                this._yearlyChart.data.datasets[0].data = incomeData;
                this._yearlyChart.data.datasets[1].data = expenseData;
                this._yearlyChart.update();
            }
        } catch (e) {
            console.error('Error updating charts', e);
        }
    }

    // Format date for display
    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('ar-LY');
    }

    // Show loading modal
    showLoading() {
        document.getElementById('loading-modal').style.display = 'flex';
    }

    // Hide loading modal
    hideLoading() {
        document.getElementById('loading-modal').style.display = 'none';
    }

    // Show notification
    showNotification(message, type = 'success') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;

        // Choose icon based on type
        let icon = '<i class="fas fa-check-circle"></i>';
        if (type === 'error') {
            icon = '<i class="fas fa-times-circle"></i>';
        } else if (type === 'info') {
            icon = '<i class="fas fa-info-circle"></i>';
        }

        notification.innerHTML = `
            <div class="notification-icon">${icon}</div>
            <div>${message}</div>
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.classList.add('show');
        }, 100);

        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }

    // Setup realtime subscriptions (placeholder for future implementation)
    setupRealtimeSubscriptions() {
        // Future: Add Supabase realtime subscriptions here
        // This will automatically update data when changes occur in the database
        console.log('Realtime subscriptions setup (placeholder)');
    }

    // Open transaction modal (for income/expense)
    openTransactionModal(type) {
        // Check if modal exists
        const modal = document.getElementById('transaction-modal');
        if (!modal) {
            this.showNotification('نافذة المعاملات غير متوفرة حالياً', 'error');
            return;
        }

        // Set modal type and open
        const modalTitle = modal.querySelector('.modal-title');
        if (modalTitle) {
            modalTitle.textContent = type === 'income' ? 'إضافة إيراد' : 'إضافة مصروف';
        }

        // Set transaction type
        const typeInput = modal.querySelector('#transaction-type');
        if (typeInput) {
            typeInput.value = type;
        }

        modal.style.display = 'flex';
    }

    // Open transfer modal (placeholder)
    openTransferModal() {
        this.showNotification('ميزة التحويل قيد التطوير - استخدم المعاملات مؤقتاً', 'info');
    }

    // Open debt modal (placeholder)
    openDebtModal() {
        this.switchTab('debts');
        this.showNotification('انتقل إلى تبويب الديون لإضافة دين جديد', 'info');
    }

    // Open pay debt modal (placeholder)
    openPayDebtModal() {
        this.switchTab('debts');
        this.showNotification('انتقل إلى تبويب الديون لتسديد دين', 'info');
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', function () {
    window.financialManager = new FinancialManager();

    // Setup swipeable summary cards
    setupSwipeableCards();
});

// Setup swipeable cards functionality
function setupSwipeableCards() {
    const container = document.getElementById('summary-cards-container');
    const indicators = document.querySelectorAll('.swipe-indicators .indicator');

    if (!container || !indicators.length) return;

    let currentIndex = 0;
    let startX = 0;
    let currentX = 0;
    let isDragging = false;

    // Update active indicator
    function updateIndicators(index) {
        indicators.forEach((indicator, i) => {
            if (i === index) {
                indicator.classList.add('active');
            } else {
                indicator.classList.remove('active');
            }
        });
    }

    // Scroll to card by index
    function scrollToCard(index) {
        const cards = container.querySelectorAll('.swipeable-card');
        if (cards[index]) {
            cards[index].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            currentIndex = index;
            updateIndicators(index);
        }
    }

    // Handle scroll event to update indicators
    container.addEventListener('scroll', () => {
        if (isDragging) return;

        const scrollLeft = container.scrollLeft;
        const cardWidth = container.offsetWidth;
        const newIndex = Math.round(scrollLeft / cardWidth);

        if (newIndex !== currentIndex) {
            currentIndex = newIndex;
            updateIndicators(currentIndex);
        }
    });

    // Touch events for mobile
    container.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        isDragging = true;
    }, { passive: true });

    container.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        currentX = e.touches[0].clientX;
    }, { passive: true });

    container.addEventListener('touchend', () => {
        if (!isDragging) return;

        const diff = startX - currentX;
        const threshold = 50; // Minimum swipe distance

        if (Math.abs(diff) > threshold) {
            if (diff > 0 && currentIndex < indicators.length - 1) {
                // Swipe left (next card)
                scrollToCard(currentIndex + 1);
            } else if (diff < 0 && currentIndex > 0) {
                // Swipe right (previous card)
                scrollToCard(currentIndex - 1);
            }
        }

        isDragging = false;
    });

    // Mouse events for desktop
    container.addEventListener('mousedown', (e) => {
        startX = e.clientX;
        isDragging = true;
        container.style.cursor = 'grabbing';
        e.preventDefault();
    });

    container.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        currentX = e.clientX;
    });

    container.addEventListener('mouseup', () => {
        if (!isDragging) return;

        const diff = startX - currentX;
        const threshold = 50;

        if (Math.abs(diff) > threshold) {
            if (diff > 0 && currentIndex < indicators.length - 1) {
                scrollToCard(currentIndex + 1);
            } else if (diff < 0 && currentIndex > 0) {
                scrollToCard(currentIndex - 1);
            }
        }

        isDragging = false;
        container.style.cursor = 'grab';
    });

    container.addEventListener('mouseleave', () => {
        if (isDragging) {
            isDragging = false;
            container.style.cursor = 'grab';
        }
    });

    // Click on indicators to navigate
    indicators.forEach((indicator, index) => {
        indicator.addEventListener('click', () => {
            scrollToCard(index);
        });
    });

    // Set initial cursor style
    container.style.cursor = 'grab';
}

// ============================================
// QUICK ACTION MODALS FUNCTIONALITY
// ============================================

// Toast Notification System
class ToastNotification {
    constructor() {
        this.container = document.getElementById('toast-container');
        if (!this.container) {
            this.container = document.createElement('div');
            this.container.id = 'toast-container';
            this.container.className = 'toast-container';
            document.body.appendChild(this.container);
        }
    }

    show(title, message, type = 'info', duration = 3000) {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icons = {
            success: 'fa-check-circle',
            error: 'fa-times-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };

        toast.innerHTML = `
            <div class="toast-icon">
                <i class="fas ${icons[type]}"></i>
            </div>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                ${message ? `<div class="toast-message">${message}</div>` : ''}
            </div>
            <button class="toast-close" aria-label="إغلاق">
                <i class="fas fa-times"></i>
            </button>
        `;

        this.container.appendChild(toast);

        // Close button
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => this.remove(toast));

        // Auto remove
        if (duration > 0) {
            setTimeout(() => this.remove(toast), duration);
        }

        return toast;
    }

    remove(toast) {
        toast.classList.add('removing');
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }

    success(title, message, duration) {
        return this.show(title, message, 'success', duration);
    }

    error(title, message, duration) {
        return this.show(title, message, 'error', duration);
    }

    warning(title, message, duration) {
        return this.show(title, message, 'warning', duration);
    }

    info(title, message, duration) {
        return this.show(title, message, 'info', duration);
    }
}

// Initialize Toast
const toast = new ToastNotification();

// Confirmation Dialog
function showConfirmDialog(message, title = 'تأكيد') {
    return new Promise((resolve) => {
        const modal = document.getElementById('confirm-modal');
        const titleEl = document.getElementById('confirm-title');
        const messageEl = document.getElementById('confirm-message');
        const okBtn = document.getElementById('confirm-ok');
        const cancelBtn = document.getElementById('confirm-cancel');

        if (!modal || !titleEl || !messageEl || !okBtn || !cancelBtn) {
            resolve(false);
            return;
        }

        titleEl.textContent = title;
        messageEl.textContent = message;
        modal.style.display = 'flex';

        const handleOk = () => {
            modal.style.display = 'none';
            cleanup();
            resolve(true);
        };

        const handleCancel = () => {
            modal.style.display = 'none';
            cleanup();
            resolve(false);
        };

        const cleanup = () => {
            okBtn.removeEventListener('click', handleOk);
            cancelBtn.removeEventListener('click', handleCancel);
        };

        okBtn.addEventListener('click', handleOk);
        cancelBtn.addEventListener('click', handleCancel);
    });
}

// Add Quick Action Modal Methods to FinancialManager
FinancialManager.prototype.openTransactionModal = function (type) {
    const modalId = type === 'expense' ? 'quick-expense-modal' : 'quick-income-modal';
    const modal = document.getElementById(modalId);

    if (!modal) {
        toast.error('خطأ', 'لم يتم العثور على النافذة');
        return;
    }

    // Set current date
    const today = new Date().toISOString().split('T')[0];
    const dateInput = document.getElementById(`quick-${type}-date`);
    if (dateInput) dateInput.value = today;

    // Load accounts
    this.loadAccountsToSelect(`quick-${type}-account`);

    // Load categories
    this.loadCategoriesToGrid(type);

    // Reset form
    const form = document.getElementById(`quick-${type}-form`);
    if (form) form.reset();

    // Show modal
    modal.style.display = 'flex';

    // Setup form submission
    this.setupQuickTransactionForm(type);
};

FinancialManager.prototype.loadAccountsToSelect = function (selectId) {
    const select = document.getElementById(selectId);
    if (!select) return;

    // Clear existing options except first
    select.innerHTML = '<option value="">اختر الحساب...</option>';

    // Add accounts
    this.accounts.forEach(account => {
        const option = document.createElement('option');
        option.value = account.id;
        option.textContent = `${account.name} (${account.balance.toFixed(2)} د.ل)`;
        option.dataset.balance = account.balance;
        select.appendChild(option);
    });

    // Show balance on change
    const balanceId = selectId.replace('-account', '-account-balance');
    const balanceEl = document.getElementById(balanceId);

    select.addEventListener('change', (e) => {
        if (balanceEl) {
            const selectedOption = e.target.options[e.target.selectedIndex];
            if (selectedOption.dataset.balance !== undefined) {
                const balance = parseFloat(selectedOption.dataset.balance);
                balanceEl.innerHTML = `<i class="fas fa-coins"></i> الرصيد الحالي: ${balance.toFixed(2)} د.ل`;
                balanceEl.classList.add('show');
            } else {
                balanceEl.classList.remove('show');
            }
        }
    });
};

FinancialManager.prototype.loadCategoriesToGrid = function (type) {
    const gridId = type === 'expense' ? 'quick-expense-categories' : 'quick-income-categories';
    const grid = document.getElementById(gridId);
    const hiddenInput = document.getElementById(`quick-${type}-category`);

    if (!grid) return;

    grid.innerHTML = '';

    // Filter categories by type
    const filteredCategories = this.categories.filter(cat => cat.type === type);

    filteredCategories.forEach(category => {
        const item = document.createElement('div');
        item.className = 'category-item';
        item.dataset.categoryId = category.id;

        item.innerHTML = `
            <div class="category-icon" style="background: ${category.color}">
                <i class="${category.icon}"></i>
            </div>
            <div class="category-name">${category.name}</div>
        `;

        item.addEventListener('click', () => {
            // Remove selected from all
            grid.querySelectorAll('.category-item').forEach(el => el.classList.remove('selected'));
            // Add selected to this
            item.classList.add('selected');
            // Set hidden input
            if (hiddenInput) hiddenInput.value = category.id;
        });

        grid.appendChild(item);
    });
};

FinancialManager.prototype.setupQuickTransactionForm = function (type) {
    const form = document.getElementById(`quick-${type}-form`);
    if (!form) return;

    // Remove existing listeners
    const newForm = form.cloneNode(true);
    form.parentNode.replaceChild(newForm, form);

    newForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const amount = parseFloat(document.getElementById(`quick-${type}-amount`).value);
        const accountId = document.getElementById(`quick-${type}-account`).value;
        const categoryId = document.getElementById(`quick-${type}-category`).value;
        const description = document.getElementById(`quick-${type}-description`).value;
        const date = document.getElementById(`quick-${type}-date`).value;

        // Validation
        if (!amount || amount <= 0) {
            toast.error('خطأ', 'يرجى إدخال مبلغ صحيح');
            return;
        }

        if (!accountId) {
            toast.error('خطأ', 'يرجى اختيار الحساب');
            return;
        }

        if (!categoryId) {
            toast.error('خطأ', 'يرجى اختيار الفئة');
            return;
        }

        // Get account
        const account = this.accounts.find(a => a.id === accountId);
        if (!account) {
            toast.error('خطأ', 'الحساب غير موجود');
            return;
        }

        // Check balance for expense
        if (type === 'expense' && account.balance < amount) {
            const confirmed = await showConfirmDialog(
                `الرصيد الحالي (${account.balance.toFixed(2)} د.ل) أقل من المبلغ المطلوب. هل تريد المتابعة؟`,
                'تحذير'
            );
            if (!confirmed) return;
        }

        this.showLoading();

        try {
            // Calculate new balance
            const newBalance = type === 'expense'
                ? account.balance - amount
                : account.balance + amount;

            // Insert transaction
            const { data: txData, error: txError } = await supabase
                .from('transactions')
                .insert([{
                    type: type,
                    amount: amount,
                    account_id: accountId,
                    category_id: categoryId,
                    notes: description || null,
                    date: date
                }])
                .select();

            if (txError) throw txError;

            // Update account balance
            const { error: accountError } = await supabase
                .from('accounts')
                .update({ balance: newBalance })
                .eq('id', accountId);

            if (accountError) throw accountError;

            // Close modal
            document.getElementById(`quick-${type}-modal`).style.display = 'none';

            // Show success
            toast.success(
                'تم بنجاح!',
                `تم إضافة ${type === 'expense' ? 'المصروف' : 'الإيراد'} بنجاح`
            );

            // Refresh data
            await this.loadAccounts();
            await this.loadInitialData();

        } catch (error) {
            console.error('Error adding transaction:', error);
            toast.error('خطأ', 'حدث خطأ أثناء إضافة العملية');
        } finally {
            this.hideLoading();
        }
    });
};

// Transfer Modal
FinancialManager.prototype.openTransferModal = function () {
    const modal = document.getElementById('transfer-modal');
    if (!modal) {
        toast.error('خطأ', 'لم يتم العثور على النافذة');
        return;
    }

    // Set current date
    const today = new Date().toISOString().split('T')[0];
    const dateInput = document.getElementById('transfer-date');
    if (dateInput) dateInput.value = today;

    // Load accounts with balance display
    this.loadAccountsToSelect('transfer-from-account', 'transfer-from-balance');
    this.loadAccountsToSelect('transfer-to-account', 'transfer-to-balance');

    // Reset form
    const form = document.getElementById('transfer-form');
    if (form) form.reset();

    // Show modal
    modal.style.display = 'flex';

    // Setup form submission
    this.setupTransferForm();
};

FinancialManager.prototype.setupTransferForm = function () {
    const form = document.getElementById('transfer-form');
    if (!form) return;

    // Remove existing listeners
    const newForm = form.cloneNode(true);
    form.parentNode.replaceChild(newForm, form);

    newForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const amount = parseFloat(document.getElementById('transfer-amount').value);
        const fromAccountId = document.getElementById('transfer-from-account').value;
        const toAccountId = document.getElementById('transfer-to-account').value;
        const description = document.getElementById('transfer-description').value;
        const date = document.getElementById('transfer-date').value;

        // Validation
        if (!amount || amount <= 0) {
            toast.error('خطأ', 'يرجى إدخال مبلغ صحيح');
            return;
        }

        if (!fromAccountId || !toAccountId) {
            toast.error('خطأ', 'يرجى اختيار الحسابات');
            return;
        }

        if (fromAccountId === toAccountId) {
            toast.error('خطأ', 'لا يمكن التحويل إلى نفس الحساب');
            return;
        }

        // Get accounts
        const fromAccount = this.accounts.find(a => a.id === fromAccountId);
        const toAccount = this.accounts.find(a => a.id === toAccountId);

        if (!fromAccount || !toAccount) {
            toast.error('خطأ', 'الحساب غير موجود');
            return;
        }

        // Check balance
        if (fromAccount.balance < amount) {
            const confirmed = await showConfirmDialog(
                `الرصيد الحالي (${fromAccount.balance.toFixed(2)} د.ل) أقل من المبلغ المطلوب. هل تريد المتابعة؟`,
                'تحذير'
            );
            if (!confirmed) return;
        }

        this.showLoading();

        try {
            // Find or create transfer category
            let transferCategory = this.categories.find(c => c.name === 'تحويل' && c.type === 'expense');
            if (!transferCategory) {
                const { data: catData, error: catError } = await supabase
                    .from('categories')
                    .insert([{
                        name: 'تحويل',
                        type: 'expense',
                        icon: 'fas fa-exchange-alt',
                        color: '#3b82f6'
                    }])
                    .select()
                    .single();

                if (catError) throw catError;
                transferCategory = catData;
                await this.loadCategories();
            }

            // Create expense transaction (from account)
            const { error: expenseError } = await supabase
                .from('transactions')
                .insert([{
                    type: 'expense',
                    amount: amount,
                    account_id: fromAccountId,
                    category_id: transferCategory.id,
                    notes: description ? `تحويل إلى ${toAccount.name}: ${description}` : `تحويل إلى ${toAccount.name}`,
                    date: date
                }]);

            if (expenseError) throw expenseError;

            // Create income transaction (to account)
            const { error: incomeError } = await supabase
                .from('transactions')
                .insert([{
                    type: 'income',
                    amount: amount,
                    account_id: toAccountId,
                    category_id: transferCategory.id,
                    notes: description ? `تحويل من ${fromAccount.name}: ${description}` : `تحويل من ${fromAccount.name}`,
                    date: date
                }]);

            if (incomeError) throw incomeError;

            // Update balances
            const { error: fromError } = await supabase
                .from('accounts')
                .update({ balance: fromAccount.balance - amount })
                .eq('id', fromAccountId);

            if (fromError) throw fromError;

            const { error: toError } = await supabase
                .from('accounts')
                .update({ balance: toAccount.balance + amount })
                .eq('id', toAccountId);

            if (toError) throw toError;

            // Close modal
            document.getElementById('transfer-modal').style.display = 'none';

            // Show success
            toast.success('تم بنجاح!', 'تم تنفيذ التحويل بنجاح');

            // Refresh data
            await this.loadAccounts();
            await this.loadInitialData();

        } catch (error) {
            console.error('Error transferring:', error);
            toast.error('خطأ', 'حدث خطأ أثناء التحويل');
        } finally {
            this.hideLoading();
        }
    });
};

// Pay Debt Modal
FinancialManager.prototype.openPayDebtModal = function () {
    const modal = document.getElementById('pay-debt-modal');
    if (!modal) {
        toast.error('خطأ', 'لم يتم العثور على النافذة');
        return;
    }

    // Set current date
    const today = new Date().toISOString().split('T')[0];
    const dateInput = document.getElementById('pay-debt-date');
    if (dateInput) dateInput.value = today;

    // Load accounts with balance display
    this.loadAccountsToSelect('pay-debt-account', 'pay-debt-account-balance');

    // Load unpaid debts
    this.loadDebtsToSelect();

    // Reset form
    const form = document.getElementById('pay-debt-form');
    if (form) form.reset();

    // Show modal
    modal.style.display = 'flex';

    // Setup form submission
    this.setupPayDebtForm();
};

FinancialManager.prototype.loadDebtsToSelect = function () {
    const select = document.getElementById('pay-debt-select');
    if (!select) return;

    select.innerHTML = '<option value="">اختر الدين...</option>';

    // Get unpaid debts
    const unpaidDebts = this.debts.filter(d => !d.paid);

    unpaidDebts.forEach(debt => {
        const option = document.createElement('option');
        option.value = debt.id;
        const contactName = debt.contact ? debt.contact.name : 'غير معروف';
        const typeText = debt.type === 'for_you' ? 'مدين لك' : 'أنت مدين';
        option.textContent = `${contactName} - ${typeText} - ${debt.amount.toFixed(2)} د.ل`;
        option.dataset.amount = debt.amount;
        option.dataset.type = debt.type;
        option.dataset.contact = contactName;
        option.dataset.dueDate = debt.due_date;
        select.appendChild(option);
    });

    // Show debt info on change
    const infoEl = document.getElementById('selected-debt-info');
    const amountInput = document.getElementById('pay-debt-amount');

    select.addEventListener('change', (e) => {
        const selectedOption = e.target.options[e.target.selectedIndex];
        if (selectedOption.dataset.amount) {
            const amount = parseFloat(selectedOption.dataset.amount);
            const type = selectedOption.dataset.type;
            const contact = selectedOption.dataset.contact;
            const dueDate = selectedOption.dataset.dueDate;

            infoEl.innerHTML = `
                <div class="debt-info-row">
                    <span class="debt-info-label">الشخص:</span>
                    <span class="debt-info-value">${contact}</span>
                </div>
                <div class="debt-info-row">
                    <span class="debt-info-label">النوع:</span>
                    <span class="debt-info-value">${type === 'for_you' ? 'مدين لك' : 'أنت مدين'}</span>
                </div>
                <div class="debt-info-row">
                    <span class="debt-info-label">المبلغ:</span>
                    <span class="debt-info-value">${amount.toFixed(2)} د.ل</span>
                </div>
                <div class="debt-info-row">
                    <span class="debt-info-label">تاريخ الاستحقاق:</span>
                    <span class="debt-info-value">${new Date(dueDate).toLocaleDateString('ar-LY')}</span>
                </div>
            `;
            infoEl.classList.add('show');

            // Set amount input to full amount
            if (amountInput) amountInput.value = amount.toFixed(2);
        } else {
            infoEl.classList.remove('show');
        }
    });
};

FinancialManager.prototype.setupPayDebtForm = function () {
    const form = document.getElementById('pay-debt-form');
    if (!form) return;

    // Remove existing listeners
    const newForm = form.cloneNode(true);
    form.parentNode.replaceChild(newForm, form);

    newForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const debtId = document.getElementById('pay-debt-select').value;
        const amount = parseFloat(document.getElementById('pay-debt-amount').value);
        const accountId = document.getElementById('pay-debt-account').value;
        const notes = document.getElementById('pay-debt-notes').value;
        const date = document.getElementById('pay-debt-date').value;

        // Validation
        if (!debtId) {
            toast.error('خطأ', 'يرجى اختيار الدين');
            return;
        }

        if (!amount || amount <= 0) {
            toast.error('خطأ', 'يرجى إدخال مبلغ صحيح');
            return;
        }

        if (!accountId) {
            toast.error('خطأ', 'يرجى اختيار الحساب');
            return;
        }

        // Get debt and account
        const debt = this.debts.find(d => d.id === debtId);
        const account = this.accounts.find(a => a.id === accountId);

        if (!debt || !account) {
            toast.error('خطأ', 'البيانات غير موجودة');
            return;
        }

        // Check if amount exceeds debt
        if (amount > debt.amount) {
            toast.error('خطأ', 'المبلغ المدفوع أكبر من مبلغ الدين');
            return;
        }

        // Check balance for "on_you" debts
        if (debt.type === 'on_you' && account.balance < amount) {
            const confirmed = await showConfirmDialog(
                `الرصيد الحالي (${account.balance.toFixed(2)} د.ل) أقل من المبلغ المطلوب. هل تريد المتابعة؟`,
                'تحذير'
            );
            if (!confirmed) return;
        }

        this.showLoading();

        try {
            const isPaid = amount >= debt.amount;

            // Update debt
            const { error: debtError } = await supabase
                .from('debts')
                .update({
                    paid: isPaid,
                    amount: isPaid ? 0 : debt.amount - amount
                })
                .eq('id', debtId);

            if (debtError) throw debtError;

            // Find or create debt payment category
            let debtCategory = this.categories.find(c => c.name === 'تسديد دين');
            if (!debtCategory) {
                const { data: catData, error: catError } = await supabase
                    .from('categories')
                    .insert([{
                        name: 'تسديد دين',
                        type: debt.type === 'on_you' ? 'expense' : 'income',
                        icon: 'fas fa-hand-holding-usd',
                        color: '#8b5cf6'
                    }])
                    .select()
                    .single();

                if (catError) throw catError;
                debtCategory = catData;
                await this.loadCategories();
            }

            // Create transaction
            const txType = debt.type === 'on_you' ? 'expense' : 'income';
            const newBalance = txType === 'expense'
                ? account.balance - amount
                : account.balance + amount;

            const { error: txError } = await supabase
                .from('transactions')
                .insert([{
                    type: txType,
                    amount: amount,
                    account_id: accountId,
                    category_id: debtCategory.id,
                    notes: notes || `تسديد دين - ${debt.contact ? debt.contact.name : 'غير معروف'}`,
                    date: date
                }]);

            if (txError) throw txError;

            // Update account balance
            const { error: accountError } = await supabase
                .from('accounts')
                .update({ balance: newBalance })
                .eq('id', accountId);

            if (accountError) throw accountError;

            // Close modal
            document.getElementById('pay-debt-modal').style.display = 'none';

            // Show success
            toast.success('تم بنجاح!', isPaid ? 'تم تسديد الدين بالكامل' : 'تم تسديد جزء من الدين');

            // Refresh data
            await this.loadAccounts();
            await this.loadInitialData();

        } catch (error) {
            console.error('Error paying debt:', error);
            toast.error('خطأ', 'حدث خطأ أثناء تسديد الدين');
        } finally {
            this.hideLoading();
        }
    });
};

// Setup FAB (Floating Action Button) and Quick Actions
FinancialManager.prototype.setupFAB = function () {
    const fabButton = document.getElementById('fab-button');
    const fabBackdrop = document.getElementById('fab-backdrop');
    const quickActionsMenu = document.getElementById('quick-actions-menu');
    const quickActionItems = document.querySelectorAll('.quick-action-item');

    if (!fabButton || !fabBackdrop || !quickActionsMenu) return;

    // Toggle FAB menu
    fabButton.addEventListener('click', () => {
        const isOpen = quickActionsMenu.classList.contains('active');
        if (isOpen) {
            this.closeFABMenu();
        } else {
            this.openFABMenu();
        }
    });

    // Close on backdrop click
    fabBackdrop.addEventListener('click', () => {
        this.closeFABMenu();
    });

    // Handle quick action clicks
    quickActionItems.forEach(item => {
        item.addEventListener('click', () => {
            const action = item.getAttribute('data-action');
            this.handleQuickAction(action);
            this.closeFABMenu();
        });
    });
};

// Open FAB Menu
FinancialManager.prototype.openFABMenu = function () {
    const fabButton = document.getElementById('fab-button');
    const fabBackdrop = document.getElementById('fab-backdrop');
    const quickActionsMenu = document.getElementById('quick-actions-menu');

    if (fabButton) fabButton.classList.add('active');
    if (fabBackdrop) fabBackdrop.classList.add('active');
    if (quickActionsMenu) quickActionsMenu.classList.add('active');
};

// Close FAB Menu
FinancialManager.prototype.closeFABMenu = function () {
    const fabButton = document.getElementById('fab-button');
    const fabBackdrop = document.getElementById('fab-backdrop');
    const quickActionsMenu = document.getElementById('quick-actions-menu');

    if (fabButton) fabButton.classList.remove('active');
    if (fabBackdrop) fabBackdrop.classList.remove('active');
    if (quickActionsMenu) quickActionsMenu.classList.remove('active');
};

// Handle Quick Actions
FinancialManager.prototype.handleQuickAction = function (action) {
    switch (action) {
        case 'expense':
            this.openQuickTransactionModal('expense');
            break;
        case 'income':
            this.openQuickTransactionModal('income');
            break;
        case 'transfer':
            this.openTransferModal();
            break;
        case 'add-debt':
            this.openDebtModal();
            break;
        case 'pay-debt':
            this.openPayDebtModal();
            break;
        default:
            console.warn('Unknown action:', action);
    }
};

// Open Quick Transaction Modal (Expense or Income)
FinancialManager.prototype.openQuickTransactionModal = function (type) {
    const modalId = type === 'expense' ? 'quick-expense-modal' : 'quick-income-modal';
    const modal = document.getElementById(modalId);

    if (!modal) {
        console.error('Modal not found:', modalId);
        return;
    }

    // Set current date
    const dateInput = document.getElementById(`quick-${type}-date`);
    if (dateInput) {
        const today = new Date().toISOString().split('T')[0];
        dateInput.value = today;
    }

    // Load accounts
    this.loadAccountsToSelect(`quick-${type}-account`, `quick-${type}-account-balance`);

    // Load categories
    this.loadCategoriesToGrid(type, `quick-${type}-categories`, `quick-${type}-category`);

    // Reset form
    const form = document.getElementById(`quick-${type}-form`);
    if (form) form.reset();

    // Show modal
    modal.style.display = 'flex';
};

// Load accounts to select dropdown
FinancialManager.prototype.loadAccountsToSelect = function (selectId, balanceId) {
    const select = document.getElementById(selectId);
    if (!select) return;

    // Clear existing options except first
    select.innerHTML = '<option value="">اختر الحساب...</option>';

    // Add accounts
    this.accounts.forEach(account => {
        const option = document.createElement('option');
        option.value = account.id;
        option.textContent = `${account.name} (${parseFloat(account.balance || 0).toFixed(2)} د.ل)`;
        option.dataset.balance = account.balance;
        select.appendChild(option);
    });

    // Show balance when account is selected
    if (balanceId) {
        select.addEventListener('change', (e) => {
            const balanceDiv = document.getElementById(balanceId);
            if (!balanceDiv) return;

            const selectedOption = e.target.options[e.target.selectedIndex];
            if (selectedOption && selectedOption.dataset.balance) {
                const balance = parseFloat(selectedOption.dataset.balance);
                balanceDiv.innerHTML = `
                    <i class="fas fa-coins"></i>
                    الرصيد الحالي: <strong>${balance.toFixed(2)} د.ل</strong>
                `;
                balanceDiv.style.display = 'block';
            } else {
                balanceDiv.style.display = 'none';
            }
        });
    }
};

// Load categories to grid
FinancialManager.prototype.loadCategoriesToGrid = function (type, gridId, hiddenInputId) {
    const grid = document.getElementById(gridId);
    const hiddenInput = document.getElementById(hiddenInputId);

    if (!grid) return;

    // Clear grid
    grid.innerHTML = '';

    // Filter categories by type
    const filteredCategories = this.categories.filter(cat => cat.type === type);

    // Create category items
    filteredCategories.forEach(category => {
        const item = document.createElement('div');
        item.className = 'category-item';
        item.dataset.categoryId = category.id;
        item.innerHTML = `
            <div class="category-icon" style="background: ${category.color || '#6366f1'}">
                <i class="${category.icon || 'fas fa-tag'}"></i>
            </div>
            <div class="category-name">${category.name}</div>
        `;

        // Handle selection
        item.addEventListener('click', () => {
            // Remove selected from all
            grid.querySelectorAll('.category-item').forEach(el => el.classList.remove('selected'));
            // Add selected to this
            item.classList.add('selected');
            // Update hidden input
            if (hiddenInput) hiddenInput.value = category.id;
        });

        grid.appendChild(item);
    });
};

// Open Debt Modal (existing)
FinancialManager.prototype.openDebtModal = function () {
    const modal = document.getElementById('debt-modal');
    if (modal) {
        modal.style.display = 'flex';
    }
};

// Open Transfer Modal
FinancialManager.prototype.openTransferModal = function () {
    const modal = document.getElementById('transfer-modal');
    if (!modal) {
        console.error('Transfer modal not found');
        return;
    }

    // Set current date
    const dateInput = document.getElementById('transfer-date');
    if (dateInput) {
        const today = new Date().toISOString().split('T')[0];
        dateInput.value = today;
    }

    // Load accounts for from and to
    this.loadAccountsToSelect('transfer-from-account', 'transfer-from-balance');
    this.loadAccountsToSelect('transfer-to-account', 'transfer-to-balance');

    // Reset form
    const form = document.getElementById('transfer-form');
    if (form) form.reset();

    // Show modal
    modal.style.display = 'flex';
};

// Open Pay Debt Modal
FinancialManager.prototype.openPayDebtModal = function () {
    const modal = document.getElementById('pay-debt-modal');
    if (!modal) {
        console.error('Pay debt modal not found');
        return;
    }

    // Set current date
    const dateInput = document.getElementById('pay-debt-date');
    if (dateInput) {
        const today = new Date().toISOString().split('T')[0];
        dateInput.value = today;
    }

    // Load debts to select
    this.loadDebtsToSelect('pay-debt-select', 'selected-debt-info');

    // Load accounts
    this.loadAccountsToSelect('pay-debt-account', 'pay-debt-account-balance');

    // Show modal
    modal.style.display = 'flex';
};

// Setup Quick Transaction Forms (Expense and Income)
FinancialManager.prototype.setupQuickTransactionForms = function () {
    // Setup expense form
    const expenseForm = document.getElementById('quick-expense-form');
    if (expenseForm) {
        expenseForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleQuickTransaction('expense');
        });
    }

    // Setup income form
    const incomeForm = document.getElementById('quick-income-form');
    if (incomeForm) {
        incomeForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleQuickTransaction('income');
        });
    }
};

// Handle Quick Transaction Submission
FinancialManager.prototype.handleQuickTransaction = async function (type) {
    const amount = parseFloat(document.getElementById(`quick-${type}-amount`)?.value);
    const accountId = document.getElementById(`quick-${type}-account`)?.value;
    const categoryId = document.getElementById(`quick-${type}-category`)?.value;
    const description = document.getElementById(`quick-${type}-description`)?.value;
    const date = document.getElementById(`quick-${type}-date`)?.value;

    // Validation
    if (!amount || amount <= 0) {
        if (window.toast) toast.error('خطأ', 'يرجى إدخال مبلغ صحيح');
        return;
    }

    if (!accountId) {
        if (window.toast) toast.error('خطأ', 'يرجى اختيار الحساب');
        return;
    }

    if (!categoryId) {
        if (window.toast) toast.error('خطأ', 'يرجى اختيار الفئة');
        return;
    }

    // Get account
    const account = this.accounts.find(a => a.id === accountId);
    if (!account) {
        if (window.toast) toast.error('خطأ', 'الحساب غير موجود');
        return;
    }

    // Check balance for expenses
    if (type === 'expense' && account.balance < amount) {
        const confirmed = await showConfirmDialog(
            `الرصيد الحالي (${account.balance.toFixed(2)} د.ل) أقل من المبلغ المطلوب. هل تريد المتابعة؟`,
            'تحذير'
        );
        if (!confirmed) return;
    }

    this.showLoading();

    try {
        // Calculate new balance
        const newBalance = type === 'expense'
            ? account.balance - amount
            : account.balance + amount;

        // Insert transaction
        const { error: txError } = await supabase
            .from('transactions')
            .insert([{
                type: type,
                amount: amount,
                account_id: accountId,
                category_id: categoryId,
                notes: description || null,
                date: date
            }]);

        if (txError) throw txError;

        // Update account balance
        const { error: accountError } = await supabase
            .from('accounts')
            .update({ balance: newBalance })
            .eq('id', accountId);

        if (accountError) throw accountError;

        // Close modal
        const modal = document.getElementById(`quick-${type}-modal`);
        if (modal) modal.style.display = 'none';

        // Show success
        if (window.toast) {
            toast.success('تم بنجاح!', `تم إضافة ${type === 'expense' ? 'المصروف' : 'الإيراد'} بنجاح`);
        }

        // Refresh data
        await this.loadAccounts();
        await this.loadInitialData();

    } catch (error) {
        console.error('Error adding transaction:', error);
        if (window.toast) toast.error('خطأ', 'حدث خطأ أثناء إضافة المعاملة');
    } finally {
        this.hideLoading();
    }
};

// Setup modal close buttons
document.addEventListener('DOMContentLoaded', () => {
    // Close buttons for all modals
    const modalCloseButtons = document.querySelectorAll('.modal-close');
    modalCloseButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const modal = btn.closest('.modal');
            if (modal) modal.style.display = 'none';
        });
    });

    // Close modals on backdrop click
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.style.display = 'none';
            }
        });
    });
});

// ============================================
// TOAST NOTIFICATION SYSTEM
// ============================================

class ToastNotification {
    constructor() {
        this.container = document.getElementById('toast-container');
        if (!this.container) {
            this.container = document.createElement('div');
            this.container.id = 'toast-container';
            this.container.className = 'toast-container';
            document.body.appendChild(this.container);
        }
    }

    show(title, message, type = 'info', duration = 3000) {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icons = {
            success: 'fa-check-circle',
            error: 'fa-times-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };

        toast.innerHTML = `
            <div class="toast-icon">
                <i class="fas ${icons[type]}"></i>
            </div>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;

        this.container.appendChild(toast);

        // Auto remove
        setTimeout(() => {
            toast.classList.add('removing');
            setTimeout(() => toast.remove(), 300);
        }, duration);

        return toast;
    }

    success(title, message, duration) {
        return this.show(title, message, 'success', duration);
    }

    error(title, message, duration) {
        return this.show(title, message, 'error', duration);
    }

    warning(title, message, duration) {
        return this.show(title, message, 'warning', duration);
    }

    info(title, message, duration) {
        return this.show(title, message, 'info', duration);
    }
}

// Create global toast instance
const toast = new ToastNotification();
window.toast = toast;

// ============================================
// CONFIRMATION DIALOG
// ============================================

function showConfirmDialog(message, title = 'تأكيد') {
    return new Promise((resolve) => {
        const modal = document.getElementById('confirm-modal');
        const titleEl = document.getElementById('confirm-title');
        const messageEl = document.getElementById('confirm-message');
        const cancelBtn = document.getElementById('confirm-cancel');
        const okBtn = document.getElementById('confirm-ok');

        if (!modal || !titleEl || !messageEl || !cancelBtn || !okBtn) {
            console.error('Confirm modal elements not found');
            resolve(false);
            return;
        }

        titleEl.textContent = title;
        messageEl.textContent = message;
        modal.style.display = 'flex';

        const handleCancel = () => {
            modal.style.display = 'none';
            cleanup();
            resolve(false);
        };

        const handleOk = () => {
            modal.style.display = 'none';
            cleanup();
            resolve(true);
        };

        const cleanup = () => {
            cancelBtn.removeEventListener('click', handleCancel);
            okBtn.removeEventListener('click', handleOk);
        };

        cancelBtn.addEventListener('click', handleCancel);
        okBtn.addEventListener('click', handleOk);
    });
}