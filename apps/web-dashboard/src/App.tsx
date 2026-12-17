import { Navigate, Route, Routes } from "react-router-dom";
import { PublicLayout } from "./public/PublicLayout";
import { HomePage } from "./public/pages/HomePage";
import {
  AboutPage,
  ChangelogPage,
  DesktopOverviewPage,
  DownloadPage,
  FeaturesPage,
  NotFoundPage,
  OnlineOverviewPage,
  PrivacyPage,
  TermsPage,
} from "./public/pages/SecondaryPublicPages";
import { DocsLayout } from "./docs/DocsLayout";
import { DesktopShell } from "./desktop/DesktopShell";
import { OnlineShell } from "./online/OnlineShell";

export default function App() {
  return (
    <Routes>
      {/* Public Product Website */}
      <Route
        path="/"
        element={
          <PublicLayout>
            <HomePage />
          </PublicLayout>
        }
      />
      <Route
        path="/about"
        element={
          <PublicLayout>
            <AboutPage />
          </PublicLayout>
        }
      />
      <Route
        path="/features"
        element={
          <PublicLayout>
            <FeaturesPage />
          </PublicLayout>
        }
      />
      <Route
        path="/desktop"
        element={
          <PublicLayout>
            <DesktopOverviewPage />
          </PublicLayout>
        }
      />
      <Route
        path="/online"
        element={
          <PublicLayout>
            <OnlineOverviewPage />
          </PublicLayout>
        }
      />
      <Route
        path="/download"
        element={
          <PublicLayout>
            <DownloadPage />
          </PublicLayout>
        }
      />
      <Route
        path="/changelog"
        element={
          <PublicLayout>
            <ChangelogPage />
          </PublicLayout>
        }
      />
      <Route
        path="/privacy"
        element={
          <PublicLayout>
            <PrivacyPage />
          </PublicLayout>
        }
      />
      <Route
        path="/terms"
        element={
          <PublicLayout>
            <TermsPage />
          </PublicLayout>
        }
      />

      {/* Documentation Portal */}
      <Route path="/docs" element={<DocsLayout />} />
      <Route path="/docs/getting-started" element={<DocsLayout />} />
      <Route path="/docs/desktop" element={<DocsLayout />} />
      <Route path="/docs/online" element={<DocsLayout />} />

      {/* Desktop Edition */}
      <Route path="/desktop/app" element={<DesktopShell />} />
      <Route path="/desktop/projects" element={<DesktopShell />} />
      <Route path="/desktop/studio" element={<DesktopShell />} />
      <Route path="/desktop/containers" element={<DesktopShell />} />
      <Route path="/desktop/deployments" element={<DesktopShell />} />
      <Route path="/desktop/databases" element={<DesktopShell />} />
      <Route path="/desktop/networking" element={<DesktopShell />} />
      <Route path="/desktop/backups" element={<DesktopShell />} />
      <Route path="/desktop/audit" element={<DesktopShell />} />
      <Route path="/desktop/environment" element={<DesktopShell />} />
      <Route path="/desktop/settings" element={<DesktopShell />} />
      <Route path="/desktop/public-access" element={<Navigate to="/desktop/networking" replace />} />
      <Route path="/desktop/monitoring" element={<Navigate to="/desktop/app" replace />} />

      {/* Online Edition */}
      <Route path="/online/dashboard" element={<OnlineShell />} />
      <Route path="/online/projects" element={<OnlineShell />} />
      <Route path="/online/studio" element={<OnlineShell />} />
      <Route path="/online/github" element={<OnlineShell />} />
      <Route path="/online/deployments" element={<OnlineShell />} />
      <Route path="/online/databases" element={<OnlineShell />} />
      <Route path="/online/domains" element={<OnlineShell />} />
      <Route path="/online/integrations" element={<OnlineShell />} />
      <Route path="/online/settings" element={<OnlineShell />} />

      {/* 404 Fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
