/**
 * NASA Finder - SPA Router
 */

// Router
const router = {
    // Current route
    currentRoute: '/',

    // Route configuration
    routes: {
        '/login': {
            template: '#login-template',
            title: 'NASA Finder - Login',
            init: initLoginPage,
            public: true
        },
        '/register': {
            template: '#register-template',
            title: 'NASA Finder - Register',
            init: initRegisterPage,
            public: true
        },
        '/': {
            template: '#home-template',
            title: 'NASA Finder - Home',
            init: initHomePage,
            public: false
        },
        '/myfavorite': {
            template: '#myfavorite-template',
            title: 'NASA Finder - My Favorite',
            init: initMyFavoritePage,
            public: false
        }
    },

    // Initialize router
    init: function () {
        // Handle initial route
        this.navigateTo(window.location.hash.substring(1) || '/');

        // Set up click event delegation for navigation links
        document.addEventListener('click', (e) => {
            const target = e.target.closest('[data-navigate]');
            if (target) {
                e.preventDefault();
                this.navigateTo(target.getAttribute('data-navigate'));
            }
        });

        // Handle browser back/forward
        window.addEventListener('popstate', () => {
            this.handleRoute(window.location.hash.substring(1) || '/');
        });
    },

    // Navigate to route
    navigateTo: function (path) {
        // Update URL with hash
        window.history.pushState(null, null, '#' + path);
        this.handleRoute(path);
    },

    // Handle route change
    handleRoute: async function (path) {
        const route = this.routes[path] || this.routes['/'];
        this.currentRoute = path;

        // Check authentication for non-public routes
        if (!route.public && !state.access_token) {
            this.navigateTo('/login');
            return;
        }

        // Update document title
        document.title = route.title;

        // Get template content
        const template = document.querySelector(route.template);
        if (!template) {
            console.error('Template not found:', route.template);
            return;
        }

        // Render template
        const app = document.getElementById('app');
        app.innerHTML = template.innerHTML;

        // Initialize page
        if (typeof route.init === 'function') {
            await route.init();
        }
    }
};

// Page Initializers
async function initLoginPage() {
    const form = document.getElementById('login-form');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;

            try {
                showLoader();
                const { data, error } = await supa.auth.signInWithPassword({ email, password });

                if (error) throw error;

                if (data.user && data.session) {
                    state.user = data.user;
                    state.user_id = data.user.id;
                    state.access_token = data.session.access_token;

                    router.navigateTo('/');
                }
            } catch (error) {
                toast.error(error.message || 'Помилка входу');
                console.error('Login error:', error);
            } finally {
                hideLoader();
            }
        });
    }
}

async function initRegisterPage() {
    const form = document.getElementById('register-form');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const email = document.getElementById('register-email').value;
            const password = document.getElementById('register-password').value;

            try {
                showLoader();
                const { data, error } = await supa.auth.signUp({ email, password });

                if (error) throw error;

                // Auto sign-in if session returned
                if (data.session) {
                    state.user = data.user;
                    state.user_id = data.user.id;
                    state.access_token = data.session.access_token;
                    await api.refreshFavorites();

                    router.navigateTo('/');
                } else {
                    // Ask to verify email
                    toast.success('Перевірте пошту');
                    router.navigateTo('/login');
                }
            } catch (error) {
                toast.error(error.message || 'Помилка реєстрації');
                console.error('Register error:', error);
            } finally {
                hideLoader();
            }
        });
    }
}

async function initHomePage() {
    // Set up auth data
    setupAuthUI();

    // Set up search controls
    setupSearchControls();

    await api.refreshFavorites();

    // Initial search
    performSearch();
}

async function initMyFavoritePage() {
    // Set up auth data
    setupAuthUI();

    // Load favorites
    loadFavorites();

    // Set up toolbar buttons
    document.getElementById('refresh-btn')?.addEventListener('click', loadFavorites);

    document.getElementById('export-csv-btn')?.addEventListener('click', () => {
        const favorites = getFavoritesTableData();
        api.exportCSV(favorites);
    });

    document.getElementById('delete-all-btn')?.addEventListener('click', showConfirmDeleteAll);
}

// Helper functions
function setupAuthUI() {
    // Set up logout button
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try {
                await supa.auth.signOut();
                state.user = null;
                state.user_id = "";
                state.access_token = "";
                router.navigateTo('/login');
            } catch (error) {
                toast.error(error.message || 'Помилка виходу');
                console.error('Logout error:', error);
            }
        });
    }

    // Display user email
    const userEmailElem = document.getElementById('user-email');
    if (userEmailElem && state.user) {
        userEmailElem.textContent = state.user.email;
    }
}

function setupSearchControls() {
    // Search button
    document.getElementById('search-btn')?.addEventListener('click', performSearch);

    // Enter key in search input
    document.getElementById('inp_search')?.addEventListener('keyup', (e) => {
        if (e.key === 'Enter') performSearch();
    });

    // Page size select
    document.getElementById('page-size-select')?.addEventListener('change', (e) => {
        state.pageSize = Number(e.target.value);
        state.page = 1;
        performSearch();
    });

    // Pagination buttons
    document.getElementById('prev-btn')?.addEventListener('click', () => {
        if (state.page > 1) {
            state.page = Math.max(1, Number(state.page) - 1);
            performSearch();
        }
    });

    document.getElementById('next-btn')?.addEventListener('click', () => {
        state.page = Number(state.page) + 1;
        performSearch();
    });

    // Initialize input value
    const searchInput = document.getElementById('inp_search');
    if (searchInput) {
        searchInput.value = state.query || 'moon';
    }

    // Initialize page size
    const pageSizeSelect = document.getElementById('page-size-select');
    if (pageSizeSelect) {
        pageSizeSelect.value = state.pageSize || 25;
    }

    // Initialize page number
    const currentPage = document.getElementById('current-page');
    if (currentPage) {
        currentPage.textContent = state.page || 1;
    }
}

async function performSearch() {
    try {
        // Update query from input
        const searchInput = document.getElementById('inp_search');
        if (searchInput) {
            state.query = searchInput.value || 'moon';
        }

        // Show loading state
        const loadingIndicator = document.getElementById('loading-results');
        if (loadingIndicator) loadingIndicator.style.display = 'flex';

        // Update current page display
        const currentPage = document.getElementById('current-page');
        if (currentPage) currentPage.textContent = state.page;

        // Update pagination buttons
        updatePaginationButtons();

        // Perform search
        const results = await api.nasaSearch({
            query: state.query,
            page: state.page
        });

        // Display results
        displaySearchResults(results);

        // Update total display
        const totalCountElem = document.getElementById('total-count');
        if (totalCountElem) {
            totalCountElem.textContent = typeof state.total === 'number' ? state.total : '—';
        }

        // Update pagination again after getting total
        updatePaginationButtons();
    } catch (error) {
        console.error('Search error:', error);
    } finally {
        // Hide loading indicator
        const loadingIndicator = document.getElementById('loading-results');
        if (loadingIndicator) loadingIndicator.style.display = 'none';
    }
}

function displaySearchResults(results) {
    const tbody = document.querySelector('#tbl_results tbody');
    if (!tbody) return;

    // Clear existing rows
    tbody.innerHTML = '';

    // No results
    if (!Array.isArray(results) || results.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="5" class="empty-results">Результатів не знайдено</td>
        `;
        tbody.appendChild(row);
        return;
    }

    // Apply client-side paging
    const pageSize = Number(state.pageSize) || 25;
    const displayResults = results.slice(0, pageSize);

    // Create rows
    displayResults.forEach(item => {
        const row = document.createElement('tr');

        // Preview image
        const imgCell = document.createElement('td');
        const img = document.createElement('img');
        img.src = item.image_url || '';
        img.alt = item.title || 'NASA image';
        img.addEventListener('error', async function () {
            // Try to get HD image on error
            if (item.nasa_id) {
                const assetData = await api.nasaAsset(item.nasa_id);
                if (assetData.image_hd) {
                    this.src = assetData.image_hd;
                }
            }
        });
        imgCell.appendChild(img);

        // Title with modal trigger
        const titleCell = document.createElement('td');
        const titleLink = document.createElement('a');
        titleLink.href = '#';
        titleLink.textContent = item.title || 'Untitled';
        titleLink.style.fontWeight = 'bold';
        titleLink.addEventListener('click', (e) => {
            e.preventDefault();
            showResultDetail(item);
        });
        titleCell.appendChild(titleLink);

        // Description with truncation
        const descCell = document.createElement('td');
        const descDiv = document.createElement('div');
        descDiv.className = 'multi-line-truncate';
        descDiv.textContent = item.description || 'No description';
        descDiv.setAttribute('data-tooltip', item.description || 'No description');
        descCell.appendChild(descDiv);

        // Date
        const dateCell = document.createElement('td');
        dateCell.textContent = formatDate(item.date_created);

        // Actions
        const actionsCell = document.createElement('td');
        const saveBtn = document.createElement('button');
        saveBtn.className = 'btn btn-sm btn-primary';
        const key = (item.nasa_id || "").trim().toLowerCase();
        const isFav = !!state.favMap[norm(item.nasa_id)];
        
        saveBtn.textContent = isFav ? 'Saved' : 'Save';
        if (isFav) {
            saveBtn.classList.remove('btn-primary');
            saveBtn.classList.add('btn-success'); // або "btn-outline" – як тобі краще
            saveBtn.disabled = true;
        }
        saveBtn.addEventListener('click', async () => {
            saveBtn.disabled = true;
            try {
                await api.saveFavorite(item);
                const key = (item.nasa_id || "").trim().toLowerCase();
                state.favMap[key] = true;
                saveBtn.textContent = 'Saved';
                saveBtn.classList.remove('btn-primary');
                saveBtn.classList.add('btn-success');
                saveBtn.innerHTML = '<i class="fas fa-check"></i> Saved';
            } catch (error) {
                saveBtn.disabled = false;
            }
        });
        actionsCell.appendChild(saveBtn);

        // Add all cells to row
        row.appendChild(imgCell);
        row.appendChild(titleCell);
        row.appendChild(descCell);
        row.appendChild(dateCell);
        row.appendChild(actionsCell);

        tbody.appendChild(row);
    });
}

function updatePaginationButtons() {
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');

    if (prevBtn) {
        prevBtn.disabled = Number(state.page) <= 1;
    }

    if (nextBtn && typeof state.total === 'number') {
        const maxPage = Math.ceil(state.total / (Number(state.pageSize) || 25));
        nextBtn.disabled = Number(state.page) >= maxPage;
    }
}

function showResultDetail(item) {
    // Get modal template
    const template = document.getElementById('modal-result-template');
    if (!template) return;

    // Create modal element
    const modalElement = document.createElement('div');
    modalElement.innerHTML = template.innerHTML;
    document.body.appendChild(modalElement);

    // Set modal content
    const modalTitle = modalElement.querySelector('.modal-title');
    const modalImage = modalElement.querySelector('.modal-image img');
    const modalDesc = modalElement.querySelector('.modal-description');
    const modalDate = modalElement.querySelector('.modal-date');
    const modalKeywords = modalElement.querySelector('.modal-keywords');
    const saveBtn = modalElement.querySelector('.modal-save');

    if (modalTitle) modalTitle.textContent = item.title || 'Untitled';
    if (modalImage) {
        modalImage.src = item.image_url || '';
        modalImage.alt = item.title || 'NASA image';

        // Try to get HD image
        if (item.nasa_id) {
            api.nasaAsset(item.nasa_id).then(data => {
                if (data.image_hd) {
                    modalImage.src = data.image_hd;
                }
            });
        }
    }

    if (modalDesc) modalDesc.textContent = item.description || 'No description';
    if (modalDate) modalDate.textContent = `Date: ${formatDate(item.date_created)}`;

    // Keywords chips
    if (modalKeywords && Array.isArray(item.keywords)) {
        item.keywords.forEach(keyword => {
            const chip = document.createElement('span');
            chip.className = 'keyword-chip';
            chip.textContent = keyword;
            modalKeywords.appendChild(chip);
        });
    }

    // Setup close button
    const closeBtn = modalElement.querySelector('.modal-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            document.body.removeChild(modalElement);
        });
    }

    // Close on backdrop click
    modalElement.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-backdrop')) {
            document.body.removeChild(modalElement);
        }
    });

    // Save button
    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            saveBtn.disabled = true;
            try {
                await api.saveFavorite(item);
                state.favMap[item.nasa_id] = true;
                saveBtn.textContent = 'Saved';
                saveBtn.classList.remove('btn-primary');
                saveBtn.classList.add('btn-success');
                document.body.removeChild(modalElement);
            } catch (error) {
                saveBtn.disabled = false;
            }
        });
    }
}

async function loadFavorites() {
    try {
        showLoader();
        const favorites = await api.refreshFavorites();
        displayFavorites(favorites);
    } catch (error) {
        console.error('Load favorites error:', error);
    } finally {
        hideLoader();
    }
}

function displayFavorites(favorites) {
    const tbody = document.querySelector('#tbl_fav tbody');
    if (!tbody) return;

    // Clear existing rows
    tbody.innerHTML = '';

    // Toggle empty state
    const emptyState = document.getElementById('empty-favorites');
    if (emptyState) {
        emptyState.style.display = (!Array.isArray(favorites) || favorites.length === 0) ? 'block' : 'none';
    }

    // No favorites
    if (!Array.isArray(favorites) || favorites.length === 0) {
        return;
    }

    // Create rows
    favorites.forEach(item => {
        const row = document.createElement('tr');

        // Preview image
        const imgCell = document.createElement('td');
        const img = document.createElement('img');
        img.src = item.image_url || '';
        img.alt = item.title || 'NASA image';
        imgCell.appendChild(img);

        // Title
        const titleCell = document.createElement('td');
        titleCell.textContent = item.title || 'Untitled';
        titleCell.style.fontWeight = 'bold';

        // Description with truncation
        const descCell = document.createElement('td');
        const descDiv = document.createElement('div');
        descDiv.className = 'multi-line-truncate';
        descDiv.textContent = item.description || 'No description';
        descDiv.setAttribute('data-tooltip', item.description || 'No description');
        descCell.appendChild(descDiv);

        // Saved at date
        const dateCell = document.createElement('td');
        dateCell.textContent = formatDateTime(item.created_at);

        // Actions
        const actionsCell = document.createElement('td');
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'btn btn-sm btn-danger';
        deleteBtn.innerHTML = '<i class="fas fa-trash-alt"></i> Delete';
        deleteBtn.addEventListener('click', async () => {
            deleteBtn.disabled = true;
            try {
                await api.deleteFavorite(item.nasa_id);
                const key = (nasa_id || "").trim().toLowerCase();
                delete state.favMap[key];
                loadFavorites(); // Reload the list
            } catch (error) {
                deleteBtn.disabled = false;
            }
        });
        actionsCell.appendChild(deleteBtn);

        // Add all cells to row
        row.appendChild(imgCell);
        row.appendChild(titleCell);
        row.appendChild(descCell);
        row.appendChild(dateCell);
        row.appendChild(actionsCell);

        tbody.appendChild(row);
    });
}

function getFavoritesTableData() {
    const favorites = [];
    const rows = document.querySelectorAll('#tbl_fav tbody tr');

    rows.forEach(row => {
        const title = row.cells[1].textContent;
        const description = row.cells[2].querySelector('.multi-line-truncate')?.textContent;
        const image_url = row.cells[0].querySelector('img')?.src;
        const created_at = row.cells[3].textContent;

        // Extract nasa_id from delete button click handler or image URL
        let nasa_id = '';
        const img = row.cells[0].querySelector('img');
        if (img && img.src) {
            const match = img.src.match(/\/([^\/]+)$/);
            if (match) nasa_id = match[1];
        }

        favorites.push({
            title,
            description,
            image_url,
            nasa_id,
            created_at
        });
    });

    return favorites;
}

function showConfirmDeleteAll() {
    // Get modal template
    const template = document.getElementById('modal-confirm-template');
    if (!template) return;

    // Create modal element
    const modalElement = document.createElement('div');
    modalElement.innerHTML = template.innerHTML;
    document.body.appendChild(modalElement);

    // Setup close button
    const closeBtn = modalElement.querySelector('.modal-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            document.body.removeChild(modalElement);
        });
    }

    // Cancel button
    const cancelBtn = modalElement.querySelector('.modal-cancel');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
            document.body.removeChild(modalElement);
        });
    }

    // Confirm button
    const confirmBtn = modalElement.querySelector('.modal-confirm');
    if (confirmBtn) {
        confirmBtn.addEventListener('click', async () => {
            confirmBtn.disabled = true;
            try {
                await api.deleteAllFavorites();
                document.body.removeChild(modalElement);
                loadFavorites(); // Reload the list
            } catch (error) {
                confirmBtn.disabled = false;
            }
        });
    }

    // Close on backdrop click
    modalElement.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-backdrop')) {
            document.body.removeChild(modalElement);
        }
    });
}