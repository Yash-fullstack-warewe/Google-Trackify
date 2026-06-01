// google-ads-tracker\app\routes\app.tsx

import { Outlet, useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { NavMenu } from "@shopify/app-bridge-react";
import { Frame } from "@shopify/polaris";
import "@shopify/polaris/build/esm/styles.css";

import { authenticate } from "../shopify.server";

export const loader = async ({ request }: any) => {
  await authenticate.admin(request);
  return {
    apiKey: process.env.SHOPIFY_API_KEY || "",
  };
};

export default function App() {
  const { apiKey } = useLoaderData<typeof loader>();

  return (
    <AppProvider embedded apiKey={apiKey}>
      <NavMenu>
        <a href="/app">Dashboard</a>
        <a href="/app/markets">Markets & Events</a>
        <a href="/app/settings">GTM/GA4 Settings</a>
        <a href="/app/test-events">Test Events</a>
        <a href="/app/orders">Orders</a>
        <a href="/app/buyers">Buyers</a>
        <a href="/app/products">Products</a>
        <a href="/app/roi">ROI Optimization</a>
        <a href="/app/pricing">Pricing</a>
        <a href="/app/support">Support</a>
      </NavMenu>
      <Frame>
        <Outlet />
      </Frame>
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers = (headersArgs: any) => {
  return boundary.headers(headersArgs);
};