# Evo Tech Client Portal

A full-stack client portal application built with modern web technologies for managing clients, projects, invoices, and file uploads.

## 🚀 Tech Stack

### Frontend
- **Vite** - Fast build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **React** - UI library with hooks
- **React Router** - Client-side routing
- **Axios** - HTTP client for API calls

### Backend
- **Node.js** - JavaScript runtime
- **Express.js** - Web application framework
- **MongoDB** - NoSQL database
- **Mongoose** - MongoDB object modeling
- **JWT** - JSON Web Token authentication

### Services
- **Brevo** - Transactional email
- **Cloudinary** - Cloud storage for files
- **Multer** - File upload middleware

## 📁 Project Structure

```
client-portal/
├── frontend/          # Vite + React frontend
├── backend/           # Node.js + Express backend
├── README.md          # This file
└── package.json       # Root package.json for scripts
```

## 🛠️ Setup Instructions

### Prerequisites
- Node.js (v18 or higher)
- MongoDB (local or Atlas)
- npm or yarn

### Environment Variables

Create `.env` files in both frontend and backend directories:

#### Backend (.env)
```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
BREVO_API_KEY=your_brevo_api_key
SENDER_EMAIL=your_verified_sender_email
BREVO_SENDER_NAME=Evo Tech
FRONTEND_URL=http://localhost:3000
CORS_ORIGINS=http://localhost:3000
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

#### Frontend (.env)
```env
VITE_API_BASE_URL=http://localhost:5000
```

### Installation & Running

1. **Clone and install dependencies:**
```bash
git clone <repository-url>
cd client-portal
npm install
cd frontend && npm install
cd ../backend && npm install
```

2. **Start the backend:**
```bash
cd backend
npm run dev
```

3. **Start the frontend:**
```bash
cd frontend
npm run dev
```

4. **Access the application:**
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000

## 🔐 Default Admin Account

After first run, create an admin user:
- Email: admin@evotech.com
- Password: admin123
- Role: admin

## 📱 Features

### Client Features
- Dashboard with project progress
- Project timeline and milestones
- File upload and management
- Invoice viewing and download
- Profile management

### Admin Features
- Client management
- Project creation and tracking
- Invoice generation and management
- File management
- Activity monitoring

### General Features
- JWT-based authentication
- Role-based access control
- Responsive design
- Dark mode toggle
- Real-time notifications

## 🚀 Deployment

### Deployment
- Deploy the backend to Render using the repository's `render.yaml`.
- Deploy `frontend/` to Vercel and set `VITE_API_BASE_URL` to the Render service URL.
- Configure MongoDB, Brevo, `FRONTEND_URL`, and `CORS_ORIGINS` in Render.
- See [DEPLOYMENT.md](./DEPLOYMENT.md) for deployment steps.

## 📝 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile

### Projects
- `GET /api/projects` - Get all projects (admin) or user projects (client)
- `POST /api/projects` - Create project (admin only)
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project (admin only)

### Invoices
- `GET /api/invoices` - Get invoices
- `POST /api/invoices` - Create invoice (admin only)
- `PUT /api/invoices/:id` - Update invoice
- `GET /api/invoices/:id/download` - Download invoice PDF

### Files
- `POST /api/files/upload` - Upload file to Cloudinary
- `GET /api/files` - Get files
- `DELETE /api/files/:id` - Delete file

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## 📄 License

This project is licensed under the MIT License.
