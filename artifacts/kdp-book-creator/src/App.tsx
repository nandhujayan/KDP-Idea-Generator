import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Layout } from "@/components/shared/Layout";
import HomePage from "@/pages/HomePage";
import CreateProjectPage from "@/pages/CreateProjectPage";

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL ?? "/"}>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/create/:id" element={<CreateProjectPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
