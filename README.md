# The Daily Prophet — Unofficial Wizarding World Fan Project 🪄

> **Unofficial, non-commercial fan project** created for educational and portfolio purposes. Not affiliated with or endorsed by Warner Bros. Entertainment Inc., J.K. Rowling, or Wizarding World Digital.

An interactive full-stack application built with a **Spring Boot** REST backend and a modern web **frontend**. The project features domain-driven data management for magical entities including Hogwarts Houses, Wand configurations, and Patronus charms.

---

## 📁 Repository Structure

This repository is organized as a monorepo dividing backend services and frontend user interface:

```text
.
├── backend/                  # Spring Boot application & data seeding
│   ├── src/                  # Java source code and resources
│   ├── seed-*.mjs            # Data seeding scripts (Houses, Wands, Patronuses)
│   ├── *.json                # Initial dataset definitions
│   ├── pom.xml               # Maven configuration
│   └── mvnw / mvnw.cmd       # Maven wrapper scripts
└── frontend/                 # Web client application
```

---

## 🛠️ Tech Stack

### **Backend**
* **Framework:** Java / Spring Boot
* **Build Tool:** Apache Maven
* **Data Seeding:** Node.js (`.mjs` scripts) & JSON datasets

### **Frontend**
* **Client App:** Modern JavaScript/TypeScript web interface (located in `/frontend`)

---

## 🚀 Getting Started

### **Prerequisites**
* **Java:** JDK 17 or higher
* **Node.js:** v18+ (for running seed scripts and frontend tools)
* **Git:** Version control

---

### **1. Running the Backend Service**

Navigate into the `backend` directory and start the Spring Boot application using the wrapper:

```bash
cd backend
./mvnw spring-boot:run
```

The API server will launch by default on `http://localhost:8080`.

#### **Data Seeding**
To populate initial entity data (Houses, Wands, Patronus Charms), execute the seed scripts from within the `backend` directory:

```bash
cd backend

# Seed Houses data
node seed-houses.mjs

# Seed Wand configurations
node seed-wands.mjs

# Seed Patronus Charms data
node seed-patronusCharms.mjs
```

---

### **2. Setting up the Frontend**

Navigate to the `frontend` directory to install dependencies and run the client dev server:

```bash
cd frontend

# Install dependencies (npm / pnpm / yarn)
npm install

# Start development server
npm run dev
```

---

## ⚡ Data Models & Resources

The backend manages core entities including:

* **Houses:** Gryffindor, Slytherin, Ravenclaw, Hufflepuff characteristics and traits.
* **Wands:** Wood types, core materials, length, and flexibility properties.
* **Patronuses:** Unique animal shapes and spell casting attributes.

---

## 📝 Development Guidelines

* **Commit Messages:** Follow standard conventional commit formats (e.g., `feat:`, `fix:`, `chore:`).
* **Environment Configuration:** Store environment-specific secrets in `.env` files or application properties (ensure credentials are added to `.gitignore`).

---

## ⚖️ Disclaimer & Intellectual Property Notice

This application is an unofficial, non-commercial fan project built strictly for educational and portfolio purposes. It is not affiliated with, endorsed by, sponsored by, or officially connected to Warner Bros. Entertainment Inc., J.K. Rowling, Wizarding World Digital, Pottermore, or any of their subsidiaries or affiliates.

*Harry Potter*, *Wizarding World*, *The Daily Prophet*, Hogwarts Houses (*Gryffindor*, *Hufflepuff*, *Ravenclaw*, *Slytherin*), *Patronus*, and all related characters, names, artwork, and indicia are trademarks of and © Warner Bros. Entertainment Inc. Publishing rights © J.K. Rowling. All third-party trademarks, names, and referenced media belong strictly to their respective owners.

Profile linking accesses only publicly visible profile pages voluntarily supplied and verified by the user; no harrypotter.com login credentials or private account data are collected or stored. Dummy development data uses open-licensed placeholder avatars from DiceBear and stock photography from Unsplash.

If you are a rights holder and have any concerns regarding content or references in this repository, please contact `dasguptasrinjay2004@gmail.com` and it will be addressed promptly.

## 📄 License

The original source code in this repository is open-source under the [MIT License](LICENSE). This license applies strictly to original code written by the project authors and does not grant rights to any third-party trademarks, characters, lore, or external artwork referenced by the project.