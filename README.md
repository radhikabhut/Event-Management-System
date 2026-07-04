# 🗓️ Event Registration System (EMS)

A premium, scalable, full-stack MERN application for browsing, registering, and managing events. Built with a decoupled architecture utilizing React + Vite + Tailwind CSS on the frontend and Node.js + Express + MongoDB on the backend.

---

## 📖 Table of Contents
1. [Project Overview](#-project-overview)
2. [Key Features](#-key-features)
3. [Folder Structure](#-folder-structure)
4. [Database Schema](#-database-schema)
5. [API Documentation](#-api-documentation)
6. [Installation & Setup](#-installation--setup)
7. [Running the Project](#-running-the-project)
8. [Environment Variables](#-environment-variables)
9. [Future Improvements](#-future-improvements)
10. [License](#-license)

---

## 🔍 Project Overview

The Event Registration System (EMS) is designed to provide a seamless registration experience for event attendees and robust analytical dashboards for event organizers. 

The system leverages **JWT-based cookie-rotation session validation** for stateless security, **MongoDB Aggregation pipelines** to resolve complex cross-collection statistics in single database transactions, and a clean **service-controller separation** on both frontend and backend to facilitate maintenance and scaling.

---

## ⚡ Key Features

### Attendees (Users)
- **User Authentication:** Sign up, sign in, sign out, and auto-restore session on page refresh via an HTTP-only token rotation mechanism.
- **Browse Events:** Search events by keyword, sort by nearest date, and filter upcoming events.
- **Seat Reservations:** Reserve a seat at an event with real-time seat availability tracking.
- **Seat Safety:** Automatic cancellation and seat release functionality.
- **My Registrations Page:** Filter and view personal event logs under "Confirmed" and "Cancelled" tabs.

### Organisers (Admins)
- **Admin Dashboard:** High-level metrics showing total events, active events, and recent registration activity.
- **Event CRUD:** Create, read, update, and delete events.
- **Attendee Tracking:** View lists of registered participants, request notes, and check-in counts.
- **Live Utilisation Aggregation:** Interactive stats displaying capacity usage and registration rates.

---

## 📂 Folder Structure

```
EMS/
├── backend/                     # Node.js + Express API Backend
│   ├── src/
│   │   ├── config/              # MongoDB connection and environment validation
│   │   ├── controllers/         # HTTP request handlers orchestrating models & services
│   │   ├── middleware/          # Security headers, auth guards, and error middleware
│   │   ├── models/              # Mongoose schemas (User, Event, Registration)
│   │   ├── routes/              # Express endpoint groupings
│   │   ├── services/            # JWT token signing and verification logic
│   │   ├── utils/               # catchAsync wrappers and standard response templates
│   │   └── validators/          # Joi payload validation schemas
│   ├── Dockerfile
│   └── package.json
│
├── frontend/                    # React + Vite Client
│   ├── src/
│   │   ├── assets/              # Static files (images, icons)
│   │   ├── components/          # Reusable UI elements, modals, and route guards
│   │   ├── context/             # Global AuthContext provider and useAuth hook
│   │   ├── layouts/             # Page structural wrappers (Main, Auth layouts)
│   │   ├── pages/               # Routing endpoints (Home, Events, Detail, Dashboard)
│   │   ├── services/            # Axios API instances with refresh token interceptors
│   │   └── utils/               # String, date, and coordinate formatters
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
│
├── docker-compose.yml           # Local orchestration file
└── README.md                    # Central documentation
```

---

## 🗄️ Database Schema

```
                      ┌───────────────────────┐
                      │         User          │
                      ├───────────────────────┤
                      │ _id: ObjectId         │
                      │ name: String          │
                      │ email: String (UQ)    │
                      │ password: String      │
                      │ role: Enum (User/Adm) │
                      │ isActive: Boolean     │
                      └───────────────────────┘
                                  │
                                  │ 1:Many
                                  ▼
                      ┌───────────────────────┐
                      │         Event         │
                      ├───────────────────────┤
                      │ _id: ObjectId         │
                      │ title: String         │
                      │ description: String   │
                      │ location: String      │
                      │ date: Date            │
                      │ capacity: Number      │
                      │ image: String         │
                      │ createdBy: Ref User   │
                      └───────────────────────┘
                                  │
                                  │ 1:Many
                                  ▼
                      ┌───────────────────────┐
                      │     Registration      │
                      ├───────────────────────┤
                      │ _id: ObjectId         │
                      │ user: Ref User        │
                      │ event: Ref Event      │
                      │ status: Enum          │
                      │ registeredAt: Date    │
                      └───────────────────────┘
                       Unique Compound Index:
                        { user: 1, event: 1 }
```

### Model Structure Details

#### 1. `User` Schema
- **`name`** (String, required): Display name of the user.
- **`email`** (String, required, unique, lowercase): Primary email used as username.
- **`password`** (String, required, select: false): Bcrypt password hash.
- **`role`** (String, enum: `['user', 'admin']`): Defaults to `user` to prevent unauthorized admin access.
- **`passwordChangedAt`** (Date): Logs password updates to invalidate older issued JWTs.

#### 2. `Event` Schema
- **`title`** (String, required): Event title.
- **`description`** (String, required): Main description text.
- **`location`** (String, required): Venue details or conference URL.
- **`date`** (Date, required): Date and time of the event (must be in the future).
- **`capacity`** (Number, required, min: 1): Maximum attendee limit.
- **`createdBy`** (ObjectId, ref: `User`): Links the event to the admin who created it.

#### 3. `Registration` Schema
- **`user`** (ObjectId, ref: `User`, required): The attending user.
- **`event`** (ObjectId, ref: `Event`, required): The target event.
- **`status`** (String, enum: `['confirmed', 'cancelled', 'waitlisted']`): Booking state.
- **`notes`** (String): Special attendee requests.
- **`registeredAt`** (Date, defaults to now): Dynamic date of booking.

---

## 📡 API Documentation

### 🔓 Public Auth Endpoints

#### Register User
- **Method & Route:** `POST /api/auth/register`
- **Body:** `{ name, email, password }`
- **Success Response (201 Created):**
  ```json
  {
    "success": true,
    "message": "Account created successfully.",
    "data": {
      "user": { "_id": "...", "name": "John", "email": "john@example.com", "role": "user" },
      "accessToken": "ey..."
    }
  }
  ```

#### User Login
- **Method & Route:** `POST /api/auth/login`
- **Body:** `{ email, password }`
- **Success Response (200 OK):**
  - *Cookies:* Sets `refreshToken` as an `httpOnly`, secure cookie.
  - *Body:*
    ```json
    {
      "success": true,
      "message": "Login successful.",
      "data": {
        "user": { "_id": "...", "name": "John", "role": "user" },
        "accessToken": "ey..."
      }
    }
    ```

#### Refresh Token
- **Method & Route:** `POST /api/auth/refresh`
- **Cookies:** Requires valid `refreshToken` cookie.
- **Success Response (200 OK):** Refreshed access token + user details.

---

### 🎪 Public Event Endpoints

#### List Events
- **Method & Route:** `GET /api/events`
- **Query Params:** `?search=tech&upcoming=true&page=1&limit=9`
- **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": [ { "_id": "...", "title": "Tech Summit", "registrationCount": 42 } ],
    "meta": { "total": 1, "page": 1, "totalPages": 1, "hasNext": false, "hasPrev": false }
  }
  ```

#### Fetch Event Details
- **Method & Route:** `GET /api/events/:id`
- **Success Response (200 OK):** Returns single event object with hosting organization details.

---

### 🎟️ Attendee Endpoints (Requires Active JWT Auth)

#### Register for Event
- **Method & Route:** `POST /api/registrations/:eventId`
- **Success Response (201 Created):**
  ```json
  {
    "success": true,
    "message": "Successfully registered for the event.",
    "data": {
      "registration": { "_id": "...", "status": "confirmed" },
      "seatsRemaining": 57
    }
  }
  ```

#### Cancel Registration
- **Method & Route:** `DELETE /api/registrations/:eventId/cancel`
- **Success Response (200 OK):** Updates registration status to `cancelled`, freeing up a seat.

---

### ⚙️ Admin Endpoints (Requires Admin Role Guard)

#### Create Event
- **Method & Route:** `POST /api/events`
- **Body:** `{ title, description, location, date, capacity, image? }`
- **Success Response (201 Created):** Returns the created event.

#### Update Event
- **Method & Route:** `PUT /api/events/:id`
- **Body:** `{ title?, description?, location?, date?, capacity? }`
- **Success Response (200 OK):** Returns the updated event.

#### Delete Event
- **Method & Route:** `DELETE /api/events/:id`
- **Success Response (200 OK):** Deletes the event and runs a cascading delete of all associated registrations.

#### Fetch Admin Statistics
- **Method & Route:** `GET /api/admin/stats`
- **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "events": { "total": 8, "published": 6, "draft": 2 },
      "mostPopularEvent": { "title": "AI Hackathon", "confirmedCount": 120 },
      "recentRegistrations": [...]
    }
  }
  ```

---

## 🛠️ Installation & Setup

### Prerequisites
- Node.js (v18+)
- MongoDB Community Server (Running locally or a cloud database instance)

### Project Setup
1. Clone this project repository.
2. Setup Backend configurations:
   ```bash
   cd backend
   cp .env.example .env
   # Open .env and add your MONGO_URI and secure JWT secret keys
   npm install
   ```
3. Setup Frontend configurations:
   ```bash
   cd ../frontend
   cp .env.example .env
   npm install
   ```

---

## 🚀 Running the Project

### Running Locally

#### Start Backend server:
```bash
cd backend
npm run dev
# The API will boot on http://localhost:5000
```

#### Start Frontend client:
```bash
cd frontend
npm run dev
# The client will run on http://localhost:5173
```

---

### Running via Docker Compose (Single Command)

From the project root directory, run:
```bash
docker compose up -d
```
This command builds and connects:
- MongoDB database container running on port `27017`
- Express API server running on port `5000`
- React Frontend + Nginx server running on port `80`

---

## 🔑 Environment Variables

### Backend `.env` Schema:
```ini
PORT=5000
NODE_ENV=production
MONGO_URI=mongodb://localhost:27017/event-registration-system
JWT_SECRET=your_custom_jwt_secret_key
JWT_REFRESH_SECRET=your_custom_refresh_jwt_secret_key
CLIENT_URL=http://localhost:5173
```

### Frontend `.env` Schema:
```ini
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 🔮 Future Improvements

1. **Waitlist Queue System:** Implement automated waitlist notifications where cancelling users automatically transfer reservations to waitlisted attendees.
2. **CSV Attendance Reports:** Add controls to export lists of event participants to Excel/CSV.
3. **Interactive Maps:** Embed GeoJSON maps inside locations to show exact pins on venue maps.
4. **OAuth Support:** Add social login integrations (e.g. Google, GitHub login support).

---

## 📄 License

Distributed under the MIT License. See [LICENSE](LICENSE) for details.
