# Scholarly Next.js Migration Guide

## Overview

The Scholarly project has been successfully migrated from a vanilla HTML/CSS/JavaScript website to a modern Next.js (React) application. This guide documents the changes made and how to work with the new codebase.

## What Changed

### 1. Project Structure

**Before (Static Site):**
```
Scholarly_old/
├── index.html
├── dashboard.html
├── jere.html
├── script.js
├── dashboard.js
├── jere.js
├── main.css
├── dashboardian.css
├── jere.css
└── images/
```

**After (Next.js):**
```
scholarly/
├── src/
│   ├── app/
│   │   ├── page.tsx              # / route
│   │   ├── dashboard/page.tsx    # /dashboard route
│   │   ├── about/page.tsx        # /about route
│   │   └── layout.tsx
│   └── components/
│       └── Navigation.tsx        # Shared component
├── public/images/
└── package.json
```

### 2. Routing

| Old File | New Route |
|----------|-----------|
| index.html | / |
| dashboard.html | /dashboard |
| jere.html | /about |

The App Router automatically creates routes from the file structure.

### 3. Component Architecture

#### Navigation Component
- Created a reusable `Navigation.tsx` component used across all pages
- Handles conditional rendering based on current route using `usePathname()`
- Uses Next.js `Link` component for navigation (faster than regular `<a>` tags)

#### Home Page (`src/app/page.tsx`)
- Converted from HTML/CSS to React component
- Maintains all animations using CSS classes and JavaScript refs
- Uses Intersection Observer for scroll-triggered animations
- Original CSS styling preserved in `page.module.css`

#### Dashboard Page (`src/app/dashboard/page.tsx`)
- Complex component with state management using React hooks
- Original vanilla JavaScript logic converted to React patterns
- OpenAlex API integration maintained
- Real-time search with debounce functionality
- Saved papers state managed with `useState`
- Ref-based form input handling

#### About Page (`src/app/about/page.tsx`)
- Simple component with animation effects on mount
- All original animations preserved
- Uses `useEffect` and `useRef` for animation triggers

### 4. Styling Approach

**CSS Modules Used:**
- `Navigation.module.css`
- `page.module.css` (home)
- `dashboard.module.css`
- `about.module.css`
- `globals.css` (global reset and base styles)

**Why CSS Modules?**
- Maintains original styling exactly
- Scoped CSS prevents naming conflicts
- Better organization than a single CSS file
- Easy to modify per-component styling

### 5. State Management

Changed from DOM manipulation to React state:

```javascript
// Before: Vanilla JS
document.querySelector('.hero-title').classList.add('visible');

// After: React with CSS Modules
<h1 className={styles.heroTitle} {...}></h1>
// CSS class applied via JavaScript when needed
```

Key conversions:
- `useState()` for component state (search query, results, saved papers)
- `useRef()` for DOM references and mutable values
- `useCallback()` for optimized event handlers

### 6. API Integration

OpenAlex API integration maintained with minimal changes:

```typescript
// Configuration
const OPENALEX_SEARCH_URL = 'https://api.openalex.org/works';
const OPENALEX_API_KEY = 'vM2YhO48RAxHeUxTw3AJru';

// Used in fetchOpenAlexResults() function
// TODO: Move to environment variables in production
```

### 7. Image Handling

- Images moved to `public/images/` directory
- Using Next.js `<Image>` component for optimization
- Images are automatically optimized for web
- Static assets (favicon, manifest) configured in metadata

## Migration Patterns

### Pattern 1: Event Listeners → React Handlers

```javascript
// Before
document.querySelector('.login-btn').addEventListener('click', () => {
  // Handle click
});

// After
<Link href="/dashboard" className={styles.loginBtn}>
  Login
</Link>
```

### Pattern 2: DOM Queries → useRef

```javascript
// Before
const input = document.getElementById('searchy');
input.value = query;

// After
const searchInputRef = useRef<HTMLInputElement>(null);
<input ref={searchInputRef} value={searchQuery} onChange={handleSearch} />
```

### Pattern 3: setTimeout/Debounce → useRef + useCallback

```javascript
// Before
let debounceTimer = null;
debounceTimer = setTimeout(() => {
  fetchOpenAlexResults(query);
}, DEBOUNCE_DELAY);

// After
const debounceTimer = useRef<NodeJS.Timeout | null>(null);
const handleSearchInput = useCallback((e) => {
  if (debounceTimer.current) clearTimeout(debounceTimer.current);
  debounceTimer.current = setTimeout(() => {
    fetchOpenAlexResults(query);
  }, DEBOUNCE_DELAY);
}, []);
```

### Pattern 4: Intersection Observer → useEffect + useState

Original animations preserved using CSS classes:

```typescript
useEffect(() => {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add(styles.visible);
      }
    });
  });
  
  if (heroElement) {
    observer.observe(heroElement);
  }
  
  return () => observer.disconnect();
}, []);
```

## Testing the Migration

### 1. Development Server
```bash
npm run dev
```
Visit all three pages:
- http://localhost:3000/ (Home)
- http://localhost:3000/dashboard (Dashboard)
- http://localhost:3000/about (About)

### 2. Test Animations
- Scroll on home page to see hero animations
- Check profile animation on about page
- Verify intersection observer effects

### 3. Test Dashboard Search
- Click "Search" button to open search overlay
- Type a query (e.g., "machine learning")
- Verify results load from OpenAlex API
- Test "Save" button functionality
- Check saved papers list updates

### 4. Production Build
```bash
npm run build
npm run start
```

## Key Dependencies

- **next**: 16.3.3
- **react**: 19.0.0
- **typescript**: Latest
- **tailwindcss**: Configured (optional to use)

## Environment Variables (Optional)

For production, move the API key to environment variables:

Create `.env.local`:
```
NEXT_PUBLIC_OPENALEX_API_KEY=your_key_here
```

Then update `src/app/dashboard/page.tsx`:
```typescript
const OPENALEX_API_KEY = process.env.NEXT_PUBLIC_OPENALEX_API_KEY || '';
```

## Performance Improvements

The Next.js migration provides several automatic improvements:

1. **Code Splitting**: Each page's JavaScript is split automatically
2. **Image Optimization**: Images served in modern formats (WebP)
3. **Route Prefetching**: Next.js prefetches linked pages
4. **Server-Side Rendering**: Can add SSR/SSG for faster initial load
5. **API Routes**: Can create backend routes under `src/app/api/`

## Future Enhancements

### Suggested Improvements

1. **Add Database**
   ```typescript
   // Store saved papers permanently
   // Use Prisma + PostgreSQL or similar
   ```

2. **Authentication**
   ```typescript
   // Add NextAuth.js for user authentication
   // Persist user data and saved papers
   ```

3. **API Routes**
   ```typescript
   // Create API endpoints in src/app/api/
   // Proxy OpenAlex requests to avoid exposing API key
   ```

4. **Deployment**
   ```bash
   # Deploy to Vercel (one-click from Git)
   # Or to any Node.js hosting
   ```

5. **Error Boundaries**
   ```typescript
   // Add error.tsx and not-found.tsx for better error handling
   ```

## Common Issues & Solutions

### Issue: Image not showing
**Solution**: Ensure images are in `public/images/` and use absolute paths

### Issue: Styles not applying
**Solution**: Check CSS Module imports - they're case-sensitive

### Issue: Search API timeout
**Solution**: Add timeout handling in fetchOpenAlexResults()

### Issue: Animations not triggering
**Solution**: Verify CSS class names match between TypeScript and CSS files

## Rollback

The original project is preserved in `Scholarly_old/` directory if needed.

## Support & Resources

- [Next.js Docs](https://nextjs.org/docs)
- [React Hooks Guide](https://react.dev/reference/react)
- [CSS Modules](https://nextjs.org/docs/app/building-your-application/styling/css-modules)
- [Next.js Deployment](https://nextjs.org/docs/app/building-your-application/deploying)

---

**Date**: August 30, 2024
**Status**: Complete & Tested
