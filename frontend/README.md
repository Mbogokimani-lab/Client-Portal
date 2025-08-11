# Client Portal Frontend

## API Configuration

This frontend is configured to work with the production backend API at `https://clientportalproduction.up.railway.app`.

### Switching Between Development and Production

#### For Production (Current Setup)
The frontend is currently configured to use the production backend. The Vite proxy in `vite.config.js` forwards all `/api` requests to:
```
https://clientportalproduction.up.railway.app
```

#### For Local Development
If you want to switch back to local development:

1. **Update `vite.config.js`:**
   ```javascript
   proxy: {
     '/api': {
       target: 'http://localhost:5000', // Change this line
       changeOrigin: true,
     },
   }
   ```

2. **Update `src/config/api.js`:**
   ```javascript
   const config = {
     // Comment out production URL
     // API_BASE_URL: 'https://clientportalproduction.up.railway.app',
     
     // Uncomment development URL
     API_BASE_URL: 'http://localhost:5000',
     // ... rest of config
   };
   ```

### Environment Variables

The frontend uses relative URLs (`/api/...`) for all API calls, which work with the proxy configuration. This means:

- ✅ **No hardcoded URLs** in components
- ✅ **Easy switching** between environments
- ✅ **Consistent API structure** across the app

### Available Scripts

```bash
# Install dependencies
npm install

# Start development server (with proxy to production backend)
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

### API Endpoints

All API endpoints are centralized in `src/config/api.js` and include:

- **Authentication**: Login, Register, Password Reset, etc.
- **Users**: CRUD operations for users and clients
- **Projects**: Project management
- **Invoices**: Invoice creation and management
- **Files**: File upload and management
- **Dashboard**: Analytics and statistics

### Notes

- The frontend automatically handles authentication tokens
- All API calls include proper error handling
- The proxy configuration ensures CORS is handled properly
- No additional environment setup is required for production use
