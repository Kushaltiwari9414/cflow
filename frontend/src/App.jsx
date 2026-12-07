import { HashRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import TransactionList from "./pages/TransactionList";
import TransactionForm from "./pages/TransactionForm";
import TransactionDetail from "./pages/TransactionDetail";
import TransactionImport from "./pages/TransactionImport";
import BudgetList from "./pages/BudgetList";
import BudgetForm from "./pages/BudgetForm";
import MonthlyReport from "./pages/MonthlyReport";
import NotificationList from "./pages/NotificationList";
import Settings from "./pages/Settings";

import "./App.css";

function App() {
  return (
    <Router>
      <Routes>
        {/* Core Auth Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Dashboard Landing Route */}
        <Route path="/dashboard" element={<Dashboard />} />

        {/* Transaction Routes */}
        <Route path="/transactions" element={<TransactionList />} />
        <Route path="/transactions/create" element={<TransactionForm />} />
        <Route path="/transactions/:id" element={<TransactionDetail />} />
        <Route path="/transactions/:id/edit" element={<TransactionForm />} />
        <Route path="/transactions/import" element={<TransactionImport />} />

        {/* Budget Routes */}
        <Route path="/budgets" element={<BudgetList />} />
        <Route path="/budgets/create" element={<BudgetForm />} />
        <Route path="/budgets/:id/edit" element={<BudgetForm />} />

        <Route path="/reports" element={<MonthlyReport />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/notifications" element={<NotificationList />} />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
}

export default App;