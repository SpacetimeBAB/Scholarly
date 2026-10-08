# Scholarly - Next.js Migration

This is the Next.js version of the Scholarly project. The migration has been completed successfully, converting from a vanilla HTML/CSS/JavaScript static site to a modern React-based Next.js application.

## 🚀 Quick Start

### Prerequisites
- Node.js 16.x or higher
- npm or your preferred package manager

### Installation

```bash
cd scholarly
npm install
```

### Development

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to see the site.

### Production Build

```bash
npm run build
npm run start
```

## 📁 Project Structure

```
scholarly/
├── src/
│   ├── app/
│   │   ├── page.tsx           # Home page (/)
│   │   ├── page.module.css    # Home page styles
│   │   ├── dashboard/
│   │   │   ├── page.tsx       # Dashboard page (/dashboard)
│   │   │   └── dashboard.module.css
│   │   ├── about/
│   │   │   ├── page.tsx       # About page (/about)
│   │   │   └── about.module.css
│   │   ├── layout.tsx         # Root layout
│   │   └── globals.css        # Global styles
│   ├── components/
│   │   ├── Navigation.tsx     # Navigation component
│   │   └── Navigation.module.css
├── public/
│   └── images/                # Static assets
├── package.json
├── tsconfig.json
└── next.config.ts
```

## 🎨 Pages

### Home Page (`/`)
- Hero section with animated title and subtitle
- "Made for students, by students" tagline
- Intersection Observer animations for scroll effects
- Call-to-action linking to dashboard

### Dashboard (`/dashboard`)
- Academic paper search powered by OpenAlex API
- Search results with paper metadata (title, authors, venue, year)
- Save papers to a local collection
- Responsive grid layout with sidebar
- Real-time search with debouncing

### About Page (`/about`)
- Founder profile with animations
- Personal introduction
- Professional photo and description

## 🔧 Key Changes from Original

1. **Framework**: Migrated from vanilla JavaScript to React with Next.js
2. **Routing**: Replaced file-based routing with Next.js App Router
3. **Styling**: Maintained original CSS styling with CSS Modules
4. **State Management**: Used React hooks (useState, useRef) for component state
5. **API Integration**: Maintained OpenAlex API integration
6. **Image Optimization**: Used Next.js Image component for optimized images
7. **Navigation**: Replaced `<a>` tags with Next.js `<Link>` component

## 📦 Dependencies

- **Next.js 16.3.3** - React framework
- **React 19** - UI library
- **TypeScript** - Type safety
- **Tailwind CSS** - Utility CSS (configured but not used in favor of CSS Modules)

## 🎯 Features

### Implemented
- ✅ All three pages fully migrated
- ✅ Responsive design maintained
- ✅ OpenAlex API integration working
- ✅ Smooth animations and transitions
- ✅ Type-safe TypeScript implementation
- ✅ Image assets properly organized

### Next Steps (Optional Enhancements)
- Add authentication system for persistent saved papers
- Implement database storage for user data
- Add more search filters and sorting options
- Implement pagination for search results
- Add user profile customization
- Deploy to Vercel or your preferred hosting

## 🚀 Deployment

### Vercel (Recommended)
```bash
npm install -g vercel
vercel
```

### Other Platforms
The app can be deployed to any Node.js-compatible hosting:
- AWS Amplify
- Netlify
- Heroku
- DigitalOcean
- Azure App Service

## 📝 Scripts

- `npm run dev` - Start development server
- `npm run build` - Create production build
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

## 🔐 API Keys

The OpenAlex API key is currently hardcoded in `src/app/dashboard/page.tsx`. For production:

```typescript
// Consider moving to environment variables
const OPENALEX_API_KEY = process.env.NEXT_PUBLIC_OPENALEX_API_KEY;
```

Create a `.env.local` file:
```
NEXT_PUBLIC_OPENALEX_API_KEY=your_key_here
```

## 📧 Contact & Support

For issues or questions about this Next.js migration, refer to:
- [Next.js Documentation](https://nextjs.org/docs)
- [React Documentation](https://react.dev)
- [OpenAlex API Docs](https://docs.openalex.org)

## 📄 License

Same as original project.

---

**Migration Date**: August 30, 2024  
**Next.js Version**: 16.3.3  
**Status**: Production Ready ✨
