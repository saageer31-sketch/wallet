// Supabase Configuration
const SUPABASE_CONFIG = {
    url: 'https://vgosloxhrahixrduuzkt.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZnb3Nsb3hocmFoaXhyZHV1emt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAzMzk2MjEsImV4cCI6MjA3NTkxNTYyMX0.XXx2Us_u3O4HxFAd8HsAHqC8WHRjwM-zzU0Nb2dX5RU'
};

// Initialize Supabase client (with error handling)
let supabase;
try {
    if (typeof window.supabase !== 'undefined') {
        supabase = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.key);
        console.log('✅ Supabase client initialized successfully');
    } else {
        console.error('❌ Supabase library not loaded! Make sure the CDN script is loaded before accounts.js');
    }
} catch (error) {
    console.error('❌ Error initializing Supabase:', error);
}

class AccountsManager {
    constructor() {
        this.accounts = [];
        this.currentEditId = null;
        this.currentTransferFromId = null;
        this.init();
    }

    // Safe DOM helpers
    el(id) { return document.getElementById(id); }
    q(selector) { return document.querySelector(selector); }
    qAll(selector) { return document.querySelectorAll(selector); }

    async init() {
        console.log('🔵 AccountsManager initializing...');
        this.setupEventListeners();
        await this.loadAccounts();
        console.log('✅ AccountsManager initialized successfully');
    }

    setupEventListeners() {
        console.log('🔵 Setting up event listeners...');

        // Add Account Button
        const addBtn = document.getElementById('addAccountBtn');
        if (addBtn) {
            addBtn.addEventListener('click', () => {
                console.log('🔵 Add Account button clicked');
                this.openAddModal();
            });
            console.log('✅ Add Account button listener registered');
        } else {
            console.error('❌ Add Account button not found!');
        }

        // Close Modal Buttons
        const closeModalBtn = this.el('closeModal'); if (closeModalBtn) closeModalBtn.addEventListener('click', () => { this.closeModal('accountModal'); });
        const cancelBtn = this.el('cancelBtn'); if (cancelBtn) cancelBtn.addEventListener('click', () => { this.closeModal('accountModal'); });
        const closeTransferModal = this.el('closeTransferModal'); if (closeTransferModal) closeTransferModal.addEventListener('click', () => { this.closeModal('transferModal'); });
        const cancelTransferBtn = this.el('cancelTransferBtn'); if (cancelTransferBtn) cancelTransferBtn.addEventListener('click', () => { this.closeModal('transferModal'); });
        const closeDetailsModal = this.el('closeDetailsModal'); if (closeDetailsModal) closeDetailsModal.addEventListener('click', () => { this.closeModal('detailsModal'); });

        // Close modal on overlay click
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    this.closeModal(overlay.id);
                }
            });
        });

        // Account Form Submit
        const accountForm = this.el('accountForm'); if (accountForm) accountForm.addEventListener('submit', (e) => { e.preventDefault(); this.saveAccount(); });

        // Transfer Form Submit
        const transferForm = this.el('transferForm'); if (transferForm) transferForm.addEventListener('submit', (e) => { e.preventDefault(); this.executeTransfer(); });

        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.account-menu-btn') && !e.target.closest('.account-dropdown')) {
                this.closeAllDropdowns();
            }
        });
    }

    async loadAccounts() {
        try {
            // Show loading skeleton
            const loadingSkeleton = this.el('loadingSkeleton'); if (loadingSkeleton) loadingSkeleton.style.display = 'grid';
            const accountsGrid = this.el('accountsGrid'); if (accountsGrid) accountsGrid.style.display = 'none';
            const emptyState = this.el('emptyState'); if (emptyState) emptyState.style.display = 'none';

            const { data, error } = await supabase
                .from('accounts')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            this.accounts = data || [];
            this.renderAccounts();
            this.updateSummary();

        } catch (error) {
            console.error('Error loading accounts:', error);
            this.showError('حدث خطأ أثناء تحميل الحسابات');
        } finally {
            const loadingSkeleton = this.el('loadingSkeleton'); if (loadingSkeleton) loadingSkeleton.style.display = 'none';
        }
    }

    renderAccounts() {
        const grid = this.el('accountsGrid');
        const emptyStateEl = this.el('emptyState');

        if (this.accounts.length === 0) {
            if (grid) grid.style.display = 'none';
            if (emptyStateEl) emptyStateEl.style.display = 'block';
            return;
        }

        if (grid) grid.style.display = 'grid';
        if (emptyStateEl) emptyStateEl.style.display = 'none';

        if (grid) grid.innerHTML = this.accounts.map(account => this.createAccountCard(account)).join('');

        // Add event listeners to menu buttons
        const menuBtns = this.qAll('.account-menu-btn'); if (menuBtns && menuBtns.length) menuBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const accountId = btn.dataset.accountId;
                this.toggleDropdown(accountId);
            });
        });

        // Add event listeners to dropdown items
        const dropdownItems = this.qAll('.dropdown-item'); if (dropdownItems && dropdownItems.length) dropdownItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                const action = item.dataset.action;
                const accountId = item.dataset.accountId;
                this.handleDropdownAction(action, accountId);
            });
        });
    }

    createAccountCard(account) {
        const icon = this.getAccountIcon(account.type);
        const typeLabel = this.getAccountTypeLabel(account.type);
        const balance = parseFloat(account.balance || 0).toFixed(2);

        return `
            <div class="account-card account-type-${account.type}">
                <div class="account-card-header">
                    <div>
                        <div class="account-icon-wrapper">
                            <i class="${icon}"></i>
                        </div>
                        <div class="account-name">${this.escapeHtml(account.name)}</div>
                        <span class="account-type-badge">${typeLabel}</span>
                    </div>
                    <button class="account-menu-btn" data-account-id="${account.id}">
                        <i class="fas fa-ellipsis-v"></i>
                    </button>
                </div>
                <div class="account-balance">${balance}</div>
                <div class="account-currency">${this.escapeHtml(account.currency || 'د.ل')}</div>
                
                <!-- Dropdown Menu -->
                <div class="account-dropdown" id="dropdown-${account.id}">
                    <div class="dropdown-item details" data-action="details" data-account-id="${account.id}">
                        <i class="fas fa-info-circle"></i>
                        <span>تفاصيل الحساب</span>
                    </div>
                    <div class="dropdown-item transfer" data-action="transfer" data-account-id="${account.id}">
                        <i class="fas fa-exchange-alt"></i>
                        <span>تحويل</span>
                    </div>
                    <div class="dropdown-item edit" data-action="edit" data-account-id="${account.id}">
                        <i class="fas fa-edit"></i>
                        <span>تعديل</span>
                    </div>
                    <div class="dropdown-item delete" data-action="delete" data-account-id="${account.id}">
                        <i class="fas fa-trash"></i>
                        <span>حذف</span>
                    </div>
                </div>
            </div>
        `;
    }

    getAccountIcon(type) {
        const icons = {
            'bank': 'fas fa-university',
            'cash': 'fas fa-money-bill-wave',
            'savings': 'fas fa-piggy-bank',
            'custom': 'fas fa-wallet'
        };
        return icons[type] || icons['custom'];
    }

    getAccountTypeLabel(type) {
        const labels = {
            'bank': 'حساب بنكي',
            'cash': 'نقدي',
            'savings': 'مدخرات',
            'custom': 'مخصص'
        };
        return labels[type] || 'مخصص';
    }

    updateSummary() {
        const totalAccounts = this.accounts.length;
        const totalBalance = this.accounts.reduce((sum, acc) => sum + parseFloat(acc.balance || 0), 0);
        const bankAccounts = this.accounts.filter(acc => acc.type === 'bank').length;
        const cashAccounts = this.accounts.filter(acc => acc.type === 'cash').length;

        const totalAccountsEl = this.el('totalAccounts'); if (totalAccountsEl) totalAccountsEl.textContent = totalAccounts;
        const totalBalanceEl = this.el('totalBalance'); if (totalBalanceEl) totalBalanceEl.textContent = `${totalBalance.toFixed(2)} د.ل`;
        const bankAccountsEl = this.el('bankAccounts'); if (bankAccountsEl) bankAccountsEl.textContent = bankAccounts;
        const cashAccountsEl = this.el('cashAccounts'); if (cashAccountsEl) cashAccountsEl.textContent = cashAccounts;
    }

    toggleDropdown(accountId) {
        const dropdown = this.el(`dropdown-${accountId}`);
        if (!dropdown) return;
        const isActive = dropdown.classList.contains('active');

        // Close all dropdowns
        this.closeAllDropdowns();

        // Toggle current dropdown
        if (!isActive) {
            dropdown.classList.add('active');
        }
    }

    closeAllDropdowns() {
        const dropdowns = this.qAll('.account-dropdown'); if (dropdowns && dropdowns.length) dropdowns.forEach(dropdown => dropdown.classList.remove('active'));
    }

    handleDropdownAction(action, accountId) {
        this.closeAllDropdowns();

        switch (action) {
            case 'details':
                this.showAccountDetails(accountId);
                break;
            case 'transfer':
                this.openTransferModal(accountId);
                break;
            case 'edit':
                this.openEditModal(accountId);
                break;
            case 'delete':
                this.deleteAccount(accountId);
                break;
        }
    }

    openAddModal() {
        console.log('🔵 openAddModal called');
        this.currentEditId = null;
        const modalTitle = this.el('modalTitle'); if (modalTitle) modalTitle.textContent = 'إضافة حساب جديد';
        const accountForm = this.el('accountForm'); if (accountForm) accountForm.reset();
        const accountId = this.el('accountId'); if (accountId) accountId.value = '';
        const accountCurrency = this.el('accountCurrency'); if (accountCurrency) accountCurrency.value = 'د.ل';
        console.log('🔵 Calling openModal with accountModal');
        this.openModal('accountModal');
    }

    openEditModal(accountId) {
        const account = this.accounts.find(acc => acc.id === accountId);
        if (!account) return;

        this.currentEditId = accountId;
        const modalTitle = this.el('modalTitle'); if (modalTitle) modalTitle.textContent = 'تعديل الحساب';
        const accountIdEl = this.el('accountId'); if (accountIdEl) accountIdEl.value = account.id;
        const accountName = this.el('accountName'); if (accountName) accountName.value = account.name;
        const accountType = this.el('accountType'); if (accountType) accountType.value = account.type;
        const accountBalance = this.el('accountBalance'); if (accountBalance) accountBalance.value = account.balance;
        const accountCurrency = this.el('accountCurrency'); if (accountCurrency) accountCurrency.value = account.currency || 'د.ل';
        this.openModal('accountModal');
    }

    async saveAccount() {
        try {
            const accountId = document.getElementById('accountId').value;
            const accountData = {
                name: document.getElementById('accountName').value.trim(),
                type: document.getElementById('accountType').value,
                balance: parseFloat(document.getElementById('accountBalance').value),
                currency: document.getElementById('accountCurrency').value.trim()
            };

            if (!accountData.name || !accountData.type) {
                this.showError('الرجاء ملء جميع الحقول المطلوبة');
                return;
            }

            let result;
            if (accountId) {
                // Update existing account
                result = await supabase
                    .from('accounts')
                    .update(accountData)
                    .eq('id', accountId);
            } else {
                // Insert new account
                result = await supabase
                    .from('accounts')
                    .insert([accountData]);
            }

            if (result.error) throw result.error;

            this.closeModal('accountModal');
            await this.loadAccounts();
            this.showSuccess(accountId ? 'تم تحديث الحساب بنجاح' : 'تم إضافة الحساب بنجاح');

        } catch (error) {
            console.error('Error saving account:', error);
            this.showError('حدث خطأ أثناء حفظ الحساب');
        }
    }

    async deleteAccount(accountId) {
        if (!confirm('هل أنت متأكد من حذف هذا الحساب؟ سيتم حذف جميع المعاملات المرتبطة به.')) {
            return;
        }

        try {
            const { error } = await supabase
                .from('accounts')
                .delete()
                .eq('id', accountId);

            if (error) throw error;

            await this.loadAccounts();
            this.showSuccess('تم حذف الحساب بنجاح');

        } catch (error) {
            console.error('Error deleting account:', error);
            this.showError('حدث خطأ أثناء حذف الحساب');
        }
    }

    openTransferModal(fromAccountId) {
        const fromAccount = this.accounts.find(acc => acc.id === fromAccountId);
        if (!fromAccount) return;

        this.currentTransferFromId = fromAccountId;
        const fromAccountIdEl = this.el('fromAccountId'); if (fromAccountIdEl) fromAccountIdEl.value = fromAccountId;

        // Display from account info
        const fromAccountNameEl = this.el('fromAccountName'); if (fromAccountNameEl) fromAccountNameEl.textContent = fromAccount.name;
        const fromAccountBalanceEl = this.el('fromAccountBalance'); if (fromAccountBalanceEl) fromAccountBalanceEl.textContent = `${parseFloat(fromAccount.balance).toFixed(2)} ${fromAccount.currency || 'د.ل'}`;

        // Populate target accounts dropdown with balances
        const toAccountSelect = this.el('toAccountId'); if (toAccountSelect) toAccountSelect.innerHTML = '<option value="">اختر الحساب المستلم</option>';

        this.accounts
            .filter(acc => acc.id !== fromAccountId)
            .forEach(acc => {
                const option = document.createElement('option');
                option.value = acc.id;
                option.textContent = `${acc.name} - الرصيد: ${parseFloat(acc.balance).toFixed(2)} ${acc.currency || 'د.ل'}`;
                option.dataset.balance = acc.balance;
                option.dataset.name = acc.name;
                option.dataset.currency = acc.currency || 'د.ل';
                toAccountSelect.appendChild(option);
            });

        // Reset form
        const transferForm = this.el('transferForm'); if (transferForm) transferForm.reset();
        const fromAccountIdEl2 = this.el('fromAccountId'); if (fromAccountIdEl2) fromAccountIdEl2.value = fromAccountId;
        const fromAccountNameEl2 = this.el('fromAccountName'); if (fromAccountNameEl2) fromAccountNameEl2.textContent = fromAccount.name;
        const fromAccountBalanceEl2 = this.el('fromAccountBalance'); if (fromAccountBalanceEl2) fromAccountBalanceEl2.textContent = `${parseFloat(fromAccount.balance).toFixed(2)} ${fromAccount.currency || 'د.ل'}`;

        // Hide warnings and summary
        const amountWarning = this.el('amountWarning'); if (amountWarning) amountWarning.style.display = 'none';
        const transferSummary = this.el('transferSummary'); if (transferSummary) transferSummary.style.display = 'none';
        const toAccountInfo = this.el('toAccountInfo'); if (toAccountInfo) toAccountInfo.style.display = 'none';

        // Setup event listeners for real-time validation
        this.setupTransferValidation(fromAccount);

        this.openModal('transferModal');
    }

    async executeTransfer() {
        try {
            const fromAccountId = (this.el('fromAccountId') || {}).value;
            const toAccountId = (this.el('toAccountId') || {}).value;
            const amount = parseFloat((this.el('transferAmount') || {}).value);
            const notes = ((this.el('transferNotes') || {}).value || '').trim();

            if (!fromAccountId || !toAccountId || !amount || amount <= 0) {
                this.showError('الرجاء ملء جميع الحقول بشكل صحيح');
                return;
            }

            const fromAccount = this.accounts.find(acc => acc.id === fromAccountId);
            const toAccount = this.accounts.find(acc => acc.id === toAccountId);

            if (!fromAccount || !toAccount) {
                this.showError('حساب غير موجود');
                return;
            }

            if (parseFloat(fromAccount.balance) < amount) {
                this.showError('الرصيد غير كافٍ في الحساب المصدر');
                return;
            }

            // Show confirmation dialog
            const confirmed = await this.showConfirmation(
                `هل أنت متأكد من تحويل ${amount.toFixed(2)} د.ل من "${fromAccount.name}" إلى "${toAccount.name}"؟`
            );

            if (!confirmed) return;

            // Create transfer transaction
            const transactionData = {
                account_id: fromAccountId,
                to_account_id: toAccountId,
                amount: amount,
                type: 'transfer',
                notes: notes || `تحويل من ${fromAccount.name} إلى ${toAccount.name}`,
                date: new Date().toISOString()
            };

            const { error: transactionError } = await supabase
                .from('transactions')
                .insert([transactionData]);

            if (transactionError) throw transactionError;

            // Update account balances
            const { error: updateFromError } = await supabase
                .from('accounts')
                .update({ balance: parseFloat(fromAccount.balance) - amount })
                .eq('id', fromAccountId);

            if (updateFromError) throw updateFromError;

            const { error: updateToError } = await supabase
                .from('accounts')
                .update({ balance: parseFloat(toAccount.balance) + amount })
                .eq('id', toAccountId);

            if (updateToError) throw updateToError;

            this.closeModal('transferModal');
            await this.loadAccounts();
            this.showSuccess(`تم تحويل ${amount.toFixed(2)} د.ل بنجاح من ${fromAccount.name} إلى ${toAccount.name}`);

        } catch (error) {
            console.error('Error executing transfer:', error);
            this.showError('حدث خطأ أثناء تنفيذ التحويل');
        }
    }

    openModal(modalId) {
        console.log('🔵 openModal called with:', modalId);
        const modal = document.getElementById(modalId);

        if (!modal) {
            console.error('❌ Modal not found:', modalId);
            this.showError(`النافذة ${modalId} غير موجودة في الصفحة`);
            return;
        }

        console.log('✅ Modal found, adding active class');
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
        console.log('✅ Modal opened successfully');
    }

    closeModal(modalId) {
        console.log('🔵 closeModal called with:', modalId);
        const modal = document.getElementById(modalId);

        if (!modal) {
            console.error('❌ Modal not found:', modalId);
            return;
        }

        modal.classList.remove('active');
        document.body.style.overflow = '';
        console.log('✅ Modal closed successfully');
    }

    showSuccess(message) {
        this.showToast(message, 'success');
    }

    showError(message) {
        this.showToast(message, 'error');
    }

    showConfirmation(message) {
        return new Promise((resolve) => {
            const modal = this.el('confirmModal');
            const messageEl = this.el('confirmMessage');
            const yesBtn = this.el('confirmYesBtn');
            const noBtn = this.el('confirmNoBtn');

            if (!modal || !messageEl || !yesBtn || !noBtn) {
                console.error('Confirmation modal elements not found');
                resolve(window.confirm(message)); // Fallback to native confirm
                return;
            }

            messageEl.textContent = message;
            this.openModal('confirmModal');

            const handleYes = () => {
                this.closeModal('confirmModal');
                yesBtn.removeEventListener('click', handleYes);
                noBtn.removeEventListener('click', handleNo);
                resolve(true);
            };

            const handleNo = () => {
                this.closeModal('confirmModal');
                yesBtn.removeEventListener('click', handleYes);
                noBtn.removeEventListener('click', handleNo);
                resolve(false);
            };

            yesBtn.addEventListener('click', handleYes);
            noBtn.addEventListener('click', handleNo);
        });
    }

    showToast(message, type = 'info') {
        const toast = document.getElementById('toastNotification');
        const icon = toast.querySelector('.toast-icon i');
        const messageEl = toast.querySelector('.toast-message');

        // Set icon based on type
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-times-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };

        // Remove all type classes
        toast.classList.remove('success', 'error', 'warning', 'info');

        // Add current type class
        toast.classList.add(type);

        icon.className = `fas ${icons[type] || icons.info}`;
        messageEl.textContent = message;

        // Show toast
        toast.classList.add('show');

        // Auto hide after 3 seconds
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Setup transfer validation for real-time feedback
    setupTransferValidation(fromAccount) {
        const toAccountSelect = document.getElementById('toAccountId');
        const amountInput = document.getElementById('transferAmount');
        const amountWarning = document.getElementById('amountWarning');
        const transferSummary = document.getElementById('transferSummary');
        const selectedAccountInfo = document.getElementById('toAccountInfo');

        // Show selected account info when account is selected
        toAccountSelect.addEventListener('change', (e) => {
            const selectedOption = e.target.options[e.target.selectedIndex];
            if (selectedOption.value) {
                const accountName = selectedOption.dataset.name;
                const accountBalance = parseFloat(selectedOption.dataset.balance);

                selectedAccountInfo.innerHTML = `
                    <i class="fas fa-info-circle"></i>
                    <span>الحساب المستلم: <strong>${accountName}</strong> - الرصيد الحالي: <strong>${accountBalance.toFixed(2)} د.ل</strong></span>
                `;
                selectedAccountInfo.style.display = 'flex';
            } else {
                selectedAccountInfo.style.display = 'none';
            }

            // Validate amount if entered
            if (amountInput.value) {
                this.validateTransferAmount(fromAccount, amountInput.value, selectedOption);
            }
        });

        // Validate amount on input
        amountInput.addEventListener('input', (e) => {
            const selectedOption = toAccountSelect.options[toAccountSelect.selectedIndex];
            this.validateTransferAmount(fromAccount, e.target.value, selectedOption);
        });
    }

    validateTransferAmount(fromAccount, amount, toAccountOption) {
        const amountValue = parseFloat(amount);
        const amountWarning = document.getElementById('amountWarning');
        const transferSummary = document.getElementById('transferSummary');

        if (!amount || isNaN(amountValue) || amountValue <= 0) {
            amountWarning.style.display = 'none';
            transferSummary.style.display = 'none';
            return;
        }

        const fromBalance = parseFloat(fromAccount.balance);

        // Show warning if amount exceeds balance
        if (amountValue > fromBalance) {
            amountWarning.style.display = 'flex';
            transferSummary.style.display = 'none';
        } else {
            amountWarning.style.display = 'none';

            // Show transfer summary if account is selected
            if (toAccountOption && toAccountOption.value) {
                const toAccountName = toAccountOption.dataset.name;
                const toAccountBalance = parseFloat(toAccountOption.dataset.balance);
                const newFromBalance = fromBalance - amountValue;
                const newToBalance = toAccountBalance + amountValue;

                transferSummary.innerHTML = `
                    <div class="summary-title">
                        <i class="fas fa-check-circle"></i>
                        ملخص التحويل
                    </div>
                    <div class="summary-row">
                        <span>رصيد ${fromAccount.name} بعد التحويل:</span>
                        <strong>${newFromBalance.toFixed(2)} د.ل</strong>
                    </div>
                    <div class="summary-row">
                        <span>رصيد ${toAccountName} بعد التحويل:</span>
                        <strong>${newToBalance.toFixed(2)} د.ل</strong>
                    </div>
                `;
                transferSummary.style.display = 'block';
            }
        }
    }

    // Show account details with transactions
    async showAccountDetails(accountId) {
        const account = this.accounts.find(acc => acc.id === accountId);
        if (!account) return;

        try {
            // Update account info
            const detailsAccountIcon = this.el('detailsAccountIcon'); if (detailsAccountIcon) detailsAccountIcon.innerHTML = `<i class="${this.getAccountIcon(account.type)}"></i>`;
            const detailsAccountName = this.el('detailsAccountName'); if (detailsAccountName) detailsAccountName.textContent = account.name;
            const detailsAccountType = this.el('detailsAccountType'); if (detailsAccountType) detailsAccountType.textContent = this.getAccountTypeLabel(account.type);
            const detailsAccountBalance = this.el('detailsAccountBalance'); if (detailsAccountBalance) detailsAccountBalance.textContent = `${parseFloat(account.balance).toFixed(2)} ${account.currency || 'د.ل'}`;

            // Load recent transactions (last 5)
            const { data: transactions, error } = await supabase
                .from('transactions')
                .select('*, categories(name, icon, color)')
                .or(`account_id.eq.${accountId},to_account_id.eq.${accountId}`)
                .order('date', { ascending: false })
                .limit(5);

            if (error) throw error;

            // Display recent transactions
            const transactionsList = this.el('recentTransactionsList');
            if (transactions && transactions.length > 0 && transactionsList) {
                transactionsList.innerHTML = transactions.map(t => {
                    const date = new Date(t.date).toLocaleDateString('ar-LY', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    });

                    let icon, color, label, sign;
                    if (t.type === 'income') {
                        icon = 'fa-arrow-down';
                        color = 'income';
                        label = 'إيراد';
                        sign = '+';
                    } else if (t.type === 'expense') {
                        icon = 'fa-arrow-up';
                        color = 'expense';
                        label = 'مصروف';
                        sign = '-';
                    } else if (t.type === 'transfer') {
                        if (t.to_account_id === accountId) {
                            icon = 'fa-arrow-down';
                            color = 'income';
                            label = 'تحويل وارد';
                            sign = '+';
                        } else {
                            icon = 'fa-arrow-up';
                            color = 'expense';
                            label = 'تحويل صادر';
                            sign = '-';
                        }
                    }

                    const categoryName = t.categories?.name || label;
                    const categoryIcon = t.categories?.icon || icon;

                    return `
                        <div class="transaction-item">
                            <div class="transaction-icon ${color}">
                                <i class="fas ${categoryIcon}"></i>
                            </div>
                            <div class="transaction-info">
                                <div class="transaction-label">${categoryName}</div>
                                <div class="transaction-date">${date}</div>
                            </div>
                            <div class="transaction-amount ${color}">
                                ${sign}${parseFloat(t.amount).toFixed(2)} د.ل
                            </div>
                        </div>
                    `;
                }).join('');
            } else if (transactionsList) {
                transactionsList.innerHTML = `
                    <div class="empty-transactions">
                        <i class="fas fa-inbox"></i>
                        <p>لا توجد معاملات بعد</p>
                    </div>
                `;
            }

            // Calculate statistics
            const { data: allTransactions } = await supabase
                .from('transactions')
                .select('*')
                .or(`account_id.eq.${accountId},to_account_id.eq.${accountId}`);

            let totalIncome = 0;
            let totalExpense = 0;
            let totalTransfers = 0;

            if (allTransactions) {
                allTransactions.forEach(t => {
                    if (t.type === 'income') {
                        totalIncome += parseFloat(t.amount);
                    } else if (t.type === 'expense') {
                        totalExpense += parseFloat(t.amount);
                    } else if (t.type === 'transfer') {
                        totalTransfers++;
                        if (t.to_account_id === accountId) {
                            totalIncome += parseFloat(t.amount);
                        } else {
                            totalExpense += parseFloat(t.amount);
                        }
                    }
                });
            }

            const totalIncomeEl = this.el('totalIncome'); if (totalIncomeEl) totalIncomeEl.textContent = `${totalIncome.toFixed(2)} د.ل`;
            const totalExpenseEl = this.el('totalExpense'); if (totalExpenseEl) totalExpenseEl.textContent = `${totalExpense.toFixed(2)} د.ل`;
            const totalTransfersEl = this.el('totalTransfers'); if (totalTransfersEl) totalTransfersEl.textContent = totalTransfers;

            // Setup view all transactions button
            const viewAllBtn = this.el('viewAllTransactionsBtn'); if (viewAllBtn) viewAllBtn.onclick = () => { this.closeModal('detailsModal'); this.loadAllTransactions(accountId); };

            // Setup close button
            const closeBtn = this.el('closeDetailsModal'); if (closeBtn) closeBtn.onclick = () => this.closeModal('detailsModal');

            this.openModal('detailsModal');

        } catch (error) {
            console.error('Error loading account details:', error);
            this.showToast('حدث خطأ أثناء تحميل تفاصيل الحساب', 'error');
        }
    }

    // Load all transactions for an account
    async loadAllTransactions(accountId) {
        const account = this.accounts.find(acc => acc.id === accountId);
        if (!account) return;

        try {
            // Get all transactions
            const { data: transactions, error } = await supabase
                .from('transactions')
                .select('*')
                .or(`account_id.eq.${accountId},to_account_id.eq.${accountId}`)
                .order('date', { ascending: false });

            if (error) throw error;

            // Set current filter
            this.currentTransactionsFilter = 'all';
            this.currentAccountTransactions = transactions || [];
            this.currentAccountId = accountId;

            // Display transactions
            this.displayFilteredTransactions();

            // Setup filter buttons
            this.setupTransactionFilters();

            this.openModal('allTransactionsModal');

        } catch (error) {
            console.error('Error loading transactions:', error);
            this.showError('حدث خطأ أثناء تحميل المعاملات');
        }
    }

    displayFilteredTransactions() {
        const accountId = this.currentAccountId;
        let transactions = this.currentAccountTransactions;

        // Apply filter
        if (this.currentTransactionsFilter === 'income') {
            transactions = transactions.filter(t =>
                t.type === 'income' || (t.type === 'transfer' && t.to_account_id === accountId)
            );
        } else if (this.currentTransactionsFilter === 'expense') {
            transactions = transactions.filter(t =>
                t.type === 'expense' || (t.type === 'transfer' && t.account_id === accountId)
            );
        } else if (this.currentTransactionsFilter === 'transfer') {
            transactions = transactions.filter(t => t.type === 'transfer');
        }

        // Build HTML
        let transactionsHtml = '';
        if (transactions.length > 0) {
            transactionsHtml = transactions.map(t => {
                const date = new Date(t.date).toLocaleDateString('ar-LY', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });

                let icon, color, label, sign;
                if (t.type === 'income') {
                    icon = 'fa-arrow-down';
                    color = 'var(--color-success)';
                    label = 'إيراد';
                    sign = '+';
                } else if (t.type === 'expense') {
                    icon = 'fa-arrow-up';
                    color = 'var(--color-accent)';
                    label = 'مصروف';
                    sign = '-';
                } else if (t.type === 'transfer') {
                    if (t.to_account_id === accountId) {
                        icon = 'fa-arrow-left';
                        color = 'var(--color-info)';
                        label = 'تحويل وارد';
                        sign = '+';
                    } else {
                        icon = 'fa-arrow-right';
                        color = 'var(--color-warning)';
                        label = 'تحويل صادر';
                        sign = '-';
                    }
                }

                const notes = t.notes ? `<div class="transaction-notes">${this.escapeHtml(t.notes)}</div>` : '';

                return `
                    <div class="transaction-item">
                        <div class="transaction-icon" style="background: ${color}20; color: ${color};">
                            <i class="fas ${icon}"></i>
                        </div>
                        <div class="transaction-details">
                            <div class="transaction-label">${label}</div>
                            <div class="transaction-date">${date}</div>
                            ${notes}
                        </div>
                        <div class="transaction-amount" style="color: ${color};">
                            ${sign}${parseFloat(t.amount).toFixed(2)} د.ل
                        </div>
                    </div>
                `;
            }).join('');
        } else {
            transactionsHtml = '<div style="text-align: center; padding: 40px; color: var(--color-text-light);">لا توجد معاملات</div>';
        }

        const allTransactionsList = this.el('allTransactionsList'); if (allTransactionsList) allTransactionsList.innerHTML = transactionsHtml;
    }

    setupTransactionFilters() {
        const filterButtons = this.qAll('.filter-btn');
        if (!filterButtons || filterButtons.length === 0) return;

        filterButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                // Remove active class from all buttons
                filterButtons.forEach(b => b.classList.remove('active'));

                // Add active class to clicked button
                e.target.classList.add('active');

                // Set filter and display
                this.currentTransactionsFilter = e.target.dataset.filter;
                this.displayFilteredTransactions();
            });
        });
    }
}

// Global reference for onclick handlers
let accountsManager;

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    console.log('🔵 DOMContentLoaded event fired');
    console.log('🔵 Creating AccountsManager instance...');
    accountsManager = new AccountsManager();
    console.log('✅ AccountsManager instance created:', accountsManager);

    // Setup toast close button
    const toastCloseBtn = document.getElementById('toastClose');
    if (toastCloseBtn) {
        toastCloseBtn.addEventListener('click', () => {
            const toastNotification = document.getElementById('toastNotification'); if (toastNotification) toastNotification.classList.remove('show');
        });
    }

    // Setup all transactions modal close button
    const closeAllTransactionsBtn = document.getElementById('closeAllTransactionsModal');
    if (closeAllTransactionsBtn) {
        closeAllTransactionsBtn.addEventListener('click', () => {
            if (accountsManager) accountsManager.closeModal('allTransactionsModal');
        });
    }
});