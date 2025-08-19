/**
 * NASA Finder - Environment Configuration
 */

// Environment variables
const env = {
    // Supabase configuration
    SUPABASE_URL: 'https://qyfpbwctindlfipnpdub.supabase.co',
    SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF5ZnBid2N0aW5kbGZpcG5wZHViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU2MjcyMDIsImV4cCI6MjA3MTIwMzIwMn0.ZpOgnZKiTqq5-7u4Fatxla7r8sFal85UV3A_refCyBY',
};

// Initialize Supabase client
const supa = supabase.createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);

// Global state
const state = {
    user: null,           // Supabase user object or null
    user_id: "",          // User ID from user object
    access_token: "",     // Session access token
    query: "moon",        // Search query
    page: 1,              // NASA page index (server-side)
    pageSize: 25,         // Client-side slice
    total: 0,             // NASA total hits if provided
    loading: false,       // Loading state
    error: "",             // Error messages
    favMap: {},
};

// Toast notification helper
const toast = {
    success: function(message) {
        Toastify({
            text: message,
            duration: 3000,
            close: true,
            gravity: "top",
            position: "right",
            style: {
                background: "#4caf50"
            }
        }).showToast();
    },
    error: function(message) {
        Toastify({
            text: message,
            duration: 5000,
            close: true,
            gravity: "top",
            position: "right",
            style: {
                background: "#f44336"
            }
        }).showToast();
    }
};

function norm(s){ return (s ?? '').toString().trim().toLowerCase(); }

// Helper functions
function showLoader() {
    const loader = document.getElementById('loader');
    if (loader) {
        loader.style.display = 'flex';
    }
}

function hideLoader() {
    const loader = document.getElementById('loader');
    if (loader) {
        loader.style.display = 'none';
    }
}

function formatDate(dateString) {
    if (!dateString) return '';
    try {
        const date = new Date(dateString);
        return date.toISOString().split('T')[0]; // YYYY-MM-DD
    } catch (e) {
        return dateString;
    }
}

function formatDateTime(dateString) {
    if (!dateString) return '';
    try {
        const date = new Date(dateString);
        return `${date.toISOString().split('T')[0]} ${date.toTimeString().substring(0, 5)}`;
    } catch (e) {
        return dateString;
    }
}