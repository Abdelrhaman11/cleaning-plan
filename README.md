# Cleaning Plan Management System

## Overview

A full-stack cleaning operations and verification platform built with TypeScript, Node.js, Fastify/Express, PostgreSQL (Supabase), React (Vite), and Expo React Native. Administrators and supervisors can manage rooms, recurring cleaning schedules, and QR codes, while staff perform room scans—including offline queuing—and track real-time completion, overdue tasks, and audit logs.


## Project Architecture Diagram

<img width="1152" height="864" alt="cleaning-plan_Diagram" src="https://github.com/user-attachments/assets/348ec3a1-5a5a-49a7-bd50-b1580146b947" />


*(احفظ الصورة المرفقة باسم `architecture.png` في مجلد المشروع وحدث المسار حسب مكانها).*

---

## Technical Challenges & Solutions

### 1. Schedule Accuracy & Overdue Tracking
Ensuring accurate recurring schedule calculations and reliable overdue detection across rooms and shifts:
* Separated recurring schedule and time calculation logic into dedicated modules.
* Computed due and overdue states consistently so supervisors can immediately identify missed or delayed cleanings.
* Supported live feed and proof-trail views for real-time operational visibility.

### 2. Scan Integrity, Authorization & Auditability
Preventing unauthorized actions, duplicate/invalid scan handling, and untracked operational changes:
* Enforced authentication and role-based authorization middleware alongside request validation.
* Recorded key actions in a dedicated `Audit` trail so every state change and administrative action remains traceable.
* Standardized error handling to return consistent and safe API responses.

### 3. Offline Scan Buffer, Token Lifecycle & Idempotent Sync (Mobile)
Handling unreliable connectivity on site without losing scans or duplicating records:
* Queued scans locally with a client-generated , timestamp, and pending sync state when offline.
* Implemented idempotent batch sync and proof photo upload so retries never create duplicate cleanings.
* Protected sessions using `Expo SecureStore`, automatic refresh-token retry on `401`, and clean `auto-logout` on expiry or failure.

### 4. QR Code Generation, Exports & Real-Time UI State
Supporting physical room check-ins, report exports, and responsive dashboard filtering without UI lag:
* Built QR code generation and print utilities  for room-level verification.
* Added export helpers for reporting and operational records.
* Used debounced search, fetch hooks useFetch, and context providers AuthContext , ThemeContext on the frontend for smooth UX.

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

## Backend Implementation

* Built RESTful APIs using Node.js, Express, and TypeScript.
* Organized features into modular units auth, users, rooms, schedules, scans, reports, audit with routers, controllers, services, and validation.
* Added authentication, authorization, and validation middleware plus centralized error handling.
* Managed PostgreSQL connections, SQL migrations, models, and seeding .
* Implemented dedicated utilities for QR generation, time/schedule logic, storage, schema validation, and data exporters.

---


## Frontend Implementation

* Built the SPA using React, TypeScript, and Vite.
* Structured routes and access control with ProtectedRoute, ProtectedAuthRoute, AuthLayout, and MainLayout.
* Managed auth and theme state with AuthContext and ThemeContext.
* Created reusable UI components Button, Modal, ConfirmDialog, Pagination, Sidebar, StatCard, StatusBadge, ThemeToggle.
* Organized feature pages across dashboard, rooms, proof-trail, and auth.
* Isolated API calls, real-time updates, and token storage inside services.

---

## Mobile Implementation

* Built with **Expo (SDK latest)**, **React Native**, and **TypeScript** using feature-based modularity features for auth, rooms, qr-scan, scan-history, profile).
* Centralized ApiServices axios layer with base URL configuration, request/response error normalization, and automatic refresh-token handling.
* Secured tokens and session state via Expo SecureStore, route guards, and a 3-tab bottom navigation bar Rooms, Scan History, Profile.
* Implemented **Today's Rooms** (search, floor/status filters, pull-to-refresh, skeletons, empty states), **QR Scan** (`expo-camera` + checklist + proof photo upload), and **Offline Scan Buffer** (UUID queue + retry + auto-sync).
* Added reusable UI components (password visibility toggle, status/sync badges, skeletons, error/empty states), dark/light theme support, and overdue notifications (`Expo Notifications`).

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

* **Backend:** Node.js, Express, TypeScript, PostgreSQL (SQL Migrations, Models, Seed).
* **Frontend:** React, TypeScript, Vite, Tailwind CSS, PostCSS, Context API, Custom Hooks.
* **Mobile:** Expo, React Native, TypeScript, Expo SecureStore, Expo Camera, Expo Notifications, Axios.
* **Utilities & Tooling:** QR Code Utilities, Exporters, Schema Validation, Git.
