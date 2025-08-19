/**
 * NASA Finder - API Service
 */

// API Services
const api = {
    /**
     * NASA Images Search API
     * @param {Object} params - Search parameters
     * @returns {Promise<Array>} - Array of image items
     */
    nasaSearch: async function(params = {}) {
        state.loading = true;
        state.error = "";
        
        try {
            const query = params.query || state.query || "moon";
            const page = params.page || state.page || 1;
            
            const url = `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image&page=${Number(page)}`;
            
            const response = await fetch(url, {
                method: 'GET',
                timeout: 15000
            });
            
            if (!response.ok) {
                throw new Error(`NASA API error: ${response.status}`);
            }
            
            const data = await response.json();
            
            // Set total if available
            if (data?.collection?.metadata?.total_hits) {
                state.total = Number(data.collection.metadata.total_hits);
            }
            
            // Transform response
            const items = Array.isArray(data?.collection?.items) ? data.collection.items : [];
            return items.map((item) => {
                const d = (item && Array.isArray(item.data) && item.data[0]) ? item.data[0] : {};
                const l = (item && Array.isArray(item.links) && item.links[0]) ? item.links[0] : {};
                return {
                    nasa_id: d?.nasa_id || "",
                    title: d?.title || "",
                    description: d?.description || "",
                    date_created: d?.date_created || "",
                    keywords: Array.isArray(d?.keywords) ? d.keywords : [],
                    image_url: typeof l?.href === "string" ? l.href : ""
                };
            });
        } catch (error) {
            // Error handling
            if (error.status === 429) {
                toast.error("NASA: забагато запитів (429). Спробуйте пізніше.");
            } else if (error.status >= 500) {
                toast.error("NASA: помилка сервера " + error.status);
            } else {
                toast.error("Помилка пошуку: " + (error?.message || "невідомо"));
            }
            state.error = String(error?.message || error);
            return [];
        } finally {
            state.loading = false;
        }
    },
    
    /**
     * NASA Asset API - Get HD image
     * @param {string} nasa_id - NASA ID
     * @returns {Promise<Object>} - Image HD URL
     */
    nasaAsset: async function(nasa_id) {
        try {
            if (!nasa_id) return { image_hd: "" };
            
            const url = `https://images-api.nasa.gov/asset/${nasa_id}`;
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`NASA Asset API error: ${response.status}`);
            }
            
            const data = await response.json();
            
            // Transform response
            const arr = Array.isArray(data?.collection?.items) ? data.collection.items : [];
            const img = arr.find(x => typeof x?.href === "string" && /\.(jpg|jpeg|png)(\?|$)/i.test(x.href));
            
            return { image_hd: img?.href || "" };
        } catch (error) {
            console.error("NASA Asset API error:", error);
            return { image_hd: "" };
        }
    },
    
    /**
     * Supabase Favorites - Get all favorites for current user
     * @returns {Promise<Array>} - Array of favorites
     */
    getFavorites: async function() {
        try {
            if (!state.access_token) throw new Error("Немає доступу. Увійдіть знову.");
            
            const response = await fetch(`${env.SUPABASE_URL}/rest/v1/favorites?select=*&order=created_at.desc`, {
                method: 'GET',
                headers: {
                    'apikey': env.SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${state.access_token}`,
                    'Accept': 'application/json'
                }
            });
            
            if (!response.ok) {
                throw new Error(`Supabase error: ${response.status}`);
            }
            
            return await response.json();
        } catch (error) {
            toast.error("Помилка отримання обраних: " + (error?.message || "невідомо"));
            console.error("Get favorites error:", error);
            return [];
        }
    },
    
    /**
     * Supabase Favorites - Save item to favorites
     * @param {Object} item - Item to save
     * @returns {Promise<Object>} - Saved item
     */
    saveFavorite: async function(item) {
        try {
            if (!state.access_token) throw new Error("Немає доступу. Увійдіть знову.");
            if (!item || !item.nasa_id) throw new Error("Недійсний елемент для збереження");
            
            const payload = {
                nasa_id: item.nasa_id,
                title: item.title,
                description: item.description,
                image_url: item.image_url
                // user_id is set by DB trigger from auth.uid()
            };
            
            const response = await fetch(`${env.SUPABASE_URL}/rest/v1/favorites?on_conflict=user_id,nasa_id`, {
                method: 'POST',
                headers: {
                    'apikey': env.SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${state.access_token}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'resolution=merge-duplicates, return=representation'
                },
                body: JSON.stringify(payload)
            });
            
            if (!response.ok) {
                throw new Error(`Supabase error: ${response.status}`);
            }
            
            toast.success("Збережено до обраних");
            return await response.json();
        } catch (error) {
            toast.error("Помилка збереження: " + (error?.message || "невідомо"));
            console.error("Save favorite error:", error);
            throw error;
        }
    },
    
    /**
     * Supabase Favorites - Delete one favorite
     * @param {string} nasa_id - NASA ID to delete
     * @returns {Promise<void>}
     */
    deleteFavorite: async function(nasa_id) {
        try {
            if (!state.access_token) throw new Error("Немає доступу. Увійдіть знову.");
            if (!nasa_id) throw new Error("Недійсний ID для видалення");
            
            const response = await fetch(`${env.SUPABASE_URL}/rest/v1/favorites?nasa_id=eq.${nasa_id}`, {
                method: 'DELETE',
                headers: {
                    'apikey': env.SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${state.access_token}`
                }
            });
            
            if (!response.ok) {
                throw new Error(`Supabase error: ${response.status}`);
            }
            
            toast.success("Видалено");
        } catch (error) {
            toast.error("Помилка видалення: " + (error?.message || "невідомо"));
            console.error("Delete favorite error:", error);
            throw error;
        }
    },
    
    /**
     * Supabase Favorites - Delete all favorites for current user
     * @returns {Promise<void>}
     */
    deleteAllFavorites: async function() {
        try {
            if (!state.access_token) throw new Error("Немає доступу. Увійдіть знову.");
            if (!state.user_id) throw new Error("Недійсний користувач");
            
            const response = await fetch(`${env.SUPABASE_URL}/rest/v1/favorites?user_id=eq.${state.user_id}`, {
                method: 'DELETE',
                headers: {
                    'apikey': env.SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${state.access_token}`
                }
            });
            
            if (!response.ok) {
                throw new Error(`Supabase error: ${response.status}`);
            }
            
            toast.success("Очищено");
        } catch (error) {
            toast.error("Помилка очищення: " + (error?.message || "невідомо"));
            console.error("Delete all favorites error:", error);
            throw error;
        }
    },
    
    /**
     * Export favorites to CSV
     * @param {Array} favorites - Favorites array
     */
    exportCSV: function(favorites) {
        try {
            if (!Array.isArray(favorites) || favorites.length === 0) {
                toast.error("Немає даних для експорту");
                return;
            }
            
            // Headers
            const headers = ["title", "description", "image_url", "nasa_id", "created_at"];
            
            // Create CSV content
            let csvContent = headers.join(",") + "\n";
            
            favorites.forEach(item => {
                const row = headers.map(header => {
                    // Escape and format cell content
                    const cell = String(item[header] || "");
                    return `"${cell.replace(/"/g, '""')}"`;
                });
                
                csvContent += row.join(",") + "\n";
            });
            
            // Create and download file
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement("a");
            const url = URL.createObjectURL(blob);
            
            link.setAttribute("href", url);
            link.setAttribute("download", "favorites.csv");
            link.style.visibility = 'hidden';
            
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            toast.success("CSV файл завантажено");
        } catch (error) {
            toast.error("Помилка експорту: " + (error?.message || "невідомо"));
            console.error("Export CSV error:", error);
        }
    }
};