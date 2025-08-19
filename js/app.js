/**
 * NASA Finder - Main Application Entry Point
 */

// Check existing session on app load
async function checkSession() {
    try {
        const { data, error } = await supa.auth.getSession();
        
        if (error) {
            console.error('Session error:', error);
            return;
        }
        
        if (data.session) {
            // Set user data in state
            state.user = data.session.user;
            state.user_id = data.session.user.id;
            state.access_token = data.session.access_token;
            await api.refreshFavorites();
        }
    } catch (error) {
        console.error('Auth error:', error);
    } finally {
        // Initialize router after auth check
        router.init();
        
        // Check if loader exists before hiding
        const loader = document.getElementById('loader');
        if (loader) {
            hideLoader();
        }
    }
}

// Set up auth state change listener
supa.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session) {
        state.user = session.user;
        state.user_id = session.user.id;
        state.access_token = session.access_token;
        api.refreshFavorites();
    } else if (event === 'SIGNED_OUT') {
        state.user = null;
        state.user_id = '';
        state.access_token = '';
        state.favMap = {};
        
        // Redirect to login if on a protected page
        const currentRoute = router.routes[router.currentRoute];
        if (currentRoute && !currentRoute.public) {
            router.navigateTo('/login');
        }
    }
});

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
    // Check session and initialize router
    checkSession();
});