# 💰 FinTrack — Personal Finance Tracker

Full-stack personal finance tracker built with **HTML/CSS/JS** (frontend), **Node.js + Express + Sequelize** (backend), and **MySQL** (database).

---

## 📁 Folder Structure

```
finance-tracker/
├── database/
│   └── schema.sql
├── backend/
│   ├── server.js
│   ├── package.json
│   ├── .env
│   ├── .env.example
│   ├── config/database.js
│   ├── models/
│   │   ├── index.js
│   │   ├── User.js / Category.js / Transaction.js / Budget.js
│   ├── middleware/auth.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── transactionController.js
│   │   ├── budgetController.js
│   │   └── categoryController.js
│   └── routes/
│       ├── auth.js / transactions.js / budgets.js / categories.js
└── frontend/
    ├── css/style.css
    ├── js/api.js / utils.js / dashboard.js
    └── pages/login.html / signup.html / dashboard.html
```

---

## ⚙️ Prerequisites

| Tool    | Version |
|---------|---------|
| Node.js | 18+     |
| npm     | 9+      |
| MySQL   | 8.0+    |

---

## 🚀 Setup

### Step 1 — MySQL
```bash
mysql -u root -p
source /path/to/finance-tracker/database/schema.sql;
```

### Step 2 — Configure .env
Edit `backend/.env`:
```
DB_PASSWORD=your_mysql_password
JWT_SECRET=your_long_random_secret
CORS_ORIGIN=http://localhost:5500,http://127.0.0.1:5500
```

### Step 3 — Run Backend
```bash
cd backend
npm install
npm start          # or: npm run dev
```
Expected output:
```
✅ MySQL connected
✅ Models synced
✅ Default categories seeded
🚀 FinTrack API running at http://localhost:8080
```

### Step 4 — Serve Frontend
```bash
cd frontend
python3 -m http.server 5500
# open http://localhost:5500/pages/login.html
```
Or use VS Code Live Server on `pages/login.html`.

---

## 🔌 API Reference

**Auth** (no token required)
- `POST /api/auth/signup` — `{name, email, password}`
- `POST /api/auth/login`  — `{email, password}`

**Transactions** (Bearer token required)
- `GET    /api/transactions` — `?year=&month=&search=`
- `POST   /api/transactions`
- `PUT    /api/transactions/:id`
- `DELETE /api/transactions/:id`
- `GET    /api/transactions/summary`
- `GET    /api/transactions/breakdown` — `?year=&month=&type=`
- `GET    /api/transactions/trends`    — `?year=&type=`
- `GET    /api/transactions/export`    — CSV download

**Budgets** (Bearer token required)
- `GET    /api/budgets`    — `?month=&year=`
- `POST   /api/budgets`
- `DELETE /api/budgets/:id`

**Categories** (Bearer token required)
- `GET /api/categories` — `?type=INCOME|EXPENSE`

---

## ✨ Features
- JWT auth (signup/login/logout)
- Income & expense tracking with categories
- Pie chart — expense breakdown by category
- Bar chart — monthly income vs expense
- Line chart — yearly trend
- Budget alerts (80% warning, 100% over-budget)
- Search & filter transactions
- CSV export
- Dark/Light mode toggle
