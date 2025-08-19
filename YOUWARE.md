# NASA Finder - Youware Documentation

## Project Overview

NASA Finder is a single-page application (SPA) built with vanilla JavaScript, HTML, and CSS that allows users to search and save NASA images. The application integrates with NASA Images API for image search and Supabase for authentication and database functionality.

## Project Structure

- **Front-end**: Vanilla JavaScript SPA
- **Authentication**: Supabase Auth
- **Database**: Supabase PostgreSQL with RLS (Row-Level Security)
- **External API**: NASA Images API

## Core Features

- User authentication (login/register)
- NASA image search functionality
- Favorites management (save, delete, export)
- SPA navigation with route protection

## Directory Structure

```
/
├── index.html         # Main entry point
├── css/
│   └── main.css       # Styles for the application
├── js/
│   ├── app.js         # Application initialization
│   ├── api.js         # API services for NASA and Supabase
│   ├── config.js      # Configuration and global state
│   └── router.js      # SPA router and page controllers
└── img/               # Static images
```

## Environment Setup

To use this application, you need to configure Supabase credentials in `js/config.js`:

```javascript
const env = {
    SUPABASE_URL: 'https://your-project.supabase.co', 
    SUPABASE_ANON_KEY: 'your-supabase-anon-key',
};
```

## Supabase Database Setup

The application requires a Supabase project with the following schema. Execute this SQL in your Supabase SQL editor:

### Complete Database Schema

```sql
-- Таблиця favorites, прив'язана до користувача
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nasa_id text not null,
  title text,
  description text,
  image_url text,
  created_at timestamp with time zone default now(),
  unique(user_id, nasa_id)
);

-- Performance indexes
create index if not exists favorites_user_id_idx on public.favorites (user_id);
create index if not exists favorites_created_at_idx on public.favorites (created_at desc);

-- Enable Row Level Security
alter table public.favorites enable row level security;

-- RLS Policies for data isolation
create policy "select own favorites"
  on public.favorites for select
  using (auth.uid() = user_id);

create policy "insert own favorites"
  on public.favorites for insert
  with check (auth.uid() = user_id);

create policy "delete own favorites"
  on public.favorites for delete
  using (auth.uid() = user_id);

-- Automatic user_id assignment trigger
create or replace function public.set_favorite_user_id()
returns trigger as $$
begin
  new.user_id := auth.uid();
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_set_favorite_user_id on public.favorites;
create trigger trg_set_favorite_user_id
before insert on public.favorites
for each row
execute function public.set_favorite_user_id();
```

### Database Features

- **Automatic user_id assignment**: Trigger automatically sets user_id from JWT token
- **RLS Security**: Complete data isolation between users
- **Performance optimized**: Indexes on user_id and created_at for fast queries
- **Cascade deletion**: User data is automatically cleaned up when user is deleted
- **Unique constraints**: Prevents duplicate favorites per user

## Application Flow

1. User authenticates via Login or Register
2. Home page displays NASA image search interface
3. Users can search images, view details, and save to favorites
4. MyFavorite page shows saved images with export and delete options

## External Dependencies

- **Supabase JS Client**: Authentication and database operations
- **NASA Images API**: Image search functionality
- **Toastify**: Toast notifications
- **Font Awesome**: Icons

## Branding & UI

The application uses a modern blue/white color scheme with:
- NASA Blue (#0B3D91) as primary color
- NASA Red (#FC3D21) as accent color
- Responsive design for desktop and mobile
- Rounded corners and subtle shadows

## Future Development Recommendations

1. **Performance Optimization**: Implement pagination caching
2. **Enhanced Search**: Add filters for NASA image search (date ranges, categories)
3. **User Profiles**: Add profile customization options
4. **Offline Support**: Implement service workers for offline functionality
5. **Image Galleries**: Create curated collections of images