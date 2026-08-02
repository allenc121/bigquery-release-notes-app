/* ==========================================================================
   BigQuery Release Notes Pulse - App Logic (Vanilla JavaScript)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // App State
    let releaseEntries = [];
    let activeTag = 'all';
    let currentSearchTerm = '';
    let currentSort = 'newest';
    let selectedItemForTweet = null;
    let currentTweetStyle = 'announcement';

    // DOM Elements
    const feedContainer = document.getElementById('feedContainer');
    const loadingState = document.getElementById('loadingState');
    const errorState = document.getElementById('errorState');
    const emptyState = document.getElementById('emptyState');
    const errorMessage = document.getElementById('errorMessage');
    
    // Header & Metrics
    const btnRefresh = document.getElementById('btnRefresh');
    const refreshSpinner = document.getElementById('refreshSpinner');
    const lastRefreshedText = document.getElementById('lastRefreshedText');
    const metricTotalReleases = document.getElementById('metricTotalReleases');
    const metricTotalUpdates = document.getElementById('metricTotalUpdates');
    const metricCategories = document.getElementById('metricCategories');
    const metricLatestDate = document.getElementById('metricLatestDate');
    
    // Search & Filters
    const searchInput = document.getElementById('searchInput');
    const btnClearSearch = document.getElementById('btnClearSearch');
    const sortSelect = document.getElementById('sortSelect');
    const tagsContainer = document.getElementById('tagsContainer');
    const btnRetry = document.getElementById('btnRetry');
    const btnResetFilters = document.getElementById('btnResetFilters');

    // Tweet Modal Elements
    const tweetModal = document.getElementById('tweetModal');
    const btnCloseModal = document.getElementById('btnCloseModal');
    const modalItemType = document.getElementById('modalItemType');
    const modalItemDate = document.getElementById('modalItemDate');
    const modalItemSnippet = document.getElementById('modalItemSnippet');
    const tweetTextArea = document.getElementById('tweetTextArea');
    const charCounter = document.getElementById('charCounter');
    const charProgressBar = document.getElementById('charProgressBar');
    const btnCopyTweet = document.getElementById('btnCopyTweet');
    const btnPostTwitter = document.getElementById('btnPostTwitter');
    const presetButtons = document.querySelectorAll('.preset-btn');
    const hashtagChips = document.querySelectorAll('.chip-btn');

    // Initialize App
    init();

    function init() {
        bindEvents();
        fetchReleaseNotes(false);
    }

    function bindEvents() {
        // Refresh Feed Button
        btnRefresh.addEventListener('click', () => {
            fetchReleaseNotes(true);
        });

        if (btnRetry) {
            btnRetry.addEventListener('click', () => fetchReleaseNotes(true));
        }

        // Search Input
        searchInput.addEventListener('input', (e) => {
            currentSearchTerm = e.target.value.trim().toLowerCase();
            btnClearSearch.style.display = currentSearchTerm ? 'block' : 'none';
            renderFeed();
        });

        btnClearSearch.addEventListener('click', () => {
            searchInput.value = '';
            currentSearchTerm = '';
            btnClearSearch.style.display = 'none';
            renderFeed();
        });

        // Sort Select
        sortSelect.addEventListener('change', (e) => {
            currentSort = e.target.value;
            renderFeed();
        });

        // Tags Filter Pills
        tagsContainer.addEventListener('click', (e) => {
            const pill = e.target.closest('.tag-pill');
            if (!pill) return;
            
            document.querySelectorAll('.tag-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            
            activeTag = pill.getAttribute('data-tag');
            renderFeed();
        });

        if (btnResetFilters) {
            btnResetFilters.addEventListener('click', () => {
                searchInput.value = '';
                currentSearchTerm = '';
                btnClearSearch.style.display = 'none';
                activeTag = 'all';
                document.querySelectorAll('.tag-pill').forEach(p => p.classList.remove('active'));
                const allPill = document.querySelector('.tag-pill[data-tag="all"]');
                if (allPill) allPill.classList.add('active');
                renderFeed();
            });
        }

        // Modal Close Events
        btnCloseModal.addEventListener('click', closeModal);
        tweetModal.addEventListener('click', (e) => {
            if (e.target === tweetModal) closeModal();
        });

        // Tweet Style Presets
        presetButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                presetButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentTweetStyle = btn.getAttribute('data-style');
                updateTweetDraft();
            });
        });

        // Tweet Textarea Typing
        tweetTextArea.addEventListener('input', () => {
            updateTweetCharCount();
            updateTwitterIntentLink(tweetTextArea.value);
        });

        // Hashtag Quick Add Chips
        hashtagChips.forEach(chip => {
            chip.addEventListener('click', () => {
                const tag = chip.getAttribute('data-tag');
                let currentText = tweetTextArea.value;
                if (!currentText.includes(tag)) {
                    tweetTextArea.value = currentText + ' ' + tag;
                    updateTweetCharCount();
                    updateTwitterIntentLink(tweetTextArea.value);
                    showToast(`Added ${tag} to tweet!`);
                }
            });
        });

        // Copy Tweet Button
        btnCopyTweet.addEventListener('click', () => {
            navigator.clipboard.writeText(tweetTextArea.value).then(() => {
                showToast('Tweet text copied to clipboard! 📋');
            }).catch(err => {
                console.error('Copy failed:', err);
            });
        });
    }

    // Fetch Feed Data from Backend API
    async function fetchReleaseNotes(forceRefresh = false) {
        setLoading(true);
        
        try {
            const url = `/api/release-notes?refresh=${forceRefresh}`;
            const response = await fetch(url);
            const data = await response.json();

            if (data.status === 'success') {
                releaseEntries = data.entries || [];
                updateMetrics(data.stats, data.fetched_at_str);
                setLoading(false);
                renderFeed();
                
                if (forceRefresh) {
                    showToast('Release notes successfully refreshed! ✨');
                }
            } else {
                showError(data.message || 'Failed to fetch release notes feed.');
            }
        } catch (err) {
            console.error('API Error:', err);
            showError('Network error while connecting to server.');
        }
    }

    function setLoading(isLoading) {
        if (isLoading) {
            refreshSpinner.classList.add('spinning');
            btnRefresh.disabled = true;
            loadingState.classList.remove('hidden');
            errorState.classList.add('hidden');
            emptyState.classList.add('hidden');
            feedContainer.style.display = 'none';
        } else {
            refreshSpinner.classList.remove('spinning');
            btnRefresh.disabled = false;
            loadingState.classList.add('hidden');
            feedContainer.style.display = 'flex';
        }
    }

    function showError(msg) {
        setLoading(false);
        errorMessage.textContent = msg;
        errorState.classList.remove('hidden');
        feedContainer.style.display = 'none';
    }

    function updateMetrics(stats, fetchedAtStr) {
        if (!stats) return;
        metricTotalReleases.textContent = stats.total_releases || 0;
        metricTotalUpdates.textContent = stats.total_updates || 0;
        metricCategories.textContent = stats.tags_count || 0;
        metricLatestDate.textContent = stats.latest_date || 'N/A';
        lastRefreshedText.textContent = `Updated: ${fetchedAtStr}`;
    }

    // Render Feed Cards
    function renderFeed() {
        feedContainer.innerHTML = '';
        
        if (!releaseEntries || releaseEntries.length === 0) {
            emptyState.classList.remove('hidden');
            return;
        }

        // Sort Entries
        let sortedEntries = [...releaseEntries];
        if (currentSort === 'oldest') {
            sortedEntries.reverse();
        }

        let totalVisibleItems = 0;

        sortedEntries.forEach(entry => {
            // Filter sub-items within entry
            const matchingItems = entry.items.filter(item => {
                // Search filter
                const matchesSearch = !currentSearchTerm || 
                    entry.date.toLowerCase().includes(currentSearchTerm) ||
                    item.type.toLowerCase().includes(currentSearchTerm) ||
                    item.text.toLowerCase().includes(currentSearchTerm) ||
                    item.tags.some(t => t.toLowerCase().includes(currentSearchTerm));

                // Tag filter
                const matchesTag = activeTag === 'all' || 
                    item.type.toLowerCase() === activeTag.toLowerCase() ||
                    item.tags.some(t => t.toLowerCase() === activeTag.toLowerCase());

                return matchesSearch && matchesTag;
            });

            if (matchingItems.length > 0) {
                totalVisibleItems += matchingItems.length;
                const groupEl = createDateGroupElement(entry, matchingItems);
                feedContainer.appendChild(groupEl);
            }
        });

        if (totalVisibleItems === 0) {
            emptyState.classList.remove('hidden');
        } else {
            emptyState.classList.add('hidden');
        }
    }

    function createDateGroupElement(entry, items) {
        const group = document.createElement('article');
        group.className = 'release-date-group';

        const header = document.createElement('header');
        header.className = 'date-header';
        header.innerHTML = `
            <div class="date-title">
                <i class="fa-regular fa-calendar-days"></i>
                <span>${escapeHtml(entry.date)}</span>
                <span class="date-badge">${items.length} ${items.length === 1 ? 'update' : 'updates'}</span>
            </div>
            <a href="${escapeHtml(entry.link)}" target="_blank" rel="noopener noreferrer" class="official-link" title="Open Google Docs source">
                <span>Official Release Note</span>
                <i class="fa-solid fa-arrow-up-right-from-square"></i>
            </a>
        `;
        group.appendChild(header);

        const itemsList = document.createElement('div');
        itemsList.className = 'items-list';

        items.forEach(item => {
            const card = document.createElement('div');
            card.className = 'release-item-card';

            const tagsHtml = item.tags.map(t => `<span class="tag-badge">${escapeHtml(t)}</span>`).join('');
            
            card.innerHTML = `
                <div class="item-meta-row">
                    <div class="badge-group">
                        <span class="badge-type ${escapeHtml(item.type)}">${escapeHtml(item.type)}</span>
                        ${tagsHtml}
                    </div>
                    <button class="btn-tweet-action" title="Compose Tweet for this update">
                        <i class="fa-brands fa-x-twitter"></i>
                        <span>Tweet Update</span>
                    </button>
                </div>
                <div class="item-content">${item.html}</div>
            `;

            // Attach Tweet Button Click Listener
            const btnTweet = card.querySelector('.btn-tweet-action');
            btnTweet.addEventListener('click', () => {
                openTweetModal(entry, item);
            });

            itemsList.appendChild(card);
        });

        group.appendChild(itemsList);
        return group;
    }

    // Open Tweet Studio Modal
    async function openTweetModal(entry, item) {
        selectedItemForTweet = { entry, item };
        
        modalItemType.textContent = item.type;
        modalItemType.className = `source-badge badge-type ${item.type}`;
        modalItemDate.textContent = entry.date;
        modalItemSnippet.textContent = item.text;

        tweetModal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';

        await updateTweetDraft();
    }

    function closeModal() {
        tweetModal.classList.add('hidden');
        document.body.style.overflow = 'auto';
        selectedItemForTweet = null;
    }

    async function updateTweetDraft() {
        if (!selectedItemForTweet) return;

        const { entry, item } = selectedItemForTweet;

        try {
            const res = await fetch('/api/generate-tweet', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    type: item.type,
                    date: entry.date,
                    text: item.text,
                    link: entry.link,
                    style: currentTweetStyle
                })
            });

            const data = await res.json();
            if (data.status === 'success') {
                tweetTextArea.value = data.tweet_text;
                updateTweetCharCount();
                updateTwitterIntentLink(data.tweet_text);
            }
        } catch (err) {
            console.error('Error generating tweet draft:', err);
        }
    }

    function updateTweetCharCount() {
        const text = tweetTextArea.value;
        const len = text.length;
        charCounter.textContent = `${len} / 280`;

        const percent = Math.min(100, (len / 280) * 100);
        charProgressBar.style.width = `${percent}%`;

        if (len > 280) {
            charCounter.classList.add('over');
            charProgressBar.style.backgroundColor = 'var(--color-red)';
        } else if (len > 240) {
            charCounter.classList.remove('over');
            charProgressBar.style.backgroundColor = 'var(--color-amber)';
        } else {
            charCounter.classList.remove('over');
            charProgressBar.style.backgroundColor = 'var(--color-twitter)';
        }
    }

    function updateTwitterIntentLink(tweetText) {
        const encoded = encodeURIComponent(tweetText);
        btnPostTwitter.href = `https://twitter.com/intent/tweet?text=${encoded}`;
    }

    // Helper: Toast Notifications
    function showToast(msg) {
        const toastContainer = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span>${escapeHtml(msg)}</span>`;
        
        toastContainer.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.3s';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    // Helper: Escape HTML
    function escapeHtml(str) {
        if (!str) return '';
        return str.replace(/[&<>"']/g, match => {
            const map = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#039;'
            };
            return map[match];
        });
    }
});
