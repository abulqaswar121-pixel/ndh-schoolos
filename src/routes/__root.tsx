import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState as ReactUseState, type ReactNode } from "react";

import "../styles.css";
import appCss from "../styles.css?url";
import { Toaster } from "../components/ui/sonner";
import { SchoolOSProvider } from "../context/SchoolOSContext";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { registerOfflineServiceWorker } from "../services/offlineService";
import { AppChrome } from "../components/pwa/AppChrome";
import { SCHOOL_APP_KEY, schoolEntryId } from "@/services/schoolApp";
import { Button } from "@/components/ui/button";

function ReturnToSchool() {
  const router = useRouter();
  const [schoolId, setSchoolId] = ReactUseState<string | null>(null);
  useEffect(() => {
    const entry = schoolEntryId(window.location.pathname);
    try { setSchoolId(entry || localStorage.getItem(SCHOOL_APP_KEY)); } catch { setSchoolId(entry); }
  }, []);
  return <Button variant="outline" onClick={() => void (schoolId ? router.navigate({ to: "/s/$schoolId", params: { schoolId }, replace: true }) : router.navigate({ to: "/", replace: true }))}>{schoolId ? "Return to school portal" : "Go home"}</Button>;
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">
          Page not found
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <ReturnToSchool />
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <ReturnToSchool />
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        title:
          "NDH SchoolOS | Simple School Management Platform · Najeeb Digital Hub",
      },
      {
        name: "description",
        content:
          "Run your school from one simple platform: attendance, results, report cards, fees and parent communication for Nigerian nursery, primary and secondary schools.",
      },
      { name: "author", content: "Najeeb Digital Hub (NDH)" },
      {
        property: "og:title",
        content: "NDH SchoolOS — Built for Nigerian Schools",
      },
      {
        property: "og:description",
        content:
          "Attendance, results, Nigerian report cards, school fees and parent updates in one simple platform.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#0A1A30" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      {
        name: "apple-mobile-web-app-status-bar-style",
        content: "black-translucent",
      },
      { name: "apple-mobile-web-app-title", content: "SchoolOS" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=DM+Sans:ital,opsz,wght@0,9..40,400..800;1,9..40,400..700&family=Noto+Naskh+Arabic:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap",
      },
      ...(appCss
        ? [
            {
              rel: "stylesheet",
              href: appCss,
            },
          ]
        : []),
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Toaster position="top-right" richColors />
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    void registerOfflineServiceWorker().catch(() => {});
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SchoolOSProvider>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
        <AppChrome />
      </SchoolOSProvider>
    </QueryClientProvider>
  );
}
