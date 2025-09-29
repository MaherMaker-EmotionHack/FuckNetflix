class NetflixCodeApp {
  constructor() {
    this.socket = io();
    this.currentPage = 1;
    this.itemsPerPage = 20;
    this.searchTerm = '';
    this.sortBy = 'created_at';
    this.sortOrder = 'DESC';
    this.isMonitoring = false;
    
    this.initializeElements();
    this.setupEventListeners();
    this.setupSocketListeners();
    this.loadInitialData();
  }

  initializeElements() {
    // Status elements
    this.statusIndicator = document.getElementById('statusIndicator');
    this.monitorToggle = document.getElementById('monitorToggle');
    
    // Statistics elements
    this.totalCodesEl = document.getElementById('totalCodes');
    this.todaysCodesEl = document.getElementById('todaysCodes');
    this.lastCodeTimeEl = document.getElementById('lastCodeTime');
    
    // Latest code elements
    this.latestCodeCard = document.getElementById('latestCodeCard');
    this.latestCodeEl = document.getElementById('latestCode');
    this.latestCodeInfoEl = document.getElementById('latestCodeInfo');
    this.copyLatestCodeBtn = document.getElementById('copyLatestCode');
    
    // Control elements
    this.searchInput = document.getElementById('searchInput');
    this.sortBySelect = document.getElementById('sortBy');
    this.sortOrderSelect = document.getElementById('sortOrder');
    this.refreshBtn = document.getElementById('refreshBtn');
    
    // Table elements
    this.loadingState = document.getElementById('loadingState');
    this.emptyState = document.getElementById('emptyState');
    this.codesTableContainer = document.getElementById('codesTableContainer');
    this.codesTableBody = document.getElementById('codesTableBody');
    
    // Pagination elements
    this.paginationContainer = document.getElementById('paginationContainer');
    this.showingStartEl = document.getElementById('showingStart');
    this.showingEndEl = document.getElementById('showingEnd');
    this.totalItemsEl = document.getElementById('totalItems');
    this.prevPageBtn = document.getElementById('prevPage');
    this.nextPageBtn = document.getElementById('nextPage');
    this.pageInfoEl = document.getElementById('pageInfo');
    
    // Modal elements
    this.confirmModal = document.getElementById('confirmModal');
    this.confirmMessage = document.getElementById('confirmMessage');
    this.confirmOk = document.getElementById('confirmOk');
    this.confirmCancel = document.getElementById('confirmCancel');
    
    // Toast container
    this.toastContainer = document.getElementById('toastContainer');
  }

  setupEventListeners() {
    // Search and filter
    this.searchInput.addEventListener('input', this.debounce(() => {
      this.searchTerm = this.searchInput.value;
      this.currentPage = 1;
      this.loadCodes();
    }, 300));

    this.sortBySelect.addEventListener('change', () => {
      this.sortBy = this.sortBySelect.value;
      this.currentPage = 1;
      this.loadCodes();
    });

    this.sortOrderSelect.addEventListener('change', () => {
      this.sortOrder = this.sortOrderSelect.value;
      this.currentPage = 1;
      this.loadCodes();
    });

    // Control buttons
    this.refreshBtn.addEventListener('click', () => {
      this.loadInitialData();
    });

    this.monitorToggle.addEventListener('click', () => {
      this.toggleMonitoring();
    });

    this.copyLatestCodeBtn.addEventListener('click', () => {
      this.copyToClipboard(this.latestCodeEl.textContent);
    });

    // Pagination
    this.prevPageBtn.addEventListener('click', () => {
      if (this.currentPage > 1) {
        this.currentPage--;
        this.loadCodes();
      }
    });

    this.nextPageBtn.addEventListener('click', () => {
      this.currentPage++;
      this.loadCodes();
    });

    // Modal
    this.confirmCancel.addEventListener('click', () => {
      this.hideConfirmModal();
    });

    this.confirmModal.addEventListener('click', (e) => {
      if (e.target === this.confirmModal) {
        this.hideConfirmModal();
      }
    });
  }

  setupSocketListeners() {
    this.socket.on('connect', () => {
      console.log('Connected to server');
      this.showToast('Connected to server', 'success');
    });

    this.socket.on('disconnect', () => {
      console.log('Disconnected from server');
      this.showToast('Disconnected from server', 'error');
      this.updateConnectionStatus(false);
    });

    this.socket.on('newCode', (codeData) => {
      console.log('New code received:', codeData);
      this.showToast(`New Netflix code: ${codeData.code}`, 'success');
      this.updateLatestCode(codeData);
      this.loadCodes(); // Refresh the table
      this.loadStats(); // Update statistics
    });

    this.socket.on('monitorStatus', (status) => {
      this.updateMonitorStatus(status);
    });

    this.socket.on('monitorError', (error) => {
      console.error('Monitor error:', error);
      this.showToast(`Monitor error: ${error.message}`, 'error');
    });

    this.socket.on('codeDeleted', (data) => {
      this.showToast('Code deleted successfully', 'info');
      this.loadCodes(); // Refresh the table
      this.loadStats(); // Update statistics
    });
  }

  async loadInitialData() {
    await Promise.all([
      this.loadCodes(),
      this.loadStats(),
      this.loadMonitorStatus()
    ]);
  }

  async loadCodes() {
    try {
      this.showLoadingState();
      
      const params = new URLSearchParams({
        page: this.currentPage,
        limit: this.itemsPerPage,
        search: this.searchTerm,
        sortBy: this.sortBy,
        sortOrder: this.sortOrder
      });

      const response = await fetch(`/api/codes?${params}`);
      if (!response.ok) throw new Error('Failed to load codes');
      
      const data = await response.json();
      this.displayCodes(data);
      
    } catch (error) {
      console.error('Error loading codes:', error);
      this.showToast('Failed to load codes', 'error');
      this.showEmptyState();
    }
  }

  async loadStats() {
    try {
      const response = await fetch('/api/codes/stats');
      if (!response.ok) throw new Error('Failed to load stats');
      
      const stats = await response.json();
      this.updateStats(stats);
      
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  }

  async loadMonitorStatus() {
    try {
      const response = await fetch('/api/monitor/status');
      if (!response.ok) throw new Error('Failed to load monitor status');
      
      const status = await response.json();
      this.updateMonitorStatus(status);
      
    } catch (error) {
      console.error('Error loading monitor status:', error);
    }
  }

  displayCodes(data) {
    const { codes, pagination } = data;
    
    if (codes.length === 0) {
      this.showEmptyState();
      return;
    }

    this.showTableState();
    this.codesTableBody.innerHTML = '';

    codes.forEach(code => {
      const row = this.createCodeRow(code);
      this.codesTableBody.appendChild(row);
    });

    this.updatePagination(pagination);
    
    // Update latest code if this is the first page
    if (this.currentPage === 1 && codes.length > 0) {
      this.updateLatestCode(codes[0]);
    }
  }

  createCodeRow(code) {
    const row = document.createElement('tr');
    row.className = 'fade-in hover:bg-gray-700 transition-colors';
    
    const receivedDate = new Date(code.received_at);
    const createdDate = new Date(code.created_at);
    
    row.innerHTML = `
      <td class="px-6 py-4 whitespace-nowrap">
        <div class="flex items-center">
          <span class="text-lg font-mono font-bold text-netflix">${this.escapeHtml(code.code)}</span>
          <button class="ml-2 text-gray-400 hover:text-white copy-btn" data-code="${this.escapeHtml(code.code)}">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
            </svg>
          </button>
        </div>
      </td>
      <td class="px-6 py-4 whitespace-nowrap">
        <div class="text-sm text-gray-300">${this.escapeHtml(code.sender_email)}</div>
      </td>
      <td class="px-6 py-4">
        <div class="text-sm text-gray-300 max-w-xs truncate" title="${this.escapeHtml(code.subject)}">
          ${this.escapeHtml(code.subject)}
        </div>
      </td>
      <td class="px-6 py-4 whitespace-nowrap">
        <div class="text-sm text-gray-300">
          <div>${this.formatDate(receivedDate)}</div>
          <div class="text-xs text-gray-500">${this.formatTime(receivedDate)}</div>
        </div>
      </td>
      <td class="px-6 py-4 whitespace-nowrap text-sm">
        <button class="text-red-400 hover:text-red-300 delete-btn" data-id="${code.id}" data-code="${this.escapeHtml(code.code)}">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
          </svg>
        </button>
      </td>
    `;

    // Add event listeners
    const copyBtn = row.querySelector('.copy-btn');
    copyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.copyToClipboard(copyBtn.dataset.code);
    });

    const deleteBtn = row.querySelector('.delete-btn');
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.confirmDeleteCode(deleteBtn.dataset.id, deleteBtn.dataset.code);
    });

    return row;
  }

  updateStats(stats) {
    this.totalCodesEl.textContent = stats.totalCodes || 0;
    this.todaysCodesEl.textContent = stats.todaysCodes || 0;
    
    if (stats.lastCodeReceived) {
      this.lastCodeTimeEl.textContent = this.formatRelativeTime(new Date(stats.lastCodeReceived));
    } else {
      this.lastCodeTimeEl.textContent = 'Never';
    }
  }

  updateLatestCode(codeData) {
    if (!codeData) {
      this.latestCodeCard.classList.add('hidden');
      return;
    }

    this.latestCodeEl.textContent = codeData.code;
    this.latestCodeInfoEl.textContent = `From ${codeData.sender_email} • ${this.formatRelativeTime(new Date(codeData.received_at || codeData.created_at))}`;
    this.latestCodeCard.classList.remove('hidden');
  }

  updateMonitorStatus(status) {
    this.isMonitoring = status.isMonitoring;
    this.updateConnectionStatus(status.isConnected);
    
    if (this.isMonitoring) {
      this.monitorToggle.textContent = 'Stop Monitor';
      this.monitorToggle.className = 'bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 transition-colors';
    } else {
      this.monitorToggle.textContent = 'Start Monitor';
      this.monitorToggle.className = 'bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition-colors';
    }
  }

  updateConnectionStatus(isConnected) {
    if (isConnected) {
      this.statusIndicator.className = 'w-3 h-3 rounded-full bg-green-500 pulse-green';
    } else {
      this.statusIndicator.className = 'w-3 h-3 rounded-full bg-red-500';
    }
  }

  updatePagination(pagination) {
    const { currentPage, totalPages, totalItems, itemsPerPage, hasNextPage, hasPrevPage } = pagination;
    
    const startItem = ((currentPage - 1) * itemsPerPage) + 1;
    const endItem = Math.min(currentPage * itemsPerPage, totalItems);
    
    this.showingStartEl.textContent = totalItems > 0 ? startItem : 0;
    this.showingEndEl.textContent = endItem;
    this.totalItemsEl.textContent = totalItems;
    this.pageInfoEl.textContent = `Page ${currentPage} of ${totalPages}`;
    
    this.prevPageBtn.disabled = !hasPrevPage;
    this.nextPageBtn.disabled = !hasNextPage;
  }

  async toggleMonitoring() {
    try {
      const endpoint = this.isMonitoring ? '/api/monitor/stop' : '/api/monitor/start';
      const response = await fetch(endpoint, { method: 'POST' });
      
      if (!response.ok) throw new Error('Failed to toggle monitoring');
      
      const result = await response.json();
      this.showToast(result.message, 'success');
      
      // Reload status
      setTimeout(() => this.loadMonitorStatus(), 1000);
      
    } catch (error) {
      console.error('Error toggling monitoring:', error);
      this.showToast('Failed to toggle monitoring', 'error');
    }
  }

  confirmDeleteCode(id, code) {
    this.confirmMessage.textContent = `Are you sure you want to delete the code "${code}"? This action cannot be undone.`;
    this.confirmModal.classList.remove('hidden');
    
    this.confirmOk.onclick = () => {
      this.deleteCode(id);
      this.hideConfirmModal();
    };
  }

  async deleteCode(id) {
    try {
      const response = await fetch(`/api/codes/${id}`, { method: 'DELETE' });
      
      if (!response.ok) throw new Error('Failed to delete code');
      
      // The success message will be shown via socket event
      
    } catch (error) {
      console.error('Error deleting code:', error);
      this.showToast('Failed to delete code', 'error');
    }
  }

  hideConfirmModal() {
    this.confirmModal.classList.add('hidden');
    this.confirmOk.onclick = null;
  }

  showLoadingState() {
    this.loadingState.classList.remove('hidden');
    this.emptyState.classList.add('hidden');
    this.codesTableContainer.classList.add('hidden');
  }

  showEmptyState() {
    this.loadingState.classList.add('hidden');
    this.emptyState.classList.remove('hidden');
    this.codesTableContainer.classList.add('hidden');
  }

  showTableState() {
    this.loadingState.classList.add('hidden');
    this.emptyState.classList.add('hidden');
    this.codesTableContainer.classList.remove('hidden');
  }

  async copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      this.showToast(`Copied: ${text}`, 'success');
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
      this.showToast('Failed to copy to clipboard', 'error');
    }
  }

  showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `
      bg-gray-800 border-l-4 text-white p-4 rounded shadow-lg transform transition-all duration-300 translate-x-full
      ${type === 'success' ? 'border-green-500' : ''}
      ${type === 'error' ? 'border-red-500' : ''}
      ${type === 'info' ? 'border-blue-500' : ''}
      ${type === 'warning' ? 'border-yellow-500' : ''}
    `;
    
    toast.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-sm">${this.escapeHtml(message)}</span>
        <button class="ml-3 text-gray-400 hover:text-white">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        </button>
      </div>
    `;
    
    this.toastContainer.appendChild(toast);
    
    // Add close button functionality
    const closeBtn = toast.querySelector('button');
    closeBtn.addEventListener('click', () => {
      this.removeToast(toast);
    });
    
    // Animate in
    setTimeout(() => {
      toast.classList.remove('translate-x-full');
    }, 100);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
      this.removeToast(toast);
    }, 5000);
  }

  removeToast(toast) {
    toast.classList.add('translate-x-full');
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 300);
  }

  formatDate(date) {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  formatTime(date) {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  formatRelativeTime(date) {
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    
    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`;
    if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)} days ago`;
    
    return this.formatDate(date);
  }

  escapeHtml(text) {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
  }

  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new NetflixCodeApp();
});