// Supabase Configuration
const SUPABASE_CONFIG = {
    url: 'https://vgosloxhrahixrduuzkt.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZnb3Nsb3hocmFoaXhyZHV1emt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAzMzk2MjEsImV4cCI6MjA3NTkxNTYyMX0.XXx2Us_u3O4HxFAd8HsAHqC8WHRjwM-zzU0Nb2dX5RU'
};

// Initialize Supabase client
const supabase = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.key);

class ContactsManager {
    constructor() {
        this.contacts = [];
        this.debts = [];
        this.currentEditContactId = null;
        this.currentEditDebtId = null;
        this.currentContactForDebt = null;
        this.init();
    }

    // Safe DOM helpers
    el(id) { return document.getElementById(id); }
    q(selector) { return document.querySelector(selector); }
    qAll(selector) { return document.querySelectorAll(selector); }

    async init() {
        this.setupEventListeners();
        await this.loadContacts();
    }

    setupEventListeners() {
        // Add Contact Button
        const addContactBtn = this.el('addContactBtn'); if (addContactBtn) addContactBtn.addEventListener('click', () => { this.openAddContactModal(); });

        // Close Modal Buttons
        const closeContactModal = this.el('closeContactModal'); if (closeContactModal) closeContactModal.addEventListener('click', () => { this.closeModal('contactModal'); });
        const cancelContactBtn = this.el('cancelContactBtn'); if (cancelContactBtn) cancelContactBtn.addEventListener('click', () => { this.closeModal('contactModal'); });
        const closeDebtModal = this.el('closeDebtModal'); if (closeDebtModal) closeDebtModal.addEventListener('click', () => { this.closeModal('debtModal'); });
        const cancelDebtBtn = this.el('cancelDebtBtn'); if (cancelDebtBtn) cancelDebtBtn.addEventListener('click', () => { this.closeModal('debtModal'); });

        // Close modal on overlay click
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    this.closeModal(overlay.id);
                }
            });
        });

        // Contact Form Submit
        const contactForm = this.el('contactForm'); if (contactForm) contactForm.addEventListener('submit', (e) => { e.preventDefault(); this.saveContact(); });

        // Debt Form Submit
        const debtForm = this.el('debtForm'); if (debtForm) debtForm.addEventListener('submit', (e) => { e.preventDefault(); this.saveDebt(); });

        // Search Input
        const searchInput = this.el('searchInput'); if (searchInput) searchInput.addEventListener('input', (e) => { this.filterContacts(e.target.value); });

        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.contact-menu-btn') && !e.target.closest('.contact-dropdown')) {
                this.closeAllDropdowns();
            }
        });
    }

    async loadContacts() {
        try {
            this.showLoading();

            // Load contacts
            const { data: contacts, error: contactsError } = await supabase
                .from('contacts')
                .select('*')
                .order('name', { ascending: true });

            if (contactsError) throw contactsError;

            // Load debts
            const { data: debts, error: debtsError } = await supabase
                .from('debts')
                .select('*')
                .order('created_at', { ascending: false });

            if (debtsError) throw debtsError;

            this.contacts = contacts || [];
            this.debts = debts || [];

            this.hideLoading();
            this.renderContacts();
        } catch (error) {
            console.error('Error loading contacts:', error);
            this.hideLoading();
            alert('حدث خطأ أثناء تحميل جهات الاتصال');
        }
    }

    renderContacts() {
        const grid = this.el('contactsGrid');
        const emptyState = this.el('emptyState');

        if (!grid) return;

        if (this.contacts.length === 0) {
            grid.innerHTML = '';
            if (emptyState) emptyState.style.display = 'block';
            return;
        }

        if (emptyState) emptyState.style.display = 'none';
        grid.innerHTML = this.contacts.map(contact => this.createContactCard(contact)).join('');

        // Add event listeners to menu buttons
        const menuBtns = this.qAll('.contact-menu-btn'); if (menuBtns && menuBtns.length) menuBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const contactId = btn.dataset.contactId;
                this.toggleDropdown(contactId);
            });
        });
    }

    createContactCard(contact) {
        const contactDebts = this.debts.filter(d => d.contact_id === contact.id);
        const forYou = contactDebts.filter(d => d.type === 'for_you' && !d.paid);
        const onYou = contactDebts.filter(d => d.type === 'on_you' && !d.paid);

        const forYouTotal = forYou.reduce((sum, d) => sum + parseFloat(d.amount), 0);
        const onYouTotal = onYou.reduce((sum, d) => sum + parseFloat(d.amount), 0);

        const initials = contact.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

        return `
            <div class="contact-card" data-contact-id="${contact.id}">
                <div class="contact-card-header">
                    <div class="contact-avatar">${initials}</div>
                    <div class="contact-info">
                        <div class="contact-name">${contact.name}</div>
                        ${contact.phone ? `<div class="contact-phone"><i class="fas fa-phone"></i> ${contact.phone}</div>` : ''}
                    </div>
                    <button class="contact-menu-btn" data-contact-id="${contact.id}">
                        <i class="fas fa-ellipsis-v"></i>
                    </button>
                    <div class="contact-dropdown" id="dropdown-${contact.id}">
                        <div class="dropdown-item" onclick="contactsManager.addDebt('${contact.id}')">
                            <i class="fas fa-plus-circle" style="color: var(--color-success);"></i>
                            إضافة دين
                        </div>
                        <div class="dropdown-item" onclick="contactsManager.editContact('${contact.id}')">
                            <i class="fas fa-edit" style="color: var(--color-warning);"></i>
                            تعديل
                        </div>
                        <div class="dropdown-item" onclick="contactsManager.deleteContact('${contact.id}')">
                            <i class="fas fa-trash-alt" style="color: var(--color-accent);"></i>
                            حذف
                        </div>
                    </div>
                </div>

                ${contact.address ? `<div style="font-size: 14px; color: var(--color-text-light); margin-bottom: 16px;"><i class="fas fa-map-marker-alt"></i> ${contact.address}</div>` : ''}

                <div class="debts-section">
                    <div class="debts-summary">
                        <div class="debt-item for-you">
                            <div class="debt-label">له عليك</div>
                            <div class="debt-amount">${forYouTotal.toFixed(2)} د.ل</div>
                        </div>
                        <div class="debt-item on-you">
                            <div class="debt-label">لك عليه</div>
                            <div class="debt-amount">${onYouTotal.toFixed(2)} د.ل</div>
                        </div>
                    </div>

                    ${contactDebts.length > 0 ? `
                        <div class="debts-list">
                            ${contactDebts.slice(0, 3).map(debt => `
                                <div class="debt-entry">
                                    <div class="debt-entry-info">
                                        <div style="font-weight: 600; margin-bottom: 2px;">
                                            ${debt.description || (debt.type === 'for_you' ? 'دين له عليك' : 'دين لك عليه')}
                                        </div>
                                        ${debt.due_date ? `<div style="font-size: 12px; color: var(--color-text-light);">الاستحقاق: ${new Date(debt.due_date).toLocaleDateString('ar-EG')}</div>` : ''}
                                    </div>
                                    <div class="debt-entry-amount ${debt.type}">
                                        ${parseFloat(debt.amount).toFixed(2)} د.ل
                                    </div>
                                    <div class="debt-entry-actions">
                                        ${!debt.paid ? `
                                            <button class="debt-action-btn paid" onclick="contactsManager.markDebtAsPaid('${debt.id}')" title="تسديد">
                                                <i class="fas fa-check-circle"></i>
                                            </button>
                                        ` : ''}
                                        <button class="debt-action-btn delete" onclick="contactsManager.deleteDebt('${debt.id}')" title="حذف">
                                            <i class="fas fa-trash-alt"></i>
                                        </button>
                                    </div>
                                </div>
                            `).join('')}
                            ${contactDebts.length > 3 ? `<div style="text-align: center; margin-top: 8px; font-size: 12px; color: var(--color-text-light);">+${contactDebts.length - 3} دين آخر</div>` : ''}
                        </div>
                    ` : '<div style="text-align: center; padding: 12px; color: var(--color-text-light); font-size: 14px;">لا توجد ديون</div>'}
                </div>
            </div>
        `;
    }

    toggleDropdown(contactId) {
        const dropdown = this.el(`dropdown-${contactId}`);
        if (!dropdown) return;
        const isActive = dropdown.classList.contains('active');

        this.closeAllDropdowns();

        if (!isActive) {
            dropdown.classList.add('active');
        }
    }

    closeAllDropdowns() {
        const dropdowns = this.qAll('.contact-dropdown'); if (dropdowns && dropdowns.length) dropdowns.forEach(dropdown => dropdown.classList.remove('active'));
    }

    openAddContactModal() {
        this.currentEditContactId = null;
        this.currentEditContactId = null;
        const modalTitle = this.el('modalTitle'); if (modalTitle) modalTitle.textContent = 'إضافة جهة اتصال';
        const contactForm = this.el('contactForm'); if (contactForm) contactForm.reset();
        const contactId = this.el('contactId'); if (contactId) contactId.value = '';
        this.openModal('contactModal');
    }

    async editContact(contactId) {
        const contact = this.contacts.find(c => c.id === contactId);
        if (!contact) return;

        this.currentEditContactId = contactId;
        const modalTitle = this.el('modalTitle'); if (modalTitle) modalTitle.textContent = 'تعديل جهة الاتصال';
        const contactIdEl = this.el('contactId'); if (contactIdEl) contactIdEl.value = contact.id;
        const contactName = this.el('contactName'); if (contactName) contactName.value = contact.name;
        const contactPhone = this.el('contactPhone'); if (contactPhone) contactPhone.value = contact.phone || '';
        const contactAddress = this.el('contactAddress'); if (contactAddress) contactAddress.value = contact.address || '';
        this.openModal('contactModal');
    }

    async saveContact() {
        try {
            const name = (this.el('contactName') || {}).value ? (this.el('contactName') || {}).value.trim() : '';
            const phone = (this.el('contactPhone') || {}).value ? (this.el('contactPhone') || {}).value.trim() : '';
            const address = (this.el('contactAddress') || {}).value ? (this.el('contactAddress') || {}).value.trim() : '';

            if (!name) {
                alert('الرجاء إدخال اسم جهة الاتصال');
                return;
            }

            const contactData = {
                name,
                phone: phone || null,
                address: address || null
            };

            if (this.currentEditContactId) {
                // Update existing contact
                const { error } = await supabase
                    .from('contacts')
                    .update(contactData)
                    .eq('id', this.currentEditContactId);

                if (error) throw error;
            } else {
                // Add new contact
                const { error } = await supabase
                    .from('contacts')
                    .insert([contactData]);

                if (error) throw error;
            }

            this.closeModal('contactModal');
            await this.loadContacts();
        } catch (error) {
            console.error('Error saving contact:', error);
            alert('حدث خطأ أثناء حفظ جهة الاتصال');
        }
    }

    async deleteContact(contactId) {
        if (!confirm('هل أنت متأكد من حذف جهة الاتصال؟ سيتم حذف جميع الديون المرتبطة بها.')) {
            return;
        }

        try {
            // Delete all debts for this contact first
            const { error: debtsError } = await supabase
                .from('debts')
                .delete()
                .eq('contact_id', contactId);

            if (debtsError) throw debtsError;

            // Delete the contact
            const { error } = await supabase
                .from('contacts')
                .delete()
                .eq('id', contactId);

            if (error) throw error;

            await this.loadContacts();
        } catch (error) {
            console.error('Error deleting contact:', error);
            alert('حدث خطأ أثناء حذف جهة الاتصال');
        }
    }

    addDebt(contactId) {
        this.currentContactForDebt = contactId;
        this.currentEditDebtId = null;
        const debtModalTitle = this.el('debtModalTitle'); if (debtModalTitle) debtModalTitle.textContent = 'إضافة دين';
        const debtForm = this.el('debtForm'); if (debtForm) debtForm.reset();
        const debtId = this.el('debtId'); if (debtId) debtId.value = '';
        const debtContactId = this.el('debtContactId'); if (debtContactId) debtContactId.value = contactId;
        this.openModal('debtModal');
    }

    async saveDebt() {
        try {
            const contactId = (this.el('debtContactId') || {}).value;
            const type = (this.el('debtType') || {}).value;
            const amount = parseFloat((this.el('debtAmount') || {}).value);
            const description = ((this.el('debtDescription') || {}).value || '').trim();
            const dueDate = (this.el('debtDueDate') || {}).value;

            if (!amount || amount <= 0) {
                alert('الرجاء إدخال مبلغ صحيح');
                return;
            }

            const debtData = {
                contact_id: contactId,
                type,
                amount,
                description: description || null,
                due_date: dueDate || null,
                paid: false
            };

            if (this.currentEditDebtId) {
                // Update existing debt
                const { error } = await supabase
                    .from('debts')
                    .update(debtData)
                    .eq('id', this.currentEditDebtId);

                if (error) throw error;
            } else {
                // Add new debt
                const { error } = await supabase
                    .from('debts')
                    .insert([debtData]);

                if (error) throw error;
            }

            this.closeModal('debtModal');
            await this.loadContacts();
        } catch (error) {
            console.error('Error saving debt:', error);
            alert('حدث خطأ أثناء حفظ الدين');
        }
    }

    async markDebtAsPaid(debtId) {
        if (!confirm('هل تريد تسديد هذا الدين؟')) {
            return;
        }

        try {
            const { error } = await supabase
                .from('debts')
                .update({ paid: true })
                .eq('id', debtId);

            if (error) throw error;

            await this.loadContacts();
        } catch (error) {
            console.error('Error marking debt as paid:', error);
            alert('حدث خطأ أثناء تسديد الدين');
        }
    }

    async deleteDebt(debtId) {
        if (!confirm('هل أنت متأكد من حذف هذا الدين؟')) {
            return;
        }

        try {
            const { error } = await supabase
                .from('debts')
                .delete()
                .eq('id', debtId);

            if (error) throw error;

            await this.loadContacts();
        } catch (error) {
            console.error('Error deleting debt:', error);
            alert('حدث خطأ أثناء حذف الدين');
        }
    }

    filterContacts(searchTerm) {
        const cards = document.querySelectorAll('.contact-card');
        const term = searchTerm.toLowerCase().trim();

        cards.forEach(card => {
            const contactId = card.dataset.contactId;
            const contact = this.contacts.find(c => c.id === contactId);

            if (!contact) return;

            const matchesName = contact.name.toLowerCase().includes(term);
            const matchesPhone = contact.phone && contact.phone.includes(term);
            const matchesAddress = contact.address && contact.address.toLowerCase().includes(term);

            if (matchesName || matchesPhone || matchesAddress) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    }

    openModal(modalId) {
        const modal = this.el(modalId); if (modal) modal.classList.add('active');
    }

    closeModal(modalId) {
        const modal = this.el(modalId); if (modal) modal.classList.remove('active');
    }

    showLoading() {
        const loadingSkeleton = this.el('loadingSkeleton'); if (loadingSkeleton) loadingSkeleton.style.display = 'grid';
        const contactsGrid = this.el('contactsGrid'); if (contactsGrid) contactsGrid.style.display = 'none';
        const emptyState = this.el('emptyState'); if (emptyState) emptyState.style.display = 'none';
    }

    hideLoading() {
        const loadingSkeleton = this.el('loadingSkeleton'); if (loadingSkeleton) loadingSkeleton.style.display = 'none';
        const contactsGrid = this.el('contactsGrid'); if (contactsGrid) contactsGrid.style.display = 'grid';
    }
}

// Initialize the contacts manager
const contactsManager = new ContactsManager();