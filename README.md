# Cleaning Plan Management System

## Overview

A full-stack cleaning operations and verification platform built with TypeScript, Node.js, Express, PostgreSQL, and React. Administrators and supervisors can manage rooms, recurring cleaning schedules, and QR codes, while staff perform room scans and track real-time completion, overdue tasks, and audit logs.

---

## Project Architecture Diagram

<img width="1152" height="864" alt="cleaning-plan_Diagram" src="https://github.com/user-attachments/assets/348ec3a1-5a5a-49a7-bd50-b1580146b947" />


*(احفظ الصورة المرفقة باسم `architecture.png` في مجلد المشروع وحدث المسار حسب مكانها).*

---

## Technical Challenges & Solutions

### 1. Schedule Accuracy & Overdue Tracking
Ensuring accurate recurring schedule calculations and reliable overdue detection across rooms and shifts:
* Separated recurring schedule and time calculation logic into dedicated modules (`schedule.logic.ts` and `time.ts`).
* Computed due and overdue states consistently so supervisors can immediately identify missed or delayed cleanings.
* Supported live feed and proof-trail views (`Scans`, `Overdue`, `Audit`) for real-time operational visibility.

### 2. Scan Integrity, Authorization & Auditability
Preventing unauthorized actions, duplicate/invalid scan handling, and untracked operational changes:
* Enforced authentication and role-based authorization middleware (`authentication.ts`, `authorization.ts`) alongside request validation (`validation.ts`).
* Recorded key actions in a dedicated `Audit` trail so every state change and administrative action remains traceable.
* Standardized error handling (`errorHandler.ts`, `errors.ts`) to return consistent and safe API responses.

### 3. QR Code Generation, Exports & Real-Time UI State
Supporting physical room check-ins, report exports, and responsive dashboard filtering without UI lag:
* Built QR code generation (`qr.ts`) and print utilities (`printQr.ts`) for room-level verification.
* Added export helpers (`exporters.ts`, `download.ts`) for reporting and operational records.
* Used debounced search (`useDebounce`), fetch hooks (`useFetch`), and context providers (`AuthContext`, `ThemeContext`) on the frontend for smooth UX.

---

## Key Features

* **Authentication & Authorization:** User sign-in, session/token storage, role checks, and protected/auth routes.
* **Rooms & QR Management:** Create and manage rooms, generate QR codes, and print room QR labels.
* **Schedules Management:** Configure cleaning schedules per room and track upcoming and overdue tasks.
* **Scans & Proof Trail:** Record room scans and review activity across `Scans`, `Overdue`, and `Audit` tabs.
* **Dashboard & Live Feed:** Monitor operational metrics and live activity updates.
* **Reports & Exporters:** Export data and download generated reports.
* **Theme & UX:** Light/dark theme toggle, loading skeletons/spinners, modals, pagination, and toast/error states.

---

## Frontend Implementation

* Built the SPA using React, TypeScript, and Vite.
* Structured routes and access control with `ProtectedRoute`, `ProtectedAuthRoute`, `AuthLayout`, and `MainLayout`.
* Managed auth and theme state with `AuthContext` and `ThemeContext`.
* Created reusable UI components (`Button`, `Modal`, `ConfirmDialog`, `Pagination`, `Sidebar`, `StatCard`, `StatusBadge`, `ThemeToggle`, etc.).
* Organized feature pages across `dashboard`, `rooms`, `proof-trail`, and `auth`.
* Isolated API calls, real-time updates, and token storage inside `services/` (`api.service.ts`, `realtime.service.ts`, `token.storage.ts`).

---

## Backend Implementation

* Built RESTful APIs using Node.js, Express, and TypeScript.
* Organized features into modular units (`auth`, `users`, `rooms`, `schedules`, `scans`, `reports`, `audit`) with routers, controllers, services, and validation.
* Added `authentication`, `authorization`, and `validation` middleware plus centralized error handling.
* Managed PostgreSQL connections, SQL migrations (`001_init.sql`), models, and seeding (`seed.ts`).
* Implemented dedicated utilities for QR generation, time/schedule logic, storage, schema validation, and data exporters.

---

## Database Design

PostgreSQL schema & models:
* **Users & Profiles:** User accounts, roles/permissions, and profile details.
* **Rooms:** Room records, identifiers, and QR code metadata.
* **Schedules:** Cleaning schedule rules, intervals/frequencies, and due timestamps linked to rooms.
* **Scans:** Scan records capturing room, schedule, user/performer, timestamp, and completion status.
* **Audits:** Audit log entries tracking actors, actions, targets, and timestamps.

---

## Technologies Used

* **Frontend:** React, TypeScript, Vite, Tailwind CSS, PostCSS, Context API, Custom Hooks.
* **Backend:** Node.js, Express, TypeScript, PostgreSQL (SQL Migrations, Models, Seed).
* **Utilities & Tooling:** QR Code Utilities, Exporters, Schema Validation, Git.
